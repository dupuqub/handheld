# Art

All device art is bitmap, made by an image generator with
[`PROMPT-MASTER.md`](PROMPT-MASTER.md). Never draw it by code. Nothing written
anywhere in the art: text comes later as overlays.

## Steps

1. Paste `PROMPT-MASTER.md` into the image generator. Stage 1 gives two mocks
   (MOCK-V, MOCK-H). When the design is right, reply `APROVADO`. Stage 2 gives
   BODY-V, BODY-H and PARTS.
2. Save the five images in `art/source/` with exactly those names
   (`MOCK-V.png`, `MOCK-H.png`, `BODY-V.png`, `BODY-H.png`, `PARTS.png`;
   jpg or webp also work).
3. Run `python3 tools/cut_layers.py`. It writes the layers below and the body
   sizes and screen windows in `layers/layout.json`.
4. Measure the controls on each body (centre and size of each well) and write
   them in `layers/layout.json`. With the mocks present, the tool prints where
   the coloured face buttons are, to start from.
5. Check on a phone, portrait and landscape.

## Layers (`art/layers/`)

| File | What | Colour |
| --- | --- | --- |
| `body-v-plastic.png`, `body-h-plastic.png` | the body in neutral grey, screen window transparent | painted with the plastic colour |
| `body-v-fixed.png`, `body-h-fixed.png` | black bezel, LED, anything strongly coloured | as it is |
| `part-button.png` | face button (A B C D) | painted per button |
| `part-pill.png` | SELECT / START | painted per button |
| `part-joystick.png` | analog cap, joystick style | painted |
| `part-pad.png` | analog cap, pad style | painted |

Recolourable layers are neutral grey with their middle tone at 50%: the console
paints them with an 'overlay' blend, so 50% grey becomes exactly the chosen
colour and the light and shadow stay.

## `layout.json`

One entry per orientation (`v`, `h`):

- `size`: the body image in pixels.
- `x`, `y`: centre of a part, as fractions of the body's width and height.
- Sizes are fractions of the body's short side: `d` (face buttons), `w` (pills;
  their height follows the art), `cap` and `well` (analog), screen `r` (corner
  radius).
- `screen`: the window's rectangle (`x`, `y`, `w`, `h` as fractions) and `r`.
- `"art": false` until all eight layers exist; then the page uses them.
