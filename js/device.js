// device.js: builds the console's DOM once and places it from layout.json.
// Layer order matters: the screen sits under the body art (the art has a
// transparent window over it) and the controls sit on top of everything.

// Every control but the analog: four face buttons, SELECT, START and the two
// triangle buttons (L, R) in the corners.
export const CAPS = ['a', 'b', 'c', 'd', 'select', 'start', 'l', 'r'];
// The caps whose art has a gloss layer (part-<model>-<name>-gloss.png). When new art brings
// another one, add it here and to the list in sw.js.
export const GLOSSY = ['a', 'b', 'c', 'd'];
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
  // A black frame over the screen's edge (and its corners), on top of the body art.
  const bezel = make('div', 'bezel');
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
  device.append(screen, plastic, bezel, logo);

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
  return { device, screen, bezel, plastic, source, logo, wordmark, controls };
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
  // The bezel is the window grown by its own thickness (--bezel): its inside is the window.
  const out = 'var(--bezel)';
  Object.assign(dev.bezel.style, {
    left: `calc(${percent(s.x)} - ${out})`, top: `calc(${percent(s.y)} - ${out})`,
    width: `calc(${percent(s.w)} + 2 * ${out})`, height: `calc(${percent(s.h)} + 2 * ${out})`,
  });
  dev.bezel.style.setProperty('--r', s.r * 100);   // the screen's corner radius

  if (spec.logo) {
    const l = spec.logo;
    Object.assign(dev.logo.style, { left: percent(l.x), top: percent(l.y), width: percent(l.w), height: percent(l.h) });
  }

  // The source art uses different well names. Keep SDK positions 1–4 fixed
  // counterclockwise from bottom right, regardless of the printed symbols.
  const slots = { b: 'd', d: 'b' };
  for (const [name, control] of Object.entries(dev.controls)) {
    const p = spec[slots[name] || name];
    Object.assign(control.el.style, { left: percent(p.x), top: percent(p.y), width: percent((p.w * short) / width) });
  }
  // The thumb can land anywhere on the analog's well (and a little beyond), not only on the cap.
  const a = spec.analog;
  dev.controls.analog.hit.style.inset = percent(-((a.well * 1.1) / a.w - 1) / 2);
}

// Fixed shape: the whole art canvas (20:9 lying down, 9:20 standing), as large as the
// stage allows. Nothing is stretched: whatever the phone has beyond it stays black.
export function fitDevice(dev, stage, spec) {
  const [w, h] = spec.size;
  const scale = Math.min(stage.clientWidth / w, stage.clientHeight / h);
  dev.device.style.width = w * scale + 'px';
  dev.device.style.height = h * scale + 'px';
  dev.device.style.setProperty('--u', Math.min(w, h) * scale / 100 + 'px');
  placeDevice(dev, spec);
  dev.slices = { sourceWidth: w };
  drawShell(dev);
}

// Copies the painted body (dev.source) onto the visible plastic layer, once it matches
// the current model.
export function drawShell(dev) {
  if (!dev.slices || dev.source.width !== dev.slices.sourceWidth) return;
  const canvas = dev.plastic;
  canvas.width = dev.source.width;
  canvas.height = dev.source.height;
  const context = canvas.getContext('2d');
  context.drawImage(dev.source, 0, 0);
  // The window, cut a little wider than the screen (under the bezel, which covers that
  // ring): scaled down, the plastic at the window's edge would leave a light line on the
  // screen's edge.
  const spec = dev.layout;
  if (!spec?.screen) return;
  const [w, h] = spec.size;
  const s = spec.screen;
  const grow = Math.min(w, h) * .006;   // art pixels: the lip and its blur, well inside the bezel
  context.globalCompositeOperation = 'destination-out';
  context.beginPath();
  context.roundRect(s.x * w - grow, s.y * h - grow, s.w * w + grow * 2, s.h * h + grow * 2, s.r * Math.min(w, h) + grow);
  context.fill();
  context.globalCompositeOperation = 'source-over';
}

function make(tag, className) {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}
