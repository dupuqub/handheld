// custom.js: the player's colours and analog style, and the mode that edits them.
// Hold a finger on the plastic for a moment to open it, in a game or in the menu (the
// console starts in the menu). There is no text yet (text
// comes later as overlays): the screen shows swatches, the two analog caps and two
// icons (reset, done). Tap a part of the device to choose what to paint.

import { tint } from './art.js';
import { buzz } from './input.js';

const STORAGE_KEY = 'handheld-settings-v1';
const HOLD_MS = 650;
const STYLES = ['joystick', 'pad'];
export const DEFAULTS = {
  analog: 'joystick',
  colors: {
    plastic: '#F0E4CC',
    a: '#0A8C70', b: '#E8533D', c: '#F2AE30', d: '#2F5FA6',
    select: '#4A4743', start: '#4A4743',
    l: '#4A4743', r: '#4A4743',
    joystick: '#4A4743', pad: '#CFCBC3',
  },
};
const PALETTE = [
  '#F0E4CC', '#F4F3EE', '#CFCBC3', '#8E8A84', '#4A4743', '#1E1D1C',
  '#E8533D', '#F07B2C', '#F2AE30', '#8DBF45', '#0A8C70', '#3AA9C9',
  '#2F5FA6', '#26346B', '#6B4FA0', '#D9629A', '#E9B8A6', '#9BC7B0',
];
const isColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

// Saved settings are checked on load: anything unknown or malformed falls back to the default.
export function loadSettings() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { saved = null; }
  const savedColors = saved && typeof saved.colors === 'object' && saved.colors ? saved.colors : {};
  // Upgrade stock palettes only when all four buttons still match.
  const previous = {
    1: ['#E8533D', '#F2AE30', '#0A8C70', '#2F5FA6'],
    2: ['#2F5FA6', '#E8533D', '#F2AE30', '#0A8C70'],
  }[saved?.paletteVersion ?? 1];
  if (previous && [...'abcd'].every((key, i) => savedColors[key] === previous[i])) {
    for (const key of 'abcd') delete savedColors[key];
  }
  const colors = {};
  for (const [part, fallback] of Object.entries(DEFAULTS.colors)) {
    colors[part] = isColor(savedColors[part]) ? savedColors[part].toUpperCase() : fallback;
  }
  return { analog: STYLES.includes(saved?.analog) ? saved.analog : DEFAULTS.analog, colors };
}

export function saveSettings(settings) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings, paletteVersion: 3 })); } catch { /* full or blocked: keep playing */ }
}

export function createCustomizer({ dev, settings, analogCaps, onOpen, onClose, onChange }) {
  let open = false;
  let chosen = 'plastic';   // what gets painted: plastic, a b c d select start l r, or analog

  // The panel lives on the screen, over the cartridge.
  const panel = make('div', 'panel');
  panel.hidden = true;

  const swatches = make('div', 'swatches');
  for (const color of PALETTE) {
    const swatch = make('button', 'swatch');
    swatch.style.background = color;
    swatch.dataset.color = color;
    swatch.setAttribute('aria-label', color);
    swatches.append(swatch);
  }
  const custom = make('label', 'swatch custom');
  const picker = make('input');
  picker.type = 'color';
  picker.setAttribute('aria-label', 'any colour');
  custom.append(picker);
  swatches.append(custom);

  const styles = make('div', 'styles');
  const thumbs = {};
  for (const style of STYLES) {
    const button = make('button', 'style');
    button.dataset.style = style;
    button.setAttribute('aria-label', style);
    const thumb = make('canvas');
    thumb.width = thumb.height = 100;
    button.append(thumb);
    styles.append(button);
    thumbs[style] = { button, thumb };
  }

  const tools = make('div', 'tools');
  const reset = icon('reset', 'M4 12a8 8 0 1 0 2.4-5.7M4 4.5v4.7h4.7');
  const done = icon('done', 'M5 12.5l4.5 4.5L19 7.5');
  tools.append(reset, done);
  panel.append(swatches, styles, tools);
  dev.screen.append(panel);

  swatches.addEventListener('click', (e) => {
    const color = e.target.closest('[data-color]')?.dataset.color;
    if (color) paint(color);
  });
  picker.addEventListener('input', () => paint(picker.value.toUpperCase()));
  styles.addEventListener('click', (e) => {
    const style = e.target.closest('[data-style]')?.dataset.style;
    if (!style) return;
    settings.analog = style;
    onChange('analog');
    choose('analog');
  });
  reset.addEventListener('click', () => {
    settings.analog = DEFAULTS.analog;
    Object.assign(settings.colors, DEFAULTS.colors);
    onChange('all');
    refresh();
  });
  done.addEventListener('click', close);

  // Hold on the plastic itself (not on a control or the screen) to open.
  let holdTimer = null;
  let holdStart = null;
  dev.device.addEventListener('pointerdown', (e) => {
    if (open) {
      // While open, tapping a part of the device chooses what to paint.
      const control = e.target.closest('.control');
      if (control) choose(control.dataset.control);
      else if (e.target === dev.device) choose('plastic');
      return;
    }
    if (e.target !== dev.device) return;
    holdStart = { x: e.clientX, y: e.clientY };
    holdTimer = setTimeout(openPanel, HOLD_MS);
  });
  dev.device.addEventListener('pointermove', (e) => {
    if (holdTimer && Math.hypot(e.clientX - holdStart.x, e.clientY - holdStart.y) > 12) cancelHold();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) dev.device.addEventListener(type, cancelHold);
  function cancelHold() {
    clearTimeout(holdTimer);
    holdTimer = null;
  }

  function openPanel() {
    holdTimer = null;
    open = true;
    panel.hidden = false;
    dev.device.classList.add('customizing');
    buzz(1.5);   // a little longer than a button press
    choose('plastic');
    onOpen();
  }

  function close() {
    open = false;
    panel.hidden = true;
    dev.device.classList.remove('customizing');
    onClose();
  }

  const colorKey = (part) => (part === 'analog' ? settings.analog : part);

  function choose(part) {
    chosen = part;
    dev.plastic.classList.toggle('selected', part === 'plastic');
    for (const [name, control] of Object.entries(dev.controls)) control.el.classList.toggle('selected', name === part);
    refresh();
  }

  function paint(color) {
    settings.colors[colorKey(chosen)] = color;
    onChange(colorKey(chosen));
    refresh();
  }

  function refresh() {
    const current = settings.colors[colorKey(chosen)];
    for (const swatch of swatches.querySelectorAll('[data-color]')) {
      swatch.classList.toggle('on', swatch.dataset.color === current);
    }
    picker.value = current.toLowerCase();
    for (const style of STYLES) {
      thumbs[style].button.classList.toggle('on', style === settings.analog);
      if (analogCaps) tint(thumbs[style].thumb, analogCaps[style], settings.colors[style]);
    }
  }

  return { get isOpen() { return open; } };
}

function icon(label, path) {
  const button = make('button', 'tool');
  button.setAttribute('aria-label', label);
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  return button;
}

function make(tag, className) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
}
