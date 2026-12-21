// curtain.js: a black curtain over the whole page. It is in index.html, so the phone
// shows black from the first moment instead of the device painting itself piece by piece.
// It opens with a slow, even fade once what it waits for is ready (at boot, the device
// painted and the fonts and logo loaded; when the phone turns, the other model painted),
// and never before it has been black for a moment: on a fast phone everything is ready
// at once, and a fade that starts at once is barely seen (the user, 2026-12-21).
// Closing is instant (the turn itself is already a jump).

const FADE = 1200;  // ms, matches .curtain.open's transition in console.css
const HOLD = { boot: 500, turn: 300 };   // ms of black at least, counted from shutting

const curtain = document.getElementById('curtain');
let shutAt = performance.now();   // index.html starts it shut
let waiting = 0;    // only the latest close may open it (the phone can turn twice quickly)

export function closeCurtain() {
  waiting++;
  shutAt = performance.now();
  curtain.classList.add('shut');
  curtain.classList.remove('open');
}

// kind: 'boot' or 'turn'. Resolves when the fade has ended.
export function openCurtain(ready = Promise.resolve(), kind = 'boot') {
  const ticket = ++waiting;
  const wait = (ms) => new Promise((next) => setTimeout(next, Math.max(0, ms)));
  // Two frames after ready, so the fade starts on a page already drawn.
  const painted = () => new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
  return Promise.resolve(ready).catch(() => {}).then(painted)
    .then(() => wait(shutAt + HOLD[kind] - performance.now()))
    .then(() => new Promise((done) => {
      if (ticket !== waiting) return done();
      curtain.classList.remove('shut');
      curtain.classList.add('open');
      setTimeout(done, FADE);
    }));
}
