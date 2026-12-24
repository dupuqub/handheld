// render.js: paints the world on the canvas. Reads, never writes.
// The canvas is the internal screen (project.js VIEW), scaled up by CSS with crisp
// pixels. Draw order is by depth, not by layer: ground first (background, terrain),
// then everything that stands (buildings, actors, the player) sorted by its row, so
// the one lower on the screen is in front: you walk behind a tree, in front of a wall.

import { TILE, findScene, bounds, fades } from './project.js';
import { playerPixel, WALK_STEPS } from './sim.js';
import { pieceAt, blockadeAt, AS_BUILT } from './cells.js';
import { VEIL_RADIUS, veilKeeps, veilObscures } from './veil.js';
import { picture as sheetPicture, groundOps, pieceOps, heroOps, hasBox } from './art.js';
import { TILES, PALETTE, variantOf, edgeArt, cellHash } from './tiles.js';
import { PIECES, PIECE_PALETTE, pieceLook, standingRow } from './pieces.js';

const COLORS = {
  outside: '#0e1b22',             // where nothing is painted
  cell: ['#1d3039', '#22363f'],   // Dev Mode: a cell with no terrain, a quiet checkerboard
  missing: '#ff00ff',             // a tile name this engine doesn't know
  player: '#ffdb79',
  eye: '#14232b',
  text: '#fff5dd',
};

// Pictures made once from the pixel art in code (tiles.js, pieces.js) and kept by key:
// the fallback when the sheets' art (art.js) isn't loaded or doesn't cover a name.
const images = new Map();
function picture(key, art, palette) {
  if (!images.has(key)) {
    const rows = art();
    const canvas = document.createElement('canvas');
    canvas.width = rows[0].length;
    canvas.height = rows.length;
    const context = canvas.getContext('2d');
    rows.forEach((row, y) => [...row].forEach((pixel, x) => {
      if (!palette[pixel]) return;
      context.fillStyle = palette[pixel];
      context.fillRect(x, y, 1, 1);
    }));
    images.set(key, canvas);
  }
  return images.get(key);
}
const tileImage = (name, variant) => picture('tile|' + name + '#' + variant, () => TILES[name].variants[variant].art, PALETTE);
// A ground or a piece alone (nothing around), for the editor's lists.
// A hero's picture, facing down (the actors part's list).
export function heroImage(look) {
  const hero = sheetPicture(heroOps({ facing: 'down', look, x: 0, y: 0, walking: null }, WALK_STEPS));
  if (hero) return hero;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TILE;
  const c = canvas.getContext('2d');
  c.fillStyle = COLORS.player;
  c.fillRect(2, 1, TILE - 4, TILE - 2);
  return canvas;
}

export function groundImage(name) {
  return sheetPicture(groundOps(name, {}, 0)) ?? tileImage(name, 0);
}
export function pieceImage(name) {
  const look = pieceLook('', 0, 0, name, () => undefined);
  return sheetPicture(pieceOps(name, look.around, look.variant)) ?? picture('piece|' + look.key, look.art, PIECE_PALETTE);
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
// cursor { x, y, red }, grid (Dev Mode: its lines, and the map as it was built instead of
// as the game left it), blockade (Dev Mode: the blocked cells, over a dimmed terrain),
// debug (a line of text on top), time (seconds, for what moves: water, trees...; none:
// everything still).
// Returns the camera it used.
export function draw(context, world, project, options = {}) {
  const { width, height } = context.canvas;
  const time = options.time ?? 0;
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
      const ground = (dx, dy) => scene.terrain[(x + dx) + ',' + (y + dy)];
      const sheet = name && sheetPicture(groundOps(name, {
        up: ground(0, -1), down: ground(0, 1), left: ground(-1, 0), right: ground(1, 0),
        upLeft: ground(-1, -1), upRight: ground(1, -1), downLeft: ground(-1, 1), downRight: ground(1, 1),
      }, cellHash(scene.id, x, y), hasBox), time);
      if (sheet) context.drawImage(sheet, sx, sy);
      else if (name && TILES[name]) {
        context.drawImage(tileImage(name, variantOf(TILES[name], scene.id, x, y)), sx, sy);
        // The edges with the grounds around (grass spilling over, the water's shore).
        const sides = {
          up: scene.terrain[x + ',' + (y - 1)], right: scene.terrain[(x + 1) + ',' + y],
          down: scene.terrain[x + ',' + (y + 1)], left: scene.terrain[(x - 1) + ',' + y],
        };
        const edged = Object.values(sides).some((other) => other && other !== name && (other === 'grass' || name === 'water'));
        if (edged) {
          const seed = cellHash(scene.id, x, y) % 4;
          const key = ['edge', name, sides.up, sides.right, sides.down, sides.left, seed].join('|');
          context.drawImage(picture(key, () => edgeArt(name, sides, seed + 1), PALETTE), sx, sy);
        }
      } else if (name || options.grid) {
        context.fillStyle = name ? COLORS.missing : COLORS.cell[(x + y) & 1];   // & 1: -1 % 2 is -1
        context.fillRect(sx, sy, TILE, TILE);
      }
    }
  }

  // Dev Mode: the grid's lines, faint.
  if (options.grid) {
    context.fillStyle = '#ffffff14';
    for (let x = first.x; x <= last.x + 1; x++) context.fillRect(x * TILE - camera.x, first.y * TILE - camera.y, 1, (last.y - first.y + 1) * TILE);
    for (let y = first.y; y <= last.y + 1; y++) context.fillRect(first.x * TILE - camera.x, y * TILE - camera.y, (last.x - first.x + 1) * TILE, 1);
  }

  // Standing things, sorted by where they touch the ground (their cell's bottom; a house's
  // pieces, its front: standingRow), so the lower one is in front. Pieces bigger than a cell reach up into the cells above and
  // half a cell to each side (a tree is 2 × 3), so a few rows below the screen and a
  // column on each side are looked at too.
  const standing = [];
  const game = options.grid ? AS_BUILT : world;
  const at = (x, y) => pieceAt(game, scene, x, y);
  for (let y = first.y; y <= last.y + 2; y++) {
    for (let x = first.x - 1; x <= last.x + 1; x++) {
      const name = at(x, y);
      if (!name) continue;
      standing.push({ ground: (standingRow(at, x, y) + 1) * TILE, order: 0, x, y, name });
    }
  }
  const playerHere = world.player.scene === scene.id;
  if (playerHere) standing.push({ ground: Math.round(me.y) + TILE, order: 1, player: true });
  standing.sort((a, b) => a.ground - b.ground || a.order - b.order);
  for (const thing of standing) {
    if (thing.player) { drawPlayer(context, world.player, me, camera, time); continue; }
    const sx = thing.x * TILE - camera.x;
    const sy = thing.y * TILE - camera.y;
    if (!PIECES[thing.name]) {
      context.fillStyle = COLORS.missing;
      context.fillRect(sx + 4, sy + 4, TILE - 8, TILE - 8);
      continue;
    }
    const look = pieceLook(scene.id, thing.x, thing.y, thing.name, (dx, dy) => at(thing.x + dx, thing.y + dy));
    // Each one a little out of step (from its cell), so trees don't all sway together.
    const own = time + (cellHash(scene.id, thing.x, thing.y) % 16) / 16;
    const image = sheetPicture(pieceOps(thing.name, look.around, look.variant), own) ?? picture('piece|' + look.key, look.art, PIECE_PALETTE);
    const ix = sx + (TILE - image.width) / 2;
    const iy = sy + TILE - image.height;
    // A veil piece (roof) or a canopy (tree/pine: solid cell, veil above) covering the
    // hero dithers away around him: checkerboard
    // rings, ~8% left at his centre, whole again VEIL_RADIUS pixels out (veil.js).
    // Only when it actually obscures him (below).
    const hero = { x: Math.round(me.x) - camera.x + TILE / 2, y: Math.round(me.y) - camera.y + TILE / 2 };
    // Only when the sprite actually covers him (veilObscures): above the roof or
    // beside the tree nothing is obscured, so nothing dithers.
    const heroRect = { x: Math.round(me.x) - camera.x, y: Math.round(me.y) - camera.y, width: TILE, height: TILE };
    const onVeil = Math.floor(me.x / TILE) === thing.x && Math.floor(me.y / TILE) === thing.y
      && fades(blockadeAt(game, scene, thing.x, thing.y));
    if (playerHere && (PIECES[thing.name].canopy || fades(blockadeAt(game, scene, thing.x, thing.y)))
      && veilObscures(heroRect, { x: ix, y: iy, width: image.width, height: image.height },
        Math.round(me.y) + TILE, thing.ground, onVeil)) {
      context.drawImage(veiled(image, ix, iy, hero), ix, iy);
    } else context.drawImage(image, ix, iy);
  }

  // Dev Mode, blockade: everything dimmed, and each cell's mark (drawMark).
  if (options.blockade) {
    context.fillStyle = '#0e1b2299';
    context.fillRect((first.x * TILE) - camera.x, (first.y * TILE) - camera.y, (last.x - first.x + 1) * TILE, (last.y - first.y + 1) * TILE);
    for (let y = first.y; y <= last.y; y++) {
      for (let x = first.x; x <= last.x; x++) {
        const kind = scene.blockade[x + ',' + y];
        if (kind) drawMark(context, kind, x * TILE - camera.x, y * TILE - camera.y, 1);
      }
    }
  }

  // Dev Mode, actors: each door's mark (blue when it leads somewhere, red when nowhere).
  if (options.actors) {
    for (const actor of scene.actors) {
      if (actor.kind !== 'door') continue;
      const color = actor.to ? '#7fd3ff' : '#ff6b5e';
      const sx = actor.x * TILE - camera.x;
      const sy = actor.y * TILE - camera.y;
      context.fillStyle = '#0e1b22aa';
      context.fillRect(sx + 4, sy + 2, 8, 12);
      context.strokeStyle = color;
      context.lineWidth = 1;
      context.strokeRect(sx + 4.5, sy + 2.5, 7, 11);
      context.fillStyle = color;
      context.fillRect(sx + 9, sy + 8, 1, 1);   // the knob
    }
  }

  // Dev Mode: the cell under the cursor (white to paint; red to erase, or where a door can't lead).
  if (options.cursor) {
    const cx = options.cursor.x * TILE - camera.x;
    const cy = options.cursor.y * TILE - camera.y;
    context.strokeStyle = options.cursor.red ? '#ff6b5e' : '#fff5dd';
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

// The player: the hero of the sheets (art.js), feet on its cell; without them, a
// placeholder.
function drawPlayer(context, player, me, camera, time) {
  const px = Math.round(me.x) - camera.x;
  const py = Math.round(me.y) - camera.y;
  const hero = sheetPicture(heroOps(player, WALK_STEPS), time);
  if (hero) {
    context.drawImage(hero, px + (TILE - hero.width) / 2, py + TILE - hero.height);
    return;
  }
  context.fillStyle = COLORS.player;
  context.fillRect(px + 2, py + 1, TILE - 4, TILE - 2);
  context.fillStyle = COLORS.eye;
  const look = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[player.facing];
  if (look[1] >= 0) {   // facing away: no eyes
    context.fillRect(px + 5 + look[0] * 2, py + 6, 2, 3);
    context.fillRect(px + 9 + look[0] * 2, py + 6, 2, 3);
  }
}

// The piece's picture with the veil dither cut into it: pixels the checkerboard does
// not keep (veil.js) go transparent. (ix, iy) is where it will be drawn, hero the
// circle's centre, both on the screen, so the rings stay centred on him as he moves.
let veilCanvas = null;
function veiled(image, ix, iy, hero) {
  veilCanvas ??= document.createElement('canvas');
  veilCanvas.width = image.width;
  veilCanvas.height = image.height;
  const c = veilCanvas.getContext('2d');
  c.clearRect(0, 0, image.width, image.height);
  c.drawImage(image, 0, 0);
  const data = c.getImageData(0, 0, image.width, image.height);
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const distance = Math.hypot(ix + x + 0.5 - hero.x, iy + y + 0.5 - hero.y);
    if (distance < VEIL_RADIUS && !veilKeeps(ix + x, iy + y, distance)) data.data[(y * image.width + x) * 4 + 3] = 0;
  }
  c.putImageData(data, 0, 0);
  return veilCanvas;
}

// A blockade's mark on a cell of TILE pixels at (sx, sy), with lines `line` pixels wide
// (the editor's list draws it bigger). The same in the grid and in the list:
// - solid: a red cross in a filled red frame (no walking, never see-through);
// - veil: an amber checkerboard (walkable; dithers away around the hero beneath it).
export function drawMark(context, kind, sx, sy, line) {
  if (kind === 'veil') {
    context.fillStyle = '#ffc04d';
    for (let y = 0; y < TILE / 2; y++) for (let x = 0; x < TILE / 2; x++) {
      if ((x + y) % 2 === 0) context.fillRect(sx + x * 2, sy + y * 2, 2, 2);
    }
    context.strokeStyle = '#ffc04d';
    context.lineWidth = line;
    context.strokeRect(sx + 1 + line / 2, sy + 1 + line / 2, TILE - 2 - line, TILE - 2 - line);
    return;
  }
  const red = '#ff6b5e';
  context.lineWidth = line;
  const inset = 1 + line / 2;
  if (kind === 'solid') {
    context.fillStyle = red + '66';
    context.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  }
  context.strokeStyle = red;
  context.strokeRect(sx + inset, sy + inset, TILE - inset * 2, TILE - inset * 2);
  context.beginPath();
  context.moveTo(sx + 4, sy + 4); context.lineTo(sx + 12, sy + 12);
  context.moveTo(sx + 12, sy + 4); context.lineTo(sx + 4, sy + 12);
  context.stroke();
}
