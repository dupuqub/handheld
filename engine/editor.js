// editor.js: Dev Mode. The game is stopped (no steps) while it is open.
// A header drops from the top: the scenes drop-down and the ground drop-down (the terrain
// tile to paint). Leaving is the console's: SYSTEM → Play Mode. A footer rises from the bottom and says how
// to paint with what the player is using right now:
// - console buttons: the analog or D-pad moves the cursor a cell at a time (held, it
//   repeats); A applies, B erases (hold them while moving to keep going);
// - mouse: left button applies, right button erases (drag to keep going);
// - touch: a finger paints with the tool chosen in the footer, pencil or eraser, shown as
//   icons only (touch is the only way with no second button, so only touch gets an eraser).
// Only the buttons above are used: every other binding is the user's to decide.
// A first, provisional editor: its design is still to be agreed with the user.

import { TILE } from './project.js';
import { TILES, PALETTE } from './tiles.js';
import { paint, erase, line } from './edit.js';
import { draw, followCamera, clampCamera } from './render.js';

const REPEAT_DELAY = 250;   // ms before a held direction repeats...
const REPEAT_EVERY = 90;    // ...and between repeats

export function createEditor({ canvas, context, world, project, Handheld, onChange }) {
  const t = Handheld.texts({
    pt: {
      scene: 'Cena', ground: 'Chão', apply: 'Aplicar', erase: 'Apagar',
      brush: 'Lápis', eraser: 'Borracha', mouse: 'Clique esquerdo aplica · direito apaga',
    },
    en: {
      scene: 'Scene', ground: 'Ground', apply: 'Apply', erase: 'Erase',
      brush: 'Pencil', eraser: 'Eraser', mouse: 'Left click applies · right click erases',
    },
  });
  let open = false;
  let sceneId = world.player.scene;
  let cursor = { x: 0, y: 0 };
  let camera = { x: 0, y: 0 };
  let tile = 'grass';
  let touchTool = 'paint';   // touch only: 'paint' or 'erase'
  let using = matchMedia('(any-pointer: coarse)').matches ? 'touch' : 'mouse';   // 'pad', 'mouse' or 'touch'
  let stroke = null;         // the mouse or finger painting now: { id, tool, last }
  let held = null;           // the direction held on the console: { name, next }

  const header = document.createElement('header');
  header.className = 'dev';
  header.innerHTML = `<select class="scene"></select>
    <label class="ground"><canvas width="${TILE}" height="${TILE}"></canvas><select></select></label>`;
  const footer = document.createElement('footer');
  footer.className = 'dev';
  document.body.append(header, footer);
  const sceneSelect = header.querySelector('.scene');
  const groundSelect = header.querySelector('.ground select');
  const swatch = header.querySelector('.ground canvas');

  function texts() {
    sceneSelect.setAttribute('aria-label', t('scene'));
    sceneSelect.replaceChildren(...project.scenes.map((scene) => new Option(scene.name, scene.id, false, scene.id === sceneId)));
    groundSelect.setAttribute('aria-label', t('ground'));
    groundSelect.replaceChildren(...Object.entries(TILES).map(([name, { label }]) =>
      new Option(label[Handheld.language] || label.en, name, false, name === tile)));
    paintSwatch(swatch, TILES[tile].variants[0].art);
    help();
  }

  // The footer: how to paint with what is in use.
  function help() {
    if (using === 'pad') {
      footer.innerHTML = '<span><b class="key">A</b> <i></i></span><span><b class="key">B</b> <i></i></span>';
      const [apply, remove] = footer.querySelectorAll('i');
      apply.textContent = t('apply');
      remove.textContent = t('erase');
    } else if (using === 'mouse') {
      footer.innerHTML = '<span><i></i></span>';
      footer.querySelector('i').textContent = t('mouse');
    } else {
      footer.innerHTML = '<button type="button" data-tool="paint"><svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M11.3 1.3a1 1 0 0 1 1.4 0l2 2a1 1 0 0 1 0 1.4l-8.5 8.5-3.6 1.2a.5.5 0 0 1-.6-.6l1.2-3.6zM10 4.6l-6.6 6.6-.7 2.1 2.1-.7L11.4 6z"/></svg></button><button type="button" data-tool="erase"><svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M9.2 1.8a1.5 1.5 0 0 1 2.1 0l3 3a1.5 1.5 0 0 1 0 2.1L8.6 12.6H14v1.6H5.6l-3.9-3.9a1.5 1.5 0 0 1 0-2.1zM6 6.1l-3.2 3.2 3.4 3.3h.1L9.5 9.6z"/></svg></button>';
      for (const button of footer.querySelectorAll('button')) {
        const tool = button.dataset.tool;
        button.setAttribute('aria-label', t(tool === 'paint' ? 'brush' : 'eraser'));
        button.setAttribute('aria-pressed', String(tool === touchTool));
        button.onclick = () => { touchTool = tool; help(); render(); };
      }
    }
  }
  function use(kind) {
    if (kind === using) return;
    using = kind;
    help();
  }
  Handheld.on('language', texts);

  sceneSelect.onchange = () => goToScene(sceneSelect.value);
  groundSelect.onchange = () => { tile = groundSelect.value; texts(); };
  // The console's keys are for the canvas, not for the focused drop-down.
  for (const element of [sceneSelect, groundSelect]) element.addEventListener('keydown', (e) => e.preventDefault());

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

  // Keeps the cursor on screen, clear of the header (top) and the footer (bottom).
  function showCursor() {
    const v = view();
    const margin = { left: TILE, right: TILE, top: TILE * 3, bottom: TILE * 3 };
    const px = cursor.x * TILE;
    const py = cursor.y * TILE;
    if (px - camera.x < margin.left) camera.x = px - margin.left;
    if (px + TILE - camera.x > v.width - margin.right) camera.x = px + TILE - v.width + margin.right;
    if (py - camera.y < margin.top) camera.y = py - margin.top;
    if (py + TILE - camera.y > v.height - margin.bottom) camera.y = py + TILE - v.height + margin.bottom;
    camera = clampCamera(scene(), camera, v);
  }

  function apply(tool, x, y) {
    const s = scene();
    const changed = tool === 'erase' ? erase(s, x, y) : paint(s, x, y, tile);
    if (changed) onChange();
    return changed;
  }

  // Red cursor when what happens now (or next) erases.
  function erasing() {
    if (stroke) return stroke.tool === 'erase';
    if (using === 'pad') return Boolean(Handheld.state.b);
    if (using === 'touch') return touchTool === 'erase';
    return false;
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
    if (!open || stroke) return;
    e.preventDefault();
    const mouse = e.pointerType === 'mouse';
    use(mouse ? 'mouse' : 'touch');
    stroke = { id: e.pointerId, tool: mouse ? (e.button === 2 ? 'erase' : 'paint') : touchTool, last: null };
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

  // The console's buttons: directions, A and B only.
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
      use('pad');
      moveCursor(button);
      held = { name: button, next: performance.now() + REPEAT_DELAY };
    } else if (button === 'a' || button === 'b') {
      use('pad');
      apply(button === 'a' ? 'paint' : 'erase', cursor.x, cursor.y);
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
