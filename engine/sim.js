// sim.js: the rules. One call to step() is one step of the game (1/30 s).
// It knows nothing about the screen, the browser or time: only the world and the input
// of this step. That keeps it deterministic (same world + same inputs = same result, on
// any machine) and testable in Node (engine/tests/).
//
// Order inside a step, always the same:
//   1. input      what is held this step (and what was just pressed)
//   2. behaviors  each thing's behaviors, in id order            (nothing yet)
//   3. logic      triggers, keys, doors      (doors: stepping onto one takes the hero to
//                 where it leads, in the step after arriving on it)
//   4. movement   things move
//   5. collision  what may not overlap is put back      (only painted ground, and no
//                 blockade that stops walking; checked when a walk starts and again
//                 when it ends, since Dev Mode can change the cell in between)
//   6. the step counter goes up
// Empty phases stay in place on purpose: new rules go into their phase, never between.

import { findScene, actorAt } from './project.js';
import { canEnter } from './cells.js';

export const WALK_STEPS = 8;   // steps to walk one cell: 16 px in 8 steps = 2 px a step

const DIRECTIONS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

// A new world from a project: the player where the project starts it.
export function createWorld(project) {
  return {
    step: 0,
    player: {
      id: 'player',   // the player is one, unique: placing it elsewhere moves it
      scene: project.start.scene,
      x: project.start.x,          // cell
      y: project.start.y,
      facing: 'down',
      look: project.start.look,    // the hero's picture (art.js), from the project
      walking: null,               // { dx, dy, progress } while between two cells
      arrived: false,              // just walked onto a cell (this step): its door may take them
    },
    // Changes to the project's things, by id ("chest-12": { open: true }). Saved.
    things: {},
    // Changes to the map's pieces, by scene and cell (cells.js). Saved.
    cells: {},
  };
}

// The input of one step, from the console's state ({ up, down, ..., x, y, a, b, ... })
// and the previous one (for "just pressed").
export function readInput(held, before = {}) {
  const input = { pressed: {} };
  for (const name of ['a', 'b', 'c', 'd', 'l', 'r', 'up', 'down', 'left', 'right']) {
    input[name] = Boolean(held[name]);
    input.pressed[name] = input[name] && !before[name];
  }
  input.x = Number(held.x) || 0;
  input.y = Number(held.y) || 0;
  return input;
}

// The direction the player asks for: the stronger axis of the analog wins, so a
// diagonal never walks diagonally on the grid.
function wanted(input) {
  const horizontal = input.left || input.right;
  const vertical = input.up || input.down;
  if (horizontal && (!vertical || Math.abs(input.x) >= Math.abs(input.y))) return input.left ? 'left' : 'right';
  if (vertical) return input.up ? 'up' : 'down';
  return null;
}

export function step(world, project, input) {
  // 1. input: read by the phases below.
  // 2. behaviors: none yet.
  // 3. logic
  doors(world, project);
  // 4. movement
  move(world, project, input);
  // 5. collision: the scene's edges (checked when a walk starts, in move()).
  // 6.
  world.step += 1;
}

function move(world, project, input) {
  const { player } = world;
  const scene = findScene(project, player.scene);
  if (player.walking) {
    player.walking.progress += 1;
    if (player.walking.progress < WALK_STEPS) return;
    const x = player.x + player.walking.dx;
    const y = player.y + player.walking.dy;
    // The cell may have changed during the walk (Dev Mode): if so, stay where it began.
    if (canEnter(world, scene, x, y)) {
      player.x = x;
      player.y = y;
      player.arrived = true;
    }
    player.walking = null;
  }
  const direction = wanted(input);
  if (!direction) return;
  player.facing = direction;
  const [dx, dy] = DIRECTIONS[direction];
  if (!canEnter(world, scene, player.x + dx, player.y + dy)) return;   // only turn
  player.walking = { dx, dy, progress: 0 };
}

// A door takes the hero who has just walked onto it to where it leads, if they can be there:
// a scene that is gone, the void or a blocked cell would leave them stuck, so it does
// nothing. Arriving by a door is not walking onto one, so two doors that lead to each other
// don't bounce the hero back and forth.
function doors(world, project) {
  const { player } = world;
  if (!player.arrived) return;
  player.arrived = false;
  const door = actorAt(findScene(project, player.scene), player.x, player.y);
  if (door?.kind !== 'door' || !door.to) return;
  if (!canEnter(world, findScene(project, door.to.scene), door.to.x, door.to.y)) return;
  Object.assign(player, { scene: door.to.scene, x: door.to.x, y: door.to.y, walking: null });
}

// Where the player is drawn, in pixels of the scene (between cells while walking).
export function playerPixel(player, tile) {
  const t = player.walking ? player.walking.progress / WALK_STEPS : 0;
  return {
    x: (player.x + (player.walking ? player.walking.dx * t : 0)) * tile,
    y: (player.y + (player.walking ? player.walking.dy * t : 0)) * tile,
  };
}

