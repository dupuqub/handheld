// curtain.js: a black curtain over the whole page. It is in index.html, so the phone
// shows black from the first moment instead of the device painting itself piece by piece.
// It opens once, at boot, with a slow, even fade when what it waits for is ready (both
// models' art, the device painted, the fonts and logo), and never before it has been black
// for a moment: on a fast phone everything is ready at once, and a fade that starts at once
// is barely seen (the user, 2026-12-21). Turning the phone has no curtain.

const FADE = 1200;  // ms, matches .curtain.open's transition in console.css
const HOLD = 500;   // ms of black at least, from the page's start

const curtain = document.getElementById('curtain');

// Resolves when the fade has ended.
export function openCurtain(ready = Promise.resolve()) {
  const wait = (ms) => new Promise((next) => setTimeout(next, Math.max(0, ms)));
  // Two frames after ready, so the fade starts on a page already drawn.
  const painted = () => new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
  return Promise.resolve(ready).catch(() => {}).then(painted)
    .then(() => wait(HOLD - performance.now()))
    .then(() => new Promise((done) => {
      curtain.classList.remove('shut');
      curtain.classList.add('open');
      setTimeout(done, FADE);
    }));
}
