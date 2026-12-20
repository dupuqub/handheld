// splash.js: the boot screen. On every start the POKETO logo fades in and out on the
// console's screen (3 s, see .splash in console.css) while the cartridge loads behind it.
// The logo is the same as on the plastic: the wordmark (lightened for the black screen)
// and the four dots, which keep the stock colours.

const DURATION = 3000;

export function showSplash(screen, logoSrc) {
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
    logo.addEventListener('animationend', finish);
    setTimeout(finish, DURATION + 300);   // also ends it when animations are off
  });
}
