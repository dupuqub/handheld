# Art

All device art is bitmap, made by an image generator with
[`PROMPT-MASTER.md`](PROMPT-MASTER.md). Never draw it by code. Nothing written
anywhere in the art: text comes later as overlays.

## Steps

1. Paste `PROMPT-MASTER.md` into the image generator. Stage 1 gives two mocks
   (MOCK-V, MOCK-H). When the design is right, reply `APROVADO`. Stage 2 gives
   BODY-V, BODY-H, PARTS-V and PARTS-H, each on the same canvas as its mock.
2. Save the six images in `art/source/` with exactly those names
   (`MOCK-V.png`, `MOCK-H.png`, `BODY-V.png`, `BODY-H.png`, `PARTS-V.png`,
   `PARTS-H.png`; jpg or webp also work).
3. Run `python3 tools/cut_layers.py`. It writes the layers below and every size
   and position in `layers/layout.json`: each part is cut where it sits, so
   nothing is measured by hand. Pills are told apart by shape (wide),
   triangles by shape (they fill about half their box), the analog cap is the
   biggest round part, and the face buttons by their colour in the mock, so
   any arrangement of them works.
4. Check on a phone, portrait and landscape.

## Layers (`art/layers/`)

| File | What | Colour |
| --- | --- | --- |
| `body-v-plastic.png`, `body-h-plastic.png` | the body in neutral grey, screen window transparent | painted with the plastic colour |
| `body-v-fixed.png`, `body-h-fixed.png` | black bezel, LED, anything strongly coloured | as it is |
| `part-v-a.png` … `part-v-d.png` (and `part-h-…`) | face buttons A B C D | painted per button |
| `part-v-select.png`, `part-v-start.png` (and `-h-`) | SELECT, START | painted per button |
| `part-v-l.png`, `part-v-r.png` (and `-h-`) | the triangle buttons L, R | painted per button |
| `part-joystick.png` | analog cap, joystick style (from the vertical mock) | painted |
| `part-pad.png` | analog cap, pad style (from the horizontal mock) | painted |

Recolourable layers are neutral grey with their middle tone at 50%: the console
paints them with an 'overlay' blend, so 50% grey becomes exactly the chosen
colour and the light and shadow stay. Each model's buttons are cut from that
model, so their light and their corner (for the triangles) are right.

## `layout.json`

One entry per orientation (`v`, `h`):

- `size`: the body image in pixels.
- `screen`: the window's rectangle (`x`, `y`, `w`, `h` as fractions of the body)
  and `r` (corner radius, fraction of the short side).
- Each control (`analog`, `a` `b` `c` `d`, `select`, `start`, `l`, `r`):
  `x`, `y` = centre as fractions of the body's width and height; `w` = width as
  a fraction of the short side (the height follows the art). The analog also
  has `well`, its touch area.
- `"art": false` until every layer exists; then the page uses them.
