// Engine tests, no dependencies: node engine/tests/run.mjs
// They check the rules every agent relies on: the loop's pace, determinism, walking,
// the save's ids, and the project file's format.

import { readFileSync } from 'node:fs';
import { createLoop, STEPS_PER_SECOND } from '../loop.js';
import { readProject, FORMAT } from '../project.js';
import { createWorld, readInput, step, WALK_STEPS } from '../sim.js';
import { makeSave, applySave } from '../save.js';
import { TILES, PALETTE, variantOf } from '../tiles.js';
import { paint, erase, line, fill, block, fillBlock } from '../edit.js';

let failed = 0;
function test(name, run) {
  try { run(); console.log('ok   ' + name); }
  catch (error) { failed += 1; console.log('FAIL ' + name + '\n     ' + error.message); }
}
function equal(actual, expected, what = '') {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${what} expected ${e}, got ${a}`);
}

const adventure = JSON.parse(readFileSync(new URL('../../games/adventure/project.json', import.meta.url)));
const project = readProject(adventure);
const hold = (name) => ({ [name]: true, x: name === 'left' ? -1 : name === 'right' ? 1 : 0, y: name === 'up' ? -1 : name === 'down' ? 1 : 0 });

// Runs a loop for `seconds` on a fake screen of `hz` frames a second; returns the steps run.
function stepsOn(hz, seconds = 3, jitter = 0) {
  const frames = [];
  let steps = 0;
  const loop = createLoop({ step: () => { steps += 1; }, draw() {}, requestFrame: (f) => frames.push(f), cancelFrame() {} });
  loop.start();
  let time = 0;
  for (let i = 0; i < hz * seconds; i++) {
    time += 1000 / hz + (i % 2 ? jitter : -jitter);
    const next = frames.shift();
    if (next) next(time);
  }
  return steps;
}

test('loop: 30 steps a second on a 60 Hz screen', () => equal(stepsOn(60), 3 * STEPS_PER_SECOND));
test('loop: 30 steps a second on a 60 Hz screen with jitter', () => equal(stepsOn(60, 3, 1.5), 3 * STEPS_PER_SECOND));
test('loop: 30 steps a second on a 120 Hz screen', () => equal(stepsOn(120), 3 * STEPS_PER_SECOND));
test('loop: 30 steps a second on a 144 Hz screen', () => {
  const steps = stepsOn(144);
  if (Math.abs(steps - 90) > 1) throw new Error('got ' + steps);
});
test('loop: slow motion, never two steps in one frame, at 20 fps', () => equal(stepsOn(20), 60));
test('loop: stopped means no steps', () => {
  const frames = [];
  let steps = 0;
  const loop = createLoop({ step: () => { steps += 1; }, draw() {}, requestFrame: (f) => frames.push(f), cancelFrame: () => frames.pop() });
  loop.start();
  loop.stop();
  for (const f of frames) f(1000);
  equal(steps, 0);
});

test('project: Adventure reads, 3 scenes, empty layers filled in', () => {
  equal(project.scenes.map(s => s.id), ['inicio', 'cena-2', 'cena-3']);
  equal(project.scenes[1].actors, []);
  equal(project.format, FORMAT);
});
test('project: a file from a newer engine is refused', () => {
  let message = '';
  try { readProject({ ...adventure, format: FORMAT + 1 }); } catch (error) { message = error.message; }
  if (!message.includes('newer')) throw new Error('not refused');
});
test('project: start outside the scene is pulled inside', () => {
  const p = readProject({ format: 1, scenes: [{ id: 'a', width: 4, height: 4 }], start: { scene: 'a', x: 99, y: -3 } });
  equal(p.start, { scene: 'a', x: 3, y: 0 });
});

test('sim: walking one cell takes WALK_STEPS steps', () => {
  const world = createWorld(project);
  const { x } = world.player;
  let before = {};
  for (let i = 0; i <= WALK_STEPS; i++) {
    const held = hold('right');
    step(world, project, readInput(held, before));
    before = held;
  }
  equal(world.player.x, x + 1);
});
test('sim: the scene edge stops the player, who still turns', () => {
  const world = createWorld(project);
  world.player.x = 0;
  step(world, project, readInput(hold('left')));
  equal([world.player.x, world.player.walking, world.player.facing], [0, null, 'left']);
});
test('sim: same inputs, same world (determinism)', () => {
  const inputs = Array.from({ length: 300 }, (_, i) => hold(['up', 'right', 'down', 'left', 'right'][Math.floor(i / 23) % 5]));
  const run = () => {
    const world = createWorld(project);
    let before = {};
    for (const held of inputs) { step(world, project, readInput(held, before)); before = held; }
    return JSON.stringify(world);
  };
  equal(run(), run());
});
test('sim: a diagonal walks along the stronger axis', () => {
  const world = createWorld(project);
  step(world, project, readInput({ right: true, down: true, x: 0.8, y: 0.6 }));
  equal(world.player.walking.dx, 1);
});

test('save: round trip', () => {
  const world = createWorld(project);
  world.player.x = 3;
  world.step = 77;
  const copy = createWorld(project);
  applySave(copy, project, JSON.parse(JSON.stringify(makeSave(world))));
  equal([copy.player.x, copy.step], [3, 77]);
});
test('save: an id the project no longer has is ignored (chest 12 deleted)', () => {
  const withChest = readProject({ ...adventure, scenes: [{ ...adventure.scenes[0], actors: [{ id: 'chest-12', type: 'chest' }] }] });
  const world = createWorld(withChest);
  world.things['chest-12'] = { open: true };
  const save = makeSave(world);
  const fresh = createWorld(project);   // the project without the chest
  const ignored = applySave(fresh, project, save);
  equal([ignored, fresh.things], [['chest-12'], {}]);
});
test('save: a deleted scene leaves the player at the start', () => {
  const world = createWorld(project);
  const save = { ...makeSave(world), player: { scene: 'gone', x: 1, y: 1 } };
  const fresh = createWorld(project);
  applySave(fresh, project, save);
  equal(fresh.player.scene, project.start.scene);
});
test('save: a scene that shrank keeps the player inside', () => {
  const world = createWorld(project);
  const save = { ...makeSave(world), player: { scene: 'cena-2', x: 50, y: 50 } };
  const fresh = createWorld(project);
  applySave(fresh, project, save);
  equal([fresh.player.x, fresh.player.y], [15, 15]);
});

test('tiles: every tile is 16 × 16, in the palette', () => {
  for (const [name, tile] of Object.entries(TILES)) {
    for (const { art } of tile.variants) {
      if (art.length !== 16 || art.some(row => row.length !== 16)) throw new Error(name + ': not 16 × 16');
      for (const pixel of art.join('')) if (pixel !== '.' && !PALETTE[pixel]) throw new Error(name + ': no colour for ' + pixel);
    }
  }
});
test('tiles: a cell always shows the same variant, and every variant shows up', () => {
  const seen = new Set();
  for (let x = 0; x < 30; x++) for (let y = 0; y < 30; y++) {
    const v = variantOf(TILES.grass, 'inicio', x, y);
    if (v !== variantOf(TILES.grass, 'inicio', x, y)) throw new Error('changed');
    seen.add(v);
  }
  equal(seen.size, TILES.grass.variants.length);
});
test('edit: paint and erase a cell, inside the scene only', () => {
  const p = readProject(adventure);
  const s = p.scenes[0];
  equal([paint(s, 1, 2, 'grass'), paint(s, 1, 2, 'grass'), s.terrain['1,2']], [true, false, 'grass']);
  equal([paint(s, -1, 0, 'grass'), paint(s, s.width, 0, 'grass'), paint(s, 0, 0, 'lava')], [false, false, false]);
  equal([erase(s, 1, 2), erase(s, 1, 2), '1,2' in s.terrain], [true, false, false]);
});
test('edit: an edited project survives a round trip through JSON', () => {
  const p = readProject(adventure);
  paint(p.scenes[0], 3, 4, 'grass');
  equal(readProject(JSON.parse(JSON.stringify(p))).scenes[0].terrain, { '3,4': 'grass' });
});

test('edit: a stroke fills the cells between two pointer events', () => {
  equal(line({ x: 0, y: 0 }, { x: 4, y: 0 }).length, 5);
  equal(line({ x: 2, y: 5 }, { x: 2, y: 1 }).map(c => c.y), [5, 4, 3, 2, 1]);
  equal(line({ x: 0, y: 0 }, { x: 3, y: 3 }).at(-1), { x: 3, y: 3 });
});

test('edit: the bucket fills the joined region of the same terrain, and nothing else', () => {
  const p = readProject({ format: 1, scenes: [{ id: 's', width: 5, height: 3 }] });
  const s = p.scenes[0];
  for (let y = 0; y < 3; y++) paint(s, 2, y, 'water');          // a wall of water down the middle
  equal(fill(s, 0, 0, 'grass'), 6);                              // the left side only: 2 × 3
  equal([s.terrain['0,0'], s.terrain['1,2'], s.terrain['3,0'], s.terrain['2,1']], ['grass', 'grass', undefined, 'water']);
  equal(fill(s, 0, 0, 'grass'), 0);                              // already grass
  equal(fill(s, 2, 0, 'dirt'), 3);                               // the water wall
});

test('blockade: a blocked cell stops the walk (the player only turns)', () => {
  const p = readProject(adventure);
  const world = createWorld(p);
  const s = p.scenes.find(sc => sc.id === world.player.scene);
  block(s, world.player.x + 1, world.player.y);
  step(world, p, readInput(hold('right')));
  equal([world.player.walking, world.player.facing], [null, 'right']);
  block(s, world.player.x + 1, world.player.y, false);
  step(world, p, readInput(hold('right')));
  equal(world.player.walking?.dx, 1);
});
test('blockade: the bucket blocks a whole lake and nothing around it', () => {
  const p = readProject({ format: 1, scenes: [{ id: 's', width: 6, height: 4 }] });
  const s = p.scenes[0];
  for (const [x, y] of [[1, 1], [2, 1], [2, 2]]) paint(s, x, y, 'water');
  paint(s, 4, 1, 'water');   // another lake, not joined
  equal(fillBlock(s, 1, 1), 3);
  equal([s.blockade['2,2'], s.blockade['4,1'], s.blockade['0,0']], [true, undefined, undefined]);
  equal(fillBlock(s, 1, 1, false), 3);
  equal(Object.keys(s.blockade).length, 0);
});
test('blockade: a file without it reads as nothing blocked', () => {
  equal(readProject(adventure).scenes[0].blockade, {});
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
