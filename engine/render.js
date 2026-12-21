// render.js: paints the world on the canvas. Reads, never writes.
// The canvas is the internal screen (project.js VIEW), scaled up by CSS with crisp
// pixels. Draw order is by depth, not by layer: ground first (background, terrain),
// then everything that stands (buildings, actors, the player) sorted by its row, so
// the one lower on the screen is in front. Only terrain and the player exist yet.

import { TILE, findScene, bounds } from './project.js';
import { playerPixel } from './sim.js';
import { TILES, PALETTE, variantOf } from './tiles.js';

const COLORS = {
  outside: '#0e1b22',             // where nothing is painted
  cell: ['#1d3039', '#22363f'],   // Dev Mode: a cell with no terrain, a quiet checkerboard
  missing: '#ff00ff',             // a tile name this engine doesn't know
  player: '#ffdb79',
  eye: '#14232b',
  text: '#fff5dd',
};

// Tile images, made once from the pixel art in tiles.js.
const images = new Map();
function tileImage(name, variant) {
  const key = name + '#' + variant;
  if (!images.has(key)) {
    const art = TILES[name].variants[variant].art;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = TILE;
    const context = canvas.getContext('2d');
    art.forEach((row, y) => [...row].forEach((pixel, x) => {
      if (!PALETTE[pixel]) return;
      context.fillStyle = PALETTE[pixel];
      context.fillRect(x, y, 1, 1);
    }));
    images.set(key, canvas);
  }
  return images.get(key);
}

// The camera that follows a point: centred on it, stopped at the edges of what is painted
// (bounds); a scene smaller than the screen sits in the middle. Whole pixels only, so
// nothing shimmers.
export function followCamera(scene, point, view) {
  const box = bounds(scene) ?? { left: 0, top: 0, right: 0, bottom: 0 };
  return {
    x: box.left * TILE + cameraAxis(point.x - box.left * TILE, view.width, (box.right - box.left + 1) * TILE),
    y: box.top * TILE + cameraAxis(point.y - box.top * TILE, view.height, (box.bottom - box.top + 1) * TILE),
  };
}
export function clampCamera(scene, camera, view) {
  return followCamera(scene, { x: camera.x + view.width / 2, y: camera.y + view.height / 2 }, view);
}

// options: sceneId (default: the player's), camera (default: follows the player),
// cursor { x, y, erase }, grid and blockade (Dev Mode: shows the blocked cells, over a
// dimmed terrain), debug (a line of text on top).
// Returns the camera it used.
export function draw(context, world, project, options = {}) {
  const { width, height } = context.canvas;
  const scene = findScene(project, options.sceneId ?? world.player.scene);
  context.fillStyle = COLORS.outside;
  context.fillRect(0, 0, width, height);
  if (!scene) return { x: 0, y: 0 };

  const me = playerPixel(world.player, TILE);
  const camera = options.camera ?? followCamera(scene, { x: me.x + TILE / 2, y: me.y + TILE / 2 }, { width, height });

  // Ground: only the cells on screen.
  const first = { x: Math.floor(camera.x / TILE), y: Math.floor(camera.y / TILE) };
  const last = { x: Math.floor((camera.x + width - 1) / TILE), y: Math.floor((camera.y + height - 1) / TILE) };
  for (let y = first.y; y <= last.y; y++) {
    for (let x = first.x; x <= last.x; x++) {
      const sx = x * TILE - camera.x;
      const sy = y * TILE - camera.y;
      const name = scene.terrain[x + ',' + y];
      if (name && TILES[name]) context.drawImage(tileImage(name, variantOf(TILES[name], scene.id, x, y)), sx, sy);
      else if (name || options.grid) {
        context.fillStyle = name ? COLORS.missing : COLORS.cell[(x + y) % 2];
        context.fillRect(sx, sy, TILE, TILE);
      }
    }
  }

  // Dev Mode, blockade: the terrain dimmed, a red cross on every blocked cell.
  if (options.blockade) {
    context.fillStyle = '#0e1b2299';
    context.fillRect((first.x * TILE) - camera.x, (first.y * TILE) - camera.y, (last.x - first.x + 1) * TILE, (last.y - first.y + 1) * TILE);
    context.strokeStyle = '#ff6b5e';
    context.lineWidth = 1;
    for (let y = first.y; y <= last.y; y++) {
      for (let x = first.x; x <= last.x; x++) {
        if (!scene.blockade[x + ',' + y]) continue;
        const sx = x * TILE - camera.x;
        const sy = y * TILE - camera.y;
        context.strokeRect(sx + 1.5, sy + 1.5, TILE - 3, TILE - 3);
        context.beginPath();
        context.moveTo(sx + 4, sy + 4); context.lineTo(sx + 12, sy + 12);
        context.moveTo(sx + 12, sy + 4); context.lineTo(sx + 4, sy + 12);
        context.stroke();
      }
    }
  }

  // Dev Mode: the grid's lines, faint.
  if (options.grid) {
    context.fillStyle = '#ffffff14';
    for (let x = first.x; x <= last.x + 1; x++) context.fillRect(x * TILE - camera.x, first.y * TILE - camera.y, 1, (last.y - first.y + 1) * TILE);
    for (let y = first.y; y <= last.y + 1; y++) context.fillRect(first.x * TILE - camera.x, y * TILE - camera.y, (last.x - first.x + 1) * TILE, 1);
  }

  // Standing things, by row (only the player yet). A placeholder until there is art.
  if (world.player.scene === scene.id) {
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
  }

  // Dev Mode: the cell under the cursor (white to paint, red to erase).
  if (options.cursor) {
    const cx = options.cursor.x * TILE - camera.x;
    const cy = options.cursor.y * TILE - camera.y;
    context.strokeStyle = options.cursor.erase ? '#ff6b5e' : '#fff5dd';
    context.lineWidth = 1;
    context.strokeRect(cx + 0.5, cy + 0.5, TILE - 1, TILE - 1);
  }

  if (options.debug) {
    context.font = '8px monospace';
    context.textBaseline = 'top';
    context.fillStyle = '#0e1b22b0';
    context.fillRect(0, 0, width, 11);
    context.fillStyle = COLORS.text;
    context.fillText(options.debug, 2, 2);
  }
  return camera;
}

function cameraAxis(center, view, size) {
  if (size <= view) return Math.round((size - view) / 2);
  return Math.round(Math.min(Math.max(center - view / 2, 0), size - view));
}
