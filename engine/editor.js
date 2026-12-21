// editor.js: Dev Mode. The game is stopped (no steps) while it is open.
// A header drops from the top, in two rows:
//   1. the scene being edited | the part of the game being edited (background, terrain,
//      buildings, actors, logic: only terrain works yet), half and half;
//   2. the part's material (for terrain: the ground to paint with) | the C the console
//      draws there (Handheld.corner), which is how the buttons reach the header.
// The drop-downs are our own (dropdown.js). Leaving is the console's: SYSTEM → Play Mode.
// The tools are the buttons, shown by the hints the console draws at the bottom with the
// real buttons (Handheld.hints): A paint, B erase, D bucket.
// - console buttons, on the grid: the analog or D-pad moves the cursor a cell at a time
//   (held, it repeats); A paints, B erases (hold them while moving to keep going), D fills
//   with the bucket; C takes the focus up to the header;
// - console buttons, on the header: left and right move between the drop-downs, A opens
//   one; in an open list up/down choose, A picks, B closes; C goes back to the grid;
// - mouse: left button uses the tool picked in the hints (paint at first), right erases;
// - touch: a finger uses the tool picked in the hints (tap a hint to pick it).
// Only the buttons above are used: every other binding is the user's to decide.
// A first, provisional editor: its design is still to be agreed with the user.

import { TILE } from './project.js';
import { TILES, PALETTE } from './tiles.js';
import { paint, erase, fill, line } from './edit.js';
import { draw, followCamera, clampCamera } from './render.js';
import { createDropdown } from './dropdown.js';

const REPEAT_DELAY = 250;   // ms before a held direction repeats...
const REPEAT_EVERY = 90;    // ...and between repeats
const PARTS = ['background', 'terrain', 'buildings', 'actors', 'logic'];
const WORKING = new Set(['terrain']);   // the parts that can be edited yet

// The tools are buttons: A paints, B erases, D fills (the bucket).
const TOOL_OF = { a: 'brush', b: 'eraser', d: 'bucket' };

export function createEditor({ canvas, context, world, project, Handheld, onChange }) {
  const t = Handheld.texts({
    pt: {
      scene: 'Cena', part: 'Parte', ground: 'Chão',
      background: 'Fundo', terrain: 'Terreno', buildings: 'Construções', actors: 'Atores', logic: 'Lógica',
      paint: 'Pintar', erase: 'Apagar', fill: 'Balde', open: 'Abrir', choose: 'Escolher', close: 'Fechar',
    },
    en: {
      scene: 'Scene', part: 'Part', ground: 'Ground',
      background: 'Background', terrain: 'Terrain', buildings: 'Buildings', actors: 'Actors', logic: 'Logic',
      paint: 'Paint', erase: 'Erase', fill: 'Bucket', open: 'Open', choose: 'Choose', close: 'Close',
    },
  });
  let open = false;
  let sceneId = world.player.scene;
  let part = 'terrain';
  let cursor = { x: 0, y: 0 };
  let camera = { x: 0, y: 0 };
  let tile = 'grass';
  let tool = 'brush';        // mouse and touch: 'brush', 'eraser' or 'bucket' (buttons pick directly)
  let using = matchMedia('(any-pointer: coarse)').matches ? 'touch' : 'mouse';   // 'pad', 'mouse' or 'touch'
  let stroke = null;         // the mouse or finger painting now: { id, tool, last }
  let held = null;           // the direction held on the console: { name, next }
  let focus = 'grid';        // console buttons drive the 'grid' or the 'header'
  let at = 0;                // the header drop-down the focus is on

  // The header.
  const header = document.createElement('header');
  header.className = 'dev';
  const top = document.createElement('div');
  top.className = 'row';
  const tools = document.createElement('div');
  tools.className = 'row';
  header.append(top, tools);
  // The console draws the C in the slot (Handheld.corner at the slot's centre).
  document.body.append(header);

  const sceneMenu = createDropdown({ className: 'scene', label: () => t('scene'), onPick: (id) => goToScene(id) });
  const partMenu = createDropdown({ className: 'part', label: () => t('part'), onPick: (name) => { part = name; texts(); } });
  const groundMenu = createDropdown({ className: 'ground', label: () => t('ground'), onPick: (name) => { tile = name; if (tool === 'eraser') tool = 'brush'; texts(); render(); } });
  const slot = document.createElement('span');
  slot.className = 'corner-slot';
  top.append(sceneMenu.root, partMenu.root);
  tools.append(groundMenu.root, slot);

  // The header's drop-downs, left to right as the console's directions see them.
  const menus = [sceneMenu, partMenu, groundMenu];
  const openMenu = () => menus.find((menu) => menu.isOpen) ?? null;

  function texts() {
    sceneMenu.set(project.scenes.map((scene) => ({ value: scene.id, label: scene.name })), sceneId);
    partMenu.set(PARTS.map((name) => ({ value: name, label: t(name), disabled: !WORKING.has(name) })), part);
    groundMenu.set(Object.entries(TILES).map(([name, { label, variants }]) => ({
      value: name,
      label: label[Handheld.language] || label.en,
      swatch: (c) => paintSwatch(c, variants[0].art),
    })), tile);
    groundMenu.root.hidden = part !== 'terrain';
    header.classList.toggle('pad', using === 'pad');
    showFocus();
    hints();
  }
  Handheld.on('language', texts);

  // The hints at the bottom and the C, drawn by the console with the real buttons.
  function hints() {
    if (!open) return;
    // The C's slot, centred, in % of the screen's short side (this page is the screen).
    const short = Math.min(innerWidth, innerHeight) / 100;
    if (using === 'pad') Handheld.corner('c', { x: (slot.offsetLeft + slot.offsetWidth / 2) / short, y: (slot.offsetTop + slot.offsetHeight / 2) / short });
    else Handheld.corner(null);
    if (using === 'pad' && focus === 'header') {
      if (openMenu()) return Handheld.hints([{ button: 'a', text: t('choose') }, { button: 'b', text: t('close') }]);
      return Handheld.hints([{ button: 'a', text: t('open') }]);
    }
    // The tools. Buttons use them directly; mouse and touch pick one by tapping its hint.
    const picked = (name) => using !== 'pad' && tool === name;
    Handheld.hints([
      { button: 'a', text: t('paint'), on: picked('brush') },
      { button: 'b', text: t('erase'), on: picked('eraser') },
      { button: 'd', text: t('fill'), on: picked('bucket') },
    ]);
  }
  Handheld.on('hint', (button) => {
    if (!open || !TOOL_OF[button]) return;
    tool = TOOL_OF[button];
    use(matchMedia('(any-pointer: coarse)').matches ? 'touch' : 'mouse');   // a hint was tapped or clicked
    hints();
    render();
  });
  function use(kind) {
    if (kind === using) return;
    using = kind;
    if (kind !== 'pad' && focus === 'header') setFocus('grid');
    texts();
  }

  // The header focus (console buttons only).
  function showFocus() {
    menus.forEach((menu, i) => menu.focus(focus === 'header' && i === at));
  }
  function setFocus(next) {
    focus = next;
    if (next === 'grid') menus.forEach((menu) => menu.close());
    if (next === 'header') at = 0;
    showFocus();
    hints();
  }
  function headerPress(button) {
    const menu = openMenu();
    if (menu) {
      if (button === 'up' || button === 'down') menu.move(button === 'down' ? 1 : -1);
      else if (button === 'a') menu.pick();
      else if (button === 'b') menu.close();
    } else if (button === 'c') {
      return setFocus('grid');
    } else if (button === 'left' || button === 'right') {
      const usable = menus.filter((menu) => !menu.root.hidden);
      const i = usable.indexOf(menus[at]) + (button === 'right' ? 1 : -1);
      at = menus.indexOf(usable[Math.min(usable.length - 1, Math.max(0, i))]);
    } else if (button === 'a') {
      menus[at].open();
    }
    showFocus();
    hints();
  }

  function scene() {
    return project.scenes.find(s => s.id === sceneId);
  }
  function view() {
    return { width: canvas.width, height: canvas.height };
  }

  function goToScene(id, place) {
    if (!project.scenes.some(s => s.id === id)) return;
    sceneId = id;
    const s = scene();
    cursor = place ?? { x: Math.floor(s.width / 2), y: Math.floor(s.height / 2) };
    camera = followCamera(s, { x: cursor.x * TILE + TILE / 2, y: cursor.y * TILE + TILE / 2 }, view());
    texts();
    render();
  }

  // Keeps the cursor on screen, clear of the header (top) and the hints (bottom).
  function showCursor() {
    const v = view();
    const margin = { left: TILE, right: TILE, top: TILE * 4, bottom: TILE * 3 };
    const px = cursor.x * TILE;
    const py = cursor.y * TILE;
    if (px - camera.x < margin.left) camera.x = px - margin.left;
    if (px + TILE - camera.x > v.width - margin.right) camera.x = px + TILE - v.width + margin.right;
    if (py - camera.y < margin.top) camera.y = py - margin.top;
    if (py + TILE - camera.y > v.height - margin.bottom) camera.y = py + TILE - v.height + margin.bottom;
    camera = clampCamera(scene(), camera, v);
  }

  // What a tool does to one cell. Returns true if anything changed.
  function apply(using, x, y) {
    const s = scene();
    const changed = using === 'eraser' ? erase(s, x, y) : using === 'bucket' ? fill(s, x, y, tile) > 0 : paint(s, x, y, tile);
    if (changed) onChange();
    return changed;
  }

  // Red cursor when what happens now (or next) erases.
  function erasing() {
    if (stroke) return stroke.tool === 'eraser';
    if (using === 'pad') return Boolean(Handheld.state.b);
    return tool === 'eraser';
  }
  function render() {
    if (!open) return;
    draw(context, world, project, { sceneId, camera, grid: true, cursor: { ...cursor, erase: erasing() } });
  }

  // Mouse and touch on the canvas.
  function cellAt(e) {
    const box = canvas.getBoundingClientRect();
    const scale = Math.min(box.width / canvas.width, box.height / canvas.height);
    const left = box.left + (box.width - canvas.width * scale) / 2;
    const top = box.top + (box.height - canvas.height * scale) / 2;
    return {
      x: Math.floor(((e.clientX - left) / scale + camera.x) / TILE),
      y: Math.floor(((e.clientY - top) / scale + camera.y) / TILE),
    };
  }
  function pointAt(e) {
    const cell = cellAt(e);
    const s = scene();
    if (cell.x < 0 || cell.y < 0 || cell.x >= s.width || cell.y >= s.height) return false;
    cursor = cell;
    return true;
  }
  canvas.addEventListener('contextmenu', (e) => { if (open) e.preventDefault(); });
  canvas.addEventListener('pointerdown', (e) => {
    if (!open || stroke || part !== 'terrain') return;
    e.preventDefault();
    const mouse = e.pointerType === 'mouse';
    use(mouse ? 'mouse' : 'touch');
    stroke = { id: e.pointerId, tool: mouse && e.button === 2 ? 'eraser' : tool, last: null };
    canvas.setPointerCapture(e.pointerId);
    if (pointAt(e)) {
      apply(stroke.tool, cursor.x, cursor.y);
      stroke.last = { ...cursor };
    }
    render();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!open || (stroke && e.pointerId !== stroke.id)) return;
    if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) use('mouse');
    const before = cursor.x + ',' + cursor.y;
    if (!pointAt(e) || before === cursor.x + ',' + cursor.y) return;
    // A fast finger or mouse skips cells between two events: fill the line between them.
    // (The bucket fills once, where the stroke began.)
    if (stroke && stroke.tool !== 'bucket') {
      for (const cell of line(stroke.last ?? cursor, cursor)) apply(stroke.tool, cell.x, cell.y);
      stroke.last = { ...cursor };
    }
    render();
  });
  const endStroke = (e) => {
    if (stroke && e.pointerId === stroke.id) {
      stroke = null;
      render();
    }
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  // The console's buttons on the grid.
  const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function moveCursor(name) {
    const s = scene();
    const [dx, dy] = STEP[name];
    cursor = { x: Math.min(s.width - 1, Math.max(0, cursor.x + dx)), y: Math.min(s.height - 1, Math.max(0, cursor.y + dy)) };
    if (Handheld.state.a) apply('brush', cursor.x, cursor.y);
    else if (Handheld.state.b) apply('eraser', cursor.x, cursor.y);
    showCursor();
    render();
  }
  Handheld.on('press', (button) => {
    if (!open) return;
    use('pad');
    if (focus === 'header') return headerPress(button);
    if (button === 'c') return setFocus('header');
    if (STEP[button]) {
      moveCursor(button);
      held = { name: button, next: performance.now() + REPEAT_DELAY };
    } else if (TOOL_OF[button] && part === 'terrain') {
      apply(TOOL_OF[button], cursor.x, cursor.y);
      render();
    }
  });
  Handheld.on('release', (button) => {
    if (held?.name === button) held = null;
    if (open && button === 'b') render();
  });
  function tick(now) {
    if (!open) return;
    requestAnimationFrame(tick);
    if (held && focus === 'grid' && Handheld.state[held.name] && now >= held.next) {
      held.next = now + REPEAT_EVERY;
      moveCursor(held.name);
    }
  }

  return {
    get isOpen() { return open; },
    open() {
      if (open) return;
      open = true;
      document.body.classList.add('dev-mode');
      goToScene(world.player.scene, { x: world.player.x, y: world.player.y });
      requestAnimationFrame(tick);
    },
    close() {
      setFocus('grid');
      open = false;
      stroke = null;
      held = null;
      document.body.classList.remove('dev-mode');
      Handheld.hints([]);
      Handheld.corner(null);
    },
    render,
  };
}

function paintSwatch(canvas, art) {
  const context = canvas.getContext('2d');
  art.forEach((row, y) => [...row].forEach((pixel, x) => {
    if (!PALETTE[pixel]) return;
    context.fillStyle = PALETTE[pixel];
    context.fillRect(x, y, 1, 1);
  }));
}
