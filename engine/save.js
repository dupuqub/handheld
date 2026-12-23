// save.js: a saved game. The save is the truth about what happened in a game, the
// project is the truth about what was built; neither writes into the other.
// A save points to the project's things by id. An entry for an id the project no
// longer has is ignored (the thing was deleted in Dev Mode: nothing to act on), and a
// thing with no entry is as the project made it. Pieces have no ids: a save points to
// them by their cell and what stood there (cells.js), and ignores the ones replaced since.
// Saves live in the player's own storage (store.js), one per project.

import { findScene } from './project.js';
import { canEnter, forgetReplaced } from './cells.js';

export const SAVE_FORMAT = 2;

// Brings an older save up to SAVE_FORMAT, one format at a time (as project.js does).
function upgrade(save) {
  if (save.format === 1) save = { ...save, format: 2, cells: {} };   // 1 → 2: what happened to pieces
  return save;
}

export function makeSave(world) {
  const { player } = world;
  return {
    format: SAVE_FORMAT,
    step: world.step,
    player: { scene: player.scene, x: player.x, y: player.y, facing: player.facing },
    things: structuredClone(world.things),
    cells: structuredClone(world.cells),
  };
}

// Applies a save to a fresh world (createWorld). Returns the ids and cells it ignored.
export function applySave(world, project, save) {
  save = save && upgrade(save);
  if (save?.format !== SAVE_FORMAT) return [];
  world.step = Math.max(0, Math.floor(save.step) || 0);
  world.cells = structuredClone(save.cells ?? {});   // first: where the player may be depends on it
  const ignored = forgetReplaced(world, project);
  const scene = findScene(project, save.player?.scene);
  if (scene) {
    // The map may have changed under the player (Dev Mode, a new town in the cartridge):
    // they stay where they were while they can walk off that cell. With no way out they
    // would be stuck for good, so they begin again at the start.
    const x = Math.floor(save.player.x) || 0;
    const y = Math.floor(save.player.y) || 0;
    if (canLeave(world, scene, x, y)) {
      Object.assign(world.player, { scene: scene.id, x, y });
      if (['up', 'down', 'left', 'right'].includes(save.player.facing)) world.player.facing = save.player.facing;
    }
  } else if (save.player) ignored.push(String(save.player.scene));
  const known = thingIds(project);
  for (const [id, changes] of Object.entries(save.things || {})) {
    if (known.has(id)) world.things[id] = changes;
    else ignored.push(id);
  }
  return ignored;
}

// Is there a cell next to this one to walk onto?
function canLeave(world, scene, x, y) {
  return [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => canEnter(world, scene, x + dx, y + dy));
}

// Every id of a thing in the project (actors and logic of every scene; building pieces
// are cells, with no ids).
export function thingIds(project) {
  const ids = new Set();
  for (const scene of project.scenes) {
    for (const layer of [scene.actors, scene.logic]) {
      for (const thing of layer) if (thing && thing.id) ids.add(String(thing.id));
    }
  }
  return ids;
}
