# POKETO

[Handoff para começar um jogo](HANDOFF.md)

A virtual handheld game console for phones, in the browser. The phone screen
becomes the front of the console; games ("cartridges") are published for it and
run on its screen.

Live: https://dupuqub.github.io/handheld/

Static site for GitHub Pages: plain HTML, CSS and JavaScript, no build step.
Settings are saved in the browser (localStorage).

- **Two models**, picked from how the phone is held: vertical (portrait) and
  horizontal (landscape). The 20:9 shell adapts to the viewport in both orientations.
- **Art in layers**, bitmap, made by an image generator from
  [`art/PROMPT-MASTER.md`](art/PROMPT-MASTER.md): one body per model, each of
  its buttons cut where it sits, and two analog caps. Nothing is written in the
  art. The POKETO logo is a separate overlay.
- **Customization**: hold a finger on the plastic for a moment. Tap a part
  (plastic, any button, the analog) and pick a colour; the two analog caps on the
  screen switch the style (joystick or pad).
- **Controls**: analog (follows the thumb, also gives up/down/left/right),
  A B C D, the two triangle buttons L and R (bottom corners on the vertical model,
  top corners on the horizontal), PAUSE, SYSTEM. Keyboard (remappable): WASD = analog;
  K L I J = A B C D; left / right Shift = L / R; Space = PAUSE; Enter = SYSTEM.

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
js/i18n.js              language choice and texts (t)
i18n/<code>.json        the console's texts, one file per language
sdk/handheld.js         what a cartridge includes to read the input
engine/                 the Poketo engine: runs data cartridges (games/<id>/project.json);
                        read engine/README.md
games/list.json         the cartridges; each one is games/<id>/index.html + info.json
art/PROMPT-MASTER.md    the prompt for the image generator (two stages)
art/source/             the generator's images, as delivered
art/layers/             the cut layers + layout.json (positions)
tools/cut_layers.py     cuts art/source into art/layers (needs Pillow)
tools/i18n_check.py     checks that every language has the same keys
```

## Making a cartridge

A cartridge is a page in `games/<id>/index.html`, listed in `games/list.json`,
with a `games/<id>/info.json` for the Library (title, color, glyph, genre and
synopsis per language, `updated` date and `build` id; see `games/input-test/info.json`).
`"wip": true` lists it as not playable yet (padlock instead of Play). On a game's page,
L and R (or the analog tilted left / right) switch to the previous / next cartridge.
The console starts in the system menu with no cartridge; the player picks a game in its Library.
It runs on the console's screen and reads the input with the SDK:

```html
<script src="../../sdk/handheld.js"></script>
<script>
  Handheld.on('press', (button) => { /* a b c d l r up down left right */ });
  Handheld.on('release', (button) => {});
  Handheld.on('analog', (x, y) => { /* -1..1, right and down are positive */ });
  // Handheld.state has everything that is held right now.

  // Texts follow the language chosen in SYSTEM → Settings:
  const t = Handheld.texts({ pt: { hello: 'Olá, {name}' }, en: { hello: 'Hello, {name}' } });
  Handheld.on('language', () => { /* redraw texts with t('hello', { name }) */ });

  // Handheld.exit() goes back to the Library. Handheld.takeSystemButtons(true)
  // gives the game PAUSE and SYSTEM as 'select' and 'start'.
  // Holding PAUSE + SYSTEM for a second always leaves the game.
</script>
```

The screen is 3:4 on the vertical model and 4:3 on the horizontal one; a
cartridge should fit both. `games/input-test/` is a working example.

Working on it with an AI agent? Start with `AGENTS.md`.
