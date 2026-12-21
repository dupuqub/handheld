// curtain.js: a black curtain over the whole page. It is in index.html, so the phone
// shows black from the first moment instead of the device painting itself piece by piece.
// It opens with a fade once what it waits for is ready: at boot, the device painted
// and the fonts and logo loaded; when the phone turns, the other model painted.
// Closing is instant (the turn itself is already a jump).

const FADE = 700;   // ms, matches .curtain's transition in console.css

const curtain = document.getElementById('curtain');
let waiting = 0;    // only the latest close may open it (the phone can turn twice quickly)

export function closeCurtain() {
  waiting++;
  curtain.classList.add('shut');
  curtain.classList.remove('open');
}

// Resolves when the fade has ended.
export function openCurtain(ready = Promise.resolve()) {
  const ticket = ++waiting;
  // Two frames after ready, so the fade starts on a page already drawn.
  const painted = () => new Promise((next) => requestAnimationFrame(() => requestAnimationFrame(next)));
  return Promise.resolve(ready).catch(() => {}).then(painted).then(() => new Promise((done) => {
    if (ticket !== waiting) return done();
    curtain.classList.remove('shut');
    curtain.classList.add('open');
    setTimeout(done, FADE);
  }));
}
