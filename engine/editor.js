// editor.js: Dev Mode. The game is stopped (no steps) while it is open.
// The header drops from the top: the scene being edited | the part of the game being
// edited (background, terrain, blockade, buildings, actors, logic), half and half, then a
// small button for the whole project: export it (the phone's share sheet, or a download)
// and import one (the current one is kept, and can come back: store.js).
// The footer, in one row: the part's material (terrain: the ground to paint with) | the
// tools, each a light face with its button and icon, A B C D in order: A pencil, B eraser,
// C bucket, then D. D held makes L and R walk the edits instead of zooming: L undoes, R
// redoes (a whole stroke, a bucket or a piece at a time), and their tabs show arrows
// while it is held; D alone does nothing. Tapping D's face undoes; Ctrl+Z undoes and
// Ctrl+Shift+Z or Ctrl+Y redo on a keyboard. The
// zoom grows out of the footer as tabs in the corners (L and a magnifier −, a magnifier +
// and R; lying, the tabs hang from the header, where L and R are on the console).
// L, R, A, B, C, D are the console's pictures of the real buttons (Handheld.art), in this page,
// so an open list goes over them; the console's hints show only while a list is open
// (A choose, B close).
// The drop-downs are our own (dropdown.js). Leaving is the console's: SYSTEM → Play Mode.
// - console buttons: the analog or D-pad moves the cursor a cell at a time (held, it
//   repeats); A paints, B erases (hold them while moving to keep going), C fills with the
//   bucket (in Actors, the hand: C on the hero opens who plays, on a door where it leads;
//   A puts the hero or a door, B takes a door away); D held: L undoes, R redoes; L / R zoom out / in, both held go back to the normal zoom and to the player;
//   in an open list up / down choose, A picks, B closes;
// - mouse: left button uses the tool picked in the footer (the pencil at first), right
//   erases, the wheel zooms, the middle button drags the scene around (a hand);
// - the gamepad's right stick is a mouse too (Handheld.on('aim')): it moves the pointer,
//   L2 or L3 is the left button and R2 or R3 the right one (left side left, right side
//   right: the user's choice), and A is the left button too while the pointer is on a button
//   of the header or footer (on the grid A paints, as ever). The pointer is ours, an arrow drawn here, for the
//   mouse as well (the system's is hidden in Dev Mode);
// - touch: a finger uses the tool picked in the footer.
// Only the buttons above are used: every other binding is the user's to decide.
// A first, provisional editor: its design is still to be agreed with the user.

import { TILE, bounds, BLOCKADES, readProject, projectText, actorAt } from './project.js';
import { canEnter, AS_BUILT } from './cells.js';
import { TILES } from './tiles.js';
import { PIECES } from './pieces.js';
import { paint, erase, fill, line, block, fillBlock, place, unplace, fillPieces, placeStart, chooseHero, createHistory, placeDoor, removeActor, leadTo } from './edit.js';
import { LOOKS } from './art.js';
import { draw, pieceImage, groundImage, heroImage, drawMark } from './render.js';
import { createDropdown } from './dropdown.js';

const REPEAT_DELAY = 250;   // ms before a held direction repeats...
const REPEAT_EVERY = 90;    // ...and between repeats
const PARTS = ['background', 'terrain', 'blockade', 'buildings', 'actors', 'logic'];
const WORKING = new Set(['terrain', 'blockade', 'buildings', 'actors']);   // the parts that can be edited yet
// Zoom (L out, R in; the mouse wheel): how many screens of the game fit on the screen.
// The canvas just gets more (or fewer) pixels; the CSS keeps it the screen's size.
const ZOOMS = [0.5, 1, 2, 4];
const HOME_HOLD = 400;      // ms holding L and R together: back to the normal zoom and to the player
const REACH = 8;            // cells the cursor may go past what is painted (so nobody gets lost in the void)

// The tools are buttons: A paints, B erases, C fills (the bucket). D held: L undoes, R redoes.
const TOOL_OF = { a: 'brush', b: 'eraser', c: 'bucket' };
// In Actors there is nothing to fill: C's slot is the hand there, which opens what is on a
// cell (the hero: who plays). Its tool keeps the bucket's name; only its look and job change.
const ICONS = {
  hand: '<path fill="currentColor" d="M7.2 1.6a1 1 0 0 1 2 0v5h.6V2.6a1 1 0 0 1 2 0v4.6h.5V4.4a1 1 0 0 1 2 0v5.4c0 3-2 5-4.9 5H8.6c-1.4 0-2.6-.7-3.4-1.9L2.3 8.6a1 1 0 0 1 1.6-1.2l1.4 1.7V3.4a1 1 0 0 1 2 0v3.3h-.1z"/>',
  brush: '<path fill="currentColor" d="M11.3 1.3a1 1 0 0 1 1.4 0l2 2a1 1 0 0 1 0 1.4l-8.5 8.5-3.6 1.2a.5.5 0 0 1-.6-.6l1.2-3.6zM10 4.6l-6.6 6.6-.7 2.1 2.1-.7L11.4 6z"/>',
  eraser: '<path fill="currentColor" d="M9.2 1.8a1.5 1.5 0 0 1 2.1 0l3 3a1.5 1.5 0 0 1 0 2.1L8.6 12.6H14v1.6H5.6l-3.9-3.9a1.5 1.5 0 0 1 0-2.1zM6 6.1l-3.2 3.2 3.4 3.3h.1L9.5 9.6z"/>',
  undo: '<path fill="currentColor" d="M5.3 2.3a.8.8 0 0 1 1.1 1.1L4.6 5.2h5.2a4.4 4.4 0 0 1 0 8.8H6.5v-1.6h3.3a2.8 2.8 0 0 0 0-5.6H4.6l1.8 1.8a.8.8 0 0 1-1.1 1.1L2 6z"/>',
  project: '<path fill="currentColor" d="M3 1.5h6.2L13 5.3v9.2H3zm1.6 1.6v9.8h6.8V6.2H8.3V3.1zM8 5.4l2.6 2.6-1.1 1.1-.7-.7v3.3H7.2V8.4l-.7.7-1.1-1.1z"/>',
  redo: '<g transform="matrix(-1 0 0 1 16 0)"><path fill="currentColor" d="M5.3 2.3a.8.8 0 0 1 1.1 1.1L4.6 5.2h5.2a4.4 4.4 0 0 1 0 8.8H6.5v-1.6h3.3a2.8 2.8 0 0 0 0-5.6H4.6l1.8 1.8a.8.8 0 0 1-1.1 1.1L2 6z"/></g>',
  bucket: '<path fill="currentColor" d="M6.6 1.2 13 7.6a1 1 0 0 1 0 1.4l-4.6 4.6a1 1 0 0 1-1.4 0L2 8.6a1 1 0 0 1 0-1.4l3.3-3.3-1-1zm-.2 4L3.6 8h7.9L6.4 2.9zM13.8 10.4s1.7 1.9 1.7 3a1.7 1.7 0 0 1-3.4 0c0-1.1 1.7-3 1.7-3z"/>',
};

export function createEditor({ canvas, context, world, project, Handheld, onChange, resizeView, store, fileName = 'project.json' }) {
  const t = Handheld.texts({
    pt: {
      scene: 'Cena', part: 'Parte', ground: 'Chão', piece: 'Peça',
      background: 'Fundo', terrain: 'Terreno', blockade: 'Bloqueio', buildings: 'Construções', actors: 'Atores', logic: 'Lógica',
      paint: 'Pintar', erase: 'Apagar', fill: 'Balde', hand: 'Mão', door: 'Porta', leadsTo: 'Leva para', nowhere: 'Não leva a lugar nenhum', arrival: 'Chegada', cancel: 'Cancelar', undo: 'Desfazer', hero: 'Herói', boy: 'Menino', girl: 'Menina', project: 'Projeto', export: 'Exportar projeto', import: 'Importar projeto', previous: 'Voltar ao projeto anterior', importFailed: 'Esse arquivo não é um projeto que esta versão lê.',
      notSaved: 'O mapa não está sendo salvo neste aparelho. Exporte o projeto para não perder.',
      importLoses: 'Não há espaço neste aparelho para guardar o projeto atual: se você importar, ele se perde. Importar mesmo assim?',
      previousFailed: 'Não deu para voltar: não há espaço neste aparelho para guardar o projeto atual.', open: 'Abrir', choose: 'Escolher', close: 'Fechar',
      solid: 'Sólido', veil: 'Véu', block: 'Bloquear', free: 'Liberar', zoom: 'Zoom',
    },
    en: {
      scene: 'Scene', part: 'Part', ground: 'Ground', piece: 'Piece',
      background: 'Background', terrain: 'Terrain', blockade: 'Blockade', buildings: 'Buildings', actors: 'Actors', logic: 'Logic',
      paint: 'Paint', erase: 'Erase', fill: 'Bucket', hand: 'Hand', door: 'Door', leadsTo: 'Leads to', nowhere: 'Leads nowhere', arrival: 'Arrival', cancel: 'Cancel', undo: 'Undo', hero: 'Hero', boy: 'Boy', girl: 'Girl', project: 'Project', export: 'Export project', import: 'Import project', previous: 'Back to the previous project', importFailed: 'That file is not a project this version reads.',
      notSaved: 'The map is not being saved on this device. Export the project so you do not lose it.',
      importLoses: 'There is no room on this device to keep the current project: if you import, it is lost. Import anyway?',
      previousFailed: 'Could not go back: there is no room on this device to keep the current project.', open: 'Open', choose: 'Choose', close: 'Close',
      solid: 'Solid', veil: 'Veil', block: 'Block', free: 'Free', zoom: 'Zoom',
    },
  });
  let open = false;
  let sceneId = world.player.scene;
  let part = 'terrain';
  let cursor = { x: 0, y: 0 };
  let camera = { x: 0, y: 0 };
  let tile = 'grass';
  let blockKind = 'solid';   // the blockade the pencil and the bucket put (project.js BLOCKADES)
  let piece = 'wall';        // the building piece placed by the pencil
  let tool = 'brush';        // mouse and touch: 'brush', 'eraser' or 'bucket' (buttons pick directly)
  let actorKind = 'hero';    // what A puts in Actors: the hero (the start) or a door
  let sheetDoor = null;      // the door whose sheet the hand opened: { door (its id), from (its scene), at (its cell) }
  let arrival = null;        // the same, while choosing the cell it leads to (in the scene picked)
  let using = matchMedia('(any-pointer: coarse)').matches ? 'touch' : 'mouse';   // 'pad', 'mouse' or 'touch'
  let stroke = null;         // the mouse or finger painting now: { id, tool, last }
  const history = createHistory();   // what D with L / R undoes and redoes, for as long as the page is open
  let held = null;           // the direction held on the console: { name, next }
  let zoom = 1;              // index in ZOOMS
  let bothSince = null;      // when L and R began to be held together

  // The header.
  const header = document.createElement('header');
  header.className = 'dev';
  const top = document.createElement('div');
  top.className = 'row';
  const notice = document.createElement('div');   // while the edits can't be saved (showSaved)
  notice.className = 'row notice';
  notice.hidden = true;
  header.append(top, notice);
  const groundTab = document.createElement('footer');   // the material and the tools
  groundTab.className = 'ground-tab';
  document.body.append(header, groundTab);
  // Zoom, small in the corners: one light button holding L / R (drawn by the console) and a
  // magnifier; tapped or clicked, it zooms too.
  const zoomIcons = [];   // the tabs' icons: a magnifier, or with D held an arrow
  const zoomSlot = (step, icon, side) => {
    const box = document.createElement('button');
    box.type = 'button';
    box.className = `zoom ${side}`;
    const face = document.createElement('span');
    face.className = 'zoom-face';
    const key = document.createElement('span');
    key.className = 'zoom-key';
    const lensIcon = document.createElement('span');
    lensIcon.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${icon}</svg>`;
    zoomIcons.push({ span: lensIcon, lens: icon, arrow: step > 0 ? ICONS.undo : ICONS.redo });
    // With D held, the tab walks the edits instead (L back, R forward).
    box.onclick = () => (Handheld.state.d ? (step > 0 ? undo() : redo()) : setZoom(zoom + step));
    box.addEventListener('keydown', (e) => e.preventDefault());   // Enter and Space are the console's
    side === 'left' ? face.append(key, lensIcon) : face.append(lensIcon, key);
    box.append(face);
    document.body.append(box);
    return key;
  };
  const lens = '<circle cx="6.5" cy="6.5" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 10l4.5 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';
  const zoomOut = zoomSlot(1, lens + '<path d="M4.3 6.5h4.4" stroke="currentColor" stroke-width="1.6"/>', 'left');
  const zoomIn = zoomSlot(-1, lens + '<path d="M4.3 6.5h4.4M6.5 4.3v4.4" stroke="currentColor" stroke-width="1.6"/>', 'right');
  const zoomTabs = [zoomOut, zoomIn].map((key) => key.closest('.zoom'));

  const sceneMenu = createDropdown({ className: 'scene', label: () => t('scene'), onToggle: () => hints(), onPick: (id) => { if (id !== sceneId) goToScene(id); } });
  const partMenu = createDropdown({ className: 'part', label: () => t('part'), onToggle: () => hints(), onPick: (name) => { part = name; texts(); } });
  const groundMenu = createDropdown({ className: 'ground', label: () => t('ground'), onToggle: () => hints(), onPick: (name) => { tile = name; if (tool === 'eraser') tool = 'brush'; texts(); render(); } });
  // Blockade: only two kinds — solid (nobody walks, never see-through) and veil
  // (walkable; dithers away around the hero beneath it). See project.js.
  const blockMenu = createDropdown({ className: 'ground', label: () => t('blockade'), onToggle: () => hints(), onPick: (kind) => { blockKind = kind; if (tool === 'eraser') tool = 'brush'; texts(); render(); } });
  // Buildings: the kit's pieces (pieces.js), each with its picture.
  const pieceMenu = createDropdown({ className: 'ground', label: () => t('piece'), onToggle: () => hints(), onPick: (name) => { piece = name; if (tool === 'eraser') tool = 'brush'; texts(); render(); } });
  const projectMenu = createDropdown({ className: 'project', label: () => t('project'), onToggle: () => hints(), icon: ICONS.project, onPick: (action) => whenLetGo({ export: exportProject, import: () => importInput.click(), previous: previousProject }[action]) });
  top.append(sceneMenu.root, partMenu.root, projectMenu.root);
  const importInput = document.createElement('input');
  importInput.type = 'file';
  importInput.accept = '.json,application/json';
  importInput.hidden = true;
  importInput.onchange = () => {
    const file = importInput.files[0];
    importInput.value = '';
    if (file) file.text().then(importProject);
  };
  header.append(importInput);
  // Runs `action` when A is let go, or at once if A isn't what picked it (a tap, a click).
  // Browsers open files and the share sheet only for a touch that has just ended: when A goes
  // down on the screen, the last one may be long gone.
  let onLetGo = null;
  function whenLetGo(action) {
    if (Handheld.state.a) onLetGo = action;
    else action();
  }
  // Actors: the hero for now. Picking one changes who plays; A puts the hero (where a new
  // game begins) on the cursor's cell.
  const heroMenu = createDropdown({ className: 'ground', label: () => t('hero'), onToggle: () => hints(), onPick: (look) => {
    if (tool === 'eraser') tool = 'brush';
    actorKind = look === 'door' ? 'door' : 'hero';
    if (actorKind === 'hero') {
      if (history.changeStart(project, world.player, () => chooseHero(project, world.player, look))) onChange();
      history.end();
    }
    texts();
    render();
  } });
  // A door's sheet, opened by the hand: the scenes it may lead to. Picking one goes there,
  // and A (or a click) marks the cell it leads to.
  const doorMenu = createDropdown({ className: 'ground', label: () => t('leadsTo'), onPick: (id) => chooseArrival(id), onToggle: () => {
    if (!doorMenu.isOpen && !arrival) texts();   // closed without a pick: back to the actors' list
    hints();
  } });
  doorMenu.root.hidden = true;
  groundTab.append(groundMenu.root, blockMenu.root, pieceMenu.root, heroMenu.root, doorMenu.root);
  // The tools: a light face each, room for its button (the console draws it) and an icon.
  const toolFaces = Object.entries(TOOL_OF).map(([button, name]) => {
    const face = document.createElement('button');
    face.type = 'button';
    face.className = 'tool-face';
    const key = document.createElement('span');
    key.className = 'zoom-key';
    const icon = document.createElement('span');
    icon.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[name]}</svg>`;
    face.append(key, icon);
    face.onclick = () => {
      tool = name;   // in Actors the bucket's slot is the hand
      use(matchMedia('(any-pointer: coarse)').matches ? 'touch' : 'mouse');   // tapped or clicked
      texts();
      render();
    };
    face.addEventListener('keydown', (e) => e.preventDefault());   // Enter and Space are the console's
    groundTab.append(face);
    return { button, name, face, key, icon };
  });
  // Undo: D, or a tap on its face (it is not a tool: it acts at once).
  const undoFace = document.createElement('button');
  undoFace.type = 'button';
  undoFace.className = 'tool-face';
  const undoKey = document.createElement('span');
  undoKey.className = 'zoom-key';
  const undoIcon = document.createElement('span');
  undoIcon.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS.undo}</svg>`;
  undoFace.append(undoKey, undoIcon);
  undoFace.onclick = undo;
  undoFace.addEventListener('keydown', (e) => e.preventDefault());   // Enter and Space are the console's
  groundTab.append(undoFace);
  document.addEventListener('keydown', (e) => {
    if (!open || !(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); redo(); }
  });

  // The pointer: our arrow, moved by the mouse or the right stick.
  const pointer = document.createElement('div');
  pointer.className = 'ui-pointer';
  pointer.hidden = true;
  const ARROW = '<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M1.5 1.5v14.5l4-3.8 2.9 6.3 2.8-1.3-2.9-6.2h5.6z" fill="#fff5dd" stroke="#14232b" stroke-width="1.5" stroke-linejoin="round"/></svg>';
  // The hand, while the middle button drags the scene: centred on the point, not at a tip.
  const HAND = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.2 9.5V5a1.3 1.3 0 0 1 2.6 0v3.5V3.4a1.3 1.3 0 0 1 2.6 0v5.1V4.2a1.3 1.3 0 0 1 2.6 0v4.9V6.4a1.3 1.3 0 0 1 2.6 0v6.4c0 3.3-2.3 5.7-5.5 5.7h-1c-1.9 0-3.3-.8-4.4-2.4L3.4 12.6a1.3 1.3 0 0 1 2.1-1.5l.7 1z" fill="#fff5dd" stroke="#14232b" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  pointer.innerHTML = ARROW;
  document.body.append(pointer);
  let point = { x: innerWidth / 2, y: innerHeight / 2 };
  let aim = { x: 0, y: 0, click: false, right: false };
  let aimStroke = null;      // a gamepad click held on the grid: { button, tool, last }
  let hovered = null;        // what the right stick points at
  let aimPointed = false;    // the right stick moved the pointer last (not the mouse, not the D-pad)
  let lastTick = null;
  function placePointer(x, y) {
    point = { x: Math.min(innerWidth - 1, Math.max(0, x)), y: Math.min(innerHeight - 1, Math.max(0, y)) };
    pointer.style.transform = `translate(${point.x}px, ${point.y}px)`;
    pointer.hidden = !open;
  }
  document.addEventListener('pointermove', (e) => {
    aimPointed = false;
    if (e.pointerType === 'mouse') placePointer(e.clientX, e.clientY);
    else pointer.hidden = true;
  }, true);
  document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') pointer.hidden = true; }, true);
  document.documentElement.addEventListener('mouseleave', () => { if (!aim.x && !aim.y) pointer.hidden = true; });

  // The right stick: faster the further it leans (squared, for fine aim near the middle).
  function moveAim(now) {
    const dt = lastTick === null ? 0 : Math.min(50, now - lastTick);
    lastTick = now;
    if (!aim.x && !aim.y) return;
    const speed = Math.min(innerWidth, innerHeight) * 1.4 / 1000;   // px per ms at full tilt
    const lean = Math.hypot(aim.x, aim.y);
    placePointer(point.x + aim.x * lean * speed * dt, point.y + aim.y * lean * speed * dt);
    hoverAim();
  }
  function hoverAim() {
    const target = document.elementFromPoint(point.x, point.y);
    if (target === canvas) {
      const before = cursor.x + ',' + cursor.y;
      pointAt({ clientX: point.x, clientY: point.y });
      if (aimStroke && before !== cursor.x + ',' + cursor.y && aimStroke.tool !== 'bucket') {
        for (const cell of line(aimStroke.last ?? cursor, cursor)) apply(aimStroke.tool, cell.x, cell.y);
        aimStroke.last = { ...cursor };
      }
      render();
    }
    // A list's option lights up under the pointer, as under the mouse.
    const option = target?.closest?.('.dd-option') ?? null;
    if (option && option !== hovered) option.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    hovered = option;
  }
  // As with the mouse: the left click uses the tool picked in the footer (and clicks
  // controls), the right one erases on the grid and does nothing on a control.
  Handheld.on('aim', (x, y, click, right) => {
    if (!open) return;
    const was = aim;
    aim = { x, y, click, right };
    if (x || y) {
      use('mouse');
      aimPointed = true;
    }
    // The stroke ends when the click that began it lets go.
    if (aimStroke && !(aimStroke.button === 'left' ? click : right)) {
      aimStroke = null;
      history.end();
    }
    const pressed = (click && !was.click) ? 'left' : (right && !was.right) ? 'right' : null;
    if (pressed) {
      use('mouse');
      pointer.hidden = false;
      const target = document.elementFromPoint(point.x, point.y);
      if (target === canvas) {
        if (!WORKING.has(part) || aimStroke) return;
        const using = pressed === 'right' ? 'eraser' : tool;
        const reached = pointAt({ clientX: point.x, clientY: point.y });
        if (arrival) {   // as with the mouse: left marks where the door leads, right cancels
          if (reached) endArrival(pressed === 'left');
          return;
        }
        apply(using, cursor.x, cursor.y);
        aimStroke = { button: pressed, tool: using, last: { ...cursor } };
        render();
      } else if (target && pressed === 'left') {
        target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));   // closes an open list elsewhere
        (target.closest('button, .dd-option') ?? target).click();
      }
    }
  });

  // The drop-downs: one open list at a time; console buttons choose in it (up, down, A, B).
  const menus = [sceneMenu, partMenu, projectMenu, groundMenu, blockMenu, pieceMenu, heroMenu, doorMenu];
  const openMenu = () => menus.find((menu) => menu.isOpen) ?? null;

  function texts() {
    notice.textContent = t('notSaved');
    sceneMenu.set(project.scenes.map((scene) => ({ value: scene.id, label: scene.name })), sceneId);
    const actions = store.hasKept ? ['export', 'import', 'previous'] : ['export', 'import'];
    projectMenu.set(actions.map((action) => ({ value: action, label: t(action) })), null);
    partMenu.set(PARTS.map((name) => ({ value: name, label: t(name), disabled: !WORKING.has(name) })), part);
    groundMenu.set(Object.entries(TILES).map(([name, { label }]) => ({
      value: name,
      label: label[Handheld.language] || label.en,
      swatch: (c) => c.getContext('2d').drawImage(groundImage(name), 0, 0),
    })), tile);
    blockMenu.set(Object.keys(BLOCKADES).map((kind) => ({
      value: kind,
      label: t(kind),
      swatch: (c) => drawMark(c.getContext('2d'), kind, 0, 0, 2),
    })), blockKind);
    pieceMenu.set(Object.entries(PIECES).map(([name, { label }]) => ({
      value: name,
      label: label[Handheld.language] || label.en,
      swatch: (c) => paintPiece(c, name),
    })), piece);
    groundMenu.root.hidden = part !== 'terrain';
    blockMenu.root.hidden = part !== 'blockade';
    heroMenu.set([...Object.keys(LOOKS).map((look) => ({
      value: look,
      label: t(look),
      swatch: (c) => c.getContext('2d').drawImage(heroImage(look), 0, 0),
    })), { value: 'door', label: t('door'), swatch: (c) => paintPiece(c, 'door') }], actorKind === 'door' ? 'door' : project.start.look);
    doorMenu.set(project.scenes.map((s) => ({ value: s.id, label: s.name })), null);
    pieceMenu.root.hidden = part !== 'buildings';
    const sheet = doorMenu.isOpen;   // the door's sheet takes the actors' list's place while open
    heroMenu.root.hidden = part !== 'actors' || sheet;
    doorMenu.root.hidden = part !== 'actors' || !sheet;
    hints();
  }
  Handheld.on('language', texts);
  // Turning the phone moves the bars: the zoom tabs follow them once the new layout is in.
  addEventListener('resize', () => requestAnimationFrame(hints));

  // The pictures of the buttons on the zoom tabs and the tools (L, R, A, B, C, D), from the
  // console; drawn again when they change (colour, profile, the phone turned).
  const keySlots = [{ key: zoomOut, button: 'l' }, { key: zoomIn, button: 'r' }, ...toolFaces, { key: undoKey, button: 'd' }];
  function keyArt() {
    for (const { key, button } of keySlots) {
      const src = Handheld.art(button);
      if (!src) { key.replaceChildren(); continue; }
      let img = key.querySelector('img');
      if (!img) {
        img = document.createElement('img');
        img.alt = '';
        key.replaceChildren(img);
      }
      if (img.src !== src) img.src = src;
    }
  }
  Handheld.on('art', keyArt);
  keyArt();

  // The tool faces, where the zoom tabs hang, and the console's hints while a list is open.
  function hints() {
    if (!open) return;
    document.documentElement.style.setProperty('--header-height', header.offsetHeight + 'px');   // where the lying zoom tabs hang
    document.documentElement.style.setProperty('--ground-height', groundTab.offsetHeight + 'px');   // where the standing ones stand
    const blockade = part === 'blockade';
    const hand = part === 'actors';
    for (const { name, face, icon } of toolFaces) {
      // Buttons use the tools directly; mouse and touch pick one by tapping its face.
      face.classList.toggle('on', using !== 'pad' && tool === name);
      const shown = name === 'bucket' && hand ? 'hand' : name;
      if (icon.dataset.shown !== shown) { icon.dataset.shown = shown; icon.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${ICONS[shown]}</svg>`; }
      face.setAttribute('aria-label', t({ brush: blockade ? 'block' : 'paint', eraser: blockade ? 'free' : 'erase', bucket: 'fill', hand: 'hand' }[shown]));
    }
    undoFace.setAttribute('aria-label', t('undo'));
    let shown = [];
    if (using === 'pad' && openMenu()) shown = [{ button: 'a', text: t('choose') }, { button: 'b', text: t('close') }];
    else if (arrival) shown = [{ button: 'a', text: t('arrival') }, { button: 'b', text: t('cancel') }];
    else if (part === 'actors') {
      // A door under the cursor says where it leads (the hand, C, changes it).
      const door = actorAt(scene(), cursor.x, cursor.y);
      if (door?.kind === 'door') {
        const to = door.to && project.scenes.find((s) => s.id === door.to.scene);
        shown = [{ button: 'c', text: to ? t('leadsTo') + ' ' + to.name : t('nowhere') }];
      }
    }
    Handheld.hints(shown);
  }
  function use(kind) {
    if (kind === using) return;
    using = kind;
    texts();
  }

  // An open list takes the console's buttons: up / down choose, A picks, B closes.
  function listPress(menu, button) {
    if (button === 'up' || button === 'down') menu.move(button === 'down' ? 1 : -1);
    else if (button === 'a') menu.pick();
    else if (button === 'b') menu.close();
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
    history.end();
    sceneId = id;
    const s = scene();
    const box = bounds(s) ?? { left: 0, top: 0, right: 0, bottom: 0 };
    cursor = place ?? { x: Math.floor((box.left + box.right) / 2), y: Math.floor((box.top + box.bottom) / 2) };
    centre();
    texts();
    render();
  }

  // What the header and the footer cover, in canvas pixels: the cursor is kept clear of them.
  function covered() {
    const perCss = canvas.height / (canvas.clientHeight || canvas.height);
    const short = Math.min(innerWidth, innerHeight);
    return { top: Math.ceil(header.offsetHeight * perCss), bottom: Math.ceil(groundTab.offsetHeight * perCss), side: TILE / 2 };
  }
  // A scene has no edges: in Dev Mode the camera goes anywhere (whole pixels only).
  function clampEdit() {
    camera = { x: Math.round(camera.x), y: Math.round(camera.y) };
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
    // The zoom tabs reach into the grid from the corners: a cursor in a tab's columns
    // keeps clear of it too, not only of the bar it hangs from.
    const box = canvas.getBoundingClientRect();
    const perCss = canvas.height / (box.height || canvas.height);
    const x0 = px - camera.x;
    for (const tab of zoomTabs) {
      const r = tab.getBoundingClientRect();
      if (!r.width) continue;
      if (x0 + TILE <= (r.left - box.left) * perCss || x0 >= (r.right - box.left) * perCss) continue;
      const tabTop = (r.top - box.top) * perCss;
      const tabBottom = (r.bottom - box.top) * perCss;
      if (tabTop + tabBottom < v.height) margin.top = Math.max(margin.top, tabBottom + TILE / 2);   // hangs from the top
      else margin.bottom = Math.max(margin.bottom, v.height - tabTop + TILE / 2);
    }
    if (py - camera.y < margin.top) camera.y = py - margin.top;
    if (py + TILE - camera.y > v.height - margin.bottom) camera.y = py + TILE - v.height + margin.bottom;
    clampEdit();
  }

  // Back to the normal zoom, with the cursor on the player (in their scene).
  function goHome() {
    zoom = 1;
    resizeView(ZOOMS[zoom]);
    goToScene(world.player.scene, { x: world.player.x, y: world.player.y });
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
    if (part === 'actors') {
      // The hand (C): on the hero, open who plays; on a door, its sheet (where it leads).
      // Changes nothing by itself.
      if (using === 'bucket') {
        const door = actorAt(s, x, y);
        if (door?.kind === 'door') {
          sheetDoor = { door: door.id, from: sceneId, at: { x, y } };
          doorMenu.root.hidden = false;
          heroMenu.root.hidden = true;
          doorMenu.open();
        } else if (sceneId === project.start.scene && x === project.start.x && y === project.start.y) heroMenu.open();
        return false;
      }
      // A door: A puts one, B takes the actor on the cell away.
      if (actorKind === 'door' || using === 'eraser') {
        const changed = history.change(s, () => (using === 'eraser' ? removeActor(s, x, y) : using === 'brush' && placeDoor(project, s, x, y)));
        if (changed) onChange();
        return changed;
      }
      // A (the pencil) puts the hero on the cell, if the hero can be there.
      const moved = using === 'brush' && heroFits(x, y) && history.changeStart(project, world.player, () => placeStart(project, world.player, sceneId, x, y));
      if (moved) onChange();
      return moved;
    }
    const changed = history.change(s, () => {
      if (part === 'blockade') return using === 'eraser' ? block(s, x, y, null) : using === 'bucket' ? fillBlock(s, x, y, blockKind) > 0 : block(s, x, y, blockKind);
      if (part === 'buildings') return using === 'eraser' ? unplace(s, x, y) : using === 'bucket' ? fillPieces(s, x, y, piece) > 0 : place(s, x, y, piece);
      return using === 'eraser' ? erase(s, x, y) : using === 'bucket' ? fill(s, x, y, tile) > 0 : paint(s, x, y, tile);
    });
    if (changed) onChange();
    return changed;
  }

  // Export: the project as a file, like the cartridge's own project.json. On a phone, the
  // share sheet (Files, Drive, a message...); elsewhere, or if sharing can't, a download.
  async function exportProject() {
    const file = new File([projectText(project)], fileName, { type: 'application/json' });
    if (matchMedia('(any-pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: fileName });
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;   // the player closed the share sheet
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  // Import: a project file takes this one's place. This one is kept (store.js); when it can't
  // be, the player decides.
  function importProject(text) {
    let next;
    try {
      next = readProject(JSON.parse(text));
    } catch (error) {
      console.warn('editor: not a project this engine reads:', error);
      alert(t('importFailed'));
      return;
    }
    if (!store.keep(project) && !confirm(t('importLoses'))) return;
    replaceProject(next);
  }
  // The one before comes back (after an import, or a newer map from the cartridge), and this
  // one is kept in its turn (store.js).
  function previousProject() {
    const next = store.previous(project);
    if (next) replaceProject(next);
    else alert(t('previousFailed'));
  }
  // Another project takes this one's place. The player starts over at its start; undo starts
  // empty. It counts as new as this one, or the next visit would take it for an old map and
  // put the cartridge's own back.
  function replaceProject(next) {
    next.revision = Math.max(next.revision, project.revision);
    for (const key of Object.keys(project)) delete project[key];
    Object.assign(project, next);
    history.clear();
    const { scene: id, x, y, look } = project.start;
    Object.assign(world.player, { scene: id, x, y, look, facing: 'down', walking: null });
    world.things = {};
    world.cells = {};
    onChange();
    goToScene(id, { x, y });
  }

  // Where a door leads: its sheet picked a scene; the editor goes there and A (or a click)
  // marks the cell, then comes back to the door. B cancels. A cell where the hero can't be
  // is not taken: the cursor is red there.
  function chooseArrival(id) {
    if (!sheetDoor) return;
    arrival = sheetDoor;
    sheetDoor = null;
    const door = project.scenes.find((x) => x.id === arrival.from)?.actors.find((a) => a.id === arrival.door);
    goToScene(id, door?.to?.scene === id ? { x: door.to.x, y: door.to.y } : undefined);
  }
  const heroFits = (x, y) => canEnter(AS_BUILT, scene(), x, y);
  function endArrival(mark) {
    if (!arrival) return;
    if (mark && !heroFits(cursor.x, cursor.y)) return render();
    const { door, from, at } = arrival;
    arrival = null;
    if (mark) {
      const origin = project.scenes.find((x) => x.id === from);
      const changed = origin && history.change(origin, () => leadTo(origin, door, { scene: sceneId, x: cursor.x, y: cursor.y }));
      history.end();
      if (changed) onChange();
    }
    goToScene(from, at);
  }

  // Undo: the last action comes off, in its scene (the editor goes there if it is not
  // the one open).
  function undo() { travel(history.undo(project, world.player)); }
  function redo() { travel(history.redo(project, world.player)); }
  function travel(id) {
    if (!open || id === null) return;
    if (id !== sceneId) goToScene(id);
    onChange();
    texts();   // the hero's list follows an undone or redone pick of place
    render();
  }
  // D held: L and R's tabs show the arrows of undo and redo instead of the magnifiers.
  function arrows(on) {
    for (const { span, lens, arrow } of zoomIcons) span.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${on ? arrow : lens}</svg>`;
  }

  // Red cursor when what happens now (or next) erases, or where the hero can't be: a door
  // doesn't lead there, and A doesn't put the hero there.
  function redCursor() {
    if (arrival) return !heroFits(cursor.x, cursor.y);
    // On the console's buttons no tool is picked: A paints, and B erases while it is held.
    const now = stroke ? stroke.tool : using !== 'pad' ? tool : Handheld.state.b ? 'eraser' : 'brush';
    if (now === 'eraser') return true;
    return now === 'brush' && part === 'actors' && actorKind === 'hero' && !heroFits(cursor.x, cursor.y);
  }
  function render() {
    if (!open) return;
    draw(context, world, project, { sceneId, camera, grid: true, blockade: part === 'blockade', actors: part === 'actors' || Boolean(arrival), cursor: { ...cursor, red: redCursor() } });
    hints();   // what the cell under the cursor says (a door: where it leads)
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
  // How far the cursor may go: what is painted (or the player's cell, if nothing is),
  // widened by REACH. Painting near the edge widens it, so a scene can still grow anywhere.
  function reach() {
    const s = scene();
    const me = world.player.scene === sceneId ? world.player : cursor;
    const box = bounds(s) ?? { left: me.x, top: me.y, right: me.x, bottom: me.y };
    return { left: box.left - REACH, top: box.top - REACH, right: box.right + REACH, bottom: box.bottom + REACH };
  }
  function within(cell) {
    const r = reach();
    return cell.x >= r.left && cell.x <= r.right && cell.y >= r.top && cell.y <= r.bottom;
  }
  function pointAt(e) {
    const cell = cellAt(e);
    if (!within(cell)) return false;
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
  // The middle button drags the scene (classic panning), with a hand for a pointer. The view
  // keeps some of the reachable area on screen, so it can't be dragged off into the void.
  let pan = null;            // { id, x, y }: where the drag was last, in page pixels
  canvas.addEventListener('mousedown', (e) => { if (open && e.button === 1) e.preventDefault(); });   // no autoscroll
  canvas.addEventListener('pointerdown', (e) => {
    if (!open || e.button !== 1 || pan || stroke) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    use('mouse');
    pan = { id: e.pointerId, x: e.clientX, y: e.clientY };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a pointer already gone */ }
    pointer.innerHTML = HAND;
    pointer.classList.add('hand');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pan || e.pointerId !== pan.id) return;
    e.stopImmediatePropagation();
    const perCss = canvas.height / (canvas.clientHeight || canvas.height);
    camera.x -= (e.clientX - pan.x) * perCss;
    camera.y -= (e.clientY - pan.y) * perCss;
    pan.x = e.clientX;
    pan.y = e.clientY;
    const r = reach();
    const v = view();
    camera.x = Math.min(Math.max(camera.x, (r.left + 1) * TILE - v.width), r.right * TILE);
    camera.y = Math.min(Math.max(camera.y, (r.top + 1) * TILE - v.height), r.bottom * TILE);
    clampEdit();
    render();
  });
  const endPan = (e) => {
    if (!pan || e.pointerId !== pan.id) return;
    pan = null;
    pointer.innerHTML = ARROW;
    pointer.classList.remove('hand');
  };
  canvas.addEventListener('pointerup', endPan);
  canvas.addEventListener('pointercancel', endPan);
  canvas.addEventListener('pointerdown', (e) => {
    if (!open || stroke || pan || e.button === 1 || !WORKING.has(part)) return;
    e.preventDefault();
    const mouse = e.pointerType === 'mouse';
    use(mouse ? 'mouse' : 'touch');
    if (arrival) {   // a click marks where the door leads (the right button cancels)
      if (pointAt(e)) endArrival(!(mouse && e.button === 2));
      return;
    }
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
      history.end();
      render();
    }
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  // The console's buttons on the grid.
  const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function moveCursor(name) {
    const [dx, dy] = STEP[name];
    const next = { x: cursor.x + dx, y: cursor.y + dy };
    if (!within(next)) return;
    cursor = next;
    if (Handheld.state.a) apply('brush', cursor.x, cursor.y);
    else if (Handheld.state.b) apply('eraser', cursor.x, cursor.y);
    showCursor();
    render();
  }
  // What A clicks when the right stick's pointer is on a control (a drop-down, an option,
  // a tool, a zoom tab); null on the grid or with the pointer away.
  function controlUnderAim() {
    if (!aimPointed || pointer.hidden) return null;
    const target = document.elementFromPoint(point.x, point.y);
    if (!target || target === canvas) return null;
    return target.closest('button, .dd-option');
  }
  Handheld.on('press', (button) => {
    if (!open) return;
    const control = button === 'a' ? controlUnderAim() : null;
    if (control) {
      control.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));   // closes an open list elsewhere
      control.click();
      return;
    }
    use('pad');
    const menu = openMenu();
    if (menu) return listPress(menu, button);
    // Choosing where a door leads: A marks the cell, B goes back without changing it.
    if (arrival && (button === 'a' || button === 'b')) return endArrival(button === 'a');
    if (STEP[button]) {
      aimPointed = false;
      moveCursor(button);
      held = { name: button, next: performance.now() + REPEAT_DELAY };
    } else if (TOOL_OF[button] && WORKING.has(part)) {
      apply(TOOL_OF[button], cursor.x, cursor.y);
      render();
    } else if (button === 'd') {
      arrows(true);   // alone it does nothing: it changes what L and R do
    } else if ((button === 'l' || button === 'r') && Handheld.state.d) {
      button === 'l' ? undo() : redo();
    } else if (button === 'l' || button === 'r') {
      setZoom(zoom + (button === 'l' ? 1 : -1));
    }
  });
  Handheld.on('release', (button) => {
    if (held?.name === button) held = null;
    if (TOOL_OF[button]) history.end();   // A, B or C let go: the action is over
    if (button === 'd') arrows(false);
    if (open && button === 'b') render();
    if (button === 'a' && onLetGo) {
      const action = onLetGo;
      onLetGo = null;
      action();
    }
  });
  function tick(now) {
    if (!open) return;
    requestAnimationFrame(tick);
    moveAim(now);
    // L and R held together: back home.
    if (Handheld.state.l && Handheld.state.r && !Handheld.state.d) {
      bothSince ??= now;
      if (now - bothSince >= HOME_HOLD) {
        bothSince = Infinity;   // once per hold
        goHome();
      }
    } else bothSince = null;
    if (held && !openMenu() && Handheld.state[held.name] && now >= held.next) {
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
      menus.forEach((menu) => menu.close());
      pointer.hidden = true;
      aim = { x: 0, y: 0, click: false, right: false };
      aimStroke = null;
      lastTick = null;
      zoom = 1;
      bothSince = null;
      resizeView(1);
      open = false;
      stroke = null;
      held = null;
      sheetDoor = null;
      arrival = null;
      onLetGo = null;
      arrows(false);
      document.body.classList.remove('dev-mode');
      Handheld.hints([]);
    },
    render,
    // The last edits were saved on the device (main.js saveCopy), or they couldn't be: the
    // header says so for as long as that lasts.
    showSaved(saved) {
      if (notice.hidden === saved) return;
      notice.hidden = saved;
      render();
    },
  };
}

// A piece's swatch: its picture alone, pixel for pixel; a tall one (a tree, a lamp) shows
// its top, the part that tells it apart.
function paintPiece(canvas, name) {
  const image = pieceImage(name);
  const context = canvas.getContext('2d');
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, image.width, Math.min(16, image.height), (16 - image.width) / 2, 0, image.width, Math.min(16, image.height));
}
