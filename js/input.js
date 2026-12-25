// input.js: turns touches, mouse and keyboard into console input.
// Buttons: a b c d (face), l r (the triangle buttons in the corners), select, start.
// Analog: x and y in -1..1 (right and down are positive), plus the four directions
// it points to (up down left right), so a game that wants a D-pad gets one.
// Touch comes first: every finger is followed on its own, a finger can roll from
// one button onto the next, and the analog keeps following its finger even after
// it leaves the stick.
// Every source (touch, keyboard, gamepad stick and D-pad) goes through the same shaping
// (shapeAnalog), so a game gets the same values whatever the player holds.

import { glorp } from './sound.js';

// Standard Gamepad API indices 0–3 are south, east, west, north (1, 2, 4, 3).
export const GAMEPAD_FACE = ['a', 'b', 'd', 'c'];
export const positions = { a: 1, b: 2, c: 3, d: 4 };

// The Switch swaps two wires. The same swap maps an action back to its cap.
export function wire(profile, key) {
  if (profile === 'Switch' && (key === 'a' || key === 'b')) return key === 'a' ? 'b' : 'a';
  return key;
}

const BUTTONS = ['a', 'b', 'c', 'd', 'l', 'r', 'select', 'start'];
const DIRECTION_ON = 0.5;    // tilt that presses a direction...
const DIRECTION_OFF = 0.35;  // ...and the tilt that lets go of it: the gap stops flicker at the edge
const CAP_TRAVEL = 18;       // how far the cap moves at full tilt, in % of its own size
const ANALOG_DEAD = 0.2;     // round dead zone in the middle: a resting thumb or a worn stick gives 0
const ANALOG_FULL = 0.95;    // full tilt from here on (many sticks never quite reach 1)
const ANALOG_STEP = 100;     // values come in steps of 0.01

// The one place that turns a raw tilt into what the game gets: a round dead zone, the
// range after it stretched back to 0..1 (no jump at its edge), the length capped at 1
// (so a diagonal is never faster than a straight line), and rounded to steps of 0.01.
export function shapeAnalog(x, y) {
  const length = Math.hypot(x, y);
  if (length <= ANALOG_DEAD) return [0, 0];
  const scale = Math.min(1, (length - ANALOG_DEAD) / (ANALOG_FULL - ANALOG_DEAD)) / length;
  const round = (v) => Math.round(v * scale * ANALOG_STEP) / ANALOG_STEP || 0;
  return [round(x), round(y)];
}

// Vibration strength, 0 to 100 % in steps of 5 (SYSTEM → Settings), saved in
// poketo-vibration-v1. A page can't set how hard the phone shakes, only for how long, so
// the strength is a length: 100 % is 80 ms. The default, 45 %, is 36 ms: Android scales
// touch vibration by the phone's own setting, and on a low one 8 ms could not be felt.
const VIBRATION_KEY = 'poketo-vibration-v1';
const FULL_BUZZ_MS = 80;
let vibration = 45;
try {
  const saved = localStorage.getItem(VIBRATION_KEY);
  if (saved !== null && Number(saved) >= 0 && Number(saved) <= 100) vibration = Math.round(Number(saved) / 5) * 5;
} catch { /* no storage: the default */ }
export const getVibration = () => vibration;
export function setVibration(percent) {
  vibration = Math.min(100, Math.max(0, Math.round(percent / 5) * 5));
  try { localStorage.setItem(VIBRATION_KEY, String(vibration)); } catch { /* this session only */ }
}

// A short haptic tick on phones that have one, as long as the strength says (times
// `scale`). Browsers refuse it (and log an error) until the page has had its first
// finished tap, so only ask after that.
export function buzz(scale = 1) {
  const ms = Math.round(FULL_BUZZ_MS * vibration / 100 * scale);
  if (ms && navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms);
}

export function createInput(dev, system, emit) {
  const state = { x: 0, y: 0 };
  for (const name of [...BUTTONS, 'up', 'down', 'left', 'right']) state[name] = false;
  const holders = Object.fromEntries(BUTTONS.map((button) => [button, new Set()]));   // fingers and keys on each button
  const fingers = new Map();   // pointerId -> the button under that finger (null when on none)
  const moveKeys = new Set();
  const pressedKeys = new Map();   // key on the keyboard (its place) -> the action it is holding
  const padButtons = new Map();
  const bindings = new Map();
  let padX = 0;
  let padY = 0;
  let padShaped = '0,0';
  // The right stick: a pointer a game may offer (Dev Mode does), sent as 'aim' with the
  // same shaping as the left one, with two mouse buttons: L2 or L3 is the left click,
  // R2 or R3 the right one (the user's choice, 2026-12-21: left side left, right side right).
  let aimSent = '0,0,false,false';   // tilt after shaping and both clicks: only a change counts
  const analog = dev.controls.analog;
  let analogFinger = null;
  let analogCenter = { x: 0, y: 0 };
  let analogReach = 1;         // distance from the centre, in px, that counts as full tilt
  let enabled = true;

  function hold(button, holder, on) {
    const set = holders[button];
    if (on) set.add(holder);
    else set.delete(holder);
    const pressed = set.size > 0;
    if (pressed === state[button]) return;
    state[button] = pressed;
    dev.controls[button].el.classList.toggle('pressed', pressed);
    if (pressed) {
      buzz();
      glorp();
    }
    // Release the action bound on press, even if the profile changed meanwhile.
    if (pressed) bindings.set(button, wire(dev.device.dataset.profile, button));
    const action = bindings.get(button);
    if (!pressed) bindings.delete(button);
    emit(pressed ? 'press' : 'release', action, positions[button]);
  }

  function setFinger(id, button) {
    const before = fingers.get(id) ?? null;
    if (before === button) return;
    if (before) hold(before, id, false);
    fingers.set(id, button);
    if (button) hold(button, id, true);
  }

  for (const button of BUTTONS) {
    const hit = dev.controls[button].hit;
    hit.addEventListener('pointerdown', (e) => {
      if (!enabled) return;
      e.preventDefault();
      // Touch keeps sending a finger's events to the first thing it touched;
      // letting go of it lets the finger roll onto a neighbour button.
      // Keep a menu press on its original control until the pointer lifts.
      if (dev.device.classList.contains('in-system')) hit.setPointerCapture(e.pointerId);
      else if (hit.hasPointerCapture(e.pointerId)) hit.releasePointerCapture(e.pointerId);
      setFinger(e.pointerId, button);
    });
    hit.addEventListener('pointerenter', (e) => {
      if (enabled && fingers.has(e.pointerId)) setFinger(e.pointerId, button);
    });
    hit.addEventListener('pointerleave', (e) => {
      if (fingers.get(e.pointerId) === button) setFinger(e.pointerId, null);
    });
  }

  analog.hit.addEventListener('pointerdown', (e) => {
    if (!enabled || analogFinger !== null) return;
    e.preventDefault();
    analogFinger = e.pointerId;
    analog.hit.setPointerCapture(e.pointerId);   // keep following it outside the stick
    const box = analog.el.getBoundingClientRect();
    analogCenter = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    analogReach = box.width / 2;
    analog.el.classList.add('held');
    followAnalog(e);
  });
  analog.hit.addEventListener('pointermove', (e) => {
    if (e.pointerId === analogFinger) followAnalog(e);
  });

  function followAnalog(e) {
    setAnalog((e.clientX - analogCenter.x) / analogReach, (e.clientY - analogCenter.y) / analogReach);
  }

  function releaseAnalog() {
    analogFinger = null;
    analog.el.classList.remove('held');
    updateStick();
  }

  function setAnalog(rawX, rawY) {
    const [x, y] = shapeAnalog(rawX, rawY);
    if (x === state.x && y === state.y) return;
    state.x = x;
    state.y = y;
    analog.cap.style.transform = x || y ? `translate(${x * CAP_TRAVEL}%, ${y * CAP_TRAVEL}%)` : '';
    emit('analog', x, y);
    const tilt = { right: x, left: -x, down: y, up: -y };
    for (const [direction, amount] of Object.entries(tilt)) {
      const on = amount > (state[direction] ? DIRECTION_OFF : DIRECTION_ON);
      if (on === state[direction]) continue;
      state[direction] = on;
      emit(on ? 'press' : 'release', direction);
    }
  }

  function endFinger(e) {
    if (fingers.has(e.pointerId)) {
      setFinger(e.pointerId, null);
      fingers.delete(e.pointerId);
    }
    if (e.pointerId === analogFinger) releaseAnalog();
  }
  addEventListener('pointerup', endFinger);
  addEventListener('pointercancel', endFinger);
  analog.hit.addEventListener('lostpointercapture', endFinger);

  // Keyboard: on desktop, and keys typed inside a cartridge (it forwards them here).
  function updateStick() {
    if (analogFinger !== null) return;
    const x = Number(moveKeys.has('right')) - Number(moveKeys.has('left'));
    const y = Number(moveKeys.has('down')) - Number(moveKeys.has('up'));
    setAnalog(x || padX, y || padY);
  }

  function key(name, down, code, location) {
    if (name === 'Shift') {
      if (code === 'ShiftLeft' || code === 'ShiftRight') name = code;
      else if (location === 1 || location === 2) name = location === 1 ? 'ShiftLeft' : 'ShiftRight';
    }
    name = name.toLowerCase();
    if (!enabled) return false;
    if (down && system.intercept(name, code)) return true;
    // A press and its release are matched by the key's place on the keyboard: its name may
    // change in between (pressed as '1', it is let go as '!' if Shift went down meanwhile).
    const place = code || name;
    const action = down ? system.actionFor(name, code) : pressedKeys.get(place);
    if (!action) return false;
    if (down) pressedKeys.set(place, action);
    else pressedKeys.delete(place);
    if (BUTTONS.includes(action)) hold(action, `key:${place}`, down);
    else {
      if (down) moveKeys.add(action);
      else moveKeys.delete(action);
      updateStick();
    }
    return true;
  }

  // Using the keyboard or a gamepad hides the mouse pointer and its hover effects; moving
  // the mouse brings them back. The cartridge hears about it too (it has its own page).
  let pointerHidden = false;
  function hidePointer(hidden) {
    if (hidden === pointerHidden) return;
    pointerHidden = hidden;
    document.documentElement.classList.toggle('no-mouse', hidden);
    dispatchEvent(new CustomEvent('poketo-pointer', { detail: hidden }));
  }
  addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) hidePointer(false); });
  addEventListener('poketo-pointer-moved', () => hidePointer(false));

  function pollGamepad() {
    requestAnimationFrame(pollGamepad);
    if (!enabled || document.hidden || !document.hasFocus()) return;
    const pad = Array.from(navigator.getGamepads()).find(p => p?.mapping === 'standard');
    const pressed = i => Boolean(pad?.buttons[i]?.pressed);
    const mapping = [...GAMEPAD_FACE, 'l', 'r', null, null, 'select', 'start'];
    // Keep each binding until release, even if the player changes profile.
    mapping.forEach((button, i) => {
      if (!button || pressed(i) === padButtons.has(i)) return;
      if (pressed(i)) {
        hidePointer(true);
        padButtons.set(i, button);
        hold(button, 'pad:' + i, true);
      } else {
        hold(padButtons.get(i), 'pad:' + i, false);
        padButtons.delete(i);
      }
    });
    // Raw values: the dead zone is shapeAnalog's, the same as for touch and keys.
    const axis = i => pad?.axes[i] || 0;
    const x = Number(pressed(15)) - Number(pressed(14)) || axis(0);
    const y = Number(pressed(13)) - Number(pressed(12)) || axis(1);
    const [aimX, aimY] = shapeAnalog(axis(2), axis(3));
    const click = pressed(6) || pressed(10);   // L2, L3
    const right = pressed(7) || pressed(11);   // R2, R3
    const aim = `${aimX},${aimY},${click},${right}`;
    if (aim !== aimSent) {
      aimSent = aim;
      emit('aim', { x: aimX, y: aimY, click, right });
    }
    const shaped = shapeAnalog(x, y);
    if (String(shaped) !== padShaped) {
      if (shaped[0] || shaped[1]) hidePointer(true);
      padShaped = String(shaped);
      padX = x;
      padY = y;
      updateStick();
    }
  }
  if (navigator.getGamepads) requestAnimationFrame(pollGamepad);

  addEventListener('keydown', (e) => {
    if (!e.repeat && key(e.key, true, e.code, e.location)) {
      e.preventDefault();
      hidePointer(true);
    }
  });
  addEventListener('keyup', (e) => {
    if (key(e.key, false, e.code, e.location)) e.preventDefault();
  });

  // Let go of everything when the page loses focus, so nothing stays stuck down.
  // Focus moving into the cartridge is not that: its keys still come here.
  function releaseAll() {
    for (const id of [...fingers.keys()]) endFinger({ pointerId: id });
    for (const button of BUTTONS) for (const holder of [...holders[button]]) hold(button, holder, false);
    pressedKeys.clear();
    padButtons.clear();
    padX = padY = 0;
    padShaped = '0,0';
    if (aimSent !== '0,0,false,false') {
      aimSent = '0,0,false,false';
      emit('aim', { x: 0, y: 0, click: false, right: false });
    }
    moveKeys.clear();
    if (analogFinger !== null) releaseAnalog();
    else setAnalog(0, 0);
  }
  addEventListener('blur', () => {
    if (document.activeElement?.tagName !== 'IFRAME') releaseAll();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) releaseAll();
  });

  return {
    state,
    key,
    setEnabled(on) {
      enabled = on;
      if (!on) releaseAll();
    },
  };
}
