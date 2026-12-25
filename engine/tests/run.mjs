// Engine tests, no dependencies: node engine/tests/run.mjs
// They check the rules every agent relies on: the loop's pace, determinism, walking,
// the save's ids, the project file's format, and what is kept on the player's device.

import { readFileSync } from 'node:fs';
import { createLoop, STEPS_PER_SECOND } from '../loop.js';
import { readProject, FORMAT, bounds, BLOCKADES, walkable, fades, projectText, HOUSE_PIECES, houseBlockades } from '../project.js';
import { createWorld, readInput, step, WALK_STEPS } from '../sim.js';
import { pieceAt, canEnter, changePiece, forgetReplaced, AS_BUILT } from '../cells.js';
import { makeSave, applySave, SAVE_FORMAT } from '../save.js';
import { createStore } from '../store.js';
import { TILES, PALETTE, variantOf } from '../tiles.js';
import { paint, erase, line, fill, block, fillBlock, place, unplace, fillPieces, placeStart, chooseHero, createHistory, placeDoor, removeActor, leadTo } from '../edit.js';
import { PIECES, PIECE_PALETTE, pieceLook, standingRow, isStructure } from '../pieces.js';
import { VEIL_RADIUS, VEIL_CENTER, veilCoverage, veilKeeps, veilObscures } from '../veil.js';
import { groundOps, pieceOps, heroOps, refsUsed, moving, pictureSize, ARRIVING, ABOVE } from '../art.js';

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
const sheets = JSON.parse(readFileSync(new URL('../art/sheets.json', import.meta.url)));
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
test('project: format 1 comes up to 2 (and on): the old rectangle becomes grass where empty', () => {
  const p = readProject({ format: 1, scenes: [{ id: 'a', width: 3, height: 2, terrain: { '1,1': 'water' }, blockade: { '0,0': true } }] });
  equal([p.format, Object.keys(p.scenes[0].terrain).length, p.scenes[0].terrain['1,1'], p.scenes[0].terrain['2,0']], [FORMAT, 6, 'water', 'grass']);
  equal([p.scenes[0].width, p.scenes[0].blockade['0,0']], [undefined, 'solid']);
});
test('project: a scene has no size, its bounds are what is painted', () => {
  const p = readProject({ format: 2, scenes: [{ id: 'a', terrain: { '-3,2': 'grass', '5,-1': 'dirt' } }] });
  equal(bounds(p.scenes[0]), { left: -3, top: -1, right: 5, bottom: 2 });
  equal(bounds(readProject({ format: 2, scenes: [{ id: 'b' }] }).scenes[0]), null);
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
test('sim: where nothing is painted the player only turns (the scene edge)', () => {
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
test('save: the player stays where saved while they can walk off; stuck, they begin at the start', () => {
  // One painted cell, (0,0), and the start on it.
  const p = readProject({ format: FORMAT, scenes: [{ id: 'a', terrain: { '0,0': 'grass' } }], start: { scene: 'a', x: 0, y: 0 } });
  const placeAfter = (x, y) => {
    const world = createWorld(p);
    applySave(world, p, { ...makeSave(world), player: { scene: 'a', x, y } });
    return [world.player.x, world.player.y];
  };
  equal(placeAfter(1, 0), [1, 0], 'off the ground, next to it');
  equal(placeAfter(50, 50), [0, 0], 'in the void');
  p.scenes[0].blockade['0,0'] = 'solid';
  equal(placeAfter(1, 0), [0, 0], 'next to a blocked cell only');
});

// A strip of four cells of grass: free, a rock, free, a tree. The hero starts at the third.
function strip() {
  const p = readProject({ format: FORMAT, scenes: [{ id: 'a' }], start: { scene: 'a', x: 2, y: 0 } });
  for (let x = 0; x < 4; x++) paint(p.scenes[0], x, 0, 'grass');
  place(p.scenes[0], 1, 0, 'rock');
  place(p.scenes[0], 3, 0, 'tree');
  return p;
}
// What the hero meets along the strip: each cell's piece, and whether they may walk there.
const along = (world, p) => [0, 1, 2, 3].map((x) => [pieceAt(world, p.scenes[0], x, 0), canEnter(world, p.scenes[0], x, 0)]);
const BUILT = [[null, true], ['rock', false], [null, true], ['tree', false]];   // a tree: solid below, veil canopy above
test('cells: in a game a rock goes away and a tree becomes a stump; the project stays as it was built', () => {
  const p = strip();
  const before = JSON.stringify(p);
  const world = createWorld(p);
  equal(along(world, p), BUILT);
  changePiece(world, p.scenes[0], 1, 0, null);
  changePiece(world, p.scenes[0], 3, 0, 'stump');
  equal(along(world, p), [[null, true], [null, true], [null, true], ['stump', false]]);
  equal([along(AS_BUILT, p), JSON.stringify(p)], [BUILT, before], 'the project');
  changePiece(world, p.scenes[0], 3, 0, 'tree');   // the tree is back: nothing to remember
  equal(world.cells, { a: { '1,0': { was: 'rock', now: null } } });
});
test('cells: the hero walks where a rock was, and a door may lead there', () => {
  const p = strip();
  const [a] = p.scenes;
  placeDoor(p, a, 0, 0);
  leadTo(a, 'door-1', { scene: 'a', x: 3, y: 0 });   // onto the tree
  const world = createWorld(p);
  const walkLeft = () => { for (let i = 0; i <= WALK_STEPS + 1; i++) step(world, p, readInput(i ? {} : hold('left'))); return world.player.x; };   // + 1: the door acts the step after
  equal(walkLeft(), 2, 'the rock');
  changePiece(world, a, 1, 0, null);
  equal(walkLeft(), 1, 'no rock');
  changePiece(world, a, 3, 0, null);
  equal(walkLeft(), 3, 'the door, no tree');
});
test('cells: a piece brings its blockade and takes it away; one changed by hand stays', () => {
  const p = strip();
  const [a] = p.scenes;
  const world = createWorld(p);
  changePiece(world, a, 2, 0, 'fence');   // on an empty cell
  equal(canEnter(world, a, 2, 0), false, 'a new fence');
  changePiece(world, a, 2, 0, null);
  equal([canEnter(world, a, 2, 0), world.cells.a], [true, {}], 'the fence gone');
  block(a, 2, 0, 'solid');   // closed by hand on an empty cell
  changePiece(world, a, 2, 0, null);
  equal(canEnter(world, a, 2, 0), false, 'closed by hand');
  block(a, 3, 0, null);
  changePiece(world, a, 3, 0, 'stump');
  equal(canEnter(world, a, 3, 0), true, 'freed by hand');
});
test('cells: a tree erased and put again in Dev Mode stands whole; the others stay as the game left them', () => {
  const p = strip();
  const [a] = p.scenes;
  const world = createWorld(p);
  changePiece(world, a, 1, 0, null);
  changePiece(world, a, 3, 0, 'stump');
  equal(forgetReplaced(world, p), [], 'nothing edited');
  unplace(a, 3, 0);
  equal(forgetReplaced(world, p), ['a 3,0']);
  place(a, 3, 0, 'tree');
  equal([pieceAt(world, a, 3, 0), pieceAt(world, a, 1, 0)], ['tree', null]);
});
test('save: what happened to the pieces comes back; where another piece stands now, it is ignored', () => {
  const p = strip();
  const [a] = p.scenes;
  const world = createWorld(p);
  changePiece(world, a, 1, 0, null);
  changePiece(world, a, 3, 0, 'stump');
  const save = JSON.parse(JSON.stringify(makeSave(world)));
  const again = createWorld(p);
  equal([applySave(again, p, save), again.cells], [[], world.cells]);
  place(a, 1, 0, 'wall');   // a newer map: a wall where the rock was
  const newer = createWorld(p);
  equal(applySave(newer, p, save), ['a 1,0']);
  equal([pieceAt(newer, a, 1, 0), pieceAt(newer, a, 3, 0)], ['wall', 'stump']);
  equal(applySave(createWorld(project), project, save), ['a 1,0', 'a 3,0', 'a'], 'the scene is gone');
});
test('save: the player stays where the only way out is where a rock was', () => {
  const p = strip();
  const world = createWorld(p);
  world.player.x = 0;
  const comeBack = () => { const again = createWorld(p); applySave(again, p, makeSave(world)); return again.player.x; };
  equal(comeBack(), 2, 'closed in by the rock: back to the start');
  changePiece(world, p.scenes[0], 1, 0, null);
  equal(comeBack(), 0, 'no rock');
});
test('save: format 1 (no pieces) comes up to 2 with all it had; one from a newer engine is not read', () => {
  const old = { format: 1, step: 40, player: { scene: 'inicio', x: 11, y: 12, facing: 'left' }, things: {} };
  const world = createWorld(project);
  equal(applySave(world, project, old), []);
  equal([world.step, world.player.x, world.player.facing, world.cells], [40, 11, 'left', {}]);
  equal(makeSave(world).format, 2);
  const fresh = createWorld(project);
  applySave(fresh, project, { ...makeSave(world), format: SAVE_FORMAT + 1 });
  equal(fresh.player.x, project.start.x);
});

// A localStorage for the tests: takes `keys` as they are found on a device; `full` refuses
// every write, as a full one does, and `room` is how many characters fit in all.
function fakeStorage(keys = {}, room = Infinity) {
  const values = new Map(Object.entries(keys).map(([key, value]) => [key, JSON.stringify(value)]));
  return {
    full: false,
    get length() { return values.size; },
    key: (i) => [...values.keys()][i] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) {
      const others = [...values].reduce((sum, [other, text]) => sum + (other === key ? 0 : text.length), 0);
      if (this.full || others + value.length > room) throw new Error('full');
      values.set(key, value);
    },
    removeItem: (key) => { values.delete(key); },
  };
}
const COPY = 'poketo-project-v1:games/x/';
// Small projects to tell apart: a title and a revision.
const map = (title, revision) => readProject({ format: FORMAT, title, revision, scenes: [{ id: 'a' }] });
test('store: an edited copy plays over the cartridge\'s file; one equal to the file goes away', () => {
  equal(createStore('games/x/', fakeStorage()).choose(map('town', 1)).title, 'town', 'no copy');
  equal(createStore('games/x/', fakeStorage({ [COPY]: map('mine', 1) })).choose(map('town', 1)).title, 'mine', 'edited');
  equal(createStore('games/x/', fakeStorage({ [COPY]: map('mine', 1) })).choose(null).title, 'mine', 'the file did not come');
  const played = fakeStorage({ [COPY]: map('town', 1) });
  equal(createStore('games/x/', played).choose(map('town', 1)).title, 'town', 'only played');
  equal(played.length, 0, 'keys left');
});
test('store: a newer map plays, the edited copy is kept and the save is not touched', () => {
  const storage = fakeStorage({ [COPY]: map('mine', 1), 'poketo-save-v1:games/x/': { step: 7 } });
  const store = createStore('games/x/', storage);
  equal(store.hasKept, false);
  equal(store.choose(map('new town', 2)).title, 'new town');
  equal([store.hasKept, store.readSave(), storage.getItem(COPY)], [true, { step: 7 }, null]);
  // The next visit, and only now the player asks for theirs.
  equal(createStore('games/x/', storage).previous(map('new town', 2)).title, 'mine');
});
test('store: previous goes through every kept project and back to the one that played', () => {
  const store = createStore('games/x/', fakeStorage());
  equal(store.previous(map('c', 1)), null, 'none kept');
  store.keep(map('a', 1));
  store.keep(map('b', 1));
  const seen = [map('c', 1)];
  for (let i = 0; i < 3; i++) seen.push(store.previous(seen.at(-1)));
  equal(seen.map((p) => p.title), ['c', 'b', 'a', 'c']);
});
test('store: what older versions put aside, each under a key of its own, can come back', () => {
  const storage = fakeStorage({ [COPY + '-r1']: map('old', 1), [COPY + '-before-import']: map('before', 1) });
  const store = createStore('games/x/', storage);
  equal(storage.length, 1, 'keys');
  const now = map('now', 2);
  equal([store.previous(now).title, store.previous(now).title], ['old', 'before']);
});
test('store: full or off, the game plays and an edited copy is not lost', () => {
  const storage = fakeStorage({ [COPY]: map('mine', 1) });
  storage.full = true;
  const store = createStore('games/x/', storage);
  equal(store.choose(map('new town', 2)).title, 'mine', 'no room to keep it');
  equal([store.writeSave({}), store.keep(map('x', 1)), store.hasKept], [false, false, false]);
  const off = createStore('games/x/', null);
  equal([off.choose(map('town', 1)).title, off.readSave(), off.writeSave({})], ['town', null, false]);
});

// Projects as big as `size` of the tests' small storages take: the title makes the weight.
const heavy = (name, size = 1) => map(name.padEnd(10000 * size, '.'), 1);
const names = (projects) => projects.map((p) => p.title.replaceAll('.', '')).join(' ');
const keptIn = (storage) => names(JSON.parse(storage.getItem(COPY + '-kept')) ?? []);
const copyIn = (storage) => names([JSON.parse(storage.getItem(COPY))]);
test('store: with no room for all, the oldest kept projects give way to the one that leaves', () => {
  const storage = fakeStorage({}, 35000);
  const store = createStore('games/x/', storage);
  equal(['a', 'b', 'c', 'd'].map((name) => store.keep(heavy(name))), [true, true, true, true]);
  equal(keptIn(storage), 'b c d');
  equal([store.keep(heavy('e', 2)), keptIn(storage)], [true, 'd e']);
  equal([store.keep(heavy('huge', 4)), keptIn(storage)], [false, 'd e'], 'not even alone: nothing changes');
});
test('store: an edit and the save take the room of the oldest kept projects, never of the latest', () => {
  const storage = fakeStorage({}, 35000);
  const store = createStore('games/x/', storage);
  for (const name of ['a', 'b', 'c']) store.keep(heavy(name));
  equal([store.writeCopy(heavy('mine')), copyIn(storage), keptIn(storage)], [true, 'mine', 'b c']);
  equal([store.writeSave({ step: 'x'.repeat(8000) }), keptIn(storage)], [true, 'c']);
  store.writeSave({});
  store.keep(heavy('d'));
  equal([store.writeCopy(heavy('bigger', 3)), copyIn(storage), keptIn(storage)], [false, 'mine', 'c d'], 'no use: nothing changes');
});
test('store: going back to the previous project keeps this one, or doesn\'t go', () => {
  const storage = fakeStorage({}, 25000);
  const store = createStore('games/x/', storage);
  store.keep(heavy('a'));
  store.keep(heavy('b'));
  equal(store.previous(heavy('huge', 3)), null);
  equal(keptIn(storage), 'a b');
  equal([names([store.previous(heavy('mine', 2))]), keptIn(storage)], ['b', 'mine']);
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
test('edit: paint and erase a cell anywhere: the scene grows', () => {
  const p = readProject({ format: 2, scenes: [{ id: 's' }] });
  const s = p.scenes[0];
  equal([paint(s, 1, 2, 'water'), paint(s, 1, 2, 'water'), s.terrain['1,2']], [true, false, 'water']);
  equal([paint(s, -40, 900, 'grass'), paint(s, 0, 0, 'lava'), paint(s, 0.5, 0, 'grass')], [true, false, false]);
  equal(bounds(s), { left: -40, top: 2, right: 1, bottom: 900 });
  equal([erase(s, 1, 2), erase(s, 1, 2), '1,2' in s.terrain], [true, false, false]);
});
test('edit: an edited project survives a round trip through JSON', () => {
  const p = readProject(adventure);
  paint(p.scenes[0], 3, 4, 'water');
  paint(p.scenes[0], -9, -9, 'dirt');
  const again = readProject(JSON.parse(JSON.stringify(p))).scenes[0].terrain;
  equal([again['3,4'], again['-9,-9']], ['water', 'dirt']);
});

test('edit: a stroke fills the cells between two pointer events', () => {
  equal(line({ x: 0, y: 0 }, { x: 4, y: 0 }).length, 5);
  equal(line({ x: 2, y: 5 }, { x: 2, y: 1 }).map(c => c.y), [5, 4, 3, 2, 1]);
  equal(line({ x: 0, y: 0 }, { x: 3, y: 3 }).at(-1), { x: 3, y: 3 });
});

test('edit: the bucket fills the joined region of the same terrain, and nothing else', () => {
  const p = readProject({ format: 2, scenes: [{ id: 's' }] });
  const s = p.scenes[0];
  for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) paint(s, x, y, 'grass');
  for (let y = 0; y < 3; y++) paint(s, 2, y, 'water');          // a wall of water down the middle
  equal(fill(s, 0, 0, 'dirt'), 6);                               // the left side only: 2 × 3
  equal([s.terrain['0,0'], s.terrain['1,2'], s.terrain['3,0'], s.terrain['2,1']], ['dirt', 'dirt', 'grass', 'water']);
  equal(fill(s, 0, 0, 'dirt'), 0);                               // already dirt
  equal(fill(s, 2, 0, 'dirt'), 3);                               // the water wall
});

test('edit: the bucket on empty ground stays within the painted box (no endless fill)', () => {
  const p = readProject({ format: 2, scenes: [{ id: 's', terrain: { '0,0': 'grass', '3,2': 'grass' } }] });
  const s = p.scenes[0];
  equal(fill(s, 1, 1, 'water'), 10);                             // the 4 × 3 box less the two painted cells
  equal(fill(s, 10, 10, 'dirt'), 1);                             // outside the box: only that cell
});
test('blockade: a blocked cell stops the walk (the player only turns)', () => {
  const p = readProject(adventure);
  const world = createWorld(p);
  const s = p.scenes.find(sc => sc.id === world.player.scene);
  block(s, world.player.x + 1, world.player.y);
  step(world, p, readInput(hold('right')));
  equal([world.player.walking, world.player.facing], [null, 'right']);
  block(s, world.player.x + 1, world.player.y, null);
  step(world, p, readInput(hold('right')));
  equal(world.player.walking?.dx, 1);
});
test('blockade: only veil and solid; veil is walkable and fades, solid stops and never fades', () => {
  // The user's model (2026-12-24): the hero walks under a veil (roof, tree) and it
  // dithers away around him; solid is the only thing that stops him. "opaque" (doors)
  // and "block" (identical to solid) both died that day.
  equal(Object.keys(BLOCKADES), ['solid', 'veil']);
  equal([walkable(undefined), walkable('solid'), walkable('veil'), walkable('block'), walkable('lava')], [true, false, true, false, false]);
  equal([fades(undefined), fades('solid'), fades('veil'), fades('block')], [false, false, true, false]);
  const p = readProject(adventure);
  const world = createWorld(p);
  const s = p.scenes.find(sc => sc.id === world.player.scene);
  block(s, world.player.x + 1, world.player.y, 'solid');
  step(world, p, readInput(hold('right')));
  equal(world.player.walking, null);
  block(s, world.player.x + 1, world.player.y, 'veil');   // under a roof/canopy: walk in
  step(world, p, readInput(hold('right')));
  equal(world.player.walking?.dx, 1);
});
test('blockade: a cell blocked or erased during a walk keeps the player out', () => {
  for (const change of ['solid', 'erase']) {
    const p = readProject(adventure);
    const world = createWorld(p);
    const s = p.scenes.find(sc => sc.id === world.player.scene);
    const [x, y] = [world.player.x, world.player.y];
    step(world, p, readInput(hold('right')));
    if (change === 'erase') erase(s, x + 1, y);
    else block(s, x + 1, y, change);
    for (let i = 0; i < WALK_STEPS; i++) step(world, p, readInput({ x: 0, y: 0 }));
    equal([change, world.player.x, world.player.y, world.player.walking], [change, x, y, null]);
  }
});
test('blockade: the bucket blocks a whole lake and nothing around it', () => {
  const p = readProject({ format: 2, scenes: [{ id: 's' }] });
  const s = p.scenes[0];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) paint(s, x, y, 'grass');
  for (const [x, y] of [[1, 1], [2, 1], [2, 2]]) paint(s, x, y, 'water');
  paint(s, 4, 1, 'water');   // another lake, not joined
  equal(fillBlock(s, 1, 1), 3);
  equal([s.blockade['2,2'], s.blockade['4,1'], s.blockade['0,0']], ['solid', undefined, undefined]);
  equal(fillBlock(s, 1, 1, null), 3);
  equal(Object.keys(s.blockade).length, 0);
});
test('blockade: a file without it reads as nothing blocked', () => {
  equal(readProject({ format: 3, scenes: [{ id: 's' }] }).scenes[0].blockade, {});
});
test('project: exported as a file and read back, the same project; one map row per line', () => {
  const p = readProject(adventure);
  const text = projectText(p);
  equal(readProject(JSON.parse(text)), p);
  const lines = text.split('\n');
  equal(lines.some((line) => line.trim().startsWith('"0,3": "grass", "1,3"')), true);
  equal(projectText(readProject({ format: 3, scenes: [{ id: 's' }] })).includes('"terrain": {}'), true);
});
test('project: format 2 comes up to 3 (and on): the buildings list becomes pieces on cells', () => {
  const p = readProject({ format: 2, scenes: [{ id: 'a', buildings: [] }] });
  equal([p.format, p.scenes[0].buildings], [FORMAT, {}]);
  equal(readProject({ format: 3, revision: 2.7, scenes: [{ id: 'a' }] }).revision, 2);
});
test('project: format 5 comes up to 8: block dies, veil is walkable, tree solid', () => {
  const p = readProject({ format: 5, scenes: [{ id: 's',
    buildings: { '1,1': 'roof-red', '2,1': 'tree', '3,1': 'fence' },
    blockade: { '1,1': 'block', '2,1': 'block', '3,1': 'block', '4,1': 'block', '5,1': 'veil', '6,1': 'solid' } }] });
  equal([p.format, p.scenes[0].blockade],
[FORMAT, { '1,1': 'veil', '2,1': 'solid', '3,1': 'solid', '4,1': 'solid', '5,1': 'veil', '6,1': 'solid' }]);
  const old = readProject({ format: 4, scenes: [{ id: 's', buildings: { '1,1': 'door' },
    blockade: { '1,1': 'opaque', '2,1': 'block' } }] });
  equal(old.scenes[0].blockade, { '2,1': 'solid' });   // opaque free, block solid
});
test('buildings: placing a piece sets its cell\'s blockade as the piece says; taking it off frees it', () => {
  const p = readProject({ format: 3, scenes: [{ id: 's' }] });
  const s = p.scenes[0];
  equal(place(s, 1, 1, 'wall'), true);
  equal(place(s, 2, 1, 'door'), true);
  equal(place(s, 3, 1, 'roof-red'), true);
  // A lone wall is its column's top row, so veil; a door none; a lone roof veil.
  equal([s.blockade['1,1'], s.blockade['2,1'], s.blockade['3,1']], ['veil', undefined, 'veil']);
  equal([PIECES.tree.blockade, PIECES.pine.blockade, PIECES.tree.canopy, PIECES.pine.canopy, PIECES.door.blockade], ['solid', 'solid', true, true, undefined]);
  for (const piece of Object.values(PIECES)) equal(piece.blockade === undefined || piece.blockade in BLOCKADES, true);
  equal(place(s, 1, 1, 'nothing'), false);
  equal(unplace(s, 1, 1), true);
  equal([s.buildings['1,1'], s.blockade['1,1'], unplace(s, 1, 1)], [undefined, undefined, false]);
  place(s, 4, 1, 'rock');
  block(s, 4, 1, 'veil');   // changed by hand: taking the rock off keeps it
  unplace(s, 4, 1);
  equal(s.blockade['4,1'], 'veil');
});
test('undo: one step per action (a stroke, a bucket, a piece), in its own scene', () => {
  const p = readProject({ format: 3, scenes: [{ id: 'a' }, { id: 'b' }] });
  const [a, b] = p.scenes;
  const history = createHistory(2);
  const before = JSON.stringify(p);
  for (let x = 0; x < 3; x++) history.change(a, () => paint(a, x, 0, 'grass'));   // one stroke
  equal(history.change(a, () => paint(a, 2, 0, 'grass')), false);              // nothing changed
  history.end();
  equal(history.size, 1);
  history.change(b, () => place(b, 0, 0, 'wall'));
  history.end();
  history.change(a, () => fill(a, 0, 0, 'dirt') > 0);
  history.end();
  equal(history.size, 2);   // the limit: the oldest step is gone
  equal([history.undo(p), a.terrain['1,0']], ['a', 'grass']);
  equal([history.undo(p), b.buildings, b.blockade], ['b', {}, {}]);
  equal(history.undo(p), null);
  history.change(a, () => erase(a, 0, 0));
  history.undo(p);
  equal(a.terrain['0,0'], 'grass');
  equal(JSON.parse(before).scenes[0].terrain, {});
});
test('redo: what undo took off comes back, until a new action', () => {
  const p = readProject({ format: 3, scenes: [{ id: 'a' }] });
  const [a] = p.scenes;
  const world = createWorld(p);
  const history = createHistory();
  history.change(a, () => paint(a, 0, 0, 'grass')); history.end();
  history.change(a, () => paint(a, 1, 0, 'dirt')); history.end();
  history.changeStart(p, world.player, () => placeStart(p, world.player, 'a', 1, 0)); history.end();
  equal([history.undo(p, world.player), history.undo(p, world.player)], ['a', 'a']);
  equal([a.terrain, p.start.x, history.redoable], [{ '0,0': 'grass' }, 0, 2]);
  equal(history.redo(p, world.player), 'a');
  equal(a.terrain['1,0'], 'dirt');
  equal(history.redo(p, world.player), 'a');
  equal([p.start.x, world.player.x], [1, 1]);
  equal(history.redo(p, world.player), null);
  history.undo(p, world.player);
  history.change(a, () => paint(a, 5, 5, 'water')); history.end();   // a new action
  equal([history.redoable, history.redo(p, world.player)], [0, null]);
});
test('actors: the hero is the start: who plays and where; A moves it (and the player), undo puts it back', () => {
  equal(readProject({ format: 3, scenes: [{ id: 'a' }] }).start.look, 'boy');   // a file without it
  const p = readProject({ format: 3, scenes: [{ id: 'a' }, { id: 'b' }], start: { scene: 'a', x: 1, y: 1, look: 'girl' } });
  const world = createWorld(p);
  equal(world.player.look, 'girl');
  const history = createHistory();
  equal(history.changeStart(p, world.player, () => placeStart(p, world.player, 'b', 4, 5)), true);
  history.end();
  equal([p.start, [world.player.scene, world.player.x, world.player.y]], [{ scene: 'b', x: 4, y: 5, look: 'girl' }, ['b', 4, 5]]);
  equal(placeStart(p, world.player, 'b', 4, 5), false);
  equal(history.undo(p, world.player), 'a');
  equal([p.start, [world.player.scene, world.player.x, world.player.y]], [{ scene: 'a', x: 1, y: 1, look: 'girl' }, ['a', 1, 1]]);
  equal(readProject(JSON.parse(projectText(p))).start.look, 'girl');
  // Who plays is a step too: undo and redo change the hero who walks, not only the file.
  equal(history.changeStart(p, world.player, () => chooseHero(p, world.player, 'boy')), true);
  history.end();
  equal(chooseHero(p, world.player, 'boy'), false);
  equal([p.start.look, world.player.look], ['boy', 'boy']);
  history.undo(p, world.player);
  equal([p.start.look, world.player.look], ['girl', 'girl']);
  history.redo(p, world.player);
  equal([p.start.look, world.player.look], ['boy', 'boy']);
});
test('doors: stepping onto one takes the hero where it leads; nowhere, it does nothing; no bouncing', () => {
  // Two rooms of grass, a door at a's (2,0) leading to b's (1,1), and one back from b's (1,1).
  const p = readProject({ format: 3, scenes: [
    { id: 'a', terrain: { '0,0': 'grass', '1,0': 'grass', '2,0': 'grass' } },
    { id: 'b', terrain: { '0,1': 'grass', '1,1': 'grass', '2,1': 'grass' } },
  ], start: { scene: 'a', x: 1, y: 0 } });
  equal(p.format, FORMAT);
  const [a, b] = p.scenes;
  equal([placeDoor(p, a, 2, 0), placeDoor(p, a, 2, 0), placeDoor(p, b, 1, 1)], [true, false, true]);
  equal([a.actors[0].id, b.actors[0].id, a.actors[0].to], ['door-1', 'door-2', null]);
  const world = createWorld(p);
  const walk = (input) => { for (let i = 0; i <= WALK_STEPS + 1; i++) step(world, p, readInput(i === 0 ? input : {})); };   // + 1: the door acts the step after
  walk({ right: true });   // onto the door, which leads nowhere yet
  equal([world.player.scene, world.player.x, world.player.y], ['a', 2, 0]);
  walk({ left: true });
  equal(leadTo(a, 'door-1', { scene: 'b', x: 1, y: 1 }), true);
  equal(leadTo(b, 'door-2', { scene: 'a', x: 2, y: 0 }), true);   // straight back: must not bounce
  walk({ right: true });
  equal([world.player.scene, world.player.x, world.player.y], ['b', 1, 1]);
  for (let i = 0; i < 30; i++) step(world, p, readInput({}));
  equal([world.player.scene, world.player.x, world.player.y], ['b', 1, 1]);
  // Undo covers the actors; a door is taken away by its cell; the file keeps them.
  const history = createHistory();
  history.change(a, () => removeActor(a, 2, 0)); history.end();
  equal(a.actors.length, 0);
  history.undo(p, world.player);
  equal(p.scenes[0].actors[0].to, { scene: 'b', x: 1, y: 1 });
  equal(readProject(JSON.parse(projectText(p))).scenes[1].actors[0], { id: 'door-2', kind: 'door', x: 1, y: 1, to: { scene: 'a', x: 2, y: 0 } });
  // A door to where the hero would be stuck does nothing: a scene that is gone, the void, a
  // blocked cell.
  p.scenes[1].blockade['2,1'] = 'solid';
  for (const to of [{ scene: 'gone', x: 0, y: 0 }, { scene: 'b', x: 40, y: 40 }, { scene: 'b', x: 2, y: 1 }]) {
    equal(leadTo(p.scenes[0], 'door-1', to), true);
    world.player.scene = 'a'; world.player.x = 1; world.player.y = 0;
    walk({ right: true });
    equal([world.player.scene, world.player.x], ['a', 2], JSON.stringify(to));
  }
});
test('buildings: the bucket turns a joined group of one piece into another', () => {
  const p = readProject({ format: 3, scenes: [{ id: 's' }] });
  const s = p.scenes[0];
  for (const x of [0, 1, 2]) place(s, x, 0, 'roof-red');
  place(s, 4, 0, 'roof-red');   // another roof, not joined
  equal(fillPieces(s, 1, 0, 'roof-blue'), 3);
  equal([s.buildings['0,0'], s.buildings['4,0']], ['roof-blue', 'roof-red']);
  equal(fillPieces(s, 7, 7, 'tree'), 1);   // an empty cell: just one
});
test('pieces: a house stands on its front, so what walks behind its roof is drawn behind it', () => {
  const cells = { '0,0': 'roof-red', '0,1': 'roof-red', '0,2': 'wall', '0,3': 'door', '1,0': 'tree', '1,1': 'roof-red' };
  const at = (x, y) => cells[x + ',' + y];
  equal([0, 1, 2, 3].map((y) => standingRow(at, 0, y)), [3, 3, 3, 3]);
  equal([standingRow(at, 1, 0), standingRow(at, 1, 1), standingRow(at, 5, 5)], [1, 1, 5]);   // a tree over a roof: one structure; nothing: its row
});
test('pieces: every piece draws rows of one width, in colours it knows, and joins look at neighbours', () => {
  for (const name of Object.keys(PIECES)) {
    for (const around of [{}, { up: name, down: name, left: name, right: name }]) {
      const look = pieceLook('s', 0, 0, name, (dx, dy) => around[dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down']);
      const rows = look.art();
      equal(rows.every((row) => row.length === 16), true, name);
      equal([...rows.join('')].every((c) => c === '.' || PIECE_PALETTE[c]), true, name);
    }
  }
  const lone = pieceLook('s', 0, 0, 'wall', () => undefined).key;
  const joined = pieceLook('s', 0, 0, 'wall', () => 'wall').key;
  equal(lone === joined, false);
});
test('adventure: house cells follow the top-row rule, other pieces theirs, water blocks, start free', () => {
  const p = readProject(adventure);
  const s = p.scenes.find((x) => x.id === p.start.scene);
  const at = p.start.x + ',' + p.start.y;
  equal([s.blockade[at], s.buildings[at]], [undefined, undefined]);
  const want = { ...s.blockade };
  houseBlockades(s.buildings, want);   // already exact: only the top house row is veil
  equal(want, s.blockade);
  for (const [key, name] of Object.entries(s.buildings))
    if (!HOUSE_PIECES.has(name)) equal(s.blockade[key] ?? null, PIECES[name].blockade ?? null, key);
  for (const [key, ground] of Object.entries(s.terrain)) if (ground === 'water') equal(s.blockade[key], 'solid', key);
});

// ---- art.js: the sheets' art ----
// A part as [box, sx, sy, dx, dy] (enough to tell which quarter of which sample).
const parts = (ops) => ops.map((o) => [o.ref, o.sx, o.sy, o.dx, o.dy]);
test('art: every box the tables use is in sheets.json, and animations replace real boxes', () => {
  const boxes = new Set(Object.entries(sheets.sheets).flatMap(([sheet, info]) => Object.keys(info.pieces).map((id) => sheet + '/' + id)));
  for (const ref of refsUsed()) equal(boxes.has(ref) || ARRIVING.includes(ref), true, ref);
  for (const ref of ARRIVING) equal(boxes.has(ref), false, ref + ' arrived: take it out of ARRIVING');
  const moves = moving(sheets.animations);
  equal(moves['terrain/12'].frames, ['animations/1', 'animations/2', 'animations/3', 'animations/4']);
  for (const [ref, { frames }] of Object.entries(moves)) for (const f of [ref, ...frames]) equal(boxes.has(f), true, f);
});
test('art: ground edges come by quarters: a lone patch, a path one cell wide, an inner corner', () => {
  const g = 'grass';
  // Dirt alone in grass: the island's four outer corners.
  equal(parts(groundOps('dirt', { up: g, down: g, left: g, right: g }, 0)).slice(1), [
    ['terrain/17', 0, 0, 0, 0], ['terrain/17', 40, 0, 8, 0], ['terrain/17', 0, 40, 0, 8], ['terrain/17', 40, 40, 8, 8],
  ]);
  // A path going left to right: the island's top edge above, its bottom edge below.
  equal(parts(groundOps('dirt', { up: g, down: g, left: 'dirt', right: 'dirt' }, 0)).slice(1), [
    ['terrain/17', 16, 0, 0, 0], ['terrain/17', 24, 0, 8, 0], ['terrain/17', 16, 40, 0, 8], ['terrain/17', 24, 40, 8, 8],
  ]);
  // Grass only on the diagonal, up-left: the hole's inner corner, in that quarter only.
  equal(parts(groundOps('water', { upLeft: g }, 0)).slice(1), [['terrain/22', 32, 32, 0, 0]]);
  // Stone above dirt: the stone's edge on the dirt (27); below it, nothing (water is lower).
  equal(parts(groundOps('dirt', { up: 'stone', down: 'water' }, 0)).slice(1), [['terrain/27', 16, 0, 0, 0], ['terrain/27', 24, 0, 8, 0]]);
  // Water against dirt on the left, grass on the diagonal up-left: in the top quarter the
  // higher (grass) wins and the dirt counts as its side; the bottom quarter is the dirt's.
  equal(parts(groundOps('water', { left: 'dirt', upLeft: g }, 0)).slice(1), [['terrain/21', 0, 16, 0, 0], ['terrain/23', 0, 24, 0, 8]]);
  // An edge not in the sheets (art still to come): a straight cut.
  equal(groundOps('water', { left: 'dirt' }, 0, (ref) => ref !== 'terrain/23').length, 1);
  equal(ABOVE, ['grass', 'stone', 'dirt', 'water']);
  equal(groundOps('lava', {}, 0), null);
});
test('art: a roof is cut by cell from the house; one cell wide takes both ends', () => {
  const roof = (around) => parts(pieceOps('roof-red', around, 0)).slice(0, 4).map((p) => [p[1], p[2]]);
  const r = 'roof-red';
  equal(roof({ left: r, right: r, up: r, down: r }), [[16, 16], [24, 16], [16, 24], [24, 24]]);   // the middle
  equal(roof({ right: r, down: r }), [[0, 0], [8, 0], [0, 8], [8, 8]]);                             // top left corner
  equal(roof({ up: r, down: r }), [[0, 16], [40, 16], [0, 24], [40, 24]]);                          // one cell wide
  equal(pieceOps('roof-red', { left: r, right: r, up: r }, 0).length, 5);   // the eave's plain line
});
test('art: walls get the house\'s beams only where the house ends; fences join their neighbours', () => {
  const beams = (around) => parts(pieceOps('window', around, 0)).slice(1).map((p) => [p[1], p[2], p[3]]);
  equal(beams({ left: 'wall', right: 'door', down: 'wall' }), []);
  equal(beams({ right: 'wall', down: 'wall' }), [[0, 56, 0]]);
  equal(beams({ left: 'wall' }), [[45, 64, 13]]);
  const fence = (around) => pieceOps('fence', around, 0).length;
  equal([fence({}), fence({ left: 'fence' }), fence({ up: 'fence', down: 'fence', left: 'fence', right: 'fence' })], [1, 2, 4]);
  equal(parts(pieceOps('bush', {}, 1)), [['nature/4', 0, 0, 0, 0]]);
  equal(pieceOps('nothing', {}, 0), null);
});
test('art: a fence is one cell whatever its neighbours (16 ways), so it never shifts', () => {
  const sides = ['up', 'right', 'down', 'left'];
  for (let mask = 0; mask < 16; mask++) {
    const around = Object.fromEntries(sides.map((side, i) => [side, mask & (1 << i) ? 'fence' : undefined]));
    equal([mask, pictureSize(pieceOps('fence', around, 0))], [mask, [16, 16]]);
  }
  equal(pictureSize([{ dx: 0, dy: 0, w: 32, h: 48 }]), [32, 48]);   // a tree keeps its size
});
test('art: the item and crop sheets: 64 pictures each, 16 x 16 on a grid; axe and pickaxe where the tables say', () => {
  for (const [sheet, columns] of [['items', 8], ['crops', 4]]) {
    const pieces = Object.entries(sheets.sheets[sheet].pieces);
    equal([sheet, pieces.length], [sheet, 64]);
    for (const [id, box] of pieces) equal([sheet, id, box.w, box.h, box.x, box.y], [sheet, id, 16, 16, ((id - 1) % columns) * 16, Math.floor((id - 1) / columns) * 16]);
  }
  equal([sheets.sheets.items.pieces[1].name, sheets.sheets.items.pieces[2].name], ['Ferramentas: Picareta', 'Ferramentas: Machado']);
});
test('art: the hero is one cell, faces where it goes and steps while walking; boy or girl', () => {
  const look = (player) => heroOps(player, 8)[0].ref;
  equal(look({ facing: 'down', x: 0, y: 0, walking: null }), 'hero/1');
  equal(look({ facing: 'right', x: 0, y: 0, walking: null }), 'hero/13');
  equal(look({ facing: 'up', x: 0, y: 0, walking: { progress: 1 } }), 'hero/6');
  equal(look({ facing: 'up', x: 1, y: 0, walking: { progress: 1 } }), 'hero/8');
  equal(look({ facing: 'up', x: 1, y: 0, walking: { progress: 5 } }), 'hero/7');
  equal(look({ facing: 'left', x: 0, y: 0, walking: null, look: 'girl' }), 'hero/25');
  for (let n = 1; n <= 32; n++) equal([n, sheets.sheets.hero.pieces[n].w, sheets.sheets.hero.pieces[n].h], [n, 16, 16]);
});

test('veil: migration: opaque dies free, roof top veil, tree solid below canopy, hand-painted stays', () => {
  const old = { format: 4, scenes: [{ id: 's',
    buildings: { '1,1': 'door', '2,1': 'roof-red', '3,1': 'tree', '4,1': 'wall', '5,1': 'roof-blue' },
    blockade: { '1,1': 'opaque', '2,1': 'block', '3,1': 'block', '4,1': 'solid', '5,1': 'solid', '6,1': 'opaque' } }] };
  const p = readProject(old);
  equal(p.format, FORMAT);
  equal(p.scenes[0].blockade, { '2,1': 'veil', '3,1': 'solid', '4,1': 'veil', '5,1': 'veil' });   // lone house pieces top rows; tree solid
});
test('veil: dither rings: 8% at the hero, whole by halfway through the next cell', () => {
  equal(VEIL_CENTER, 0.08);
  equal(VEIL_RADIUS, 16);
  equal([veilCoverage(0), veilCoverage(VEIL_RADIUS), veilCoverage(99)], [0.08, 1, 1]);
  const kept = (d) => { let n = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (veilKeeps(x, y, d)) n++; return n; };
  equal(kept(0) / 64 >= 0.03 && kept(0) / 64 <= 0.13, true);   // almost clear, not perfect
  equal(kept(VEIL_RADIUS / 2) > kept(0), true);                  // rings thicken outward
  equal(kept(VEIL_RADIUS), 64);                                  // fully opaque again
});
test('house: only the topmost row is veil, building either way; removing the top promotes', () => {
  const scene = () => readProject({ format: FORMAT, scenes: [{ id: 's' }] }).scenes[0];
  const col = (s, x = 0) => [0, 1, 2, 3].map((y) => s.blockade[x + ',' + y] ?? null);
  // Bottom-up: wall, wall, roof, roof — each new top demotes the one below.
  let s = scene();
  place(s, 0, 3, 'wall'); equal(col(s), [null, null, null, 'veil']);
  place(s, 0, 2, 'window'); equal(col(s), [null, null, 'veil', 'solid']);
  place(s, 0, 1, 'roof-red'); equal(col(s), [null, 'veil', 'solid', 'solid']);
  place(s, 0, 0, 'roof-red'); equal(col(s), ['veil', 'solid', 'solid', 'solid']);
  // Removing the top promotes the new top; removing a middle piece splits the run,
  // so the lower run gets its own veil top.
  unplace(s, 0, 0); equal(col(s), [null, 'veil', 'solid', 'solid']);
  unplace(s, 0, 2); equal(col(s), [null, 'veil', null, 'veil']);
  // Top-down: same end state.
  s = scene();
  place(s, 0, 0, 'roof-blue'); place(s, 0, 1, 'roof-blue'); place(s, 0, 2, 'wall'); place(s, 0, 3, 'door');
  equal(col(s), ['veil', 'solid', 'solid', null]);   // a door never carries a blockade
  // A tree above a house is not a house piece: house top veil, tree cell solid.
  place(s, 1, 1, 'wall'); place(s, 1, 0, 'tree');
  equal([s.blockade['1,0'], s.blockade['1,1']], ['solid', 'veil']);
  // Hand-painted on a house piece: the next house edit in the column overwrites it.
  block(s, 0, 1, 'veil'); place(s, 0, 0, 'roof-red');
  equal(col(s), ['veil', 'solid', 'solid', null]);
  // Migration: format 6 lower roof rows and trees veil -> solid (canopy veil in render).
  const old = readProject({ format: 6, scenes: [{ id: 's',
    buildings: { '0,0': 'roof-red', '0,1': 'roof-red', '0,2': 'wall', '0,3': 'door', '1,0': 'tree', '1,1': 'pine' },
    blockade: { '0,0': 'veil', '0,1': 'veil', '0,2': 'solid', '1,0': 'veil', '1,1': 'veil' } }] });
  equal([old.format, old.scenes[0].blockade],
    [FORMAT, { '0,0': 'veil', '0,1': 'solid', '0,2': 'solid', '1,0': 'solid', '1,1': 'solid' }]);
  // Adventure counts: inicio 14 veil (house tops), 179 solid (trees/pines solid).
  const adv = readProject(adventure).scenes[0];
  const counts = {};
  for (const kind of Object.values(adv.blockade)) counts[kind] = (counts[kind] || 0) + 1;
  equal(counts, { solid: 179, veil: 14 });
});
test('load: a saved copy recomputes house tops and tree cells, whatever its format', () => {
  // Whole roof veil + walkable tree, as a pre-rule local copy could hold (format 8 too).
  const p = readProject({ format: FORMAT, scenes: [{ id: 's',
    buildings: { '0,0': 'roof-red', '0,1': 'roof-red', '0,2': 'wall', '1,0': 'tree', '2,0': 'pine' },
    blockade: { '0,0': 'veil', '0,1': 'veil', '0,2': 'veil', '1,0': 'veil', '2,0': 'veil' } }] });
  equal(p.scenes[0].blockade, { '0,0': 'veil', '0,1': 'solid', '0,2': 'solid', '1,0': 'solid', '2,0': 'solid' });
  const world = createWorld(p);
  equal([canEnter(world, p.scenes[0], 1, 0), canEnter(world, p.scenes[0], 2, 0)], [false, false], 'no walking onto a tree');
});
test('structures: joined pieces and veil pieces stand on their front, others on their row', () => {
  equal([isStructure('wall'), isStructure('roof-red'), isStructure('tree'), isStructure('fence'), isStructure('rock'), isStructure('nothing')],
    [true, true, true, true, false, false]);
  const at = (x, y) => ({ '0,0': 'roof-red', '0,1': 'wall', '0,2': 'door', '1,0': 'tree', '2,0': 'rock' })[x + ',' + y];
  equal([standingRow(at, 0, 0), standingRow(at, 0, 1), standingRow(at, 1, 0), standingRow(at, 2, 0)], [2, 2, 0, 0]);
});

test('veil: dithers only when actually obscured: not above a roof, not beside a tree', () => {
  // TILE 16. Roof top row at (5,5): sprite 16x16 at (80,80), house front row 7 (ground 128).
  const roof = { x: 80, y: 80, width: 16, height: 16 };
  const cell = (x, y) => ({ x: x * 16, y: y * 16, width: 16, height: 16 });
  equal(veilObscures(cell(5, 4), roof, 80, 128), false);          // above the roof: nothing obscured
  equal(veilObscures(cell(5, 5), roof, 96, 128, true), true);     // on the veil, under it
  equal(veilObscures(cell(5, 5), roof, 96, 96, true), true);      // lone roof: front is its own row
  equal(veilObscures(cell(4, 5), roof, 96, 128), false);          // beside the roof
  equal(veilObscures(cell(5, 8), roof, 144, 128), false);         // in front of the house
  // Tree at (5,5): sprite 32x48 at (72,48), front ground 96.
  const tree = { x: 72, y: 48, width: 32, height: 48 };
  equal(veilObscures(cell(4, 5), tree, 96, 96), false);           // beside the tree: he draws over it
  equal(veilObscures(cell(6, 5), tree, 96, 96), false);
  equal(veilObscures(cell(5, 4), tree, 80, 96), true);            // behind the canopy
  equal(veilObscures(cell(5, 6), tree, 112, 96), false);          // in front of the tree
  equal(veilObscures(cell(5, 2), tree, 48, 96), false);           // above the canopy: sprite ends at 48
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
