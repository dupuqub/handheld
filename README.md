# Handheld

A virtual handheld game console for phones, in the browser. The phone screen
becomes the front of the console; games ("cartridges") are published for it and
run on its screen.

Live: https://dupuqub.github.io/handheld/

Static site for GitHub Pages: plain HTML, CSS and JavaScript, no build step.
Settings are saved in the browser (localStorage).

- **Two models**, picked from how the phone is held: vertical (portrait) and
  horizontal (landscape). The art is 20:9; black fills the rest of the screen.
- **Art in layers**, bitmap, made by an image generator from
  [`art/PROMPT-MASTER.md`](art/PROMPT-MASTER.md): one body per model, each of
  its buttons cut where it sits, and two analog caps. Nothing is written in the
  art; text comes later as overlays. Until the art arrives, the page shows only
  thin outlines of the touch areas.
- **Customization**: hold a finger on the plastic for a moment. Tap a part
  (plastic, any button, the analog) and pick a colour; the two analog caps on the
  screen switch the style (joystick or pad).
- **Controls**: analog (follows the thumb, also gives up/down/left/right),
  A B C D, the two triangle buttons L and R (bottom corners on the vertical model,
  top corners on the horizontal), SELECT, START. Keyboard: arrows = analog;
  A B C D L R = the buttons with those letters; Enter = START; Shift = SELECT.

## Files

```
index.html              the console
css/console.css         layout only (no drawn art)
js/main.js              boot: art, orientation, wiring
js/device.js            builds and places the device from art/layers/layout.json
js/art.js               loads layers and paints the recolourable ones
js/input.js             touch, mouse and keyboard -> buttons and analog
js/custom.js            colours, analog style, customization mode
js/cartridge.js         the game on the screen (iframe + messages)
sdk/handheld.js         what a cartridge includes to read the input
games/list.json         the cartridges; each one is games/<id>/index.html
art/PROMPT-MASTER.md    the prompt for the image generator (two stages)
art/source/             the generator's images, as delivered
art/layers/             the cut layers + layout.json (positions)
tools/cut_layers.py     cuts art/source into art/layers (needs Pillow)
```

## Making a cartridge

A cartridge is a page in `games/<id>/index.html`, listed in `games/list.json`.
It runs on the console's screen and reads the input with the SDK:

```html
<script src="../../sdk/handheld.js"></script>
<script>
  Handheld.on('press', (button) => { /* a b c d l r select start up down left right */ });
  Handheld.on('release', (button) => {});
  Handheld.on('analog', (x, y) => { /* -1..1, right and down are positive */ });
  // Handheld.state has everything that is held right now.
</script>
```

The screen is 3:4 on the vertical model and 4:3 on the horizontal one; a
cartridge should fit both. `games/input-test/` is a working example.

Working on it with an AI agent? Start with `AGENTS.md`.
