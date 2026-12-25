// power.js: Turn off, from the Poketo page of the SYSTEM menu. The black curtain fades
// back in over everything; then the app window closes where the browser lets a page do
// that (an installed app on a computer). Where it can't (a browser tab, the phone), the
// console stays off, black, and any key, tap or gamepad button turns it on again: a fresh
// start, boot screen and chime included.

const FADE = 1200;  // ms, matches .curtain.off's transition in console.css

const curtain = document.getElementById('curtain');

export function turnOff() {
  curtain.classList.remove('shut', 'open');
  curtain.classList.add('off');
  setTimeout(() => {
    window.close();
    // Still here a moment later: the window could not close.
    setTimeout(waitForPower, 300);
  }, FADE);
}

function waitForPower() {
  const on = () => location.reload();
  window.focus();   // the game's page may have the keyboard (it was clicked): the key must come here
  addEventListener('keydown', on, { once: true });
  curtain.addEventListener('pointerdown', on, { once: true });
  // A gamepad turns it on with a new press: the button that chose Turn off is still held.
  let held = true;
  (function poll() {
    const pads = Array.from(navigator.getGamepads?.() || []).filter(Boolean);
    const any = pads.some((pad) => pad.buttons.some((b) => b.pressed));
    if (!any) held = false;
    else if (!held) return on();
    requestAnimationFrame(poll);
  })();
}
