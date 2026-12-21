# shrink_logo_plate.py: one-off (2026-12-21, asked by the user). The logo plate and the logo
# lose 30% of their size, on both bodies. Nothing is drawn: the old plate is wiped with the
# plastic around it (its shading, smoothed in, plus the grain of the plate's own flat
# middle), then the plate itself, scaled to 70%, goes back at the same centre, fading into
# the plastic at its edge.
#   python3 tools/shrink_logo_plate.py art/layers [out_dir]      (needs numpy and Pillow)
# Writes body-v-plastic.png and body-h-plastic.png to out_dir (default: the layers folder)
# and prints the logo rects for layout.json, scaled by the same 70% around their centre.

import sys, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LAYERS = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else LAYERS
SCALE = 0.7
PLATE = (478, 108)                       # outer size of the plate, the same on both bodies
CENTRES = {'v': (647, 2560), 'h': (369, 984)}
MARGIN = 14                              # flat plastic taken with the plate, and wiped around it
GRAIN_BOX = (60, 24)                     # half-size of the flat middle the grain comes from

def box(a, r, axis):
    # Running mean over 2r+1, edges extended.
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis)
    n = a.shape[axis]
    return (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=axis) - np.take(c, range(0, n), axis=axis)) / (2 * r + 1)

def blur(a, r):
    # Three box blurs: close to a Gaussian of radius r.
    a = a.astype(np.float32)
    k = max(1, round(r * 0.8))
    for _ in range(3):
        a = box(box(a, k, 0), k, 1)
    return a

def stadium(w, h, fade):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([fade, fade, w - 1 - fade, h - 1 - fade], radius=(h - 2 * fade) // 2, fill=255)
    return np.array(m.filter(ImageFilter.GaussianBlur(fade / 2))).astype(np.float32) / 255

def shrink(o):
    path = f'{LAYERS}/body-{o}-plastic.png'
    img = Image.open(path).convert('RGBA')
    a = np.array(img).astype(np.float32)
    cx, cy = CENTRES[o]
    pw, ph = PLATE[0] + 2 * MARGIN, PLATE[1] + 2 * MARGIN
    x0, y0 = cx - pw // 2, cy - ph // 2
    plate = a[y0:y0 + ph, x0:x0 + pw].copy()

    # 1. Wipe: inside the old plate's outline (and a margin), the plastic's smooth shading
    #    just around it (column by column, top to bottom), plus grain from the middle.
    R = 60
    H_, W_ = a.shape[:2]
    wx0, wy0 = max(0, x0 - R * 2), max(0, y0 - R * 2)
    wx1, wy1 = min(W_, x0 + pw + R * 2), min(H_, y0 + ph + R * 2)
    win = a[wy0:wy1, wx0:wx1]
    hole = np.zeros(win.shape[:2], np.float32)
    hm = stadium(pw, ph, 2)
    hole[y0 - wy0:y0 - wy0 + ph, x0 - wx0:x0 - wx0 + pw] = (hm > 0.02).astype(np.float32)
    hole = (blur(hole, 3) > 0.01).astype(np.float32)
    keep = 1 - hole
    gx, gy = GRAIN_BOX
    middle = a[cy - gy:cy + gy, cx - gx:cx + gx, 0]
    grain = middle - blur(middle, 6)
    rng = np.random.default_rng(7)
    out = win.copy()
    for c in range(3):
        # Shading: each column of the hole goes from the plastic just above it to the plastic
        # just below it (a wider blur would pull in the shadows of the parts nearby).
        near = blur(win[..., c], 3)
        smooth = near.copy()
        for x in range(hole.shape[1]):
            rows = np.nonzero(hole[:, x])[0]
            if not len(rows):
                continue
            top, bottom = rows[0] - 4, rows[-1] + 4
            t = np.linspace(0, 1, bottom - top + 1)
            smooth[top:bottom + 1, x] = near[top, x] * (1 - t) + near[bottom, x] * t
        smooth = blur(smooth, 4) * hole + smooth * (1 - hole)
        # Grain: random tiles of the flat middle's fine texture.
        tex = np.zeros(hole.shape, np.float32)
        th, tw = grain.shape
        for ty in range(0, tex.shape[0], th):
            for tx in range(0, tex.shape[1], tw):
                t = grain[::rng.choice([1, -1]), ::rng.choice([1, -1])]
                tex[ty:ty + th, tx:tx + tw] = t[:tex.shape[0] - ty, :tex.shape[1] - tx]
        soft = blur(hole, 2)
        out[..., c] = win[..., c] * (1 - soft) + (smooth + tex) * soft
    a[wy0:wy1, wx0:wx1] = out

    # 2. The plate at 70%, same centre, level matched to the wiped plastic, fading in at its edge.
    sw, sh = round(pw * SCALE), round(ph * SCALE)
    small = np.array(Image.fromarray(np.clip(plate, 0, 255).astype(np.uint8)).resize((sw, sh), Image.LANCZOS)).astype(np.float32)
    sx0, sy0 = cx - sw // 2, cy - sh // 2
    target = a[sy0:sy0 + sh, sx0:sx0 + sw]
    ring = lambda p: np.concatenate([p[:3].reshape(-1, 4), p[-3:].reshape(-1, 4)])[:, :3].mean(0)
    small[..., :3] += ring(target) - ring(small)
    m = stadium(sw, sh, 4)[..., None]
    a[sy0:sy0 + sh, sx0:sx0 + sw] = target * (1 - m) + small * m

    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{OUT}/body-{o}-plastic.png', optimize=True)

layout = json.load(open(LAYERS + '/layout.json'))
for o in ('v', 'h'):
    shrink(o)
    l = layout[o]['logo']
    cx, cy = l['x'] + l['w'] / 2, l['y'] + l['h'] / 2
    w, h = l['w'] * SCALE, l['h'] * SCALE
    print(o, json.dumps({'x': round(cx - w / 2, 4), 'y': round(cy - h / 2, 4), 'w': round(w, 4), 'h': round(h, 4)}))
