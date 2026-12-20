// main.js: boots the console. Reads the art layout, builds the device once,
// keeps it fitted to the phone in the right orientation, and connects the
// controls, the customization mode and the cartridge on the screen.
// Everything that looks like the device is bitmap art from art/layers/ (made by
// an image generator, see art/README.md): this code only places, paints and
// moves those layers.

import { buildDevice, placeDevice, fitDevice } from './device.js';
import { loadImage, tint } from './art.js';
import { createInput } from './input.js';
import { loadSettings, saveSettings, createCustomizer } from './custom.js';
import { createCartridge } from './cartridge.js';

const LAYERS = 'art/layers/';
const PART_OF = { a: 'button', b: 'button', c: 'button', d: 'button', select: 'pill', start: 'pill' };

const [layout, games] = await Promise.all([
  fetch(LAYERS + 'layout.json').then((response) => response.json()),
  fetch('games/list.json').then((response) => response.json()),
]);
const settings = loadSettings();
const stage = document.getElementById('stage');
const dev = buildDevice(stage);
dev.device.dataset.analog = settings.analog;

// Parts are shared by both orientations; each orientation has its own body.
const parts = layout.art ? await loadParts().catch(() => null) : null;
if (!parts) dev.device.classList.add('wireframe');   // no art yet: only the touch areas show
const bodies = {};

function loadParts() {
  const names = ['button', 'pill', 'joystick', 'pad'];
  return Promise.all(names.map((name) => loadImage(`${LAYERS}part-${name}.png`)))
    .then((images) => Object.fromEntries(names.map((name, i) => [name, images[i]])));
}

function loadBody(o) {
  bodies[o] ??= Promise.all([
    loadImage(`${LAYERS}body-${o}-plastic.png`),
    loadImage(`${LAYERS}body-${o}-fixed.png`),
  ]).then(([plastic, fixed]) => ({ plastic, fixed }));
  return bodies[o];
}

async function paintBody() {
  if (!parts) return;
  const o = orientation;
  const body = await loadBody(o).catch(() => null);
  if (!body || o !== orientation) return;   // missing, or the phone turned while it loaded
  tint(dev.plastic, body.plastic, settings.colors.plastic);
  dev.fixed.src = body.fixed.src;
}

function paintControls() {
  if (!parts) return;
  for (const [name, part] of Object.entries(PART_OF)) tint(dev.controls[name].cap, parts[part], settings.colors[name]);
  tint(dev.controls.analog.cap, parts[settings.analog], settings.colors[settings.analog]);
}

// The model follows how the phone is held; the device fills as much of it as it can.
let orientation = null;
function update() {
  const o = innerWidth > innerHeight ? 'h' : 'v';
  if (o !== orientation) {
    orientation = o;
    placeDevice(dev, layout[o]);
    paintBody();
  }
  fitDevice(dev, stage, layout[o].size);
}
paintControls();
new ResizeObserver(update).observe(stage);
update();

const cartridge = createCartridge(dev.screen, games[0].path, {
  onReady: () => cartridge.send({ type: 'theme', colors: settings.colors }),
  onKey: (key, down) => input.key(key, down),
});

const input = createInput(dev, (type, a, b) => {
  cartridge.send(type === 'analog' ? { type, x: a, y: b } : { type, button: a });
});

createCustomizer({
  dev,
  settings,
  parts,
  onOpen() {
    input.setEnabled(false);
    cartridge.send({ type: 'pause' });
  },
  onClose() {
    input.setEnabled(true);
    cartridge.send({ type: 'resume' });
  },
  onChange(what) {
    saveSettings(settings);
    dev.device.dataset.analog = settings.analog;
    if (what === 'plastic' || what === 'all') paintBody();
    paintControls();
    cartridge.send({ type: 'theme', colors: settings.colors });
  },
});

// Long presses must not open the browser's own menus.
addEventListener('contextmenu', (e) => e.preventDefault());

// On phones the first tap also asks for fullscreen (Android; on iPhone, "Add to
// Home Screen" opens it fullscreen through the manifest). It has to be pointerup:
// browsers only allow fullscreen right after a finished tap.
stage.addEventListener('pointerup', () => {
  const root = document.documentElement;
  if (matchMedia('(pointer: coarse)').matches && root.requestFullscreen && !document.fullscreenElement) {
    root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
}, { once: true });
