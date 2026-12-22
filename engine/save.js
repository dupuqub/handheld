// save.js: a saved game. The save is the truth about what happened in a game, the
// project is the truth about what was built; neither writes into the other.
// A save points to the project's things by id. An entry for an id the project no
// longer has is ignored (the thing was deleted in Dev Mode: nothing to act on), and a
// thing with no entry is as the project made it.
// Saves live in the player's own storage (store.js), one per project.

import { findScene, canEnter } from './project.js';

export const SAVE_FORMAT = 1;

export function makeSave(world) {
  const { player } = world;
  return {
    format: SAVE_FORMAT,
    step: world.step,
    player: { scene: player.scene, x: player.x, y: player.y, facing: player.facing },
    things: structuredClone(world.things),
  };
}

// Applies a save to a fresh world (createWorld). Returns the ids it ignored.
export function applySave(world, project, save) {
  const ignored = [];
  if (!save || save.format !== SAVE_FORMAT) return ignored;
  world.step = Math.max(0, Math.floor(save.step) || 0);
  const scene = findScene(project, save.player?.scene);
  if (scene) {
    // The map may have changed under the player (Dev Mode, a new town in the cartridge):
    // they stay where they were while they can walk off that cell. With no way out they
    // would be stuck for good, so they begin again at the start.
    const x = Math.floor(save.player.x) || 0;
    const y = Math.floor(save.player.y) || 0;
    if (canLeave(scene, x, y)) {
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
function canLeave(scene, x, y) {
  return canEnter(scene, x, y - 1) || canEnter(scene, x, y + 1) || canEnter(scene, x - 1, y) || canEnter(scene, x + 1, y);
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
