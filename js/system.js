import { GAMEPAD_FACE, positions, wire, buzz, getVibration, setVibration } from './input.js';
import { t, nextLanguage, language } from './i18n.js';
import { bip } from './sound.js';
import { renderKey } from './keyart.js';

const defaults = {
  up: 'w', down: 's', left: 'a', right: 'd',
  a: 'k', b: 'l', c: 'i', d: 'j', l: 'shiftleft', r: 'shiftright', select: ' ', start: 'enter',
};
const keyLabel = (key) => ({ ' ': t('space'), shiftleft: t('shiftLeft'), shiftright: t('shiftRight') })[key] ?? key.toUpperCase();
// The key in a picture for the games (Handheld.art), shown small: long names become their
// symbol, and Shift needs no side (the L or R cap already says it).
const KEY_SYMBOLS = {
  shift: '⇧', shiftleft: '⇧', shiftright: '⇧', ' ': '␣', enter: '↵', tab: '⇥', backspace: '⌫',
  capslock: '⇪', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→',
  control: 'Ctrl', alt: 'Alt', meta: '⌘',
};
const artKey = (key) => KEY_SYMBOLS[key] ?? keyLabel(key);
const keyName = (action) => ({ select: 'PAUSE', start: 'SYSTEM', up: t('up'), down: t('down'), left: t('left'), right: t('right') })[action] ?? action.toUpperCase();
// Symbols in Gamepad API order. Artwork never determines the input position.
const profiles = {
  POKETO: ['A', 'B', 'D', 'C'],
  Xbox: ['A', 'B', 'X', 'Y'],
  PlayStation: ['×', '○', '□', '△'],
  Switch: ['B', 'A', 'Y', 'X'],
  Keyboard: [],
};
// Centres in gamepads.png, in the same physical order as the Gamepad API.
const artwork = {
  Xbox: [[365, 544], [548, 356], [182, 356], [365, 173]],
  PlayStation: [[1082, 546], [1268, 357], [900, 357], [1083, 171]],
  Switch: [[1806, 546], [1990, 356], [1620, 356], [1805, 171]],
};
const storage = 'poketo-controls-v1';

export function createSystem(dev, cartridge, games = [], { exit, turnOff } = {}) {
  // The library: games/list.json plus each cartridge's games/<id>/info.json (title, colour,
  // glyph, genre and synopsis per language, last update date and build id).
  // A card whose info.json didn't load (offline, mid-deploy) is fetched again the next time
  // the Library opens, instead of staying bare for the rest of the session.
  let library = null;
  let libraryIndex = 0;
  let enterFrom = 0;
  let devMode = null;   // null: the game has no Dev Mode; else whether it is on (the game says)   // the side the next game page's cartridge slides in from: -1 left, 1 right
  let libraryComplete = false;
  function loadLibrary() {
    return Promise.all(games.map((game, i) => (library?.[i]?.loaded ? library[i] : fetch(game.path + 'info.json', { cache: 'no-cache' })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(response.status))))
      .then((info) => ({ ...info, loaded: true }))
      .catch(() => ({})))))
      .then((infos) => {
        library = games.map((game, i) => ({ title: game.id, color: '#30454d', ...infos[i], ...game }));
        libraryComplete = library.every((game) => game.loaded);
      });
  }
  const own = (value) => (value && typeof value === 'object' ? value[language()] ?? Object.values(value)[0] : value ?? '');

  const panel = document.createElement('section');
  panel.className = 'system-menu';
  panel.hidden = true;
  // A cartridge's button hints, drawn here so they show the real buttons (Handheld.hints):
  // a bar at the bottom of the screen, and single buttons where the game wants them
  // (Handheld.badges). Hidden while the menu is open.
  const hintBar = document.createElement('div');
  hintBar.className = 'cart-hints';
  const hintBadges = document.createElement('div');
  hintBadges.className = 'cart-badges';
  dev.screen.append(panel, hintBar, hintBadges);
  let hints = [];
  let badges = [];
  function renderHints() {
    hintBar.replaceChildren(...hints.map(({ button, buttons, text, on }) => {
      // A tap or click on a hint tells the game (Handheld.on('hint')): touch and mouse
      // can pick what the button would do.
      const item = document.createElement('button');
      item.type = 'button';
      item.classList.toggle('on', Boolean(on));
      const actions = [].concat(buttons ?? button ?? []);
      for (const action of actions) if (dev.controls[action]) item.append(keyArt(action));
      if (text) item.append(String(text));
      item.onclick = () => cartridge.send({ type: 'hint', button: actions[0] ?? null });
      return item;
    }));
    hintBar.hidden = !hints.length;
    hintBadges.replaceChildren(...badges.filter(({ button }) => dev.controls[button]).map(({ button, at, size }) => {
      const badge = document.createElement('div');
      badge.className = 'cart-corner';
      const art = keyArt(button);
      const width = size || 8;   // % of the screen's short side
      art.style.width = `${width}cqmin`;
      badge.append(art);
      // Where the game wants it: the centre, in % of the screen's short side, from the top
      // left; without a place, the top right corner.
      if (at) Object.assign(badge.style, { left: `calc(${at.x}cqmin - ${width / 2}cqmin)`, top: `calc(${at.y}cqmin - ${width / 2}cqmin)`, right: 'auto' });
      return badge;
    }));
    hintBadges.hidden = !hintBadges.childElementCount;
  }
  addEventListener('poketo-caps-painted', () => { renderHints(); renderShortcuts(); sendArt(); });
  // Pictures of the buttons for the cartridge's own page (Handheld.art), sent again whenever
  // they change: colour, model, profile, keys. Only the last round is sent.
  let artRound = 0;
  async function sendArt() {
    const round = ++artRound;
    const images = {};
    for (const action of ['a', 'b', 'c', 'd', 'l', 'r', 'select', 'start']) {
      const name = wire(profile, action);
      const control = dev.controls[name];
      if (!control) continue;
      const index = GAMEPAD_FACE.indexOf(name);
      const face = profile !== 'Keyboard' && index >= 0 ? artwork[profile]?.[index] ?? null : null;
      const keyText = profile === 'Keyboard' ? artKey(keys[action]) : null;
      images[action] = await renderKey({ control, name, orientation: dev.device.dataset.orientation, face, switchDim: profile === 'Switch', keyText });
      if (round !== artRound) return;
    }
    cartridge.send({ type: 'art', images });
  }
  renderHints();
  let keys = { ...defaults };
  // What the remapped keys are called, by their place on the keyboard (KeyboardEvent.code):
  // while L or R (Shift) is held, the browser calls the 1 key '!'.
  let places = {};
  let profile = 'POKETO';
  try {
    const saved = JSON.parse(localStorage.getItem(storage));
    if (Object.hasOwn(profiles, saved?.profile)) profile = saved.profile;
    const values = Object.keys(defaults).map(action => saved?.keys?.[action]);
    if (values.every(validKey) && new Set(values).size === values.length) {
      for (const action of Object.keys(keys)) keys[action] = saved.keys[action];
      // Keys saved before their places were: a number's is known.
      for (const key of values) if (/^[0-9]$/.test(key)) places['Digit' + key] = key;
      for (const [code, key] of Object.entries(saved.places ?? {})) if (validKey(key)) places[code] = key;
    }
  } catch { /* Storage can be unavailable. */ }

  function applyProfile() {
    dev.device.dataset.profile = profile;
    for (const action of [...GAMEPAD_FACE, 'l', 'r', 'select', 'start']) {
      const { el } = dev.controls[action];
      const label = el.querySelector('.control-label');
      delete el.dataset.symbol;
      delete label.dataset.key;
      if (profile !== 'Keyboard') continue;
      const key = keys[action];
      const text = keyLabel(key);
      el.dataset.symbol = text;
      const short = key === 'shiftleft' ? t('shiftLeftShort') : key === 'shiftright' ? t('shiftRightShort') : text;
      label.dataset.key = short;
      const size = GAMEPAD_FACE.includes(action) ? 48 : action === 'l' || action === 'r' ? 22 : 16;
      label.style.setProperty('--key-size', Math.min(size, 80 / short.length) + 'cqw');
    }
    sendArt();
    if (profile === 'Keyboard') {
      for (const action of GAMEPAD_FACE) dev.controls[action].el.classList.remove('profile-art');
      return;
    }
    const side = 218;
    const labels = profiles[profile];
    for (const [i, action] of GAMEPAD_FACE.entries()) {
      const { el } = dev.controls[action];
      const centre = artwork[profile]?.[i];
      el.classList.toggle('profile-art', !!centre);
      if (!centre) {
        el.removeAttribute('data-symbol');
        continue;
      }
      el.dataset.symbol = labels[i];
      const [x, y] = centre;
      el.style.setProperty('--face-x', ((x - side / 2) / (2172 - side)) * 100 + '%');
      el.style.setProperty('--face-y', ((y - side / 2) / (724 - side)) * 100 + '%');
    }
  }
  applyProfile();

  function validKey(key) {
    return typeof key === 'string' && key.length > 0 && key.length < 32 &&
      !['escape', 'dead', 'unidentified'].includes(key);
  }
  function save() {
    applyProfile();
    renderHints();
    try { localStorage.setItem(storage, JSON.stringify({ keys, places, profile })); }
    catch { /* Keep playing with session settings. */ }
  }

  const list = document.createElement('div');
  list.className = 'menu-list';
  const footer = document.createElement('footer');
  panel.append(list, footer);

  // The picture of the button that does `action` now: the device's own layers, with the
  // user's colour and the profile's sprite (menu footer, and the cartridges' hints).
  function keyArt(action) {
    const { el, cap } = dev.controls[wire(profile, action)];
    const badge = el.cloneNode(true);
    badge.classList.remove('control', 'pressed', 'selected');
    badge.classList.add('key-art');
    badge.removeAttribute('data-control');
    badge.removeAttribute('data-symbol');
    for (const property of ['width', 'left', 'top']) badge.style.removeProperty(property);
    badge.querySelector('.hit').remove();
    badge.querySelector('.cap').getContext('2d').drawImage(cap, 0, 0);
    badge.setAttribute('aria-hidden', 'true');
    return badge;
  }
  function shortcut(action, text, run) {
    const { el } = dev.controls[wire(profile, action)];
    const button = document.createElement('button');
    button.type = 'button';
    button.onclick = run;
    const symbol = el.dataset.symbol || action.toUpperCase();
    button.setAttribute('aria-label', symbol + ' · ' + text);
    button.dataset.action = action;
    button.append(keyArt(action), text);
    footer.append(button);
    return button;
  }
  // The colours may change with the menu open (custom.js): its buttons follow.
  function renderShortcuts() {
    for (const button of footer.children) button.querySelector('.key-art').replaceWith(keyArt(button.dataset.action));
  }

  let paused = false;
  let page = 'home';
  let selected = 0;
  let capture = null;
  let rows = [];
  // The cartridge going into the console after Play. Any other page, or closing the menu,
  // calls it off.
  let inserting = null;
  function stopInserting() {
    clearTimeout(inserting);
    inserting = null;
  }
  function show(next, index = 0) {
    stopInserting();
    page = next;
    selected = index;
    capture = null;
    list.replaceChildren();
    list.scrollTop = 0;
    footer.replaceChildren();
    rows = [];
    list.classList.toggle('qr-view', page === 'qr');
    list.classList.toggle('game-view', page === 'game');
    if (page === 'qr') {
      const code = document.createElement('img');
      code.src = 'art/icons/qr.svg';
      code.alt = t('openAt', { url: 'https://dupuqub.github.io/poketo/' });
      list.append(code);
      shortcut('b', t('back'), back);
      return;
    }
    shortcut('a', t('select'), () => rows[selected].click());
    shortcut('b', t('back'), back);
    const title = document.createElement('strong');
    list.append(title);
    function item(label, run) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = run;
      const index = rows.length;
      button.onpointermove = event => {
        if (event.pointerType !== 'mouse' || selected === index) return;
        selected = index;
        highlight(false);
      };
      list.append(button);
      rows.push(button);
      return button;
    }
    // A value from 0 to 100 % in steps of 5: left / right move it a step, a tap or a drag
    // on the bar sets it, A does nothing more.
    function slider(label, get, set) {
      const row = item('', () => {});
      row.classList.add('slider');
      const name = document.createElement('span');
      name.textContent = label;
      const value = document.createElement('span');
      const bar = document.createElement('span');
      bar.className = 'bar';
      const fill = document.createElement('span');
      bar.append(fill);
      row.append(name, value, bar);
      const paint = () => {
        value.textContent = get() + '%';
        fill.style.width = get() + '%';
      };
      row.step = (direction) => {
        const next = Math.min(100, Math.max(0, get() + direction * 5));
        if (next !== get()) set(next);
        paint();
      };
      const fromPointer = (e) => {
        const box = bar.getBoundingClientRect();
        const percent = Math.round(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * 20) * 5;
        if (percent !== get()) set(percent);
        paint();
      };
      row.onpointerdown = (e) => {
        selected = rows.indexOf(row);
        highlight(false);
        row.setPointerCapture(e.pointerId);
        fromPointer(e);
      };
      row.addEventListener('pointermove', (e) => { if (row.hasPointerCapture(e.pointerId)) fromPointer(e); });
      paint();
      return row;
    }
    if (page === 'home') {
      title.textContent = 'Poketo';
      item(t('library'), () => show('library', libraryIndex));
      item(t('settings'), () => show('settings'));
      if (cartridge.path) item(paused ? t('backToPaused') : t('resume'), close);
      // Only for a game that offers it (Handheld.offerDevMode): the game pauses itself while on.
      if (cartridge.path && devMode !== null) item(devMode ? t('leaveDevMode') : t('devMode'), () => {
        cartridge.send({ type: 'dev', on: !devMode });
        close();
      });
      item(t('turnOff'), () => turnOff?.());
    } else if (page === 'library') {
      title.textContent = t('library');
      if (!library) {
        loadLibrary().then(() => { if (page === 'library') show('library', index); });
        item('…', () => {});
      } else {
        if (!libraryComplete) loadLibrary().then(() => { if (page === 'library' && libraryComplete) show('library', selected); });
        library.forEach((game, i) => {
          const row = item(own(game.title), () => { libraryIndex = i; show('game'); });
          row.classList.add('game-row');
          row.style.setProperty('--game', game.color);
          const swatch = document.createElement('span');
          swatch.className = 'swatch';
          const name = document.createElement('span');
          name.textContent = own(game.title);
          const year = document.createElement('span');
          year.className = 'year';
          year.textContent = (game.updated || '').slice(0, 4);
          row.replaceChildren(swatch, name, year);
          if (game.wip && !game.engine) year.replaceChildren(lock());
          // The dot marks the cartridge that is in the console now.
          row.setAttribute('aria-pressed', String(launchPath(game) === cartridge.path));
        });
      }
    } else if (page === 'game') {
      const game = library[libraryIndex];
      title.textContent = t('library');
      const card = document.createElement('div');
      card.className = 'game-card';
      card.style.setProperty('--game', game.color);
      const cart = document.createElement('div');
      cart.className = 'cart';
      if (enterFrom) cart.classList.add(enterFrom > 0 ? 'from-right' : 'from-left');
      enterFrom = 0;
      const label = document.createElement('div');
      label.className = 'label';
      const glyph = document.createElement('span');
      glyph.className = 'glyph';
      glyph.textContent = game.glyph || own(game.title).slice(0, 1);
      const name = document.createElement('span');
      name.textContent = own(game.title);
      label.append(glyph, name);
      cart.append(label);
      const about = document.createElement('div');
      about.className = 'game-info';
      const heading = document.createElement('h3');
      heading.textContent = own(game.title);
      const synopsis = document.createElement('p');
      synopsis.textContent = own(game.synopsis);
      const tags = document.createElement('div');
      tags.className = 'tags';
      const date = game.updated ? new Date(game.updated + 'T12:00').toLocaleDateString(t('@html')) : '';
      for (const text of [game.wip && t('wip'), date && t('updated', { date }), game.build && '#' + game.build, own(game.genre)]) {
        if (!text) continue;
        const tag = document.createElement('span');
        tag.textContent = text;
        if (game.wip && text === t('wip')) tag.className = 'wip';
        tags.append(tag);
      }
      about.append(heading, synopsis, tags);
      card.append(cart, about);
      list.append(card);
      const current = launchPath(game) === cartridge.path;
      // Only Play: B goes back. The button sits in the info block (under the text when lying,
      // at the bottom of the screen when standing; see .game-card in console.css).
      const play = item(current ? t('resume') : t('play'), () => {
        if (current) return close();
        if (inserting) return;   // Play pressed twice
        // The cartridge goes up into the console, then the new game loads.
        cart.classList.add('inserting');
        inserting = setTimeout(() => {
          paused = false;
          dev.device.classList.remove('paused');
          given = false;
          devMode = null;
          hints = [];
          badges = [];
          renderHints();
          cartridge.load(launchPath(game));
          close();
        }, 350);
      });
      play.classList.add('play');
      about.append(play);
      // Not playable yet: the button stays, locked, so the page looks like any other.
      if (game.wip && !game.engine) {
        play.disabled = true;
        play.onclick = null;
        play.replaceChildren(lock(), t('wip'));
        footer.firstElementChild.remove();   // A has nothing to do here
      }
      // L/R and the analog switch cartridge here (handle), with no caps in the footer.
    } else if (page === 'settings') {
      title.textContent = t('settings');
      item(t('gamepad'), () => show('pad'));
      item('QR Code', () => show('qr'));
      // One press switches the language; the item then shows the new language's name.
      item(t('language'), () => {
        nextLanguage();
        applyProfile();   // key labels on the device follow the language too
        show('settings', 2);
      });
      slider(t('vibration'), getVibration, (percent) => {
        setVibration(percent);
        buzz();   // feel the new strength
      });
    } else if (page === 'pad') {
      title.textContent = t('gamepad');
      for (const name of Object.keys(profiles)) {
        item(name === 'POKETO' ? 'Poketo' : name === 'Keyboard' ? t('keyboard') : name, () => {
          profile = name;
          save();
          show('pad', Object.keys(profiles).indexOf(name));
        });
        const option = rows.at(-1);
        option.setAttribute('aria-pressed', String(profile === name));
        if (name === 'Keyboard') {
          const group = document.createElement('div');
          group.className = 'keyboard-row';
          const remap = item(t('remap'), () => show('keys'));
          group.append(option, remap);
          list.append(group);
        }
      }
    } else {
      title.textContent = t('keyboard') + ' · ' + t('remap');
      for (const [action, key] of Object.entries(keys)) {
        const name = keyName(action);
        item(name + ' · ' + keyLabel(key), () => {
          capture = action;
          list.replaceChildren(title);
          footer.replaceChildren();
          shortcut('b', t('cancel'), back);
          title.textContent = name + ' · ' + t('pressKey');

        });
      }
      item(t('restore'), () => {
        keys = { ...defaults };
        places = {};
        save();
        show('keys');
      });
    }
    highlight();
  }

  // A bip when the choice moves to another row (not when a page opens).
  function highlight(scroll = true) {
    const before = rows.find((row) => row.classList.contains('chosen'));
    if (before && before !== rows[selected]) bip();
    rows.forEach((row, i) => row.classList.toggle('chosen', i === selected));
    if (scroll) rows[selected].scrollIntoView({ block: 'nearest' });
  }
  function close() {
    if (!cartridge.path) return;   // with no cartridge there is nothing to go back to
    stopInserting();
    panel.hidden = true;
    capture = null;
    dev.device.classList.remove('in-system');
    if (!paused) cartridge.send({ type: 'resume' });
  }
  // L and R (or the analog left/right) on a game's page: the previous or next cartridge of the Library, wrapping around.
  function switchGame(step) {
    if (library.length < 2) return;
    libraryIndex = (libraryIndex + step + library.length) % library.length;
    enterFrom = step;
    show('game');
  }

  function back() {
    if (capture) show('keys', Object.keys(keys).indexOf(capture));
    else if (page === 'home') close();   // does nothing while there is no cartridge
    else if (page === 'library') show('home', 0);
    else if (page === 'game') show('library', libraryIndex);
    else if (page === 'settings') show('home', 1);
    else if (page === 'keys') show('pad', Object.keys(profiles).length);
    else show('settings', page === 'pad' ? 0 : 1);
  }
  function actionFor(key, code) {
    key = places[code] ?? key;
    const exact = Object.keys(keys).find(action => keys[action] === key);
    if (!exact && (key === 'shiftleft' || key === 'shiftright')) {
      return Object.keys(keys).find(action => keys[action] === 'shift');
    }
    return exact;
  }
  function intercept(key, code) {
    if (panel.hidden) return false;
    key = places[code] ?? key;
    if (key === 'escape') back();
    else if (capture && validKey(key)) {
      const other = actionFor(key);
      // Keep the unused side of a shared Shift binding on its original action.
      if (other && keys[other] === 'shift' && key !== 'shift') {
        keys[other] = key === 'shiftleft' ? 'shiftright' : 'shiftleft';
      } else if (other) keys[other] = keys[capture];
      keys[capture] = key;
      if (code) places[code] = key;
      save();
      back();
    } else return Boolean(capture);
    return true;
  }

  function suspend(state) {
    for (const [name, held] of Object.entries(state)) {
      if (held === true && name !== 'start' && name !== 'select') {
        cartridge.send({ type: 'release', button: wire(profile, name), position: positions[name] });
      }
    }
    cartridge.send({ type: 'analog', x: 0, y: 0 });
    cartridge.send({ type: 'aim', x: 0, y: 0, click: false, right: false });
    cartridge.send({ type: 'pause' });
  }

  // True while the cartridge has taken PAUSE and SYSTEM (they then go to it as 'select' and
  // 'start'). Cleared whenever the cartridge changes.
  let given = false;
  function giveSystemButtons(take) { given = take; }

  // Holding PAUSE and SYSTEM together for a second leaves any game, back to the Library.
  // It works the same in every cartridge, also in one that took both buttons.
  const EXIT_HOLD = 1000;
  let exitTimer = null;
  function watchExit(state) {
    clearTimeout(exitTimer);
    exitTimer = null;
    if (state.select && state.start && cartridge.path) {
      exitTimer = setTimeout(() => { exitTimer = null; exit?.(); }, EXIT_HOLD);
    }
  }

  function handle(type, button, state) {
    if (button === 'select' || button === 'start') watchExit(state);
    if (given && panel.hidden && (button === 'select' || button === 'start')) return false;
    // Keep the old binding IDs so saved controls and custom colours still work.
    if (button === 'select') {
      if (type === 'press' && panel.hidden && cartridge.path) {
        paused = !paused;
        dev.device.classList.toggle('paused', paused);
        if (paused) suspend(state);
        else cartridge.send({ type: 'resume' });
      }
      return true;
    }
    if (button === 'start') {
      if (type !== 'press') return true;
      if (!panel.hidden) close();
      else {
        if (!paused) suspend(state);
        dev.device.classList.add('in-system');
        panel.hidden = false;
        show('home');
      }
      return true;
    }
    if (panel.hidden) return paused;
    if (type === 'press') {
      if (button === 'b') back();
      else if (page === 'qr') return true;
      // L/R, or the analog tilted left/right, change cartridge on a game's page.
      else if (page === 'game' && ['l', 'r', 'left', 'right'].includes(button)) switchGame(button === 'r' || button === 'right' ? 1 : -1);
      else if (!capture && button === 'a') rows[selected].click();
      else if ((button === 'left' || button === 'right') && rows[selected].step) rows[selected].step(button === 'right' ? 1 : -1);
      else if (page === 'pad' && (button === 'left' || button === 'right') &&
               rows[selected].parentElement.classList.contains('keyboard-row')) {
        selected = rows.length - (button === 'left' ? 2 : 1);
        highlight();
      }
      else if (!capture && (button === 'down' || button === 'up')) {
        selected = (selected + (button === 'down' ? 1 : -1) + rows.length) % rows.length;
        highlight();
      }
    }
    return true;
  }
  // Where a cartridge runs: its own page, or (data cartridges, "engine" in info.json) the
  // Poketo engine with the cartridge's project.json.
  // "debug" in the console's own address goes along: the engine then shows its numbers.
  function launchPath(game) {
    const debug = new URLSearchParams(location.search).has('debug') ? '&debug' : '';
    return game.engine ? 'engine/?project=' + game.path + debug : game.path;
  }
  // A small padlock for cartridges that can't be played yet (wip in info.json).
  function lock() {
    const icon = document.createElement('span');
    icon.className = 'lock';
    icon.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2h1v8H3V7zm2 0h4V5a2 2 0 0 0-4 0z" fill="currentColor"/></svg>';
    return icon;
  }
  // Opens the menu with no cartridge: on the Poketo page at boot, on the Library when a game exits.
  function openMenu(on = 'home') {
    given = false;
    devMode = null;
    hints = [];
    badges = [];
    renderHints();
    paused = false;
    dev.device.classList.remove('paused');
    dev.device.classList.add('in-system');
    panel.hidden = false;
    show(on, on === 'library' ? libraryIndex : 0);
  }

  function setDevMode(on) {
    devMode = on;
    if (!panel.hidden && page === 'home') show('home', selected);
  }
  function setHints(items) {
    hints = items.slice(0, 6);
    renderHints();
  }
  function setBadges(items) {
    badges = items.slice(0, 6);
    renderHints();
  }
  return { handle, actionFor, intercept, openMenu, sendArt, giveSystemButtons, setDevMode, setHints, setBadges, get paused() { return paused; }, get isOpen() { return !panel.hidden; } };
}
