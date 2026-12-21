// render.js: paints the world on the canvas. Reads the world, never changes it.
// The canvas is the internal screen (project.js VIEW), scaled up by CSS with crisp
// pixels. Draw order is by depth, not by layer: ground first (background, terrain),
// then everything that stands (buildings, actors, the player) sorted by its row, so
// the one lower on the screen is in front. Only the ground and the player exist yet.

import { TILE, findScene } from './project.js';
import { playerPixel } from './sim.js';

const COLORS = {
  outside: '#0e1b22',      // beyond the scene's edges
  cell: ['#1d3039', '#22363f'],   // an empty cell (no terrain yet): a quiet checkerboard
  player: '#ffdb79',
  eye: '#14232b',
  text: '#fff5dd',
};

export function draw(context, world, project, { debug = '' } = {}) {
  const { width, height } = context.canvas;
  const scene = findScene(project, world.player.scene);
  context.fillStyle = COLORS.outside;
  context.fillRect(0, 0, width, height);
  if (!scene) return;

  // Camera: the player in the middle, stopped at the scene's edges; a scene smaller than
  // the screen sits in the middle. Whole pixels only, so nothing shimmers.
  const me = playerPixel(world.player, TILE);
  const camera = {
    x: cameraAxis(me.x + TILE / 2, width, scene.width * TILE),
    y: cameraAxis(me.y + TILE / 2, height, scene.height * TILE),
  };

  // Ground: only the cells on screen.
  const first = { x: Math.max(0, Math.floor(camera.x / TILE)), y: Math.max(0, Math.floor(camera.y / TILE)) };
  const last = {
    x: Math.min(scene.width - 1, Math.floor((camera.x + width) / TILE)),
    y: Math.min(scene.height - 1, Math.floor((camera.y + height) / TILE)),
  };
  for (let y = first.y; y <= last.y; y++) {
    for (let x = first.x; x <= last.x; x++) {
      context.fillStyle = COLORS.cell[(x + y) % 2];
      context.fillRect(x * TILE - camera.x, y * TILE - camera.y, TILE, TILE);
    }
  }

  // Standing things, by row (only the player yet). A placeholder until there is art.
  const px = Math.round(me.x) - camera.x;
  const py = Math.round(me.y) - camera.y;
  context.fillStyle = COLORS.player;
  context.fillRect(px + 2, py + 1, TILE - 4, TILE - 2);
  context.fillStyle = COLORS.eye;
  const look = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[world.player.facing];
  if (look[1] >= 0) {   // facing away: no eyes
    context.fillRect(px + 5 + look[0] * 2, py + 6, 2, 3);
    context.fillRect(px + 9 + look[0] * 2, py + 6, 2, 3);
  }

  if (debug) {
    context.font = '8px monospace';
    context.textBaseline = 'top';
    context.fillStyle = '#0e1b22b0';
    context.fillRect(0, 0, width, 11);
    context.fillStyle = COLORS.text;
    context.fillText(debug, 2, 2);
  }
}

function cameraAxis(center, view, size) {
  if (size <= view) return Math.round((size - view) / 2);
  return Math.round(Math.min(Math.max(center - view / 2, 0), size - view));
}
