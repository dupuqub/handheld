// main.js: the engine's page. Loads the project, keeps the world and its save, and runs
// the loop: each step reads the console's input (Handheld.state), advances the world
// (sim.js) and paints it (render.js). Pause, the console's menu and a hidden page stop
// the steps. See engine/README.md.

import { readProject, VIEW } from './project.js';
import { createWorld, readInput, step } from './sim.js';
import { makeSave, applySave } from './save.js';
import { createLoop, STEPS_PER_SECOND } from './loop.js';
import { draw } from './render.js';

const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const Handheld = window.Handheld;

// Only cartridges of this console: games/<id>/.
const path = new URLSearchParams(location.search).get('project') || '';
if (!/^games\/[\w-]+\/$/.test(path)) fail('No project.');
const saveKey = 'poketo-save-v1:' + path;

let project;
try {
  const response = await fetch('../' + path + 'project.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('project.json: ' + response.status);
  project = readProject(await response.json());
} catch (error) {
  fail(String(error.message || error));
}

const world = createWorld(project);
const ignored = applySave(world, project, readSave());
if (ignored.length) console.info('engine: save entries with no thing in the project, ignored:', ignored);

// Standing or lying: the project may force one; "any" follows the screen.
function fitView() {
  const lying = project.orientation === 'lying' || (project.orientation === 'any' && innerWidth > innerHeight);
  const view = VIEW[lying ? 'lying' : 'standing'];
  if (canvas.width !== view.width || canvas.height !== view.height) {
    canvas.width = view.width;
    canvas.height = view.height;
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
  const scene = project.scenes.find(s => s.id === world.player.scene);
  const rate = loop?.meter.stepsPerSecond || STEPS_PER_SECOND;
  draw(context, world, project, { debug: `${scene?.name ?? '?'} · ${world.player.x},${world.player.y} · ${rate}/s` });
}

// Runs only while the console lets it: the console says 'pause' and 'resume'.
let paused = false;
function update() {
  if (paused || document.hidden) {
    if (loop.running) {
      loop.stop();
      writeSave();
    }
  } else loop.start();
}
Handheld.on('pause', () => { paused = true; update(); });
Handheld.on('resume', () => { paused = false; update(); });
document.addEventListener('visibilitychange', update);
addEventListener('pagehide', writeSave);
paint();
update();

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
