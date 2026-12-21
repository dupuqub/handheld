// edit.js: the changes Dev Mode makes to a project. Pure: it changes the project object
// and says whether anything changed; saving and drawing are the page's job.

import { TILES } from './tiles.js';

export function cellKey(x, y) {
  return x + ',' + y;
}

function inside(scene, x, y) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < scene.width && y < scene.height;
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
