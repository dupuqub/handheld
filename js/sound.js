// sound.js: the console's sounds, made with Web Audio (no sound files).
// Chosen by the user in mocks/sons.html (2026-12-21):
// - boot: "Gota, 4 ecos", one drop and three echoes of it, each quieter: one per button colour;
// - a button pressed: "Glorp", a short round "blup" falling in pitch;
// - the system menu's choice moving (hover, up / down): "Bip", a tiny 8-bit beep.
// Browsers start audio only after a tap, except for an installed app (Chrome on Android
// lets a home-screen app play at once): when the browser refuses, there is no sound.

let ctx = null;

// The audio context, running; null when the browser doesn't let it start yet.
async function audio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 200))]);
    return ctx.state === 'running' ? ctx : null;
  } catch {
    return null;
  }
}

// Short sounds play at once when audio runs; the first one after a tap may wait for the
// browser to start it, and is dropped if it refuses.
function play(sound) {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'running') sound(ctx);
    else ctx.resume().then(() => { if (ctx.state === 'running') sound(ctx); }).catch(() => {});
  } catch { /* no audio */ }
}

// One note: a wave with a quick attack and an exponential fall, sliding in pitch.
function drop(c, { f, to, at = 0, dur, vol, type = 'sine' }) {
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// The boot chime: the same drop four times, 0.18 s apart, each quieter than the last.
export async function bootChime() {
  const c = await audio();
  if (!c) return;
  [0.22, 0.12, 0.06, 0.03].forEach((vol, i) =>
    drop(c, { f: 600, to: 1500, at: i * 0.18, dur: 0.14, vol }));
}

export function glorp() {
  play((c) => drop(c, { f: 420, to: 160, dur: 0.06, vol: 0.28 }));
}

export function bip() {
  play((c) => drop(c, { f: 1200, dur: 0.035, vol: 0.04, type: 'square' }));
}
