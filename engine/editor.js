// editor.js: Dev Mode. The game is stopped (no steps) while it is open.
// A header drops from the top, in two rows:
//   1. zoom out (L) | the scene being edited | the part of the game being edited
//      (background, terrain, blockade, buildings, actors, logic), half and half | zoom in (R);
//   2. the part's material (for terrain: the ground to paint with) | the C, which is how
//      the buttons reach the header.
// With buttons, the console draws L, R and C in their slots (Handheld.badges); with mouse
// or touch the zoom slots are magnifier buttons and the C slot is gone.
// The drop-downs are our own (dropdown.js). Leaving is the console's: SYSTEM → Play Mode.
// The tools are the buttons, shown by the hints the console draws at the bottom with the
// real buttons (Handheld.hints): A paint, B erase, D bucket.
// - console buttons, on the grid: the analog or D-pad moves the cursor a cell at a time
//   (held, it repeats); A paints, B erases (hold them while moving to keep going), D fills
//   with the bucket; L / R zoom out / in; C takes the focus up to the header;
// - console buttons, on the header: left and right move between the drop-downs, A opens
//   one; in an open list up/down choose, A picks, B closes; C goes back to the grid;
// - mouse: left button uses the tool picked in the hints (paint at first), right erases;
// - touch: a finger uses the tool picked in the hints (tap a hint to pick it).
// Only the buttons above are used: every other binding is the user's to decide.
// A first, provisional editor: its design is still to be agreed with the user.

import { TILE } from './project.js';
import { TILES, PALETTE } from './tiles.js';
import { paint, erase, fill, line, block, fillBlock } from './edit.js';
import { draw } from './render.js';
import { createDropdown } from './dropdown.js';

const REPEAT_DELAY = 250;   // ms before a held direction repeats...
const REPEAT_EVERY = 90;    // ...and between repeats
const PARTS = ['background', 'terrain', 'blockade', 'buildings', 'actors', 'logic'];
const WORKING = new Set(['terrain', 'blockade']);   // the parts that can be edited yet
// Zoom (L out, R in; the mouse wheel): how many screens of the game fit on the screen.
// The canvas just gets more (or fewer) pixels; the CSS keeps it the screen's size.
const ZOOMS = [0.5, 1, 2, 4];

// The tools are buttons: A paints, B erases, D fills (the bucket).
const TOOL_OF = { a: 'brush', b: 'eraser', d: 'bucket' };

export function createEditor({ canvas, context, world, project, Handheld, onChange, resizeView }) {
  const t = Handheld.texts({
    pt: {
      scene: 'Cena', part: 'Parte', ground: 'Chão',
      background: 'Fundo', terrain: 'Terreno', blockade: 'Bloqueio', buildings: 'Construções', actors: 'Atores', logic: 'Lógica',
      paint: 'Pintar', erase: 'Apagar', fill: 'Balde', open: 'Abrir', choose: 'Escolher', close: 'Fechar',
      blocked: 'Bloqueado', block: 'Bloquear', free: 'Liberar', zoom: 'Zoom',
    },
    en: {
      scene: 'Scene', part: 'Part', ground: 'Ground',
      background: 'Background', terrain: 'Terrain', blockade: 'Blockade', buildings: 'Buildings', actors: 'Actors', logic: 'Logic',
      paint: 'Paint', erase: 'Erase', fill: 'Bucket', open: 'Open', choose: 'Choose', close: 'Close',
      blocked: 'Blocked', block: 'Block', free: 'Free', zoom: 'Zoom',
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
  let zoom = 1;              // index in ZOOMS

  // The header.
  const header = document.createElement('header');
  header.className = 'dev';
  const top = document.createElement('div');
  top.className = 'row';
  const tools = document.createElement('div');
  tools.className = 'row';
  header.append(top, tools);
  document.body.append(header);
  // Zoom slots, at the ends of the top row: room for L / R (buttons) or a magnifier.
  const zoomSlot = (step, icon) => {
    const box = document.createElement('span');
    box.className = 'zoom-slot';
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${icon}</svg>`;
    button.onclick = () => setZoom(zoom + step);
    button.addEventListener('keydown', (e) => e.preventDefault());   // Enter and Space are the console's
    box.append(button);
    return box;
  };
  const lens = '<circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 10l4.5 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';
  const zoomOut = zoomSlot(1, lens + '<path d="M4.3 6.5h4.4" stroke="currentColor" stroke-width="1.6"/>');
  const zoomIn = zoomSlot(-1, lens + '<path d="M4.3 6.5h4.4M6.5 4.3v4.4" stroke="currentColor" stroke-width="1.6"/>');

  const sceneMenu = createDropdown({ className: 'scene', label: () => t('scene'), onPick: (id) => goToScene(id) });
  const partMenu = createDropdown({ className: 'part', label: () => t('part'), onPick: (name) => { part = name; texts(); } });
  const groundMenu = createDropdown({ className: 'ground', label: () => t('ground'), onPick: (name) => { tile = name; if (tool === 'eraser') tool = 'brush'; texts(); render(); } });
  // Blockade has one material for now (later maybe: swim only, a ledge you jump down).
  const blockMenu = createDropdown({ className: 'ground', label: () => t('blockade'), onPick: () => {} });
  const slot = document.createElement('span');
  slot.className = 'corner-slot';
  top.append(zoomOut, sceneMenu.root, partMenu.root, zoomIn);
  tools.append(groundMenu.root, blockMenu.root, slot);

  // The header's drop-downs, left to right as the console's directions see them (the
  // hidden material is skipped).
  const menus = [sceneMenu, partMenu, groundMenu, blockMenu];
  const openMenu = () => menus.find((menu) => menu.isOpen) ?? null;

  function texts() {
    sceneMenu.set(project.scenes.map((scene) => ({ value: scene.id, label: scene.name })), sceneId);
    partMenu.set(PARTS.map((name) => ({ value: name, label: t(name), disabled: !WORKING.has(name) })), part);
    groundMenu.set(Object.entries(TILES).map(([name, { label, variants }]) => ({
      value: name,
      label: label[Handheld.language] || label.en,
      swatch: (c) => paintSwatch(c, variants[0].art),
    })), tile);
    blockMenu.set([{ value: 'block', label: t('blocked'), swatch: paintCross }], 'block');
    groundMenu.root.hidden = part !== 'terrain';
    blockMenu.root.hidden = part !== 'blockade';
    header.classList.toggle('pad', using === 'pad');
    showFocus();
    hints();
  }
  Handheld.on('language', texts);

  // The hints at the bottom and L, R, C in the header, drawn by the console with the real buttons.
  function hints() {
    if (!open) return;
    // A slot's centre, in % of the screen's short side (this page is the screen; the
    // header sits at its top left, so offsets inside it are the page's).
    const short = Math.min(innerWidth, innerHeight) / 100;
    const at = (el) => ({ x: (el.offsetLeft + el.offsetWidth / 2) / short, y: (el.offsetTop + el.offsetHeight / 2) / short });
    Handheld.badges(using === 'pad' ? [
      { button: 'l', at: at(zoomOut) },
      { button: 'r', at: at(zoomIn) },
      { button: 'c', at: at(slot) },
    ] : []);
    if (using === 'pad' && focus === 'header') {
      if (openMenu()) return Handheld.hints([{ button: 'a', text: t('choose') }, { button: 'b', text: t('close') }]);
      return Handheld.hints([{ button: 'a', text: t('open') }]);
    }
    // The tools. Buttons use them directly; mouse and touch pick one by tapping its hint.
    const picked = (name) => using !== 'pad' && tool === name;
    const blockade = part === 'blockade';
    Handheld.hints([
      { button: 'a', text: t(blockade ? 'block' : 'paint'), on: picked('brush') },
      { button: 'b', text: t(blockade ? 'free' : 'erase'), on: picked('eraser') },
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
    centre();
    texts();
    render();
  }

  // What the header and the console's hints cover, in canvas pixels: the camera may go
  // that far past the scene's edges, so no cell stays hidden under them.
  function covered() {
    const perCss = canvas.height / (canvas.clientHeight || canvas.height);
    const short = Math.min(innerWidth, innerHeight);
    return { top: Math.ceil(header.offsetHeight * perCss), bottom: Math.ceil(short * 0.12 * perCss), side: TILE / 2 };
  }
  function clampEdit() {
    const v = view();
    const s = scene();
    const c = covered();
    const axis = (value, viewSize, size, before, after) => {
      const min = -before;
      const max = size - viewSize + after;
      return Math.round(min > max ? (size - viewSize) / 2 : Math.min(Math.max(value, min), max));
    };
    camera = {
      x: axis(camera.x, v.width, s.width * TILE, c.side, c.side),
      y: axis(camera.y, v.height, s.height * TILE, c.top, c.bottom),
    };
  }
  function centre() {
    const v = view();
    const c = covered();
    camera = { x: cursor.x * TILE + TILE / 2 - v.width / 2, y: cursor.y * TILE + TILE / 2 - (v.height + c.top - c.bottom) / 2 };
    clampEdit();
  }

  // Keeps the cursor on screen, clear of the header (top) and the hints (bottom).
  function showCursor() {
    const v = view();
    const c = covered();
    const margin = { left: TILE, right: TILE, top: c.top + TILE / 2, bottom: c.bottom + TILE / 2 };
    const px = cursor.x * TILE;
    const py = cursor.y * TILE;
    if (px - camera.x < margin.left) camera.x = px - margin.left;
    if (px + TILE - camera.x > v.width - margin.right) camera.x = px + TILE - v.width + margin.right;
    if (py - camera.y < margin.top) camera.y = py - margin.top;
    if (py + TILE - camera.y > v.height - margin.bottom) camera.y = py + TILE - v.height + margin.bottom;
    clampEdit();
  }

  // Zoom: the canvas gets more or fewer pixels; the cursor stays in the middle.
  function setZoom(next) {
    next = Math.min(ZOOMS.length - 1, Math.max(0, next));
    if (next === zoom) return;
    zoom = next;
    resizeView(ZOOMS[zoom]);
    centre();
    render();
  }

  // What a tool does to one cell, in the part being edited. Returns true if anything changed.
  function apply(using, x, y) {
    const s = scene();
    let changed;
    if (part === 'blockade') changed = using === 'eraser' ? block(s, x, y, false) : using === 'bucket' ? fillBlock(s, x, y) > 0 : block(s, x, y);
    else changed = using === 'eraser' ? erase(s, x, y) : using === 'bucket' ? fill(s, x, y, tile) > 0 : paint(s, x, y, tile);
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
    draw(context, world, project, { sceneId, camera, grid: true, blockade: part === 'blockade', cursor: { ...cursor, erase: erasing() } });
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
  canvas.addEventListener('wheel', (e) => {
    if (!open) return;
    e.preventDefault();
    if (pointAt(e)) render();
    setZoom(zoom + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  canvas.addEventListener('pointerdown', (e) => {
    if (!open || stroke || !WORKING.has(part)) return;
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
    } else if (TOOL_OF[button] && WORKING.has(part)) {
      apply(TOOL_OF[button], cursor.x, cursor.y);
      render();
    } else if (button === 'l' || button === 'r') {
      setZoom(zoom + (button === 'l' ? 1 : -1));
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
      zoom = 1;
      resizeView(1);
      open = false;
      stroke = null;
      held = null;
      document.body.classList.remove('dev-mode');
      Handheld.hints([]);
      Handheld.badges([]);
    },
    render,
  };
}

// The blockade's swatch: the red cross the blocked cells show.
function paintCross(canvas) {
  const context = canvas.getContext('2d');
  context.strokeStyle = '#ff6b5e';
  context.lineWidth = 2;
  context.strokeRect(2, 2, 12, 12);
  context.beginPath();
  context.moveTo(4, 4); context.lineTo(12, 12);
  context.moveTo(12, 4); context.lineTo(4, 12);
  context.stroke();
}

function paintSwatch(canvas, art) {
  const context = canvas.getContext('2d');
  art.forEach((row, y) => [...row].forEach((pixel, x) => {
    if (!PALETTE[pixel]) return;
    context.fillStyle = PALETTE[pixel];
    context.fillRect(x, y, 1, 1);
  }));
}
