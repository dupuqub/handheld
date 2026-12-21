// splash.js: the boot screen. On every start the POKETO logo fades in and out on the
// console's screen (3 s) while the cartridge loads behind it. The screen goes black at
// once; the fade starts only when `ready` resolves (the page's curtain is open) and the logo
// image is decoded, so a busy phone can't swallow it. The logo is the same as on the
// plastic: the wordmark (lightened for the black screen) and the four stock-colour dots.

const DURATION = 3000;

// onLogo: called as the logo starts to show (the boot chime plays with it).
export function showSplash(screen, logoSrc, ready = Promise.resolve(), onLogo = () => {}) {
  return new Promise((resolve) => {
    const splash = document.createElement('div');
    splash.className = 'splash';
    const logo = document.createElement('div');
    logo.className = 'splash-logo';
    const wordmark = document.createElement('img');
    wordmark.className = 'wordmark';
    wordmark.alt = 'POKETO';
    wordmark.src = logoSrc;
    const dots = document.createElement('span');
    dots.className = 'brand-buttons';
    dots.setAttribute('aria-hidden', 'true');
    for (const action of 'cbda') {
      const dot = document.createElement('span');
      dot.className = action;
      dots.append(dot);
    }
    logo.append(wordmark, dots);
    splash.append(logo);
    screen.append(splash);

    let done = false;
    function finish() {
      if (done) return;
      done = true;
      splash.remove();
      resolve();
    }
    // A short breath after painting, so the first frames of the fade are not dropped.
    const settle = () => new Promise((next) => setTimeout(next, 150));
    Promise.all([ready, wordmark.decode().catch(() => {})])
      .then(settle)
      .then(() => {
        // A plain opacity fade (.fading in console.css), kept even when the phone asks for
        // reduced motion (developer mode often switches animations off): nothing moves.
        logo.addEventListener('animationend', finish);
        logo.classList.add('fading');
        onLogo();
        setTimeout(finish, DURATION + 2000);   // never let the boot screen stay up
      });
  });
}
