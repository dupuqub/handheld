#!/usr/bin/env python3
"""Import a layered art package (like Console-Gloss-v4: BODY-V/H.png, V/ and H/ part
files, assets/, layout.json with left/top/w/h in pixels) into art/layers/.

  python3 tools/import_gloss.py /path/to/extracted/package

- The body (BODY-*.png, neutral grey, magenta screen window) becomes
  body-*-plastic.png with the window made transparent; the blank LOGO plate and the
  EXHAUST slots are merged into it, so they take the plastic colour.
- Each button's grey layer becomes part-<o>-<name>.png and its white GLOSS layer
  part-<o>-<name>-gloss.png (drawn on top, never coloured, moves with the button).
  The console asks only for the ones in GLOSSY (js/device.js); sw.js lists them too.
- The analog caps: V/JOYSTICK.png -> part-joystick.png, assets/PAD.png -> part-pad.png.
- Everything is scaled so the long side is 2880 px, and layout.json gets every
  position (centre and width, as js/device.js expects).
Needs only Pillow.
"""
import json
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cut_layers import remove_magenta, drop_hidden_colour  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LAYERS = ROOT / 'art' / 'layers'
LONG_SIDE = 2880
NAMES = {'RED': 'c', 'YELLOW': 'b', 'TEAL': 'd', 'BLUE': 'a',
         'SELECT': 'select', 'START': 'start', 'L1': 'l', 'R1': 'r'}
ANALOG_WELL = 1.75   # the analog's touch area, relative to its cap


def scaled(image, scale):
    size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
    return image.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def main(package):
    package = Path(package)
    spec = json.loads((package / 'layout.json').read_text())
    layout = json.loads((LAYERS / 'layout.json').read_text())
    for o in ('v', 'h'):
        source = spec[o.upper()]
        width, height = source['size']
        scale = LONG_SIDE / max(width, height)
        short = min(width, height)
        layers = {layer['id']: layer for layer in source['layers']}

        body = remove_magenta(Image.open(package / f'BODY-{o.upper()}.png'))
        for plate in ('LOGO', 'EXHAUST'):
            layer = layers[plate]
            body.alpha_composite(Image.open(package / layer['file']).convert('RGBA'), (layer['left'], layer['top']))
        drop_hidden_colour(scaled(body, scale)).save(LAYERS / f'body-{o}-plastic.png', optimize=True)
        Image.new('RGBA', (1, 1)).save(LAYERS / f'body-{o}-fixed.png')   # nothing fixed in this design

        x, y, w, h, r = source['screen']
        layout[o]['size'] = [round(width * scale), round(height * scale)]
        layout[o]['screen'] = {'x': round(x / width, 4), 'y': round(y / height, 4),
                               'w': round(w / width, 4), 'h': round(h / height, 4), 'r': round(r / short, 4)}

        def place(layer):
            return {'x': round((layer['left'] + layer['w'] / 2) / width, 4),
                    'y': round((layer['top'] + layer['h'] / 2) / height, 4),
                    'w': round(layer['w'] / short, 4)}

        for package_id, name in NAMES.items():
            layer = layers[package_id]
            drop_hidden_colour(scaled(Image.open(package / layer['file']), scale)).save(
                LAYERS / f'part-{o}-{name}.png', optimize=True)
            gloss = layers.get(f'{package_id}-GLOSS')
            if gloss:
                scaled(Image.open(package / gloss['file']), scale).save(LAYERS / f'part-{o}-{name}-gloss.png', optimize=True)
            layout[o][name] = place(layer)
        logo = layers['LOGO']   # the plate reserved for the user's logo, which comes later
        layout[o]['logo'] = {'x': round(logo['left'] / width, 4), 'y': round(logo['top'] / height, 4),
                             'w': round(logo['w'] / width, 4), 'h': round(logo['h'] / height, 4)}
        analog = place(layers['JOYSTICK'])
        analog['well'] = round(analog['w'] * ANALOG_WELL, 4)
        layout[o]['analog'] = analog
        if o == 'v':
            joystick = Image.open(package / layers['JOYSTICK']['file'])
            drop_hidden_colour(scaled(joystick, scale)).save(LAYERS / 'part-joystick.png', optimize=True)
            pad = Image.open(package / 'assets' / 'PAD.png').convert('RGBA')
            drop_hidden_colour(scaled(pad, joystick.width * scale / pad.width)).save(LAYERS / 'part-pad.png', optimize=True)
        print(f'{o}: {layout[o]["size"]}, screen {layout[o]["screen"]}')

    layout['art'] = True
    (LAYERS / 'layout.json').write_text(json.dumps(layout, indent=2) + '\n')


if __name__ == '__main__':
    main(sys.argv[1])
