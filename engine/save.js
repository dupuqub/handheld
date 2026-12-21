// save.js: a saved game. The save is the truth about what happened in a game, the
// project is the truth about what was built; neither writes into the other.
// A save points to the project's things by id. An entry for an id the project no
// longer has is ignored (the thing was deleted in Dev Mode: nothing to act on), and a
// thing with no entry is as the project made it.
// Saves live in the player's own storage (localStorage), one per project.

import { findScene } from './project.js';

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
    // The ground may have been erased under the player in Dev Mode: they stay where they
    // were, and can walk off onto any painted cell next to them.
    world.player.scene = scene.id;
    world.player.x = Math.floor(save.player.x) || 0;
    world.player.y = Math.floor(save.player.y) || 0;
    if (['up', 'down', 'left', 'right'].includes(save.player.facing)) world.player.facing = save.player.facing;
  } else if (save.player) ignored.push(String(save.player.scene));
  const known = thingIds(project);
  for (const [id, changes] of Object.entries(save.things || {})) {
    if (known.has(id)) world.things[id] = changes;
    else ignored.push(id);
  }
  return ignored;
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
