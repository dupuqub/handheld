# Working on Handheld

Notes for any AI agent (or person) picking up this project. Read this first.

## What it is
A virtual handheld game console for phones, in the browser. The phone screen becomes
the front of the console, and games ("cartridges") are published for it.
Static site on GitHub Pages: https://dupuqub.github.io/handheld/ — plain HTML, CSS and
JavaScript (ES modules), no build step, no framework, no server. Settings are saved in
localStorage under `handheld-settings-v1` (checked on load: bad values fall back to defaults).

## Decided with the user (2026-12-19) — keep these
- **Mobile first.** Vertical model (portrait) and horizontal model (landscape), chosen from
  how the phone is held. The art is 20:9 and high resolution; black fills whatever the
  phone's shape leaves over.
- **The art is bitmap, made by an image generator** with `art/PROMPT-MASTER.md`, in two
  stages: mocks first, the user approves (replies "APROVADO"), then the layers.
  Do not draw the device by code (no SVG/CSS/canvas-drawn device art) and do not make
  art yourself. If art is missing, ask the user for it.
- **Nothing written anywhere in the art**: no letters, numbers, logos or symbols, not even
  on buttons (no A/B/C/D, no SELECT/START labels). Text comes later as overlays.
- **Layers**, so parts move and take any colour: a body per orientation (plastic + fixed
  parts), every button of each model cut where it sits (so its light is right), and one
  analog cap per style, shared by both models. The analog cap follows the thumb;
  buttons sink when pressed.
- **Buttons**: analog, four face buttons (A B C D), SELECT, START, and two fairly large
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

## Cartridges
- A cartridge is a page in `games/<id>/`, listed in `games/list.json` (the first one
  boots). It runs in an iframe on the screen and talks to the console only through
  messages; `sdk/handheld.js` wraps them for the game.
- Console → cartridge: `{type:'press'|'release', button}`, `{type:'analog', x, y}`,
  `{type:'pause'}`, `{type:'resume'}`, `{type:'theme', colors}`.
  Cartridge → console: `{type:'ready'}`, `{type:'key', key, down}` (keys typed while the
  cartridge has focus; the console owns all input).
- Not built yet: a home screen to choose among cartridges, saves for cartridges,
  sandboxing third-party cartridges, app icons (they need the art).

## Input
- Touch: every finger on its own; a finger can roll from one button onto the next; the
  analog keeps following its finger outside the stick. Hit areas are bigger than the caps.
- Keyboard: arrows = analog; A B C D L R = the buttons with those letters (so nothing
  depends on the face-button arrangement); Enter = START; Shift = SELECT.
- Directions (up/down/left/right) come from the analog, with hysteresis (on at 0.5,
  off at 0.35) so they don't flicker.

## How to test
- Serve the repo root (`python3 -m http.server`) and open it at phone sizes, portrait
  (e.g. 390×844) and landscape (844×390), and on desktop. No console errors.
- Check: the device fills the screen with black around it; turning swaps the model and
  the cartridge keeps running; the analog moves and springs back; buttons press; holding
  the plastic opens customization; colours and style stay after a reload.

## Working with the user
- Talks by voice (Portuguese), often while doing something else (often gaming). Keep
  replies short and plain, no hype.
- Do what was asked, nothing extra. If a request is unclear, measure/check first, then
  change only that. Never change sizes or design that weren't asked about.
- Don't guess facts. If unsure, say so or look it up.
- Code must stay readable: short comments explaining *why*, clear names, no clever tricks.
- Test every change in a browser at phone sizes before pushing.
- Commit with a clear message and push to `main`; Pages redeploys in 1–2 minutes.

## Status / handoff (2026-12-19)
- Done: console structure, layers system, colours, analog styles, L/R triangle buttons,
  input, cartridge SDK + input-test cartridge, `tools/cut_layers.py` (tested locally with
  stand-in art, never committed). Page shows only touch-area outlines until the art arrives.
- Art: the Console-Gloss-v4 package is in (imported with `tools/import_gloss.py <extracted folder>`):
  bodies, buttons with their gloss layers, L/R, both analog caps. `layout.json` has a
  `logo` rect per model: the plate for the logo. The logo (POKETO, `art/layers/logo.png`, from the user)
  sits on it as its own layer, never coloured. All art is in.
- Before that package: art from the image generator (`art/PROMPT-MASTER.md`). If the
  generator was started with the old prompt, the user pastes the UPDATE block (triangle
  buttons + Stage 2 = BODY-V/H and PARTS-V/H in place). Then: save the six images in
  `art/source/`, run the tool, check on phone sizes, commit, push.
- Open: the new face-button arrangement (changed for ergonomics) is not described in the
  prompt yet; ask the user for the mock or a description and write it in.
- Open: the repo is private and GitHub Pages needs it public on the free plan; making it
  public waits for the user's OK. Once public: enable Pages from `main` (root).
