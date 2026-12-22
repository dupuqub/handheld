#!/usr/bin/env python3
"""Cuts the Adventure's art previews (art/adventure/previas/) into the sheets the engine
reads, 16 x 16 a cell, transparent around each picture:

  engine/art/items_color.png   8 x 8 items (a row a group), from inventario.png
  engine/art/crops_color.png   4 stages x 16 plants (a plant a row), from cultivo.png

The previews are the same pictures enlarged by a whole number (6 and 5), each on a light
rounded tile: a cell's colour is the middle of its block; the tile around the picture
(its colour, from the tile's edge inwards) becomes transparent. Run it again if a
preview changes: python3 tools/cut_item_sheets.py
"""
from collections import Counter
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PREVIEWS = ROOT / 'art/adventure/previas'
OUT = ROOT / 'engine/art'
CELL = 16


def picture(im, left, top, scale):
    """One tile of the preview as a 16 x 16 picture, its background transparent."""
    px = im.load()
    cells = [[px[left + x * scale + scale // 2, top + y * scale + scale // 2] for x in range(CELL)] for y in range(CELL)]
    # The tile's colour: the commonest on its edge. Everything joined to the edge in that
    # colour (or the page's, at the rounded corners) is background.
    edge = [cells[y][x] for y in range(CELL) for x in range(CELL) if x in (0, CELL - 1) or y in (0, CELL - 1)]
    tile = Counter(edge).most_common(1)[0][0]
    page = px[2, 2]
    back = {tile, page}
    clear = set()
    todo = [(x, y) for y in range(CELL) for x in range(CELL) if (x in (0, CELL - 1) or y in (0, CELL - 1)) and cells[y][x] in back]
    while todo:
        x, y = todo.pop()
        if (x, y) in clear or not (0 <= x < CELL and 0 <= y < CELL) or cells[y][x] not in back:
            continue
        clear.add((x, y))
        todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    out = Image.new('RGBA', (CELL, CELL))
    for y in range(CELL):
        for x in range(CELL):
            if (x, y) not in clear:
                out.putpixel((x, y), cells[y][x] + (255,))
    return out


def uneven(im, left, top, scale):
    """How many blocks of the tile are not one colour: 0 when the grid is right."""
    px = im.load()
    bad = 0
    for y in range(CELL):
        for x in range(CELL):
            block = {px[left + x * scale + i, top + y * scale + j] for i in range(1, scale - 1) for j in range(1, scale - 1)}
            bad += len(block) > 1
    return bad


def sheet(name, scale, columns, rows, place, out, size):
    im = Image.open(PREVIEWS / name).convert('RGB')
    sheet = Image.new('RGBA', (CELL * size[0], CELL * size[1]))
    worst = 0
    for row in range(rows):
        for column in range(columns):
            left, top, (sx, sy) = place(column, row)
            worst = max(worst, uneven(im, left, top, scale))
            sheet.paste(picture(im, left, top, scale), (sx * CELL, sy * CELL))
    sheet.save(OUT / out, optimize=True)
    # The tile's rounded corners are the only blocks of two colours (4 a tile).
    print(f'{out}: {sheet.size[0]} x {sheet.size[1]}, blocks of two colours in the worst tile: {worst} (the 4 corners)')
    assert worst <= 4, 'the grid is off: check the previews\' layout'


# Items: 8 groups (rows) of 8, tiles of 96 px every 101 across and 114 down.
sheet('inventario.png', 6, 8, 8, lambda c, r: (202 + c * 101, 86 + r * 114, (c, r)), 'items_color.png', (8, 8))
# Crops: two tables of 8 plants, 4 stages each, tiles of 80 px every 94 across and 100
# down; the right table goes under the left one, so a plant is a row.
sheet('cultivo.png', 5, 8, 8, lambda c, r: ((172 if c < 4 else 722) + (c % 4) * 94, 122 + r * 100, (c % 4, r + (8 if c >= 4 else 0))), 'crops_color.png', (4, 16))
