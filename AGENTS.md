# Working on Handheld

Notes for any AI agent (or person) picking up this project. Read this first.

## What it is
A virtual handheld game console for phones, in the browser. The phone screen becomes
the front of the console, and games ("cartridges") are published for it.
Static site on GitHub Pages: https://dupuqub.github.io/poketo/ — plain HTML, CSS and
JavaScript (ES modules), no build step, no framework, no server. Settings are saved in
localStorage under `handheld-settings-v1` (checked on load: bad values fall back to defaults).

## Decided with the user (2026-12-19) — keep these
- **Mobile first.** Vertical model (portrait) and horizontal model (landscape), chosen from
  how the phone is held. The device is always the whole 20:9 art canvas (9:20 standing),
  as large as fits; nothing is stretched and the rest of the phone stays black.
- **Game screen (2026-12-20)**: the same 3:4 glass in both models, only rotated
  (vertical 1152×1536, horizontal 1496×1122 in art pixels). Game resolution 360×480 /
  480×360. `mocks/tela.html` compares scaling modes and text legibility.
- **The art is bitmap, made by an image generator** with `art/PROMPT-MASTER.md`, in two
  stages: mocks first, the user approves (replies "APROVADO"), then the layers.
  Do not draw the device by code (no SVG/CSS/canvas-drawn device art) and do not make
  art yourself. If art is missing, ask the user for it.
  Exception approved by the user (2026-12-20): `tools/rebuild_h_body.py` moved the
  recesses already painted in the horizontal body to a new layout, reusing its own pixels.
- **Nothing written anywhere in the art**: no letters, numbers, logos or symbols, not even
  on buttons (no A/B/C/D, no SELECT/START labels). Text comes later as overlays.
- **Layers**, so parts move and take any colour: a body per orientation (plastic + fixed
  parts), every button of each model cut where it sits (so its light is right), and one
  analog cap per style, shared by both models. The analog cap follows the thumb;
  buttons sink when pressed.
- **Buttons**: analog, four face buttons (A B C D), PAUSE, SYSTEM, and two fairly large
  triangular buttons (L, R) in the corners: bottom corners on the vertical model, top
  corners on the horizontal one.
- **Face-button arrangement**: changed from the diamond for ergonomics. It comes from
  the art (positions are cut from it); nothing in the code may assume a diamond.
- **Customization**: plastic colour, each button's colour on its own, analog style
  (joystick and pad to start; more styles can be added). Opened by holding a finger on
  the plastic; no text in it (swatches and icons).
- **Look**: inspired by the handheld mockups of `dupuqub/nihongo-games` (cream 90s
  Japanese handheld, A red / B yellow / C teal / D blue diamond, SELECT/START, joystick or
  pad), renewed. The old images there are references only.

## How the device is put together
- `art/layers/layout.json` says where everything is, per orientation (`v`, `h`):
  `x`/`y` are the centre of a part as fractions of the body image; `w` (a part's width),
  the analog's `well` and the screen's `r` are fractions of the body's short side.
  `tools/cut_layers.py` writes all of it. `"art": false` means the art has not arrived:
  the page shows only thin outlines of the touch areas.
- Recolourable layers are neutral grey with the middle tone at 50%. `js/art.js` paints
  them with the canvas 'overlay' blend: 50% grey becomes exactly the chosen colour, light
  and shadow stay. The body's `fixed` layer (black bezel, LED, anything strongly
  coloured) is drawn as it is.
- Layer order: screen (cartridge) → body plastic → body fixed → controls. The body art
  has a transparent window over the screen.
- Shadows under the parts are a CSS `drop-shadow` on each cap: the generator delivers
  parts without shadows so they can be cut cleanly and move.
- The DOM is built once (`js/device.js`); turning the phone only re-places it, so the
  cartridge never reloads.

## Art pipeline
See `art/README.md`: generator (MOCK, BODY and PARTS per model, same canvas) →
`art/source/` → `python3 tools/cut_layers.py` → `art/layers/` + `layout.json` → test
at phone sizes.
- `tools/match_h_logo_plate.py` (one-off, 2026-12-21, asked by the user): the horizontal body's
  logo plate is the vertical one, cut from body-v-plastic.png; the logo has the same size in art
  pixels on both models (layout.json `logo`, and the `.logo` padding per orientation in console.css).
- `tools/shrink_logo_plate.py` (one-off, 2026-12-21, asked by the user): the plate and the logo
  are 30% smaller on both bodies; the old plate is wiped with the plastic around it and the
  plate goes back at 70%, same centre (layout.json `logo` and the `.logo` padding scaled too).

## Cartridges
- A cartridge is a page in `games/<id>/`, listed in `games/list.json`, with
  `games/<id>/info.json` for the Library. The console boots with no cartridge into the
  system menu (Poketo page); games are picked in the Library (SYSTEM → Library, `page 'library'`/`'game'` in js/system.js); Play swaps the
  iframe (`cartridge.load`), with no reload and nothing added to the browser's history: Back
  leaves the console. It runs in an iframe on the screen and talks to the console only through
  messages; `sdk/handheld.js` wraps them for the game.
- On a game's page L and R, or the analog left / right, go to the previous / next cartridge of the Library (wrapping).
  `"wip": true` in info.json marks a cartridge as unfinished; it is locked (padlock, no Play)
  only when it is a page cartridge. `"engine": 1` makes it a data cartridge: the console
  runs `engine/?project=games/<id>/` instead of a page. `games/adventure/` is that: the
  test bed for the engine and Dev Mode, not the first real game (still to be discussed).
- Console → cartridge: `{type:'press'|'release', button}`, `{type:'analog', x, y}`,
  `{type:'aim', x, y, click, right}` (gamepad right stick; click = L2/L3, right = R2/R3), `{type:'pause'}`, `{type:'resume'}`,
  `{type:'theme', colors}`, `{type:'language', language}`, `{type:'dev', on}` (SYSTEM → Dev
  Mode / Play Mode picked), `{type:'hint', button}` (a hint was tapped).
  Cartridge → console: `{type:'ready'}`, `{type:'exit'}` (back to the Library), `{type:'key', key, down}` (keys typed while the
  cartridge has focus; the console owns all input), `{type:'dev-mode', on}` (offer Dev Mode
  in the SYSTEM menu), `{type:'hints', items}` and `{type:'badges', items}` (the console
  draws the real buttons: a hint bar at the bottom, or single buttons where the game says).
  Console → cartridge also `{type:'art', images}`: PNG pictures of the buttons as they look now
  (`js/keyart.js`: colour, profile face or keyboard key, model), sent on ready and whenever
  they change. On the Keyboard profile the key fills the cap (games show them small) and
  long names become symbols (⇧ ␣ ↵ ⇥ ⌫ arrows: `KEY_SYMBOLS` in js/system.js). The game reads them with `Handheld.art(button)` and draws them in its own page,
  so its own UI can go over them (the user's rule, 2026-12-21: the console lends its art to
  the games, which draw it; prefer it to badges, which the console lays over the game).
  `sdk/handheld.js` documents each one at its top.
- Black curtain (`js/curtain.js`, in index.html): the page is black from the first moment
  and fades open (1.2 s, ease-in-out) once the device is painted and the fonts and logo are
  loaded, after at least 0.5 s of black (a quicker fade was barely seen). Both models' art
  loads under it, so turning the phone repaints at once; turning has no curtain (user's choice).
- Turn off (`js/power.js`, last item of the Poketo page): the curtain fades back to black,
  then `window.close()` (works in an installed app on a computer). Where the window can't
  close (browser tab, phone), it stays black and any key, tap or new gamepad press reloads it.
- Sounds (`js/sound.js`, Web Audio, no files): the boot chime ("Gota, 4 ecos": a drop and three
  quieter echoes, one per button colour) plays as the logo shows. Browsers allow it at once only in the
  installed app; elsewhere it stays silent until a tap. Every button press plays "Glorp"
  and the system menu's choice moving plays "Bip" (user's choices). Options: `mocks/sons.html`.
- Haptics: every button press buzzes (`buzz` in js/input.js) as long as SYSTEM → Settings →
  Vibration says (0–100 % in steps of 5, 100 % = 80 ms, default 45 %, `poketo-vibration-v1`).
- Boot screen (`js/splash.js`): on every start the logo fades in and out on the screen
  for 3 s (fade kept even with reduced motion; it starts once the curtain is open). The cartridge loads behind it and gets `pause` on ready, then `resume` when
  it ends; input is off meanwhile. With no cartridge, the system menu opens when it ends.
- SDK extras: `Handheld.exit()` (`{type:'exit'}`); `Handheld.takeSystemButtons(on)`
  (`{type:'system-buttons', take}`): PAUSE and SYSTEM go to the game as 'select'/'start'
  instead of pausing or opening the menu; cleared when the cartridge changes. Input Test
  uses it.
- Keyboard or gamepad input hides the mouse pointer and hover effects (`html.no-mouse`,
  js/input.js); moving the mouse brings them back. Cartridges get `{type:'pointer', hidden}`
  (the SDK applies it) and send `{type:'pointer-moved'}`.
- Leaving a game, everywhere: hold PAUSE + SYSTEM for 1 s (js/system.js `watchExit`);
  it unloads the cartridge and opens the Library.
- Not built yet: organizing the Library (sorting, groups), saves for cartridges,
  sandboxing third-party cartridges.

## Sizes on the screen
Everything shown on the console's screen scales with the screen, like the art does: the
console looks identical at any size. Console UI uses `cqmin` (the screen is the
container); cartridges use `vmin` (their page is the screen); the engine uses game pixels
(`--gp`, the screen's short side is 180 of them). No `px`, no `clamp()` minimums or
maximums: small phones get small text, by the user's decision (2026-12-21). A special
option for tiny phones may come one day; not now.

## Engine
The Poketo is becoming the engine: cartridges become data (`games/<id>/project.json`) that
`engine/` runs at 30 steps a second, and Dev Mode (SYSTEM → Dev Mode) edits them while
playing: terrain, blockade and buildings (a kit of pieces that join) so far, on scenes
with no size (project format 3). When a cartridge's own project.json changes for real,
raise its `revision`, or players with an edited copy won't see it (their copy is kept, and
everybody's save stays: `engine/store.js`).
**Read [engine/README.md](engine/README.md) first**: the decisions, the step order, the file
formats, the rules for agents and the roadmap. `games/adventure/` is the first data
cartridge (`"engine": 1` in its info.json). Tests: `node engine/tests/run.mjs`.

## Languages
- No user-facing text in code: every text is a key in `i18n/<code>.json` (console) read
  with `t(key, {values})` from `js/i18n.js`. Add each new key to every language.
- Languages are listed in `js/i18n.js` (`LANGUAGES`, the first is the fallback) and in
  `sw.js`. SYSTEM → Settings has an item that cycles them; the choice is saved in
  `poketo-language-v1` (first visit: the browser's language if available, else pt).
- Cartridges get the language through the SDK (`Handheld.language`, the `language` event)
  and translate their own texts with `Handheld.texts({...})` or `Handheld.loadTexts([...])`
  from `games/<id>/i18n/<code>.json`.
- Run `python3 tools/i18n_check.py` after touching any dictionary.

## Input
- Touch: every finger on its own; a finger can roll from one button onto the next; the
  analog keeps following its finger outside the stick. Hit areas are bigger than the caps.
- Keyboard (defaults, remappable in SYSTEM → Settings → Keyboard, saved in
  `poketo-controls-v1`): WASD = analog; K L I J = A B C D; left / right Shift = L / R;
  Space = PAUSE; Enter = SYSTEM. A remapped key is saved with its place on the keyboard
  (`places`): while L or R (Shift) is held, the browser calls the 1 key "!".
- Gamepad: the left stick and D-pad are the analog; the right stick is sent as `aim`
  with two mouse buttons, L2/L3 = left click and R2/R3 = right click (the user's choice,
  2026-12-21; Dev Mode uses it as a mouse).
- Analog: touch, keys, gamepad stick and D-pad all go through `shapeAnalog` (input.js),
  so games see the same values on every platform: round dead zone 0.2 (rescaled, no
  jump), full tilt from 0.95, length capped at 1 (diagonals never faster), steps of 0.01.
- Directions (up/down/left/right) come from the analog, with hysteresis (on at 0.5,
  off at 0.35) so they don't flicker.

## How to test
- Serve the repo root (`python3 -m http.server`) and open it at phone sizes, portrait
  (e.g. 390×844) and landscape (844×390), and on desktop. No console errors.
- Check: the device fills the screen without black bars; turning swaps the model and
  the cartridge keeps running; the analog moves and springs back; buttons press; holding
  the plastic opens customization; colours and style stay after a reload.
- Engine: `node engine/tests/run.mjs` must pass; Library → Adventure → Play walks the hero
  at 30 steps a second (open the console as `/?debug` for a line with the scene, the cell and
  the rate); SYSTEM → Dev Mode edits it.
- The service worker and the browser's module cache can serve old files while testing:
  unregister the worker and clear caches, or serve on a new port. A server that stops
  answering does it too: after 4 s of silence the worker uses the files it kept, for a minute
  or until the console starts again.

## Working with the user
- Talks by voice (Portuguese), often while doing something else (often gaming). Keep
  replies short and plain, no hype.
- Do what was asked, nothing extra. If a request is unclear, measure/check first, then
  change only that. Never change sizes or design that weren't asked about.
- Don't guess facts. If unsure, say so or look it up.
- Code must stay readable: short comments explaining *why*, clear names, no clever tricks.
- Test every change in a browser at phone sizes before pushing.
- Commit with a clear message and push to `main`; Pages redeploys in 1–2 minutes.

## Status / handoff (2026-12-21)
Read [HANDOFF.md](HANDOFF.md) first: where the work stands, what was decided, the open
questions and what was not verified. Production art and logo are installed.
The console boots into the system menu; no cartridge loads by itself. Check the live button map before writing prompts.
The checked-in layers have manual corrections after import. Preserve them when adding games.
