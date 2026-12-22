# move_window.py: moves the screen window of a body up or down (2026-12-22).
# The user found the screen too low: lying (12 px up), then standing (16 px up, so it is
# as far from the top edge as from the sides). The window (a transparent rounded rect with
# a lip) is cut again higher up, with the same lip as rebuild_h_body.py, on plastic made
# plain again under the old one:
# - lying (h): the window sits between the top and bottom bevels, and the plastic is the
#   same in every column there: the band under it comes from one column of plain plastic;
# - standing (v): the plastic under the window is the same in every row (flat, with the
#   side bevels): the band comes from one row of plain plastic just below the window.
# The black bezel (css .bezel) covers the lip and the plastic around it.
#   python3 tools/move_window.py h -12      (pixels of art; negative is up; needs Pillow)
# It rewrites art/layers/body-<h|v>-plastic.png and the screen's y in art/layers/layout.json.

import sys, json, math
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ORIENTATION, SHIFT = sys.argv[1], int(sys.argv[2])
BODY = ROOT / f'art/layers/body-{ORIENTATION}-plastic.png'
LAYOUT = ROOT / 'art/layers/layout.json'

layout = json.loads(LAYOUT.read_text())
spec = layout[ORIENTATION]
W, H = spec['size']
s = spec['screen']
GW, GH = round(s['w'] * W), round(s['h'] * H)
X0, Y0 = round(s['x'] * W), round(s['y'] * H)
R = s['r'] * min(W, H)

im = Image.open(BODY).convert('RGBA')
px = im.load()
left, right = X0 - 12, X0 + GW + 12   # the band under the window

# 1. The band, plain plastic again.
if ORIENTATION == 'h':   # every row from a column left of the window (bevels and flat)
    for y in range(H):
        plain = px[X0 - 30, y]
        for x in range(left, right):
            px[x, y] = plain
else:                     # the window's rows (and its lip) from a row below it
    below = Y0 + GH + 14
    for y in range(Y0 - 8, Y0 + GH + 8):
        for x in range(left, right):
            px[x, y] = px[x, below]

# 2. The window again, SHIFT pixels down (up if negative): transparent, with its lip
# (the same as rebuild_h_body.py: light comes from above).
Y0 += SHIFT
LIP = {
    'left':   [-66, -24, 17, 13, -6, -3],
    'right':  [-127, 34, 8, -2, -3, -1],
    'top':    [-64, -37, -14, 0, 3, 1],
    'bottom': [-25, 25, 53, 13, -2, 0],
}
cx, cy = X0 + GW / 2, Y0 + GH / 2
for y in range(max(0, Y0 - 8), min(H, Y0 + GH + 8)):
    for x in range(left, right):
        qx = abs(x + .5 - cx) - (GW / 2 - R)
        qy = abs(y + .5 - cy) - (GH / 2 - R)
        sdf = math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - R
        r, g, b, a = px[x, y]
        if 0 < sdf <= 6:
            d = min(max(math.ceil(sdf), 1), 6) - 1
            if qx <= 0 or qy <= 0:
                wx = 1.0 if qx > qy else 0.0
            else:
                nx, ny = max(qx, 0), max(qy, 0)
                n = math.hypot(nx, ny) + 1e-6
                wx = (nx / n) ** 2
            wy = 1 - wx
            side_x = LIP['left' if x + .5 < cx else 'right'][d]
            side_y = LIP['top' if y + .5 < cy else 'bottom'][d]
            delta = wx * side_x + wy * side_y
            r, g, b = (min(255, max(0, round(c + delta))) for c in (r, g, b))
        a = round(a * min(1, max(0, sdf + .5)))
        px[x, y] = (r, g, b, a)
im.save(BODY)

# 3. The layout follows.
s['y'] = round(Y0 / H, 4)
text = LAYOUT.read_text()
old = json.loads(text)[ORIENTATION]['screen']['y']
LAYOUT.write_text(text.replace(f'"y": {old}', f'"y": {s["y"]}', 1) if text.count(f'"y": {old}') == 1 else json.dumps(layout, indent=2) + '\n')
print('screen y', old, '->', s['y'], '(', Y0, 'px )')
