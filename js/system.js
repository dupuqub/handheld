const defaults = {
  up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright',
  a: 'a', b: 'b', c: 'c', d: 'd', l: 'l', r: 'r', select: 'shift', start: 'enter',
};
const directions = { up: 'Cima', down: 'Baixo', left: 'Esquerda', right: 'Direita' };
// Standard Gamepad API order: south, east, west, north.
const profiles = {
  POKETO: ['bacd', '↓ → ← ↑'],
  Xbox: ['abcd', 'A B X Y'],
  PlayStation: ['abdc', '× ○ □ △'],
  Switch: ['badc', 'B A Y X'],
};
// Centres in gamepads.png, in the same physical order as the Gamepad API.
const artwork = {
  Xbox: [[365, 544], [548, 356], [182, 356], [365, 173]],
  PlayStation: [[1082, 546], [1268, 357], [900, 357], [1083, 171]],
  Switch: [[1806, 546], [1990, 356], [1620, 356], [1805, 171]],
};
const storage = 'poketo-controls-v1';

export function createSystem(dev, cartridge) {
  const panel = document.createElement('section');
  panel.className = 'system-menu';
  panel.hidden = true;
  dev.screen.append(panel);
  let keys = { ...defaults };
  let profile = 'POKETO';
  try {
    const saved = JSON.parse(localStorage.getItem(storage));
    if (Object.hasOwn(profiles, saved?.profile)) profile = saved.profile;
    const values = Object.keys(defaults).map(action => saved?.keys?.[action]);
    if (values.every(validKey) && new Set(values).size === values.length) {
      for (const action of Object.keys(keys)) keys[action] = saved.keys[action];
    }
  } catch { /* Storage can be unavailable. */ }

  function applyProfile() {
    // Follow the current mapping without moving the touch targets or changing user colours.
    const side = 218;
    const [map, labels] = profiles[profile];
    for (const [i, action] of [...map].entries()) {
      const { el } = dev.controls[action];
      const centre = artwork[profile]?.[i];
      el.classList.toggle('profile-art', !!centre);
      if (!centre) {
        el.removeAttribute('data-symbol');
        continue;
      }
      el.dataset.symbol = labels.split(' ')[i];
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
    try { localStorage.setItem(storage, JSON.stringify({ keys, profile })); }
    catch { /* Keep playing with session settings. */ }
  }

  const list = document.createElement('div');
  list.className = 'menu-list';
  const footer = document.createElement('footer');
  panel.append(list, footer);

  function shortcut(action, text, run) {
    const { el, cap } = dev.controls[action];
    const button = document.createElement('button');
    button.type = 'button';
    button.onclick = run;
    const symbol = el.dataset.symbol || action.toUpperCase();
    button.setAttribute('aria-label', symbol + ' · ' + text);
    // Clone the actual layers, including the user's colour and the profile's sprite position.
    const badge = el.cloneNode(true);
    badge.classList.remove('control', 'pressed', 'selected');
    badge.classList.add('key-art');
    badge.removeAttribute('data-control');
    badge.removeAttribute('data-symbol');
    for (const property of ['width', 'left', 'top']) badge.style.removeProperty(property);
    badge.querySelector('.hit').remove();
    badge.querySelector('.cap').getContext('2d').drawImage(cap, 0, 0);
    badge.setAttribute('aria-hidden', 'true');
    button.append(badge, text);
    footer.append(button);
  }

  let page = 'home';
  let selected = 0;
  let capture = null;
  let rows = [];
  function show(next, index = 0) {
    page = next;
    selected = index;
    capture = null;
    list.replaceChildren();
    list.scrollTop = 0;
    footer.replaceChildren();
    shortcut('a', 'Selecionar', () => rows[selected].click());
    shortcut('b', 'Voltar', back);
    rows = [];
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
    }
    if (page === 'home') {
      title.textContent = 'POKETO';
      item('Configurações', () => show('settings'));
      item('Continuar', close);
    } else if (page === 'settings') {
      title.textContent = 'Configurações';
      item('Teclado', () => show('keys'));
      item('Gamepad', () => show('pad'));
    } else if (page === 'pad') {
      title.textContent = 'Qual perfil de gamepad você prefere?';
      for (const [name, [map, labels]] of Object.entries(profiles)) {
        item((profile === name ? '✓ ' : '') + name, () => {
          profile = name;
          applyProfile();
          save();
          show('pad', Object.keys(profiles).indexOf(name));
        });
        const detail = document.createElement('small');
        detail.textContent = labels + '  →  ' + map.toUpperCase().split('').join(' ');
        rows.at(-1).append(detail);
      }
    } else {
      title.textContent = 'Teclado';
      for (const [action, key] of Object.entries(keys)) {
        const name = directions[action] || action.toUpperCase();
        item(name + ' · ' + (key === ' ' ? 'Espaço' : key.toUpperCase()), () => {
          capture = action;
          list.replaceChildren(title);
          footer.replaceChildren();
          shortcut('b', 'Cancelar', back);
          title.textContent = name + ' · Pressione uma tecla';

        });
      }
      item('Restaurar padrão', () => {
        keys = { ...defaults };
        save();
        show('keys');
      });
    }
    highlight();
  }

  function highlight(scroll = true) {
    rows.forEach((row, i) => row.classList.toggle('chosen', i === selected));
    if (scroll) rows[selected].scrollIntoView({ block: 'nearest' });
  }
  function close() {
    panel.hidden = true;
    capture = null;
    dev.device.classList.remove('in-system');
    cartridge.send({ type: 'resume' });
  }
  function back() {
    if (capture) show('keys', Object.keys(keys).indexOf(capture));
    else if (page === 'home') close();
    else if (page === 'settings') show('home');
    else show('settings', Number(page === 'pad'));
  }
  function actionFor(key) {
    return Object.keys(keys).find(action => keys[action] === key);
  }
  function intercept(key) {
    if (panel.hidden) return false;
    if (key === 'escape') back();
    else if (capture && validKey(key)) {
      const other = actionFor(key);
      if (other) keys[other] = keys[capture];
      keys[capture] = key;
      save();
      back();
    } else return Boolean(capture);
    return true;
  }

  function handle(type, button, state) {
    if (button === 'start') {
      if (type !== 'press') return true;
      if (!panel.hidden) close();
      else {
        // Clear the cartridge's held inputs before routing events to the menu.
        for (const [name, held] of Object.entries(state)) {
          if (held === true && name !== 'start') cartridge.send({ type: 'release', button: name });
        }
        cartridge.send({ type: 'analog', x: 0, y: 0 });
        cartridge.send({ type: 'pause' });
        dev.device.classList.add('in-system');
        panel.hidden = false;
        show('home');
      }
      return true;
    }
    if (panel.hidden) return false;
    if (type === 'press') {
      if (button === 'b') back();
      else if (!capture && button === 'a') rows[selected].click();
      else if (!capture && (button === 'down' || button === 'up')) {
        selected = (selected + (button === 'down' ? 1 : -1) + rows.length) % rows.length;
        highlight();
      }
    }
    return true;
  }
  return { handle, actionFor, intercept, get face() { return profiles[profile][0]; } };
}
