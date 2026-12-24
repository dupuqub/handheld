// edit.js: the changes Dev Mode makes to a project. Pure: it changes the project object
// and says whether anything changed; saving and drawing are the page's job.

import { TILES } from './tiles.js';
import { PIECES } from './pieces.js';
import { bounds, actorAt, HOUSE_PIECES, houseBlockades } from './project.js';

export function cellKey(x, y) {
  return x + ',' + y;
}

// A scene has no edges (it grows as it is painted): any whole cell will do.
function inside(scene, x, y) {
  return Number.isInteger(x) && Number.isInteger(y);
}

// The buckets fill a region joined to a cell; with no edges, an empty region could go on
// forever, so they stay within the painted box. Outside it, they fill only the cell.
const inBox = (box, x, y) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
function fillBox(scene, x, y) {
  const box = bounds(scene);
  return box && inBox(box, x, y) ? box : { left: x, top: y, right: x, bottom: y };
}

// Puts a terrain tile on a cell. Returns true if the cell changed.
export function paint(scene, x, y, tile) {
  if (!inside(scene, x, y) || !TILES[tile]) return false;
  const key = cellKey(x, y);
  if (scene.terrain[key] === tile) return false;
  scene.terrain[key] = tile;
  return true;
}

// Takes the terrain off a cell. Returns true if the cell changed.
export function erase(scene, x, y) {
  const key = cellKey(x, y);
  if (!inside(scene, x, y) || !(key in scene.terrain)) return false;
  delete scene.terrain[key];
  return true;
}

// The cells on a straight line from a to b, both included (Bresenham).
export function line(a, b) {
  const cells = [];
  let { x, y } = a;
  const dx = Math.abs(b.x - x), dy = -Math.abs(b.y - y);
  const sx = x < b.x ? 1 : -1, sy = y < b.y ? 1 : -1;
  let error = dx + dy;
  for (;;) {
    cells.push({ x, y });
    if (x === b.x && y === b.y) return cells;
    const e2 = 2 * error;
    if (e2 >= dy) { error += dy; x += sx; }
    if (e2 <= dx) { error += dx; y += sy; }
  }
}

// Bucket: fills the cell and every cell joined to it (up, down, left, right) that has the
// same terrain (or is empty like it) with `tile`, within fillBox. Returns how many changed.
export function fill(scene, x, y, tile) {
  if (!inside(scene, x, y) || !TILES[tile]) return 0;
  const from = scene.terrain[cellKey(x, y)];
  if (from === tile) return 0;
  const box = fillBox(scene, x, y);
  const todo = [[x, y]];
  let changed = 0;
  while (todo.length) {
    const [cx, cy] = todo.pop();
    if (!inBox(box, cx, cy) || scene.terrain[cellKey(cx, cy)] !== from) continue;
    scene.terrain[cellKey(cx, cy)] = tile;
    changed += 1;
    todo.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return changed;
}

// Blockade: block one cell with a kind (project.js BLOCKADES), or free it (null).
// Returns true if it changed.
export function block(scene, x, y, kind = 'solid') {
  const key = cellKey(x, y);
  if (!inside(scene, x, y) || (scene.blockade[key] ?? null) === kind) return false;
  if (kind) scene.blockade[key] = kind;
  else delete scene.blockade[key];
  return true;
}

// Blockade bucket: blocks with `kind` (or frees, null) the cell and every cell joined to
// it with the same terrain and the same blockade, within fillBox, so one tap blocks a
// whole lake. Returns how many changed.
export function fillBlock(scene, x, y, kind = 'solid') {
  if (!inside(scene, x, y)) return 0;
  const key = cellKey(x, y);
  const ground = scene.terrain[key];
  const was = scene.blockade[key] ?? null;
  if (was === kind) return 0;
  const box = fillBox(scene, x, y);
  const todo = [[x, y]];
  let changed = 0;
  while (todo.length) {
    const [cx, cy] = todo.pop();
    const k = cellKey(cx, cy);
    if (!inBox(box, cx, cy) || scene.terrain[k] !== ground || (scene.blockade[k] ?? null) !== was) continue;
    block(scene, cx, cy, kind);
    changed += 1;
    todo.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return changed;
}

// Buildings: puts a piece on a cell (pieces.js). The cell gets the piece's blockade (a
// tree solid (canopy veil in render), a fence solid, a door none); it can be changed by hand afterwards. House
// pieces are governed by the house rule instead (project.js houseBlockades): only the
// topmost row of a house column is veil, the rest solid (door none), recomputed on
// every house place/remove — placing above demotes the old top to solid, removing the
// top promotes the new top to veil. Returns true if anything changed.
export function place(scene, x, y, piece) {
  if (!inside(scene, x, y) || !PIECES[piece]) return false;
  const key = cellKey(x, y);
  const was = scene.buildings[key];
  scene.buildings[key] = piece;
  const blocked = block(scene, x, y, PIECES[piece].blockade ?? null);
  const housed = (HOUSE_PIECES.has(piece) || HOUSE_PIECES.has(was)) ? houseBlockades(scene.buildings, scene.blockade) : 0;
  return was !== piece || blocked || housed > 0;
}

// Takes the piece off a cell, and the blockade it brought: only if the cell still has the
// piece's own kind (one changed by hand stays). A house piece's blockade is the auto
// rule's, so it goes, and the column recomputes (the new top becomes veil).
// Returns true if it changed.
export function unplace(scene, x, y) {
  const key = cellKey(x, y);
  if (!inside(scene, x, y) || !(key in scene.buildings)) return false;
  const name = scene.buildings[key];
  const piece = PIECES[name];
  delete scene.buildings[key];
  if (HOUSE_PIECES.has(name)) {
    block(scene, x, y, null);
    houseBlockades(scene.buildings, scene.blockade);
  } else if (piece?.blockade && scene.blockade[key] === piece.blockade) block(scene, x, y, null);
  return true;
}

// Buildings bucket: turns the piece on the cell, and every piece joined to it that is the
// same, into `piece` (a red roof becomes blue in one tap). On an empty cell it only places
// one: an empty region would fill the whole scene. Returns how many changed.
export function fillPieces(scene, x, y, piece) {
  if (!inside(scene, x, y) || !PIECES[piece]) return 0;
  const from = scene.buildings[cellKey(x, y)];
  if (from === piece) return 0;
  if (!from) return place(scene, x, y, piece) ? 1 : 0;
  const todo = [[x, y]];
  let changed = 0;
  while (todo.length) {
    const [cx, cy] = todo.pop();
    if (scene.buildings[cellKey(cx, cy)] !== from) continue;
    place(scene, cx, cy, piece);
    changed += 1;
    todo.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
  }
  return changed;
}

// The hero (the actors part): where a new game begins, and the player goes there too, so
// playing on starts from it. Returns true if it changed.
export function placeStart(project, player, sceneId, x, y) {
  const { start } = project;
  if (start.scene === sceneId && start.x === x && start.y === y) return false;
  project.start = { ...start, scene: sceneId, x, y };
  Object.assign(player, { scene: sceneId, x, y, walking: null });
  return true;
}
// Who plays (look: a hero of art.js). Returns true if it changed.
export function chooseHero(project, player, look) {
  if (project.start.look === look) return false;
  project.start = { ...project.start, look };
  player.look = look;
  return true;
}

// Doors (the actors part). placeDoor puts one on a cell that has no actor, with a new id
// (unique in the project) and no destination yet; removeActor takes away the actor on a
// cell; leadTo sets where a door goes. Each returns true if anything changed.
export function placeDoor(project, scene, x, y) {
  if (actorAt(scene, x, y)) return false;
  const used = new Set(project.scenes.flatMap((s) => s.actors.map((a) => a.id)));
  let n = 1;
  while (used.has('door-' + n)) n++;
  scene.actors = [...scene.actors, { id: 'door-' + n, kind: 'door', x, y, to: null }];
  return true;
}
export function removeActor(scene, x, y) {
  const before = scene.actors.length;
  scene.actors = scene.actors.filter((a) => a.x !== x || a.y !== y);
  return scene.actors.length !== before;
}
export function leadTo(scene, id, to) {
  const door = scene.actors.find((a) => a.id === id);
  if (!door || JSON.stringify(door.to) === JSON.stringify(to)) return false;
  scene.actors = scene.actors.map((a) => (a === door ? { ...a, to } : a));
  return true;
}

// Undo. A scene's editable layers as they are now, and back to them.
const LAYERS = ['terrain', 'blockade', 'buildings', 'actors'];
export function snapshot(scene) {
  return JSON.stringify(LAYERS.map((layer) => scene[layer]));
}
export function restore(scene, saved) {
  JSON.parse(saved).forEach((value, i) => { scene[LAYERS[i]] = value; });
}

// What Dev Mode can undo and redo: one step per action (a whole stroke, a bucket, a
// piece, the hero: who and where), the last `limit` of them. change() runs an edit and, if it is
// the first change of the action, keeps the scene as it was before; end() closes the
// action (a button or finger let go). A new action forgets what could be redone.
export function createHistory(limit = 100) {
  const back = [];      // what undo puts back
  const forward = [];   // what redo puts back
  let acting = false;
  // A step: what one scene (or the start and the player) was like.
  const take = (kind, project, player, sceneId) => kind === 'start'
    ? { kind, sceneId: project.start.scene, saved: JSON.stringify({ start: project.start, player: player && { scene: player.scene, x: player.x, y: player.y } }) }
    : { kind, sceneId, saved: snapshot(project.scenes.find((s) => s.id === sceneId)) };
  function put(step, project, player) {
    if (step.kind === 'start') {
      const was = JSON.parse(step.saved);
      project.start = was.start;
      if (player && was.player) Object.assign(player, was.player, { look: was.start.look, walking: null });
      return was.start.scene;
    }
    const scene = project.scenes.find((s) => s.id === step.sceneId);
    if (!scene) return null;
    restore(scene, step.saved);
    return scene.id;
  }
  function keep(step) {
    back.push(step);
    if (back.length > limit) back.shift();
    forward.length = 0;
    acting = true;
  }
  // Moves one step from one stack to the other, keeping what is there now to come back to.
  function travel(from, to, project, player) {
    acting = false;
    const step = from.pop();
    if (!step) return null;
    to.push(take(step.kind, project, player, step.sceneId));
    return put(step, project, player);
  }
  return {
    get size() { return back.length; },
    get redoable() { return forward.length; },
    change(scene, edit) {
      const before = acting ? null : { kind: 'scene', sceneId: scene.id, saved: snapshot(scene) };
      const changed = edit();
      if (changed && before) keep(before);
      return changed;
    },
    // The same for the start (placeStart, chooseHero): it and the player go back as they were.
    changeStart(project, player, edit) {
      const before = acting ? null : take('start', project, player);
      const changed = edit();
      if (changed && before) keep(before);
      return changed;
    },
    end() { acting = false; },
    clear() { back.length = 0; forward.length = 0; acting = false; },
    // Undo puts the last step's scene back as it was, redo puts it back as it became; both
    // return the scene's id (null: nothing to undo, or to redo).
    undo(project, player) { return travel(back, forward, project, player); },
    redo(project, player) { return travel(forward, back, project, player); },
  };
}
