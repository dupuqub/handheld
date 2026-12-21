// sound.js: the console's sounds, made with Web Audio (no sound files).
// Chosen by the user in mocks/sons.html (2026-12-21):
// - boot: "4 gotas", four drops rising in pitch, one per button colour.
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

// One note: a sine with a quick attack and an exponential fall, sliding up in pitch.
function drop(c, { f, to, at, dur, vol }) {
  const t = c.currentTime + at;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.frequency.setValueAtTime(f, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// The boot chime: C, E, G, C, each drop sliding up, the last one longer.
export async function bootChime() {
  const c = await audio();
  if (!c) return;
  [[523, 1300], [659, 1640], [784, 1950], [1046, 2600]].forEach(([f, to], i) =>
    drop(c, { f, to, at: i * 0.16, dur: i === 3 ? 0.3 : 0.14, vol: 0.16 }));
}
