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
  const source = document.createElement('canvas');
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
  device.append(screen, plastic, logo);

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
  return { device, screen, plastic, source, logo, wordmark, controls };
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

// Trim transparent margins. Only stretch a strip through the display and plain
// plastic, so the wells, buttons and printed logo keep their original proportions.
export function fitDevice(dev, stage, spec) {
  const [w, h] = spec.size;
  const landscape = w > h;
  const [left, top, right, bottom] = landscape ? [35, 37, 35, 44] : [30, 28, 30, 27];
  const width = w - left - right;
  const height = h - top - bottom;
  // Bound backing-store allocation for unusually narrow windows. Leave room
  // for the menu even in a nearly square portrait viewport.
  const aspect = stage.clientWidth / stage.clientHeight;
  const ratio = landscape ? Math.min(4, Math.max(1, aspect)) : Math.min(.73, Math.max(.25, aspect));
  const across = landscape && ratio > width / height;
  const delta = Math.round(across ? height * ratio - width : width / ratio - height);
  const [start, end] = across ? [1110, 1130] : landscape ? [940, 960] : [220, 1490];
  const dw = width + (across ? delta : 0);
  const dh = height + (across ? 0 : delta);
  const unit = 1296 / dw;
  const x = value => (value * w - left + (across && value * w >= end ? delta : 0)) / dw;
  const y = value => (value * h - top + (!across && value * h >= end ? delta : 0)) / dh;
  const rect = r => ({
    x: x(r.x), y: y(r.y), w: x(r.x + r.w) - x(r.x), h: y(r.y + r.h) - y(r.y),
  });
  const layout = { size: [dw, dh], screen: rect(spec.screen), logo: rect(spec.logo) };
  for (const key of Object.keys(dev.controls)) {
    const part = spec[key];
    layout[key] = { ...part, x: x(part.x), y: y(part.y), w: part.w * 1296 / Math.min(dw, dh) };
  }
  dev.device.style.setProperty('--u', stage.clientWidth * unit / 100 + 'px');
  placeDevice(dev, layout);
  dev.slices = { sourceWidth: w, across, start, end, delta, left, top, dw, dh, width, height };
  drawShell(dev);
}

export function drawShell(dev) {
  if (!dev.slices || dev.source.width !== dev.slices.sourceWidth) return;
  const { across, start, end, delta, left, top, dw, dh, width, height } = dev.slices;
  const canvas = dev.plastic;
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d');
  const offset = across ? left : top;
  const length = across ? width : height;
  function strip(from, size, to, span) {
    if (across) ctx.drawImage(dev.source, from, top, size, height, to, 0, span, dh);
    else ctx.drawImage(dev.source, left, from, width, size, 0, to, dw, span);
  }
  strip(offset, start - offset, 0, start - offset);
  strip(start, end - start, start - offset, end - start + delta);
  strip(end, offset + length - end, end - offset + delta, offset + length - end);
}

function make(tag, className) {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}
