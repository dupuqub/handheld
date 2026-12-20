// device.js: builds the console's DOM once and places it from layout.json.
// Layer order matters: the screen sits under the body art (the art has a
// transparent window over it) and the controls sit on top of everything.

// Every control but the analog: four face buttons, SELECT, START and the two
// triangle buttons (L, R) in the corners.
export const CAPS = ['a', 'b', 'c', 'd', 'select', 'start', 'l', 'r'];
const KIND = {
  analog: 'analog',
  a: 'button', b: 'button', c: 'button', d: 'button',
  select: 'pill', start: 'pill',
  l: 'triangle', r: 'triangle',
};
// Proportions of the caps until their art exists (width, height).
const PLACEHOLDER = { analog: [100, 100], button: [100, 100], pill: [260, 100], triangle: [100, 100] };

export function buildDevice(stage) {
  const device = make('div', 'device');
  const screen = make('div', 'screen');
  const plastic = make('canvas', 'layer body-plastic');
  const fixed = make('img', 'layer body-fixed');
  fixed.alt = '';
  fixed.draggable = false;
  // The logo sits on its plate in the plastic, never coloured (layout.json "logo" rect).
  const logo = make('div', 'logo');
  const wordmark = make('img', 'wordmark');
  wordmark.alt = 'POKETO';
  // The four dots follow the stock C B / D A layout, independent of custom colours.
  const mark = make('span', 'brand-buttons');
  mark.setAttribute('aria-hidden', 'true');
  for (const action of 'cbda') mark.append(make('span', action));
  logo.append(wordmark, mark);
  logo.hidden = true;
  device.append(screen, plastic, fixed, logo);

  const controls = {};
  for (const name of ['analog', ...CAPS]) {
    const el = make('div', `control ${KIND[name]}`);
    el.dataset.control = name;
    const cap = make('canvas', 'cap');
    [cap.width, cap.height] = PLACEHOLDER[KIND[name]];
    // The button's gloss (white highlights, never coloured) sits on the cap and moves with it.
    const gloss = make('img', 'gloss');
    gloss.alt = '';
    gloss.hidden = true;
    const hit = make('div', 'hit');
    el.append(cap);
    // Keep the ink under the gloss and independent of the plastic tint.
    if (KIND[name] !== 'analog') {
      const label = make('span', 'control-label');
      label.style.setProperty('--glyph', `url("${new URL(`../art/layers/labels/${name}.svg`, import.meta.url)}")`);
      el.append(label);
    }
    el.append(gloss, hit);
    device.append(el);
    controls[name] = { el, cap, gloss, hit };
  }
  stage.append(device);
  return { device, screen, plastic, fixed, logo, wordmark, controls };
}

// spec: one orientation of layout.json. x and y (the centre of a part) are fractions
// of the body image; w (the part's width) and well are fractions of its short side,
// so the same numbers mean the same size in both orientations.
export function placeDevice(dev, spec) {
  dev.layout = spec;
  const [width, height] = spec.size;
  const short = Math.min(width, height);
  const percent = (fraction) => `${fraction * 100}%`;

  const s = spec.screen;
  Object.assign(dev.screen.style, { left: percent(s.x), top: percent(s.y), width: percent(s.w), height: percent(s.h) });
  dev.screen.style.setProperty('--r', s.r * 100);

  if (spec.logo) {
    const l = spec.logo;
    Object.assign(dev.logo.style, { left: percent(l.x), top: percent(l.y), width: percent(l.w), height: percent(l.h) });
  }

  // Keep the artwork, hit area and logical action together when changing profiles.
  const slots = {
    POKETO: { b: 'd', d: 'b' },
    PlayStation: { b: 'd', d: 'b' },
    Xbox: { b: 'd', c: 'b', d: 'c' },
    Switch: { a: 'd', b: 'a', d: 'b' },
  }[dev.device.dataset.profile] || {};
  for (const [name, control] of Object.entries(dev.controls)) {
    const p = spec[slots[name] || name];
    Object.assign(control.el.style, { left: percent(p.x), top: percent(p.y), width: percent((p.w * short) / width) });
  }
  // The thumb can land anywhere on the analog's well (and a little beyond), not only on the cap.
  const a = spec.analog;
  dev.controls.analog.hit.style.inset = percent(-((a.well * 1.1) / a.w - 1) / 2);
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
