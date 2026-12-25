// main.js: the engine's page. Loads the project, keeps the world and its save, and runs
// the loop: each step reads the console's input (Handheld.state), advances the world
// (sim.js) and paints it (render.js). Pause, the console's menu, Dev Mode (editor.js)
// and a hidden page stop the steps. See engine/README.md.
// The project played is the player's own copy (store.js) once they edit it; the file in the
// cartridge stays the copy the game came with.

import { readProject, VIEW } from './project.js';
import { createWorld, readInput, step } from './sim.js';
import { makeSave, applySave } from './save.js';
import { forgetReplaced } from './cells.js';
import { createStore } from './store.js';
import { createLoop, STEPS_PER_SECOND } from './loop.js';
import { draw } from './render.js';
import { createEditor } from './editor.js';
import { loadArt } from './art.js';

const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const Handheld = window.Handheld;

// Only cartridges of this console: games/<id>/. "debug" in the address shows a line of
// numbers over the game (the console passes it on from its own address).
const address = new URLSearchParams(location.search);
const path = address.get('project') || '';
if (!/^games\/[\w-]+\/$/.test(path)) fail('No project.');
const debugging = address.has('debug');

const store = createStore(path);
let file = null;   // the cartridge's own project; offline it may not come
let problem = '';
try {
  const response = await fetch('../' + path + 'project.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('project.json: ' + response.status);
  file = readProject(await response.json());
} catch (error) {
  problem = String(error.message || error);
}
const project = store.choose(file);
if (!project) fail(problem);

// The sheets' art (art.js); without it, the pixel art in code is drawn.
try {
  await loadArt();
} catch (error) {
  console.warn('engine: no sheets art, drawing the pixel art in code:', error);
}

const world = createWorld(project);
const ignored = applySave(world, project, store.readSave());
if (ignored.length) console.info('engine: save entries with nothing to match in the project, ignored:', ignored);

// Standing or lying: the project may force one; "any" follows the screen. `scale` is
// Dev Mode's zoom: more canvas pixels on the same screen.
let viewScale = 1;
function fitView(scale = viewScale) {
  viewScale = scale;
  const lying = project.orientation === 'lying' || (project.orientation === 'any' && innerWidth > innerHeight);
  const view = VIEW[lying ? 'lying' : 'standing'];
  const width = Math.round(view.width * scale);
  const height = Math.round(view.height * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
}
addEventListener('resize', () => { fitView(); paint(); });
fitView();

let before = {};
const loop = createLoop({
  step() {
    const input = readInput(Handheld.state, before);
    before = { ...Handheld.state };
    step(world, project, input);
  },
  draw: paint,
});

function paint() {
  if (editor.isOpen) return editor.render();
  draw(context, world, project, { time: performance.now() / 1000, debug: debugging && debugLine() });
}
// Where the player is, and how many steps really run a second.
function debugLine() {
  const scene = project.scenes.find(s => s.id === world.player.scene);
  const rate = loop.meter.stepsPerSecond || STEPS_PER_SECOND;
  return `${scene?.name ?? '?'} · ${world.player.x},${world.player.y} · ${rate}/s`;
}

// Runs only while the console lets it: the console says 'pause' and 'resume'.
let paused = false;
let devMode = false;
function update() {
  if (paused || devMode || document.hidden) {
    if (loop.running) {
      loop.stop();
      writeSave();
    }
  } else loop.start();
}
// Dev Mode: the console's SYSTEM menu turns it on and off (Handheld.offerDevMode):
// "Dev Mode" while playing, "Play Mode" while editing.
const editor = createEditor({
  canvas, context, world, project, Handheld, store,
  onChange() { forgetReplaced(world, project); saveCopySoon(); },
  resizeView: (scale) => fitView(scale),
  fileName: path.split('/')[1] + '-project.json',
});
function setDevMode(on) {
  devMode = on;
  if (on) editor.open();
  else editor.close();
  Handheld.offerDevMode(on);
  update();
  paint();
}
Handheld.on('dev', setDevMode);
Handheld.offerDevMode(false);
Handheld.on('pause', () => { paused = true; update(); });
Handheld.on('resume', () => { paused = false; update(); });
document.addEventListener('visibilitychange', update);
addEventListener('pagehide', writeSave);
paint();
update();

// The player's copy is written only after an edit (editor.js calls this): a copy for
// whoever only plays would hold back the cartridge's next map.
let copyTimer = null;
function saveCopySoon() {
  clearTimeout(copyTimer);
  copyTimer = setTimeout(saveCopy, 300);
}
function saveCopy() {
  clearTimeout(copyTimer);
  copyTimer = null;
  editor.showSaved(store.writeCopy(project));
}
addEventListener('pagehide', () => { if (copyTimer !== null) saveCopy(); });   // an edit still waiting

function writeSave() {
  store.writeSave(makeSave(world));
}

function fail(message) {
  canvas.remove();
  const text = document.createElement('p');
  text.textContent = message;
  document.body.append(text);
  throw new Error(message);
}
