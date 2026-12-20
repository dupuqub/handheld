import { createSystem } from './system.js';
// main.js: boots the console. Reads the art layout, builds the device once,
// keeps it fitted to the phone in the right orientation, and connects the
// controls, the customization mode and the cartridge on the screen.
// Everything that looks like the device is bitmap art from art/layers/ (made by
// an image generator, see art/README.md): this code only places, paints and
// moves those layers.

import { buildDevice, drawShell, fitDevice, CAPS } from './device.js';
import { loadImage, tint, placeWells, polishBezel } from './art.js';
import { createInput } from './input.js';
import { loadSettings, saveSettings, createCustomizer } from './custom.js';
import { createCartridge } from './cartridge.js';

const LAYERS = 'art/layers/';

const [layout, games] = await Promise.all([
  fetch(LAYERS + 'layout.json').then((response) => response.json()),
  fetch('games/list.json').then((response) => response.json()),
]);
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
    // Gloss layers are optional: not every art set has them.
    ...CAPS.map((name) => loadImage(`${LAYERS}part-${o}-${name}-gloss.png`).catch(() => null)),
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
    if (o === "h" && dev.source.width === 2880) {
      // Reuse the clean left bezel around the screen axis (x = 1441.5).
      // Stay outside the transparent display and below the shell edge.
      const ctx = dev.source.getContext("2d");
      polishBezel(ctx);
      ctx.save();
      ctx.translate(2883, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(dev.source, 724, 10, 161, 79, 724, 10, 161, 79);
      ctx.drawImage(dev.source, 724, 89, 60, 171, 724, 89, 60, 171);
      ctx.restore();

      // Feather the horizontal cut below R into the same tinted side wall.
      // The fade follows the raised rim, leaving the curved highlight intact.
      const wall = ctx.getImageData(2750, 387, 95, 87);
      const pixels = wall.data;
      for (let x = 2750; x < 2845; x++) {
        const start = 399 - Math.max(0, x - 2800) * .25;
        for (let y = Math.ceil(start); y < 429; y++) {
          const blend = Math.min(1, (x - 2750) / 38, (y - start) / (419 - start), (429 - y) / 6);
          const weight = blend * blend * (3 - 2 * blend);
          const offset = ((y - 387) * wall.width + x - 2750) * 4;
          for (let i = offset; i < offset + 3; i++) {
            pixels[i] += weight * (pixels[i + 45 * wall.width * 4] - pixels[i]);
          }
        }
      }
      ctx.putImageData(wall, 2750, 387, 0, 0, 95, 42);
    }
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
}

// The model follows how the phone is held; the device fills as much of it as it can.
let orientation = null;
function update() {
  const o = innerWidth > innerHeight ? 'h' : 'v';
  if (o !== orientation) {
    orientation = o;
    dev.device.dataset.orientation = o;
    paint(true);
  }
  fitDevice(dev, stage, layout[o]);
}
dev.wordmark.src = `${LAYERS}logo.png`;
dev.wordmark.onerror = () => dev.logo.remove();   // no logo yet: the plate stays empty
new ResizeObserver(update).observe(stage);
update();

const cartridge = createCartridge(dev.screen, games[0].path, {
  onReady: () => cartridge.send({ type: 'theme', colors: settings.colors }),
  onKey: (...args) => input.key(...args),
});

const system = createSystem(dev, cartridge);
const input = createInput(dev, system, (type, a, b) => {
  if (system.handle(type, a, input.state)) return;
  cartridge.send(type === 'analog' ? { type, x: a, y: b } : { type, button: a, position: b });
});

createCustomizer({
  dev,
  settings,
  analogCaps,
  onOpen() {
    input.setEnabled(false);
    if (!system.paused) cartridge.send({ type: 'pause' });
  },
  onClose() {
    input.setEnabled(true);
    if (!system.paused) cartridge.send({ type: 'resume' });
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
// browsers only allow fullscreen right after a finished tap.
stage.addEventListener('pointerup', () => {
  const root = document.documentElement;
  if (matchMedia('(pointer: coarse)').matches && root.requestFullscreen && !document.fullscreenElement) {
    root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }
}, { once: true });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    console.warn('POKETO disponível apenas com conexão.');
  });
}
