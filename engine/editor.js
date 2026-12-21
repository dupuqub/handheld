// editor.js: Dev Mode. The game is stopped (no steps) while it is open. A header drops
// from the top: the scenes drop-down, the tile palette (only grass yet), the eraser and
// Play (leave Dev Mode). The canvas then edits the terrain:
// - mouse: left button paints, right button erases (drag to keep going);
// - touch: a finger paints with the chosen tool (or erases with the eraser);
// - console buttons: the analog or D-pad moves the cursor a cell at a time (held: it
//   repeats), A paints and B erases (hold them while moving to keep going), L and R
//   change scene.
// It is a first, provisional editor: its design is still to be agreed with the user.

import { TILE } from './project.js';
import { TILES, PALETTE } from './tiles.js';
import { paint, erase, line } from './edit.js';
import { draw, followCamera, clampCamera } from './render.js';

const REPEAT_DELAY = 250;   // ms before a held direction repeats...
const REPEAT_EVERY = 90;    // ...and between repeats

export function createEditor({ canvas, context, world, project, Handheld, onChange, onLeave }) {
  const t = Handheld.texts({
    pt: { scene: 'Cena', erase: 'Borracha', play: 'Jogar', title: 'Dev Mode' },
    en: { scene: 'Scene', erase: 'Eraser', play: 'Play', title: 'Dev Mode' },
  });
  let open = false;
  let sceneId = world.player.scene;
  let cursor = { x: 0, y: 0 };
  let camera = { x: 0, y: 0 };
  let tool = 'paint';      // 'paint' or 'erase'
  let tile = 'grass';
  let stroke = null;       // the mouse or finger painting now: { id, tool }
  let held = null;         // the direction held on the console: { name, next }

  // The header.
  const header = document.createElement('header');
  header.className = 'dev';
  header.innerHTML = `<select aria-label=""></select>
    <button type="button" class="tile"><canvas width="${TILE}" height="${TILE}"></canvas><span></span></button>
    <button type="button" class="erase">⌫ <span></span></button>
    <button type="button" class="leave">▶ <span></span></button>`;
  document.body.append(header);
  const select = header.querySelector('select');
  const tileButton = header.querySelector('.tile');
  const eraseButton = header.querySelector('.erase');
  const leaveButton = header.querySelector('.leave');
  paintSwatch(tileButton.querySelector('canvas'), TILES[tile].variants[0].art);

  function texts() {
    select.setAttribute('aria-label', t('scene'));
    select.replaceChildren(...project.scenes.map((scene) => new Option(scene.name, scene.id, false, scene.id === sceneId)));
    const label = TILES[tile].label;
    tileButton.querySelector('span').textContent = label[Handheld.language] || label.en;
    eraseButton.querySelector('span').textContent = t('erase');
    leaveButton.querySelector('span').textContent = t('play');
    tileButton.setAttribute('aria-pressed', String(tool === 'paint'));
    eraseButton.setAttribute('aria-pressed', String(tool === 'erase'));
  }
  Handheld.on('language', texts);

  select.onchange = () => goToScene(select.value);
  tileButton.onclick = () => { tool = 'paint'; texts(); render(); };
  eraseButton.onclick = () => { tool = 'erase'; texts(); render(); };
  leaveButton.onclick = () => onLeave();
  // Keep the console's buttons for the canvas, not the header's focused element.
  for (const element of [select, tileButton, eraseButton, leaveButton]) element.addEventListener('keydown', (e) => e.preventDefault());

  function scene() {
    return project.scenes.find(s => s.id === sceneId);
  }
  function view() {
    return { width: canvas.width, height: canvas.height };
  }

  function goToScene(id, at) {
    if (!project.scenes.some(s => s.id === id)) return;
    sceneId = id;
    const s = scene();
    cursor = at ?? { x: Math.floor(s.width / 2), y: Math.floor(s.height / 2) };
    camera = followCamera(s, { x: cursor.x * TILE + TILE / 2, y: cursor.y * TILE + TILE / 2 }, view());
    texts();
    render();
  }

  // Keeps the cursor on screen (the header covers the top two cells).
  function showCursor() {
    const v = view();
    const margin = { left: TILE, right: TILE, top: TILE * 3, bottom: TILE };
    const px = cursor.x * TILE;
    const py = cursor.y * TILE;
    if (px - camera.x < margin.left) camera.x = px - margin.left;
    if (px + TILE - camera.x > v.width - margin.right) camera.x = px + TILE - v.width + margin.right;
    if (py - camera.y < margin.top) camera.y = py - margin.top;
    if (py + TILE - camera.y > v.height - margin.bottom) camera.y = py + TILE - v.height + margin.bottom;
    camera = clampCamera(scene(), camera, v);
  }

  function apply(using, x, y) {
    const s = scene();
    const changed = using === 'erase' ? erase(s, x, y) : paint(s, x, y, tile);
    if (changed) onChange();
    return changed;
  }

  function render() {
    if (!open) return;
    draw(context, world, project, { sceneId, camera, grid: true, cursor: { ...cursor, erase: (stroke?.tool ?? tool) === 'erase' } });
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
    if (!open || stroke) return;
    e.preventDefault();
    stroke = { id: e.pointerId, tool: e.button === 2 ? 'erase' : tool, last: null };
    canvas.setPointerCapture(e.pointerId);
    if (pointAt(e)) {
      apply(stroke.tool, cursor.x, cursor.y);
      stroke.last = { ...cursor };
    }
    render();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!open || (stroke && e.pointerId !== stroke.id)) return;
    const before = cursor.x + ',' + cursor.y;
    if (!pointAt(e) || before === cursor.x + ',' + cursor.y) return;
    // A fast finger or mouse skips cells between two events: fill the line between them.
    if (stroke) {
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

  // The console's buttons.
  const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  function moveCursor(name) {
    const s = scene();
    const [dx, dy] = STEP[name];
    cursor = { x: Math.min(s.width - 1, Math.max(0, cursor.x + dx)), y: Math.min(s.height - 1, Math.max(0, cursor.y + dy)) };
    if (Handheld.state.a) apply('paint', cursor.x, cursor.y);
    else if (Handheld.state.b) apply('erase', cursor.x, cursor.y);
    showCursor();
    render();
  }
  Handheld.on('press', (button) => {
    if (!open) return;
    if (STEP[button]) {
      moveCursor(button);
      held = { name: button, next: performance.now() + REPEAT_DELAY };
    } else if (button === 'a' || button === 'b') {
      apply(button === 'a' ? 'paint' : 'erase', cursor.x, cursor.y);
      render();
    } else if (button === 'l' || button === 'r') {
      const i = project.scenes.findIndex(s => s.id === sceneId);
      const n = project.scenes.length;
      goToScene(project.scenes[(i + (button === 'r' ? 1 : -1) + n) % n].id);
    }
  });
  Handheld.on('release', (button) => {
    if (held?.name === button) held = null;
  });
  function tick(now) {
    if (!open) return;
    requestAnimationFrame(tick);
    if (held && Handheld.state[held.name] && now >= held.next) {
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
      open = false;
      stroke = null;
      held = null;
      document.body.classList.remove('dev-mode');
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
