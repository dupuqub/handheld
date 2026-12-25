import { createSystem } from './system.js';
// main.js: boots the console. Reads the art layout, builds the device once,
// keeps it fitted to the phone in the right orientation, and connects the
// controls, the customization mode and the cartridge on the screen.
// Everything that looks like the device is bitmap art from art/layers/ (made by
// an image generator, see art/README.md): this code only places, paints and
// moves those layers.

import { buildDevice, drawShell, fitDevice, CAPS, GLOSSY } from './device.js';
import { loadImage, tint, placeWells } from './art.js';
import { createInput } from './input.js';
import { loadSettings, saveSettings, createCustomizer } from './custom.js';
import { createCartridge } from './cartridge.js';
import { turnOff } from './power.js';
import { showSplash } from './splash.js';
import { openCurtain } from './curtain.js';
import { bootChime } from './sound.js';
import { loadLanguages, language, onLanguage, t } from './i18n.js';

const LAYERS = 'art/layers/';

const [layout, games] = await Promise.all([
  // no-cache: always check with the server, so the layout matches the art it was cut for.
  fetch(LAYERS + 'layout.json', { cache: 'no-cache' }).then((response) => response.json()),
  fetch('games/list.json', { cache: 'no-cache' }).then((response) => response.json()),
]);
await loadLanguages();
const settings = loadSettings();
const stage = document.getElementById('stage');
const dev = buildDevice(stage);
dev.device.dataset.analog = settings.analog;

// The two analog caps are shared by both models. Everything else comes per model:
// its body and its own buttons, each cut where it sits so its light is right.
const analogCaps = layout.art ? await loadAnalogCaps().catch(() => null) : null;
const models = {};

function loadAnalogCaps() {
  return Promise.all([loadImage(`${LAYERS}part-joystick.png`), loadImage(`${LAYERS}part-pad.png`)])
    .then(([joystick, pad]) => ({ joystick, pad }));
}

function loadModel(o) {
  models[o] ??= Promise.all([
    loadImage(`${LAYERS}body-${o}-plastic.png`),
    loadImage(`${LAYERS}body-${o}-fixed.png`),
    ...CAPS.map((name) => loadImage(`${LAYERS}part-${o}-${name}.png`)),
    // Ask only for the gloss layers there are: the start waits for each answer, and sw.js,
    // which doesn't let a dead connection hold it, knows only files that exist.
    ...CAPS.map((name) => (GLOSSY.includes(name) ? loadImage(`${LAYERS}part-${o}-${name}-gloss.png`).catch(() => null) : null)),
  ]).then(([plastic, fixed, ...rest]) => ({
    plastic,
    fixed,
    caps: Object.fromEntries(CAPS.map((name, i) => [name, rest[i]])),
    glosses: Object.fromEntries(CAPS.map((name, i) => [name, rest[CAPS.length + i]])),
  }));
  return models[o];
}

// Paints the current model in the player's colours. The body is the big layer, so it
// is only repainted when the model changes or the plastic colour does.
async function paint(withBody) {
  const o = orientation;
  const model = analogCaps ? await loadModel(o).catch(() => null) : null;
  if (o !== orientation) return;   // the phone turned while it loaded
  dev.device.classList.toggle('wireframe', !model);   // no art (yet): only the touch areas show
  if (!model) return;
  if (withBody) {
    tint(dev.source, model.plastic, settings.colors.plastic);
    placeWells(dev.source, layout[o]);
    dev.source.getContext('2d').drawImage(model.fixed, 0, 0);
    drawShell(dev);
    dev.logo.hidden = !layout[o].logo;
  }
  for (const name of CAPS) {
    tint(dev.controls[name].cap, model.caps[name], settings.colors[name]);
    const gloss = model.glosses[name];
    dev.controls[name].gloss.hidden = !gloss;
    if (gloss) dev.controls[name].gloss.src = gloss.src;
  }
  tint(dev.controls.analog.cap, analogCaps[settings.analog], settings.colors[settings.analog]);
  dispatchEvent(new Event('poketo-caps-painted'));   // pictures of the buttons (hints) follow
}

// Resolves once the device is painted the first time (or found to have no art): the boot
// screen waits for it, so its fade runs on a quiet phone instead of during the painting.
let firstPaintDone;
const firstPaint = new Promise((resolve) => { firstPaintDone = resolve; });

// The model follows how the phone is held; the device fills as much of it as it can.
// Turning the phone has no curtain (the user, 2026-12-21): both models are loaded under
// the boot's black, so the other one is painted at once.
let orientation = null;
function update() {
  const o = innerWidth > innerHeight ? 'h' : 'v';
  if (o !== orientation) {
    orientation = o;
    dev.device.dataset.orientation = o;
    paint(true).finally(firstPaintDone);
  }
  fitDevice(dev, stage, layout[o]);
}
dev.wordmark.src = `${LAYERS}logo.png`;
dev.wordmark.onerror = () => dev.logo.remove();   // no logo yet: the plate stays empty
new ResizeObserver(update).observe(stage);
update();

// The console starts with no cartridge: after the boot screen it opens the system menu
// (Poketo: Library, Settings), and the player picks a game in the Library. A cartridge loaded while the
// boot screen is still up is held paused until the logo is gone.
let booting = true;
let cartridgeReady = false;
// The game runs only with nothing over it: the boot screen, the menu, a pause, the colours.
const covered = () => booting || system.paused || system.isOpen || customizer.isOpen;
const cartridge = createCartridge(dev.screen, null, {
  onReady: () => {
    cartridgeReady = true;
    cartridge.send({ type: 'theme', colors: settings.colors });
    cartridge.send({ type: 'language', language: language() });
    system.sendArt();   // pictures of the buttons (Handheld.art)
    if (covered()) cartridge.send({ type: 'pause' });   // also one it was still loading for
  },
  onKey: (...args) => input.key(...args),
  // The game asked to leave (Handheld.exit()).
  onExit: exitGame,
  // The game wants PAUSE and SYSTEM for itself (Handheld.takeSystemButtons).
  onSystemButtons: (take) => system.giveSystemButtons(take),
  // The game has a Dev Mode (Handheld.offerDevMode): the SYSTEM menu shows it.
  onDevMode: (on) => system.setDevMode(on),
  // The game's button hints (Handheld.hints / Handheld.badges): the console draws them.
  onHints: (items) => system.setHints(items),
  onBadges: (items) => system.setBadges(items),
});

// Leaving a game (Handheld.exit(), or holding PAUSE + SYSTEM): take the cartridge out and
// go back to the Library.
function exitGame() {
  cartridge.unload();
  cartridgeReady = false;
  system.openMenu('library');
}
// Turn off (Poketo page): no more input, the game stays paused under the black.
function powerOff() {
  input.setEnabled(false);
  turnOff();
}
const system = createSystem(dev, cartridge, games, { exit: exitGame, turnOff: powerOff });
// The pointer hides while the keyboard or a gamepad is in use (js/input.js); the cartridge
// hides it on its own page too, and tells us when the mouse moves over it.
addEventListener('poketo-pointer', (e) => cartridge.send({ type: 'pointer', hidden: e.detail }));
// Cartridges translate their own texts (sdk/handheld.js): tell them when it changes.
onLanguage((code) => cartridge.send({ type: 'language', language: code }));
const input = createInput(dev, system, (type, a, b) => {
  if (system.handle(type, a, input.state)) return;
  if (type === 'aim') cartridge.send({ type, x: a.x, y: a.y, click: a.click, right: a.right });
  else cartridge.send(type === 'analog' ? { type, x: a, y: b } : { type, button: a, position: b });
});

// Boot screen on every start: the page is black (the curtain) until the device is painted,
// the other model's art is loaded too (for turning the phone) and the fonts and the logo
// are in; then it fades open and the logo shows on the screen.
// No input until it ends, then the cartridge runs.
input.setEnabled(false);
const bothModels = analogCaps ? ['h', 'v'].map((o) => loadModel(o).catch(() => null)) : [];
const loaded = Promise.all([firstPaint, ...bothModels, document.fonts.ready, dev.wordmark.decode().catch(() => {})]);
showSplash(dev.screen, LAYERS + 'logo.png', openCurtain(loaded), bootChime).then(() => {
  booting = false;
  input.setEnabled(!customizer.isOpen);
  if (!cartridge.path) system.openMenu('home');
  else if (cartridgeReady && !covered()) cartridge.send({ type: 'resume' });
});

const customizer = createCustomizer({
  dev,
  settings,
  analogCaps,
  onOpen() {
    input.setEnabled(false);
    cartridge.send({ type: 'pause' });
  },
  onClose() {
    if (booting) return;   // the boot screen turns input and the cartridge back on itself
    input.setEnabled(true);
    if (!covered()) cartridge.send({ type: 'resume' });
  },
  onChange(what) {
    saveSettings(settings);
    dev.device.dataset.analog = settings.analog;
    paint(what === 'plastic' || what === 'all');
    cartridge.send({ type: 'theme', colors: settings.colors });
  },
});

// Long presses must not open the browser's own menus.
addEventListener('contextmenu', (e) => e.preventDefault());

// On phones the first tap also asks for fullscreen (Android; on iPhone, "Add to
// Home Screen" opens it fullscreen through the manifest). It has to be pointerup:
// browsers only allow fullscreen right after a finished tap. Not in the installed app: it is
// already fullscreen (manifest), and asking again only makes Chrome show its "swipe to exit" note.
const installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
stage.addEventListener('pointerup', () => {
  const root = document.documentElement;
  if (!installed && matchMedia('(pointer: coarse)').matches && root.requestFullscreen && !document.fullscreenElement) {
    root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
}, { once: true });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    console.warn(t('offline'));
  });
}
