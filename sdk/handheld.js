// handheld.js: include this in a cartridge (games/<id>/index.html) to read the
// console's input. Plain script, no build step:
//
//   <script src="../../sdk/handheld.js"></script>
//   Handheld.on('press', (button) => ...)      a b c d l r select start up down left right
//   Handheld.on('release', (button) => ...)
//   Handheld.on('analog', (x, y) => ...)       x and y in -1..1, right and down positive;
//                                              length at most 1, dead zone already applied,
//                                              the same on touch, keyboard and gamepad
//   Handheld.on('pause' | 'resume', () => ...) the console opened or closed its own panel (a
//                                              pause said before the game listened, while it was
//                                              still loading, reaches it as soon as it does)
//   Handheld.on('theme', (colors) => ...)      current colours of the plastic and buttons
//   Handheld.on('aim', (x, y, click, right) => ...)  the gamepad's right stick (x, y as the analog)
//                                              and two mouse buttons: click = L2 or L3 (left),
//                                              right = R2 or R3: for a pointer of the game's own (Dev Mode)
//   Handheld.state                             everything that is held right now
//   Handheld.on('language', (code) => ...)     the player switched the console's language
//   Handheld.language                          current language code ('pt', 'en', ...)
//
//   Handheld.exit()                            leave the game: the console goes back to its Library
//                                              (the player can always leave by holding PAUSE + SYSTEM)
//   Handheld.takeSystemButtons(true | false)   the game gets PAUSE and SYSTEM as plain buttons
//                                              ('select', 'start') instead of the console pausing
//                                              or opening its menu. Holding both still leaves the
//                                              game. Reset when another cartridge loads.
//   Handheld.hints([{ button: 'a', text: 'Paint' }, { buttons: ['l', 'r'], text: '...' }, { text: '...' }])
//                                              a bar of hints at the bottom of the screen, drawn by
//                                              the console with the real buttons (colour, profile);
//                                              Handheld.hints([]) hides it
//                                              { ..., on: true } marks one as chosen; a tap or click
//                                              on a hint comes back as Handheld.on('hint', (button) => ...)
//   Handheld.badges([{ button: 'c', at: { x, y }, size }, ...])
//                                              single button pictures, each centred at x, y (% of the
//                                              screen's short side, from top left; no at: the top
//                                              right corner; size: its width, same unit, default 8);
//                                              Handheld.badges([]) hides them
//   Handheld.art('l')                          the picture of the button that does 'l' now (PNG data
//                                              URL, or null before the console sent them): the user's
//                                              colour, the gamepad profile's face or the keyboard's key,
//                                              the model. Put it in your own page, under your own UI.
//   Handheld.on('art', (images) => ...)        they changed (colour, profile, keys, the phone turned):
//                                              draw them again; images: { a, b, c, d, l, r, select, start }
//   Handheld.offerDevMode(on)                  the game has a Dev Mode: the console's SYSTEM menu
//                                              shows "Dev Mode" (or "Play Mode" while on is true)
//   Handheld.on('dev', (on) => ...)            the player picked it in the SYSTEM menu
//
// Texts: give one dictionary per language (same keys in each; the first is the fallback)
// and get a t(key, values) that always follows the console's language:
//   const t = Handheld.texts({ pt: { start: 'Começar {n}' }, en: { start: 'Start {n}' } });
//   t('start', { n: 1 })
// Or keep them as files next to the game, i18n/<code>.json (tools/i18n_check.py checks
// them), and load them:  const t = await Handheld.loadTexts(['pt', 'en']);
(function () {
  // Face positions 1–4 are physical. The first callback argument remains the logical action.
  const positions = { 1: false, 2: false, 3: false, 4: false };
  const listeners = {};
  const state = {
    a: false, b: false, c: false, d: false, l: false, r: false, select: false, start: false,
    up: false, down: false, left: false, right: false, x: 0, y: 0,
    aimX: 0, aimY: 0, aimClick: false, aimRight: false,
  };

  function emit(type, ...args) {
    (listeners[type] || []).forEach((listener) => listener(...args));
  }

  let art = {};   // the buttons' pictures (Handheld.art)
  let paused = false;
  let pointerHidden = false;
  window.addEventListener('mousemove', (e) => {
    if (pointerHidden && (e.movementX || e.movementY)) window.parent.postMessage({ type: 'pointer-moved' }, '*');
  });

  window.addEventListener('message', (e) => {
    if (e.source !== window.parent) return;   // only the console talks to us
    const message = e.data || {};
    if (message.type === 'pointer') {
      // The console hides the mouse while a keyboard or gamepad is in use.
      pointerHidden = Boolean(message.hidden);
      document.documentElement.style.cursor = pointerHidden ? 'none' : '';
      return;
    }
    if (message.type === 'press' || message.type === 'release') {
      if (!(message.button in state)) return;
      state[message.button] = message.type === 'press';
      const position = message.position ?? ({ a: 1, b: 2, c: 3, d: 4 })[message.button];
      if (Object.hasOwn(positions, position)) positions[position] = state[message.button];
      emit(message.type, message.button, position);
    } else if (message.type === 'analog') {
      state.x = Number(message.x) || 0;
      state.y = Number(message.y) || 0;
      emit('analog', state.x, state.y);
    } else if (message.type === 'aim') {
      state.aimX = Number(message.x) || 0;
      state.aimY = Number(message.y) || 0;
      state.aimClick = Boolean(message.click);
      state.aimRight = Boolean(message.right);
      emit('aim', state.aimX, state.aimY, state.aimClick, state.aimRight);
    } else if (message.type === 'theme') {
      emit('theme', message.colors || {});
    } else if (message.type === 'pause' || message.type === 'resume') {
      paused = message.type === 'pause';
      emit(message.type);
    } else if (message.type === 'hint') {
      emit('hint', message.button);
    } else if (message.type === 'art' && message.images && typeof message.images === 'object') {
      art = message.images;
      emit('art', art);
    } else if (message.type === 'dev') {
      emit('dev', Boolean(message.on));
    } else if (message.type === 'language' && typeof message.language === 'string') {
      if (message.language === Handheld.language) return;
      Handheld.language = message.language;
      document.documentElement.lang = message.language;
      emit('language', message.language);
    }
  });

  // The console owns all input: keys typed while the cartridge has focus go to it.
  for (const type of ['keydown', 'keyup']) {
    window.addEventListener(type, (e) => {
      if (e.repeat) return;
      window.parent.postMessage({ type: 'key', key: e.key, code: e.code, location: e.location, down: type === 'keydown' }, '*');
    });
  }

  // Until the console says otherwise, guess from the browser (the console sends its
  // language as soon as the cartridge is ready).
  const browserLanguage = String(navigator.language || '').slice(0, 2).toLowerCase();

  function texts(dictionaries) {
    const fallback = dictionaries[Object.keys(dictionaries)[0]] || {};
    return function t(key, values) {
      const own = dictionaries[window.Handheld.language] || {};
      const text = String(own[key] ?? fallback[key] ?? key);
      return text.replace(/\{(\w+)\}/g, (match, name) => (values && name in values ? String(values[name]) : match));
    };
  }

  async function loadTexts(languages, base) {
    const dictionaries = {};
    await Promise.all(languages.map(async (code) => {
      const response = await fetch((base || 'i18n/') + code + '.json');
      if (response.ok) dictionaries[code] = await response.json();
    }));
    return texts(dictionaries);
  }

  window.Handheld = {
    state,
    positions,
    takeSystemButtons(on = true) {
      window.parent.postMessage({ type: 'system-buttons', take: Boolean(on) }, '*');
    },
    exit() {
      window.parent.postMessage({ type: 'exit' }, '*');
    },
    hints(items = []) {
      window.parent.postMessage({ type: 'hints', items: Array.isArray(items) ? items : [] }, '*');
    },
    badges(items = []) {
      window.parent.postMessage({ type: 'badges', items: Array.isArray(items) ? items : [] }, '*');
    },
    art(button) {
      return typeof art[button] === 'string' ? art[button] : null;
    },
    offerDevMode(on = false) {
      window.parent.postMessage({ type: 'dev-mode', on: Boolean(on) }, '*');
    },
    language: browserLanguage,
    texts,
    loadTexts,
    on(type, listener) {
      (listeners[type] = listeners[type] || []).push(listener);
      if (type === 'pause' && paused) listener();
    },
  };
  window.parent.postMessage({ type: 'ready' }, '*');
})();
