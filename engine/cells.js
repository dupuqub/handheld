// cells.js: the map's pieces as a game left them (a tree cut, a rock broken). A piece has no
// id, so what happened to it is remembered by its cell, in world.cells and in the save:
//   { "inicio": { "12,9": { "was": "tree", "now": "stump" }, "15,14": { "was": "rock", "now": null } } }
// was: the piece the project has on that cell; now: what stands there in this game (null:
// nothing). The project is never touched: Dev Mode shows and edits the map as it was built.

import { findScene, walkable } from './project.js';
import { PIECES } from './pieces.js';

// The map as it was built, for Dev Mode to ask with: a game where nothing happened yet.
export const AS_BUILT = { cells: {} };

// The piece on a cell in this game, or null.
export function pieceAt(world, scene, x, y) {
  const key = x + ',' + y;
  const change = world.cells[scene.id]?.[key];
  return change ? change.now : scene.buildings[key] ?? null;
}

// May the hero be on a cell in this game? Painted ground (the void beyond is the scene's
// edge) with no blockade that stops walking. Walking, doors and saves all ask this.
export function canEnter(world, scene, x, y) {
  return Boolean(scene?.terrain[x + ',' + y]) && walkable(blockadeAt(world, scene, x, y));
}

// A piece takes its blockade with it and the next one brings its own, as in Dev Mode
// (edit.js place, unplace): the hero walks where a rock was, and a stump blocks as its tree
// did. A blockade changed by hand stays.
export function blockadeAt(world, scene, x, y) {
  const key = x + ',' + y;
  const built = scene.blockade[key] ?? null;
  const change = world.cells[scene.id]?.[key];
  const own = (piece) => PIECES[piece]?.blockade ?? null;
  return change && built === own(change.was) ? own(change.now) : built;
}

// The piece on a cell becomes another in this game (a cut tree, a stump) or goes away
// (null). Once it is again what was built, there is nothing to remember.
export function changePiece(world, scene, x, y, now) {
  const key = x + ',' + y;
  const was = scene.buildings[key] ?? null;
  const cells = (world.cells[scene.id] ??= {});
  if (now === was) delete cells[key];
  else cells[key] = { was, now };
}

// Where the project no longer has the piece something happened to (Dev Mode, a newer map),
// there is another one, or none: what happened is forgotten, so a tree erased and put
// again stands whole. Returns the cells forgotten.
export function forgetReplaced(world, project) {
  const forgotten = [];
  for (const [id, cells] of Object.entries(world.cells)) {
    const built = findScene(project, id)?.buildings;
    for (const [key, change] of Object.entries(cells)) {
      if (built && (built[key] ?? null) === change?.was) continue;
      delete cells[key];
      forgotten.push(id + ' ' + key);
    }
  }
  return forgotten;
}
