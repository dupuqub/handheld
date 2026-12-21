# match_h_logo_plate.py: one-off (2026-12-21, asked by the user). The logo plate of the
# horizontal body becomes the vertical body's plate: the same size, tighter on the logo.
# Nothing is drawn: the vertical plate, with a band of its flat plastic around it, is cut
# from body-v-plastic.png and laid over the horizontal plate (same centre), fading into the
# plastic at the band's edge. The band is wide enough to cover the old, wider plate.
#   python3 tools/match_h_logo_plate.py art/layers      (needs numpy and Pillow)
# It prints the logo rect for layout.json (h), the same size in pixels as the vertical one.

import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

LAYERS = sys.argv[1]
v = np.array(Image.open(LAYERS + '/body-v-plastic.png').convert('RGBA')).astype(np.float32)
h_img = Image.open(LAYERS + '/body-h-plastic.png').convert('RGBA')
h = np.array(h_img).astype(np.float32)
W, H = h_img.size

V_PLATE = (408, 2506, 886, 2614)     # measured outer edge of the vertical plate
H_CENTRE = (369, 984)                 # centre of the horizontal plate (rebuild_h_body.py)
BAND_X, BAND_Y, FADE = 36, 22, 10     # flat plastic kept around the plate, and its fade

x0, y0, x1, y1 = V_PLATE
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
hw, hh = (x1 - x0) // 2 + BAND_X, (y1 - y0) // 2 + BAND_Y
patch = v[cy - hh:cy + hh, cx - hw:cx + hw]
# Same plastic level as the horizontal body around the plate.
ring_v = np.concatenate([patch[:6].reshape(-1, 4), patch[-6:].reshape(-1, 4)])[:, 0].mean()
hx, hy = H_CENTRE
target = h[hy - hh:hy + hh, hx - hw:hx + hw]
ring_h = np.concatenate([target[:6].reshape(-1, 4), target[-6:].reshape(-1, 4)])[:, 0].mean()
patch = patch.copy()
patch[..., :3] += ring_h - ring_v

mask = Image.new('L', (2 * hw, 2 * hh), 0)
ImageDraw.Draw(mask).rounded_rectangle([FADE, FADE, 2 * hw - FADE, 2 * hh - FADE], radius=hh - FADE, fill=255)
m = np.array(mask.filter(ImageFilter.GaussianBlur(FADE / 2))).astype(np.float32)[..., None] / 255
h[hy - hh:hy + hh, hx - hw:hx + hw] = target * (1 - m) + patch * m
Image.fromarray(np.clip(h, 0, 255).astype(np.uint8)).save(LAYERS + '/body-h-plastic.png', optimize=True)

layout = json.load(open(LAYERS + '/layout.json'))
lv = layout['v']['logo']
VW, VH = 1296, 2880
# The vertical logo rect, in pixels, relative to the vertical plate's centre.
rw, rh = lv['w'] * VW, lv['h'] * VH
dx, dy = lv['x'] * VW + rw / 2 - (x0 + x1) / 2, lv['y'] * VH + rh / 2 - (y0 + y1) / 2
logo = {'x': round((hx + dx - rw / 2) / W, 4), 'y': round((hy + dy - rh / 2) / H, 4),
        'w': round(rw / W, 4), 'h': round(rh / H, 4)}
print(json.dumps(logo))
