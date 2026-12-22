// dropdown.js: Dev Mode's drop-down, drawn by us (the browser's own list is unreadable
// on the dark theme and can't be driven by the console's buttons). Mouse and touch: tap
// the button to open, tap an option to pick, tap elsewhere to close. Console buttons are
// handled by editor.js through open(), move(), pick() and close().

const CHEVRON = '<svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3.3 5.6 8 10.3l4.7-4.7 1.1 1.1L8 12.5 2.2 6.7z"/></svg>';

// items: [{ value, label, swatch? (a function that paints a canvas), disabled? }]
// onToggle: called after the list opens or closes.
// icon (svg contents): a menu of actions instead of a choice: the button shows only the
// icon, and every pick calls onPick (nothing stays picked).
export function createDropdown({ className, label, onPick, onToggle, icon }) {
  const root = document.createElement('div');
  root.className = 'dd ' + className;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'dd-button';
  button.setAttribute('aria-haspopup', 'listbox');
  const list = document.createElement('div');
  list.className = 'dd-list';
  list.setAttribute('role', 'listbox');
  list.hidden = true;
  root.append(button, list);

  let items = [];
  let value = null;
  let active = 0;   // the highlighted option while open
  // Only a press that began on the list picks from it: the hand opens one with the finger
  // still down, and letting go over an option must not pick it.
  let pressed = false;
  list.addEventListener('pointerdown', () => { pressed = true; });

  function row(item, inButton) {
    const parts = [];
    if (item.swatch) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 16;
      item.swatch(canvas);
      parts.push(canvas);
    }
    const text = document.createElement('span');
    text.textContent = item.label;
    parts.push(text);
    if (inButton) parts.push(document.createRange().createContextualFragment(CHEVRON));
    return parts;
  }

  function paint() {
    const current = items.find(item => item.value === value) ?? items[0];
    if (icon) {
      button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${icon}</svg>`;
      button.setAttribute('aria-label', label());
    } else {
      button.replaceChildren(...(current ? row(current, true) : []));
      button.setAttribute('aria-label', label() + ': ' + (current?.label ?? ''));
    }
    list.replaceChildren(...items.map((item, i) => {
      const option = document.createElement('div');
      option.className = 'dd-option';
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(item.value === value));
      if (item.disabled) option.setAttribute('aria-disabled', 'true');
      option.classList.toggle('active', i === active);
      option.append(...row(item, false));
      option.onpointerenter = (e) => { if (e.pointerType === 'mouse' && !item.disabled) { active = i; highlight(); } };
      option.onclick = () => { if (pressed) { active = i; pick(); } };
      return option;
    }));
  }
  function highlight() {
    [...list.children].forEach((option, i) => option.classList.toggle('active', i === active));
    list.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  function open() {
    pressed = false;
    active = Math.max(0, items.findIndex(item => item.value === value));
    paint();
    list.hidden = false;
    root.classList.add('open');
    highlight();
    onToggle?.();
  }
  function close() {
    if (list.hidden) return;
    list.hidden = true;
    root.classList.remove('open');
    onToggle?.();
  }
  function pick() {
    const item = items[active];
    if (item?.disabled) return;
    close();
    if (!item) return;
    // The option already chosen counts as a pick too: with the eraser on, it means "back to
    // painting with this".
    if (!icon) {
      value = item.value;
      paint();
    }
    onPick(item.value);
  }

  button.onclick = () => (list.hidden ? open() : close());
  // Enter and Space belong to the console (SYSTEM, PAUSE), not to a focused button.
  button.addEventListener('keydown', (e) => e.preventDefault());
  // A press anywhere else closes the list, before what was pressed hears of it (capture):
  // the hand's press on a door opens a list, and must not close it right after.
  document.addEventListener('pointerdown', (e) => { if (!root.contains(e.target)) close(); }, true);

  return {
    root,
    get isOpen() { return !list.hidden; },
    list,
    set(nextItems, nextValue) {
      items = nextItems;
      value = nextValue;
      paint();
    },
    open,
    close,
    pick,
    move(step) {
      if (list.hidden || !items.length) return;
      for (let tries = 0; tries < items.length; tries++) {
        active = (active + step + items.length) % items.length;
        if (!items[active].disabled) break;
      }
      highlight();
    },
    focus(on) { root.classList.toggle('focus', on); },
  };
}
