// editor.js: Dev Mode. The game is stopped (no steps) while it is open.
// A header drops from the top, in two rows:
//   1. the scene being edited | the part of the game being edited (background, terrain,
//      buildings, actors, logic: only terrain works yet) | room for the console's C
//   2. the part's tools: for terrain, the ground to paint with (the brush's material)
//      and the tools: brush, eraser, bucket (icons only)
// The drop-downs are our own (dropdown.js). Leaving is the console's: SYSTEM → Play Mode.
// The console draws the hints at the bottom and the C in the corner with the real buttons
// (Handheld.hints / Handheld.corner), for what is in use and the chosen tool.
// - console buttons, on the grid: the analog or D-pad moves the cursor a cell at a time
//   (held, it repeats); A uses the tool (hold it while moving to keep going); with the
//   brush, B erases; C takes the focus up to the header;
// - console buttons, on the header: the directions move between its items, A opens a
//   drop-down or picks a tool; in an open list up/down choose, A picks, B closes; C goes
//   back to the grid;
// - mouse: left button uses the tool, right button erases (drag to keep going);
// - touch: a finger uses the tool.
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

const ICONS = {
  brush: '<path fill="currentColor" d="M11.3 1.3a1 1 0 0 1 1.4 0l2 2a1 1 0 0 1 0 1.4l-8.5 8.5-3.6 1.2a.5.5 0 0 1-.6-.6l1.2-3.6zM10 4.6l-6.6 6.6-.7 2.1 2.1-.7L11.4 6z"/>',
  eraser: '<path fill="currentColor" d="M9.2 1.8a1.5 1.5 0 0 1 2.1 0l3 3a1.5 1.5 0 0 1 0 2.1L8.6 12.6H14v1.6H5.6l-3.9-3.9a1.5 1.5 0 0 1 0-2.1zM6 6.1l-3.2 3.2 3.4 3.3h.1L9.5 9.6z"/>',
  bucket: '<path fill="currentColor" d="M6.6 1.2 13 7.6a1 1 0 0 1 0 1.4l-4.6 4.6a1 1 0 0 1-1.4 0L2 8.6a1 1 0 0 1 0-1.4l3.3-3.3-1-1zm-.2 4L3.6 8h7.9L6.4 2.9zM13.8 10.4s1.7 1.9 1.7 3a1.7 1.7 0 0 1-3.4 0c0-1.1 1.7-3 1.7-3z"/>',
};

export function createEditor({ canvas, context, world, project, Handheld, onChange }) {
  const t = Handheld.texts({
    pt: {
      scene: 'Cena', part: 'Parte', ground: 'Chão',
      background: 'Fundo', terrain: 'Terreno', buildings: 'Construções', actors: 'Atores', logic: 'Lógica',
      brush: 'Pincel', eraser: 'Borracha', bucket: 'Balde',
      paint: 'Pintar', erase: 'Apagar', fill: 'Preencher', open: 'Abrir', choose: 'Escolher', close: 'Fechar',
      mouseBrush: 'Esquerdo pinta · direito apaga', mouseEraser: 'Clique apaga', mouseBucket: 'Esquerdo preenche · direito apaga',
    },
    en: {
      scene: 'Scene', part: 'Part', ground: 'Ground',
      background: 'Background', terrain: 'Terrain', buildings: 'Buildings', actors: 'Actors', logic: 'Logic',
      brush: 'Brush', eraser: 'Eraser', bucket: 'Bucket',
      paint: 'Paint', erase: 'Erase', fill: 'Fill', open: 'Open', choose: 'Choose', close: 'Close',
      mouseBrush: 'Left paints · right erases', mouseEraser: 'Click erases', mouseBucket: 'Left fills · right erases',
    },
  });
  let open = false;
  let sceneId = world.player.scene;
  let part = 'terrain';
  let cursor = { x: 0, y: 0 };
  let camera = { x: 0, y: 0 };
  let tile = 'grass';
  let tool = 'brush';        // 'brush', 'eraser' or 'bucket'
  let using = matchMedia('(any-pointer: coarse)').matches ? 'touch' : 'mouse';   // 'pad', 'mouse' or 'touch'
  let stroke = null;         // the mouse or finger painting now: { id, tool, last }
  let held = null;           // the direction held on the console: { name, next }
  let focus = 'grid';        // console buttons drive the 'grid' or the 'header'
  let at = { row: 0, col: 0 };   // the header item the focus is on

  // The header.
  const header = document.createElement('header');
  header.className = 'dev';
  const top = document.createElement('div');
  top.className = 'row';
  const tools = document.createElement('div');
  tools.className = 'row';
  header.append(top, tools);
  document.body.append(header);

  const sceneMenu = createDropdown({ className: 'scene', label: () => t('scene'), onPick: (id) => goToScene(id) });
  const partMenu = createDropdown({ className: 'part', label: () => t('part'), onPick: (name) => { part = name; texts(); } });
  const groundMenu = createDropdown({ className: 'ground', label: () => t('ground'), onPick: (name) => { tile = name; tool = tool === 'eraser' ? 'brush' : tool; texts(); render(); } });
  const slot = document.createElement('span');   // where the console draws the C
  slot.className = 'corner-slot';
  top.append(sceneMenu.root, partMenu.root, slot);
  const toolButtons = Object.keys(ICONS).map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool';
    button.dataset.tool = name;
    button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`;
    button.onclick = () => { tool = name; texts(); render(); };
    button.addEventListener('keydown', (e) => e.preventDefault());   // Enter and Space are the console's
    return button;
  });
  tools.append(groundMenu.root, ...toolButtons);

  // The header's items, as the console's directions see them.
  const grid = [
    [{ menu: sceneMenu }, { menu: partMenu }],
    [{ menu: groundMenu }, ...toolButtons.map((button) => ({ button }))],
  ];
  const item = () => grid[at.row][at.col];
  const openMenu = () => grid.flat().find((i) => i.menu?.isOpen)?.menu ?? null;

  function texts() {
    sceneMenu.set(project.scenes.map((scene) => ({ value: scene.id, label: scene.name })), sceneId);
    partMenu.set(PARTS.map((name) => ({ value: name, label: t(name), disabled: !WORKING.has(name) })), part);
    groundMenu.set(Object.entries(TILES).map(([name, { label, variants }]) => ({
      value: name,
      label: label[Handheld.language] || label.en,
      swatch: (c) => paintSwatch(c, variants[0].art),
    })), tile);
    for (const button of toolButtons) {
      button.setAttribute('aria-label', t(button.dataset.tool));
      button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    }
    tools.hidden = part !== 'terrain';
    header.classList.toggle('pad', using === 'pad');
    showFocus();
    hints();
  }
  Handheld.on('language', texts);

  // The hints at the bottom and the C in the corner, drawn by the console.
  function hints() {
    if (!open) return;
    Handheld.corner(using === 'pad' ? 'c' : null);
    if (using === 'pad' && focus === 'header') {
      const menu = openMenu();
      if (menu) return Handheld.hints([{ button: 'a', text: t('choose') }, { button: 'b', text: t('close') }]);
      return Handheld.hints([{ button: 'a', text: item().menu ? t('open') : t('choose') }]);
    }
    if (using === 'pad') {
      if (tool === 'brush') return Handheld.hints([{ button: 'a', text: t('paint') }, { button: 'b', text: t('erase') }]);
      return Handheld.hints([{ button: 'a', text: t(tool === 'eraser' ? 'erase' : 'fill') }]);
    }
    if (using === 'mouse') {
      const text = { brush: 'mouseBrush', eraser: 'mouseEraser', bucket: 'mouseBucket' }[tool];
      return Handheld.hints([{ text: t(text) }]);
    }
    Handheld.hints([]);   // touch: the tool's icon says it
  }
  function use(kind) {
    if (kind === using) return;
    using = kind;
    if (kind !== 'pad' && focus === 'header') setFocus('grid');
    texts();
  }

  // The header focus (console buttons only).
  function showFocus() {
    for (const [r, row] of grid.entries()) {
      for (const [c, entry] of row.entries()) {
        const on = focus === 'header' && r === at.row && c === at.col;
        entry.menu ? entry.menu.focus(on) : entry.button.classList.toggle('focus', on);
      }
    }
  }
  function setFocus(next) {
    focus = next;
    if (next === 'grid') grid.flat().forEach((entry) => entry.menu?.close());
    if (next === 'header') at = { row: 0, col: 0 };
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
      at.col = Math.min(grid[at.row].length - 1, Math.max(0, at.col + (button === 'right' ? 1 : -1)));
    } else if (button === 'up' || button === 'down') {
      const row = Math.min(grid.length - 1, Math.max(0, at.row + (button === 'down' ? 1 : -1)));
      if (row === 1 && tools.hidden) return;
      at = { row, col: Math.min(grid[row].length - 1, at.col) };
    } else if (button === 'a') {
      const entry = item();
      if (entry.menu) entry.menu.open();
      else entry.button.click();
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
    if (using === 'pad' && tool === 'brush' && Handheld.state.b) return true;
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
    if (Handheld.state.a && tool !== 'bucket') apply(tool, cursor.x, cursor.y);
    else if (Handheld.state.b && tool === 'brush') apply('eraser', cursor.x, cursor.y);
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
    } else if (button === 'a' && part === 'terrain') {
      apply(tool, cursor.x, cursor.y);
      render();
    } else if (button === 'b' && part === 'terrain' && tool === 'brush') {
      apply('eraser', cursor.x, cursor.y);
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
