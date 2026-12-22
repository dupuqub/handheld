// main.js: the engine's page. Loads the project, keeps the world and its save, and runs
// the loop: each step reads the console's input (Handheld.state), advances the world
// (sim.js) and paints it (render.js). Pause, the console's menu, Dev Mode (editor.js)
// and a hidden page stop the steps. See engine/README.md.
// The project played is the player's own copy (localStorage) once they edit it; the file
// in the cartridge stays the copy the game came with.

import { readProject, VIEW } from './project.js';
import { createWorld, readInput, step } from './sim.js';
import { makeSave, applySave } from './save.js';
import { createLoop, STEPS_PER_SECOND } from './loop.js';
import { draw } from './render.js';
import { createEditor } from './editor.js';
import { loadArt } from './art.js';

const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const Handheld = window.Handheld;

// Only cartridges of this console: games/<id>/.
const path = new URLSearchParams(location.search).get('project') || '';
if (!/^games\/[\w-]+\/$/.test(path)) fail('No project.');
const saveKey = 'poketo-save-v1:' + path;
const copyKey = 'poketo-project-v1:' + path;   // the player's edited copy of the project

// The player's copy wins, unless the cartridge's own file is a newer revision (a new
// town...): then the file is played, and the old copy and its save are kept aside under
// '...-r<revision>' keys (nothing is deleted). Offline, the copy plays.
let project = readCopy();
let cartridge = null;
try {
  const response = await fetch('../' + path + 'project.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('project.json: ' + response.status);
  cartridge = readProject(await response.json());
} catch (error) {
  if (!project) fail(String(error.message || error));
}
if (cartridge && (!project || project.revision < cartridge.revision)) {
  if (project) {
    const aside = (key) => {
      try {
        const value = localStorage.getItem(key);
        if (value !== null) localStorage.setItem(key + '-r' + project.revision, value);
        localStorage.removeItem(key);
      } catch { /* storage off: the new file still plays */ }
    };
    aside(copyKey);
    aside(saveKey);
  }
  project = cartridge;
}

// The sheets' art (art.js); without it, the pixel art in code is drawn.
try {
  await loadArt();
} catch (error) {
  console.warn('engine: no sheets art, drawing the pixel art in code:', error);
}

const world = createWorld(project);
const ignored = applySave(world, project, readSave());
if (ignored.length) console.info('engine: save entries with no thing in the project, ignored:', ignored);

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
  const scene = project.scenes.find(s => s.id === world.player.scene);
  const rate = loop?.meter.stepsPerSecond || STEPS_PER_SECOND;
  draw(context, world, project, { time: performance.now() / 1000, debug: `${scene?.name ?? '?'} · ${world.player.x},${world.player.y} · ${rate}/s` });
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
  canvas, context, world, project, Handheld,
  onChange: saveCopySoon,
  resizeView: (scale) => fitView(scale),
  fileName: path.split('/')[1] + '-project.json',
  // Before an imported project takes this one's place, this one is kept aside (nothing
  // is lost): under '...-before-import'.
  beforeImport: () => {
    try { localStorage.setItem(copyKey + '-before-import', JSON.stringify(project)); } catch { /* storage full or off */ }
  },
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

function readCopy() {
  try {
    const copy = JSON.parse(localStorage.getItem(copyKey));
    return copy ? readProject(copy) : null;
  } catch {
    return null;   // unreadable: play the cartridge's own file
  }
}
let copyTimer = null;
function saveCopySoon() {
  clearTimeout(copyTimer);
  copyTimer = setTimeout(saveCopy, 300);
}
function saveCopy() {
  clearTimeout(copyTimer);
  try { localStorage.setItem(copyKey, JSON.stringify(project)); } catch { /* storage full or off */ }
}
addEventListener('pagehide', saveCopy);

function readSave() {
  try { return JSON.parse(localStorage.getItem(saveKey)); } catch { return null; }
}
function writeSave() {
  try { localStorage.setItem(saveKey, JSON.stringify(makeSave(world))); } catch { /* storage full or off: the game goes on */ }
}

function fail(message) {
  canvas.remove();
  const text = document.createElement('p');
  text.textContent = message;
  document.body.append(text);
  throw new Error(message);
}
