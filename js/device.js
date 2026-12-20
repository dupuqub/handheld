// device.js: builds the console's DOM once and places it from layout.json.
// Layer order matters: the screen sits under the body art (the art has a
// transparent window over it) and the controls sit on top of everything.

const CONTROLS = ['analog', 'a', 'b', 'c', 'd', 'select', 'start'];
const KIND = { analog: 'analog', a: 'button', b: 'button', c: 'button', d: 'button', select: 'pill', start: 'pill' };
// Proportions of the caps until their art exists (width, height).
const PLACEHOLDER = { analog: [100, 100], button: [100, 100], pill: [260, 100] };

export function buildDevice(stage) {
  const device = make('div', 'device');
  const screen = make('div', 'screen');
  const plastic = make('canvas', 'layer body-plastic');
  const fixed = make('img', 'layer body-fixed');
  fixed.alt = '';
  fixed.draggable = false;
  device.append(screen, plastic, fixed);

  const controls = {};
  for (const name of CONTROLS) {
    const el = make('div', `control ${KIND[name]}`);
    el.dataset.control = name;
    const cap = make('canvas', 'cap');
    [cap.width, cap.height] = PLACEHOLDER[KIND[name]];
    const hit = make('div', 'hit');
    el.append(cap, hit);
    device.append(el);
    controls[name] = { el, cap, hit };
  }
  stage.append(device);
  return { device, screen, plastic, fixed, controls };
}

// spec: one orientation of layout.json. x and y are fractions of the body image;
// sizes are fractions of its short side, so the same numbers fit both orientations.
export function placeDevice(dev, spec) {
  const [width, height] = spec.size;
  const short = Math.min(width, height);
  const percent = (fraction) => `${fraction * 100}%`;

  const s = spec.screen;
  Object.assign(dev.screen.style, { left: percent(s.x), top: percent(s.y), width: percent(s.w), height: percent(s.h) });
  dev.screen.style.setProperty('--r', s.r * 100);

  for (const [name, control] of Object.entries(dev.controls)) {
    const p = spec[name];
    const size = name === 'analog' ? p.cap : (p.d ?? p.w);
    Object.assign(control.el.style, { left: percent(p.x), top: percent(p.y), width: percent((size * short) / width) });
  }
  // The thumb can land anywhere on the analog's well (and a little beyond), not only on the cap.
  const a = spec.analog;
  dev.controls.analog.hit.style.inset = percent(-((a.well * 1.1) / a.cap - 1) / 2);
}

export function fitDevice(dev, stage, [width, height]) {
  const scale = Math.min(stage.clientWidth / width, stage.clientHeight / height);
  dev.device.style.width = `${width * scale}px`;
  dev.device.style.height = `${height * scale}px`;
  dev.device.style.setProperty('--u', `${(Math.min(width, height) * scale) / 100}px`);
}

function make(tag, className) {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}
