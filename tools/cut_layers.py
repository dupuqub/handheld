#!/usr/bin/env python3
"""Cut the image generator's Stage 2 images into the console's art layers.

1. Save the generator's images in art/source/ with these names (png, webp or jpg):
     MOCK-V   MOCK-H    the approved mocks (they tell the face buttons apart by colour)
     BODY-V   BODY-H    each body with every movable part removed
     PARTS-V  PARTS-H   only the movable parts, each exactly where it sits in the mock
2. Run:  python3 tools/cut_layers.py
3. It writes in art/layers/:
     body-v-plastic.png  body-v-fixed.png  body-h-plastic.png  body-h-fixed.png
     part-v-a.png ... part-v-r.png  part-h-a.png ... part-h-r.png
         every button of each model, cut where it sits, so its light is right
     part-joystick.png  part-pad.png
         the analog caps (the vertical mock shows the joystick, the horizontal one
         the pad); both models use both
   and every size and position in art/layers/layout.json.

Plastic and parts come out neutral grey with their middle tone at 50%: the
console paints them with an 'overlay' blend, so 50% grey becomes exactly the
chosen colour while light and shadow survive. The body's 'fixed' layer keeps
what must not be recoloured: the black bezel, the red LED, anything strongly
coloured.

Needs only Pillow (pip install pillow).
"""

import argparse
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BODY_LONG_SIDE = 2880   # px: sharp on 3x phones, still light on their memory
CONTROLS = ['a', 'b', 'c', 'd', 'select', 'start', 'l', 'r']   # every part but the analog cap
ANALOG_STYLE = {'v': 'joystick', 'h': 'pad'}   # the analog cap each mock shows
ANALOG_WELL = 1.75      # the analog's touch area, relative to its cap (the well is wider)
FACE_COLORS = {'a': (232, 83, 61), 'b': (242, 174, 48), 'c': (10, 140, 112), 'd': (47, 95, 166)}
LAYER_FILES = [f'body-{o}-{kind}.png' for o in 'vh' for kind in ('plastic', 'fixed')] + \
    [f'part-{o}-{name}.png' for o in 'vh' for name in CONTROLS] + ['part-joystick.png', 'part-pad.png']


def find_source(folder, name):
    for extension in ('png', 'webp', 'jpg', 'jpeg'):
        for candidate in (folder / f'{name}.{extension}', folder / f'{name.lower()}.{extension}'):
            if candidate.exists():
                return candidate
    return None


def ramp(low, high):
    """Lookup table: 0 up to low, 255 from high on, a straight line in between."""
    return [0 if i <= low else 255 if i >= high else round((i - low) * 255 / (high - low)) for i in range(256)]


def binary(image, test):
    return image.point([255 if test(i) else 0 for i in range(256)])


def remove_magenta(image):
    """Make flat magenta (#FF00FF) transparent and take its tint off the edges.
    Transparency already in the file is kept."""
    r, g, b, a = image.convert('RGBA').split()
    # Only magenta has red and blue both high while green is low.
    magenta = ImageChops.subtract(ImageChops.darker(r, b), g)
    a = ImageChops.multiply(a, magenta.point([255 - v for v in ramp(40, 140)]))
    r, b = ImageChops.subtract(r, magenta), ImageChops.subtract(b, magenta)
    return Image.merge('RGBA', (r, g, b, a))


def flood_from_border(mask):
    """The white areas of a black/white mask that touch the image's border."""
    work = mask.copy()
    width, height = work.size
    pixels = work.load()
    border = [(x, 0) for x in range(width)] + [(x, height - 1) for x in range(width)] + \
             [(0, y) for y in range(height)] + [(width - 1, y) for y in range(height)]
    for point in border:
        if pixels[point] == 255:
            ImageDraw.floodfill(work, point, 128)
    return binary(work, lambda v: v == 128)


def remove_black_margin(image):
    """The generator may keep the mock's black margin: clear the black that touches the border."""
    alpha = image.getchannel('A')
    dark = ImageChops.multiply(binary(image.convert('L'), lambda v: v < 24), binary(alpha, lambda v: v >= 128))
    image.putalpha(ImageChops.subtract(alpha, flood_from_border(dark)))
    return image


def drop_hidden_colour(image):
    """Black out the colour of fully transparent pixels: smaller files, same picture."""
    visible = binary(image.getchannel('A'), lambda v: v > 0)
    r, g, b, a = image.split()
    return Image.merge('RGBA', [ImageChops.multiply(channel, visible) for channel in (r, g, b)] + [a])


def fit_long_side(image, long_side):
    width, height = image.size
    scale = long_side / max(width, height)
    if scale >= 1:
        return image
    size = (round(width * scale), round(height * scale))
    # Premultiplied while resizing, so transparent pixels don't bleed their colour into the edges.
    return image.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def normalize_grey(lum, mask):
    """The grey image with the middle tone of the masked area moved to 50%."""
    histogram = lum.histogram(mask=mask)
    total = sum(histogram)
    if total == 0:
        return lum
    running = 0
    for value, count in enumerate(histogram):
        running += count
        if running * 2 >= total:
            break
    middle = min(max(value, 8), 247) / 255
    gamma = math.log(0.5) / math.log(middle)
    return lum.point([round(255 * (v / 255) ** gamma) for v in range(256)])


def corner_radius(window, box):
    """Radius of the window's rounded corners, from how deep its top-left corner is cut."""
    x0, y0, x1, y1 = box
    pixels = window.load()
    for step in range(min(x1 - x0, y1 - y0) // 2):
        if pixels[x0 + step, y0 + step]:
            return round(step * (2 + math.sqrt(2)))
    return 0


def bezel_around(dark, window, box):
    """The black frame (window included): the dark pixels touching the screen window,
    with the reflections on the black filled in."""
    x0, y0, x1, y1 = box
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    seeds = [(cx, y0 - 3), (cx, y1 + 2), (x0 - 3, cy), (x1 + 2, cy)]

    def grow(mask):
        work = mask.copy()
        for seed in seeds:
            inside = 0 <= seed[0] < work.width and 0 <= seed[1] < work.height
            if inside and work.getpixel(seed) == 255:
                ImageDraw.floodfill(work, seed, 128)
        return binary(work, lambda v: v == 128)

    ring = grow(dark)
    # Thin dark lines (panel seams) can leak out of the frame; an opening cuts them off.
    ring = grow(ring.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5)))
    shape = ImageChops.lighter(ring, window)
    left, top, right, bottom = shape.getbbox()
    area = (max(left - 4, 0), max(top - 4, 0), min(right + 4, dark.width), min(bottom + 4, dark.height))
    gaps = ImageChops.invert(shape.crop(area))
    holes = ImageChops.subtract(gaps, flood_from_border(gaps))
    frame = Image.new('L', dark.size, 0)
    frame.paste(ImageChops.lighter(shape.crop(area), holes), area[:2])
    # One pixel more, to cover the soft edge between the frame and the plastic.
    return frame.filter(ImageFilter.MaxFilter(3))


def cut_body(path):
    image = fit_long_side(remove_black_margin(remove_magenta(Image.open(path))), BODY_LONG_SIDE)
    width, height = image.size
    r, g, b, alpha = image.split()
    solid = binary(alpha, lambda v: v >= 128)

    # The screen window: clear pixels that do not touch the outside.
    clear = ImageChops.invert(solid)
    window = ImageChops.subtract(clear, flood_from_border(clear))
    box = window.getbbox()
    if not box:
        sys.exit(f'{path.name}: no screen window found (it must be flat #FF00FF or transparent)')
    radius = corner_radius(window, box)

    # Fixed parts: the black bezel and anything strongly coloured (the LED).
    lum = image.convert('L')
    dark = ImageChops.multiply(binary(lum, lambda v: v < 70), solid)
    bezel = bezel_around(dark, window, box)
    saturation = ImageChops.subtract(ImageChops.lighter(ImageChops.lighter(r, g), b),
                                     ImageChops.darker(ImageChops.darker(r, g), b))
    coloured = binary(saturation, lambda v: v > 60).filter(ImageFilter.MaxFilter(5))
    fixed = ImageChops.lighter(bezel, coloured)
    plastic_mask = ImageChops.invert(fixed)

    grey = normalize_grey(lum, ImageChops.multiply(plastic_mask, solid))
    plastic = Image.merge('RGBA', (grey, grey, grey, ImageChops.multiply(alpha, plastic_mask)))
    fixed_layer = Image.merge('RGBA', (r, g, b, ImageChops.multiply(alpha, fixed)))
    return drop_hidden_colour(plastic), drop_hidden_colour(fixed_layer), (width, height), box, radius


def largest_blobs(alpha, count, small_side=600):
    """(bounding box, area) at full size of the biggest opaque blobs, found on a small copy."""
    scale = min(1, small_side / max(alpha.size))
    small = alpha.resize((max(1, round(alpha.width * scale)), max(1, round(alpha.height * scale))), Image.BOX)
    width, height = small.size
    pixels = small.load()
    seen = bytearray(width * height)
    blobs = []
    for start in range(width * height):
        if seen[start] or pixels[start % width, start // width] < 128:
            continue
        seen[start] = 1
        stack, size = [start], 0
        x0, y0, x1, y1 = width, height, 0, 0
        while stack:
            i = stack.pop()
            x, y = i % width, i // width
            size += 1
            x0, y0, x1, y1 = min(x0, x), min(y0, y), max(x1, x), max(y1, y)
            for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= nx < width and 0 <= ny < height and not seen[ny * width + nx] and pixels[nx, ny] >= 128:
                    seen[ny * width + nx] = 1
                    stack.append(ny * width + nx)
        blobs.append((size, (x0, y0, x1 + 1, y1 + 1)))
    blobs.sort(reverse=True)
    found = []
    for size, (x0, y0, x1, y1) in blobs[:count]:
        # The box gets a small margin so the full-size crop never cuts the blob's soft edge.
        box = (max(0, math.floor((x0 - 2) / scale)), max(0, math.floor((y0 - 2) / scale)),
               min(alpha.width, math.ceil((x1 + 2) / scale)), min(alpha.height, math.ceil((y1 + 2) / scale)))
        found.append((box, size / scale ** 2))
    return found


def describe_parts(image):
    """Every part on a parts layer: its tight box, area, and the shape numbers that tell parts apart."""
    alpha = image.getchannel('A')
    short = min(image.size)
    parts = []
    for (x0, y0, x1, y1), area in largest_blobs(alpha, 16):
        if area < (short * 0.03) ** 2:
            continue   # specks the key left behind
        left, top, right, bottom = alpha.crop((x0, y0, x1, y1)).getbbox()
        box = (x0 + left, y0 + top, x0 + right, y0 + bottom)
        width, height = box[2] - box[0], box[3] - box[1]
        parts.append({'box': box, 'area': area, 'aspect': width / height, 'fill': area / (width * height)})
    return parts


def name_parts(parts, mock, size):
    """Which part is which. Pills are wide; triangles fill about half of their box; the
    analog cap is the biggest round part; the four face buttons are told apart by their
    colour in the mock, so any arrangement of them works."""
    pills = sorted((p for p in parts if p['aspect'] > 1.6), key=lambda p: p['box'][0])
    rest = [p for p in parts if p not in pills]
    triangles = sorted((p for p in rest if p['fill'] < 0.68), key=lambda p: p['box'][0])
    rounds = sorted((p for p in rest if p not in triangles), key=lambda p: p['area'], reverse=True)
    if len(pills) != 2 or len(triangles) != 2 or len(rounds) != 5:
        sys.exit(f'expected 2 pills, 2 triangles and 5 round parts (analog cap + 4 face buttons); '
                 f'found {len(pills)}, {len(triangles)} and {len(rounds)}')
    named = {'select': pills[0], 'start': pills[1], 'l': triangles[0], 'r': triangles[1], 'analog': rounds[0]}
    width, height = size
    for part in rounds[1:]:
        x0, y0, x1, y1 = part['box']
        cx, cy = (x0 + x1) / 2 / width * mock.width, (y0 + y1) / 2 / height * mock.height
        reach = max(2, (x1 - x0) / width * mock.width / 6)
        spot = mock.crop((int(cx - reach), int(cy - reach), int(cx + reach), int(cy + reach)))
        colour = spot.resize((1, 1), Image.BOX).getpixel((0, 0))
        name = min(FACE_COLORS, key=lambda n: sum((a - b) ** 2 for a, b in zip(colour, FACE_COLORS[n])))
        if name in named:
            sys.exit(f'two face buttons look like {name} in the mock (colour {colour})')
        named[name] = part
    return named


def cut_parts(path, mock_path, o, layers, layout):
    if not mock_path:
        sys.exit(f'{path.name}: MOCK-{o.upper()} is needed to tell the face buttons apart by colour')
    image = fit_long_side(remove_magenta(Image.open(path)), BODY_LONG_SIDE)
    width, height = image.size
    short = min(width, height)
    named = name_parts(describe_parts(image), Image.open(mock_path).convert('RGB'), image.size)
    for name, part in named.items():
        x0, y0, x1, y1 = part['box']
        crop = image.crop(part['box'])
        alpha = crop.getchannel('A')
        grey = normalize_grey(crop.convert('L'), binary(alpha, lambda v: v > 200))
        layer = drop_hidden_colour(Image.merge('RGBA', (grey, grey, grey, alpha)))
        file = f'part-{ANALOG_STYLE[o]}.png' if name == 'analog' else f'part-{o}-{name}.png'
        layer.save(layers / file, optimize=True)
        spot = {'x': round((x0 + x1) / 2 / width, 4), 'y': round((y0 + y1) / 2 / height, 4),
                'w': round((x1 - x0) / short, 4)}
        if name == 'analog':
            spot['well'] = round(spot['w'] * ANALOG_WELL, 4)
        layout[o][name] = spot
        print(f'  {file}: {spot}')


def main():
    parser = argparse.ArgumentParser(description='Cut the generator images into the console art layers.')
    parser.add_argument('--source', type=Path, default=ROOT / 'art' / 'source')
    parser.add_argument('--layers', type=Path, default=ROOT / 'art' / 'layers')
    args = parser.parse_args()
    args.layers.mkdir(parents=True, exist_ok=True)
    layout_path = args.layers / 'layout.json'
    layout = json.loads(layout_path.read_text())

    for o in ('v', 'h'):
        model = o.upper()
        body = find_source(args.source, f'BODY-{model}')
        if body:
            plastic, fixed, (width, height), (x0, y0, x1, y1), radius = cut_body(body)
            plastic.save(args.layers / f'body-{o}-plastic.png', optimize=True)
            fixed.save(args.layers / f'body-{o}-fixed.png', optimize=True)
            short = min(width, height)
            layout[o]['size'] = [width, height]
            layout[o]['screen'] = {'x': round(x0 / width, 4), 'y': round(y0 / height, 4),
                                   'w': round((x1 - x0) / width, 4), 'h': round((y1 - y0) / height, 4),
                                   'r': round(radius / short, 4)}
            print(f'BODY-{model}: {width}x{height}, screen {layout[o]["screen"]}')
        else:
            print(f'BODY-{model}: not in {args.source}, skipped')

        parts = find_source(args.source, f'PARTS-{model}')
        if parts:
            print(f'PARTS-{model}:')
            cut_parts(parts, find_source(args.source, f'MOCK-{model}'), o, args.layers, layout)
        else:
            print(f'PARTS-{model}: not in {args.source}, skipped')

    layout['art'] = all((args.layers / name).exists() for name in LAYER_FILES)
    layout_path.write_text(json.dumps(layout, indent=2) + '\n')
    print(f'layout.json: art = {layout["art"]}')


if __name__ == '__main__':
    main()
