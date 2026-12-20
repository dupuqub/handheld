# rebuild_h_body.py: one-off rebuild of art/layers/body-h-plastic.png (2026-12-20).
# It moves the recesses that are painted into the horizontal body (screen window,
# analog well, face wells, PAUSE/SYSTEM wells, logo plate, grille) to the new layout,
# reusing the body's own pixels: nothing is drawn from scratch.
# Input is the body from commit 8b68315 (before this change):
#   git show 8b68315:art/layers/body-h-plastic.png > /tmp/old/body-h-plastic.png
#   python3 tools/rebuild_h_body.py /tmp/old art/layers      (needs numpy and Pillow)
# It prints the positions written into layout.json.

import sys, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
src = Image.open(SRC + '/body-h-plastic.png').convert('RGBA')
W, H = src.size
orig = np.array(src).astype(np.float32)

# New window (game glass): exact 4:3, as tall as the flat plastic allows.
GH = 1122; GW = GH * 4 // 3
HX0, HY0 = (W - GW) // 2, (H - GH) // 2
R = 0.0352 * 1296          # same corner radius as the vertical model

def disk_mask(cx, cy, r, feather=6):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)
    return np.array(m.filter(ImageFilter.GaussianBlur(feather))).astype(np.float32) / 255

def poly_mask(points, grow=0, feather=4):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    if grow: m = m.filter(ImageFilter.MaxFilter(grow * 2 + 1))
    return np.array(m.filter(ImageFilter.GaussianBlur(feather))).astype(np.float32) / 255

def stadium_mask(x0, y0, x1, y1, feather=5):
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).rounded_rectangle([x0, y0, x1, y1], radius=(y1 - y0) // 2, fill=255)
    return np.array(m.filter(ImageFilter.GaussianBlur(feather))).astype(np.float32) / 255

def over(base, top, mask):
    m = mask[..., None]
    return base * (1 - m) + top * m

# 1. Clean plate: one row profile (top bevel, flat plastic, bottom bevel) taken as the
#    median of a clean column band, spread across the width, plus the plastic's fine grain.
profile = np.median(orig[:, 725:745], axis=1)            # (H, 4)
plate = np.repeat(profile[:, None, :], W, axis=1)
grain = orig[1150:1200, 300:500, 0] - np.median(orig[1150:1200, 300:500, 0])
tile = np.tile(grain, (H // grain.shape[0] + 1, W // grain.shape[1] + 1))[:H, :W]
plate[..., :3] += tile[..., None] * (plate[..., 3:4] > 250)

# 2. Keep the original where it is already right: the outer bevel (sides and corners),
#    the L/R triangle sockets, the source face well (a), the speaker grille.
keep = np.zeros((H, W), np.float32)
keep[:, :90] = 1; keep[:, W - 90:] = 1
for x0, x1 in ((0, 160), (W - 160, W)):
    keep[:160, x0:x1] = 1; keep[H - 160:, x0:x1] = 1
keep = np.maximum(keep, poly_mask([(57, 58), (395, 58), (57, 396)], grow=40, feather=8))
keep = np.maximum(keep, poly_mask([(W - 57, 58), (W - 395, 58), (W - 57, 396)], grow=40, feather=8))
# The old screen surround reached the left bevel band near the top: do not keep it there.
out = over(plate, orig, keep)

# The R socket's side wall ends in a straight cut. Feather it into the wall 45 rows below
# (this used to run in js/main.js; it must run before any well lands under it).
for x in range(2750, 2845):
    start = 399 - max(0, x - 2800) * .25
    for y in range(int(np.ceil(start)), 429):
        blend = min(1, (x - 2750) / 38, (y - start) / (419 - start), (429 - y) / 6)
        weight = blend * blend * (3 - 2 * blend)
        out[y, x, :3] += weight * (out[y + 45, x, :3] - out[y, x, :3])

# 3. Analog well: moved left and scaled to 90%.
ACX, ACY, AR = 400, 618, 330
NA = (370, 620); S = 0.88
patch = src.crop((ACX - AR, ACY - AR, ACX + AR, ACY + AR))
size = round(2 * AR * S)
patch = np.array(patch.resize((size, size), Image.LANCZOS)).astype(np.float32)
layer = out.copy()
x0, y0 = NA[0] - size // 2, NA[1] - size // 2
layer[y0:y0 + size, x0:x0 + size] = patch
out = over(out, layer, disk_mask(NA[0], NA[1], round(318 * S), 5))

# 4. PAUSE / SYSTEM wells and the logo plate, cut from the tray and moved.
def move(box, centre, shape):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    nx0, ny0 = centre[0] - w // 2, centre[1] - h // 2
    layer = out.copy()
    layer[ny0:ny0 + h, nx0:nx0 + w] = orig[y0:y1, x0:x1]
    return over(out, layer, shape(nx0, ny0, nx0 + w, ny0 + h)), (nx0, ny0, w, h)

# Columns: left x=370 (analog, logo, PAUSE), right x=2510 (face buttons, grille, SYSTEM).
PILL_Y = 1141
out, pause = move((818, 1068, 1100, 1196), (370, PILL_Y), lambda a, b, c, d: stadium_mask(a + 2, b + 2, c - 2, d - 2))
out, system = move((1780, 1068, 2062, 1196), (2510, PILL_Y), lambda a, b, c, d: stadium_mask(a + 2, b + 2, c - 2, d - 2))
out, plate_box = move((1186, 1078, 1696, 1186), (370, 984), lambda a, b, c, d: stadium_mask(a + 2, b + 2, c - 2, d - 2))
out, _ = move((2355, 1045, 2560, 1115), (2510, 984), lambda a, b, c, d: stadium_mask(a + 6, b + 6, c - 6, d - 6, 4))

# Face wells baked in at 95%, all four from the clean well under A (as the console did at runtime).
FS = 0.90
WR = 134
# The left half of that well is clear of its neighbours' rims; mirror it to make the right half.
well = src.crop((2508 - WR, 676 - WR, 2508 + WR, 676 + WR))
half = well.crop((0, 0, WR, 2 * WR))
well.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (WR, 0))
ws = round(2 * WR * FS)
well = np.array(well.resize((ws, ws), Image.LANCZOS)).astype(np.float32)
FACE = {'c': (2425, 512), 'd': (2655, 512), 'b': (2345, 728), 'a': (2575, 728)}   # layout names (b/d swapped on screen)
for x, y in FACE.values():
    layer = out.copy()
    layer[y - ws // 2:y - ws // 2 + ws, x - ws // 2:x - ws // 2 + ws] = well
    out = over(out, layer, disk_mask(x, y, round(127 * FS), 2))

# 5. The window: transparent rounded rect with the vertical model's lip around it.
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cx, cy = HX0 + GW / 2, HY0 + GH / 2
qx = np.abs(xx + .5 - cx) - (GW / 2 - R); qy = np.abs(yy + .5 - cy) - (GH / 2 - R)
sdf = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - R
# Lip deltas from body-v-plastic (outward distance 1..6 px): light comes from above.
lip = {
    'left':   [-66, -24, 17, 13, -6, -3],
    'right':  [-127, 34, 8, -2, -3, -1],
    'top':    [-64, -37, -14, 0, 3, 1],
    'bottom': [-25, 25, 53, 13, -2, 0],
}
d = np.clip(np.ceil(sdf), 1, 6).astype(int) - 1
nx = np.sign(xx + .5 - cx) * np.maximum(qx, 0); ny = np.sign(yy + .5 - cy) * np.maximum(qy, 0)
n = np.hypot(nx, ny) + 1e-6
wx, wy = (nx / n) ** 2, (ny / n) ** 2
flat = (qx <= 0) | (qy <= 0)
wx = np.where(flat, (qx > qy).astype(np.float32), wx); wy = 1 - wx
side_x = np.where(xx < cx, np.take(lip['left'], d), np.take(lip['right'], d))
side_y = np.where(yy < cy, np.take(lip['top'], d), np.take(lip['bottom'], d))
delta = (wx * side_x + wy * side_y) * ((sdf > 0) & (sdf <= 6))
out[..., :3] = np.clip(out[..., :3] + delta[..., None], 0, 255)
out[..., 3] *= np.clip(sdf + .5, 0, 1)

Image.fromarray(out.round().astype(np.uint8)).save(OUT + '/body-h-plastic.png')

# Layout for the new body (fractions as in layout.json).
f = lambda v, n: round(v / n, 4)
info = {
    'screen': {'x': f(HX0, W), 'y': f(HY0, H), 'w': f(GW, W), 'h': f(GH, H), 'r': 0.0352},
    'analog': {'x': f(NA[0], W), 'y': f(NA[1], H), 'w': round(0.2778 * S, 4), 'well': round(0.4861 * S, 4)},
    'select': {'x': f(370, W), 'y': f(PILL_Y, H)},
    'start': {'x': f(2510, W), 'y': f(PILL_Y, H)},
    'face': {k: {'x': f(x, W), 'y': f(y, H), 'w': round(0.15972222 * FS, 4)} for k, (x, y) in FACE.items()},
    'logo_plate': [int(v) for v in plate_box],
}
print(json.dumps(info), GW, GH, HX0, HY0)
