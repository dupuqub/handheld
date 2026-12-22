// art.js: the kit's look from picture sheets instead of pixel art in code. The sheets
// come from the art brief (engine/art/: sheets.json and one colour PNG a sheet), in
// cells of 16 px; sheets.json names every box ("terrain/17" is the dirt island).
// Two halves:
// - which parts of which boxes a cell shows: pure functions (groundOps, pieceOps,
//   heroOps) that return a list of parts, from the cell and what is around it, as before;
// - cutting those parts into a picture, kept by key (picture), with the animation frame
//   of the moment for the boxes that move (sheets.json animations, "replaces").
// Not loaded, or a name it doesn't know: null, and render.js draws the pixel art in code
// (tiles.js, pieces.js), which stays as the fallback. Nothing about the art goes in
// project.json: the map keeps its names (grass, wall, tree...).

import { TILE } from './project.js';

const HALF = TILE / 2;
const QUADRANTS = [[0, 0], [1, 0], [0, 1], [1, 1]];   // [qx, qy]: left/right, top/bottom

// ---- ground ----

// Each ground: its plain cells (weighted; `over` is a small thing drawn on top: flowers,
// a tuft, a twig).
const GROUND = {
  grass: {
    cells: [
      { cell: '1', weight: 6 }, { cell: '2', weight: 2 }, { cell: '3', weight: 2 }, { cell: '4', weight: 1 },
      { cell: '1', weight: 1, over: '14' }, { cell: '1', weight: 1, over: '15' }, { cell: '1', weight: 1, over: '16' },
    ],
  },
  dirt: { cells: [{ cell: '5', weight: 4 }, { cell: '6', weight: 2 }, { cell: '7', weight: 1 }] },
  stone: { cells: [{ cell: '8', weight: 4 }, { cell: '9', weight: 2 }, { cell: '10', weight: 1 }] },
  water: { cells: [{ cell: '11', weight: 4 }, { cell: '12', weight: 2 }, { cell: '13', weight: 1 }] },
};

// Who is on top where two grounds meet, highest first: the higher one makes the edge
// (grass spills over all; the bank between dirt and water is the dirt's).
export const ABOVE = ['grass', 'stone', 'dirt', 'water'];
const rank = (ground) => { const i = ABOVE.indexOf(ground); return i < 0 ? ABOVE.length : i; };

// The edges, by pair: EDGES[upper][lower] = two samples of 3 x 3 cells: an island of the
// lower ground in the upper one (its edges and outer corners) and a hole of the upper in
// the lower (its inner corners).
const EDGES = {
  grass: { dirt: { island: '17', hole: '18' }, stone: { island: '19', hole: '20' }, water: { island: '21', hole: '22' } },
  stone: { water: { island: '25', hole: '26' }, dirt: { island: '27', hole: '28' } },
  dirt: { water: { island: '23', hole: '24' } },
};
// Edges asked of the artist (art/adventure/PEDIDO-MARGENS.md) and not in the sheets yet:
// until they come, those meetings stay a straight cut. Empty it when they arrive.
export const ARRIVING = ['23', '24', '25', '26', '27', '28'].map((id) => 'terrain/' + id);

// A part: `w` x `h` pixels from (sx, sy) of the box `ref`, put at (dx, dy); no w/h: the
// whole box. flip: mirrored left to right.
const whole = (ref, dx = 0, dy = 0) => ({ ref, sx: 0, sy: 0, dx, dy });
const part = (ref, sx, sy, w, h, dx, dy) => ({ ref, sx, sy, w, h, dx, dy });

// A ground cell: its plain cell, then each quarter that touches a higher ground taken from
// the pair's samples, so any shape works (a lone cell, a path one cell wide, a lake).
// around: the grounds of the 8 cells around (up, down, left, right, upLeft, upRight,
// downLeft, downRight). hash: the cell's number (tiles.js cellHash), for the plain cell.
// has(ref): the sheets have that box (an edge still to come is left out).
// Where three grounds meet, a quarter takes the highest of its neighbours, and every
// higher ground counts as that one's side.
export function groundOps(ground, around, hash, has = () => true) {
  const look = GROUND[ground];
  if (!look) return null;
  const plain = weighted(look.cells, hash);
  const ops = [whole('terrain/' + plain.cell)];
  if (plain.over) ops.push(whole('terrain/' + plain.over));
  const higher = (name) => GROUND[name] && rank(name) < rank(ground);
  for (const [qx, qy] of QUADRANTS) {
    const names = { side: around[qx ? 'right' : 'left'], end: around[qy ? 'down' : 'up'], corner: around[(qy ? 'down' : 'up') + (qx ? 'Right' : 'Left')] };
    const over = Object.values(names).filter(higher).sort((a, b) => rank(a) - rank(b))[0];
    const edge = over && EDGES[over]?.[ground];
    if (!edge || !has('terrain/' + edge.island) || !has('terrain/' + edge.hole)) continue;
    const side = higher(names.side), end = higher(names.end);
    let sample, col, row;
    if (side || end) [sample, col, row] = [edge.island, side ? qx * 2 : 1, end ? qy * 2 : 1];
    else [sample, col, row] = [edge.hole, 2 - qx * 2, 2 - qy * 2];
    ops.push(part('terrain/' + sample, col * TILE + qx * HALF, row * TILE + qy * HALF, HALF, HALF, qx * HALF, qy * HALF));
  }
  return ops;
}

function weighted(list, hash) {
  const total = list.reduce((sum, item) => sum + item.weight, 0);
  let pick = hash % total;
  for (const item of list) {
    pick -= item.weight;
    if (pick < 0) return item;
  }
  return list[0];
}

// ---- pieces ----

// What each piece of the kit (pieces.js) is cut from:
// - sprite: a whole box, standing on its cell (a list: one a variant);
// - roof: a whole house (48 x 80: 3 x 3 cells of roof over 2 rows of wall), cut by cell;
// - wall: the box of that wall, with the house's side beams where the house ends;
// - fence: a square of fence (3 x 3 cells), cut into its post and rails.
const PIECE = {
  wall: { wall: 'buildings/3', house: 'buildings/1' },
  window: { wall: 'buildings/4', house: 'buildings/1' },
  door: { wall: 'buildings/5', house: 'buildings/1' },
  'roof-red': { roof: 'buildings/1' },
  'roof-blue': { roof: 'buildings/2' },
  fence: { fence: 'buildings/6' },
  tree: { sprite: ['nature/1'] },
  pine: { sprite: ['nature/2'] },
  bush: { sprite: ['nature/3', 'nature/4'] },
  lamp: { sprite: ['nature/7'] },
  crate: { sprite: ['nature/8'] },
  rock: { sprite: ['nature/5'] },
  stump: { sprite: ['nature/6'] },
};
const BODY = new Set(['wall', 'window', 'door']);   // a house's walls, the ones that join

// A piece on a cell. around: the pieces next to it (pieces.js pieceLook), variant: its
// variant there.
export function pieceOps(name, around, variant) {
  const look = PIECE[name];
  if (!look) return null;
  if (look.sprite) return [whole(look.sprite[variant % look.sprite.length])];
  if (look.roof) return roofOps(look.roof, around, name);
  if (look.wall) return wallOps(look, around);
  return fenceOps(look.fence, around);
}

// Per axis, where the cell's two halves come from in a 3-cell sample: the middle, an end,
// or both ends (a roof one cell wide). Whole cells when it can, so the roof's tiles
// (rows of 5 px) don't break.
function halves(low, high) {
  return low && high ? [0, 2] : low ? [0, 0] : high ? [2, 2] : [1, 1];
}

function roofOps(house, around, self) {
  const open = (side) => around[side] !== self;
  const xs = halves(open('left'), open('right'));
  const ys = halves(open('up'), open('down'));
  const ops = QUADRANTS.map(([qx, qy]) => part(house, xs[qx] * TILE + qx * HALF, ys[qy] * TILE + qy * HALF, HALF, HALF, qx * HALF, qy * HALF));
  // The eave's last line, plain: in the house it has brackets over its own windows, which
  // a house built by cell doesn't have in the same place.
  if (open('down')) {
    const from = open('left') ? 1 : 0;
    const to = open('right') ? TILE - 1 : TILE;
    ops.push(part(house, TILE + from, 3 * TILE - 1, to - from, 1, from, TILE - 1));
  }
  return ops;
}

// The house's side beams: 3 px at each end of its walls, lines 64-79 where it meets the
// ground (its foot), lines 56-71 above (plain).
function wallOps(look, around) {
  const ops = [whole(look.wall)];
  const sy = BODY.has(around.down) ? 56 : 64;
  if (!BODY.has(around.left)) ops.push(part(look.house, 0, sy, 3, TILE, 0, 0));
  if (!BODY.has(around.right)) ops.push(part(look.house, 45, sy, 3, TILE, 13, 0));
  return ops;
}

// A fence cell: its post (with its cap, or with the bar from the post above), then a
// rail or a bar toward each fence next to it: ends, corners, crossings and gates all work.
function fenceOps(square, around) {
  const joined = (side) => around[side] === 'fence';
  const ops = [joined('up') ? part(square, 4, 16, 7, 14, 4, 0) : part(square, 4, 1, 7, 13, 4, 1)];
  if (joined('down')) ops.push(part(square, 4, 14, 7, 2, 4, 14));
  if (joined('left')) ops.push(part(square, 16, 4, 4, 10, 0, 4));
  if (joined('right')) ops.push(part(square, 11, 4, 5, 10, 11, 4));
  return ops;
}

// ---- the hero ----

// One cell, 16 x 16. Two heroes in the sheet, the boy and the girl (player.look; the
// boy if none), 16 pictures each: a row a way it faces (down, up, left, right) of
// standing, step, middle, step. Walking a cell shows a step then the middle; the step's
// foot changes from one cell to the next.
export const LOOKS = { boy: 0, girl: 16 };
const HERO = { down: 1, up: 5, left: 9, right: 13 };
export function heroOps(player, walkSteps) {
  let frame = 0;
  if (player.walking) {
    const late = player.walking.progress / walkSteps >= 0.5;
    frame = late ? 2 : (player.x + player.y) & 1 ? 3 : 1;
  }
  return [whole('hero/' + ((LOOKS[player.look] ?? 0) + HERO[player.facing] + frame))];
}

// Every box the tables above use, to check them against sheets.json (tests).
export function refsUsed() {
  const refs = new Set();
  for (const look of Object.values(GROUND)) {
    for (const c of look.cells) { refs.add('terrain/' + c.cell); if (c.over) refs.add('terrain/' + c.over); }
  }
  for (const lower of Object.values(EDGES)) for (const edge of Object.values(lower)) { refs.add('terrain/' + edge.island); refs.add('terrain/' + edge.hole); }
  for (const look of Object.values(PIECE)) for (const ref of [look.wall, look.house, look.roof, look.fence, ...(look.sprite || [])]) if (ref) refs.add(ref);
  for (let id = 1; id <= 32; id++) refs.add('hero/' + id);
  return [...refs];
}

// ---- loading and cutting ----

let atlas = null;   // { boxes: ref -> { x, y, w, h, image }, moving: ref -> { frames: [ref], fps } }

// Reads sheets.json and the colour PNG of each sheet. Throws if anything is missing; then
// the code's pixel art is drawn.
export async function loadArt(base = new URL('./art/', import.meta.url)) {
  const response = await fetch(new URL('sheets.json', base), { cache: 'no-cache' });
  if (!response.ok) throw new Error('sheets.json: ' + response.status);
  const manifest = await response.json();
  const boxes = {};
  await Promise.all(Object.entries(manifest.sheets).map(async ([sheet, info]) => {
    const image = new Image();
    image.src = new URL(info.files.color, base).href;
    await image.decode();
    for (const [id, box] of Object.entries(info.pieces)) boxes[sheet + '/' + id] = { ...box, image };
  }));
  atlas = { boxes, moving: moving(manifest.animations || {}) };
}

// "replaces": "terrain/11-13" -> terrain/11, terrain/12 and terrain/13 move with these frames.
export function moving(animations) {
  const out = {};
  for (const animation of Object.values(animations)) {
    if (!animation.replaces) continue;
    const [sheet, range] = animation.replaces.split('/');
    const [first, last = first] = range.split('-').map(Number);
    const frames = animation.frames.map((id) => animation.sheet + '/' + id);
    for (let id = first; id <= last; id++) out[sheet + '/' + id] = { frames, fps: animation.fps };
  }
  return out;
}

// The sheets have this box (false before the art is loaded).
export const hasBox = (ref) => Boolean(atlas?.boxes[ref]);

// The box a ref shows at `time` (seconds): its animation's frame of the moment, or itself.
function boxAt(ref, time) {
  const move = atlas.moving[ref];
  const shown = move ? move.frames[Math.floor(time * move.fps) % move.frames.length] : ref;
  const box = atlas.boxes[shown];
  return box && { ...box, ref: shown };
}

// The picture of a list of parts (groundOps, pieceOps, heroOps) at `time`, made once and
// kept. null when the art isn't loaded or a box is missing.
const pictures = new Map();
// A picture's size: what its parts reach, and never less than one cell, so a piece cut
// from bits (a fence post with its rails) always sits on its cell the same way.
export function pictureSize(parts) {
  return [
    Math.max(TILE, ...parts.map((p) => p.dx + p.w)),
    Math.max(TILE, ...parts.map((p) => p.dy + p.h)),
  ];
}

export function picture(ops, time = 0) {
  if (!atlas || !ops) return null;
  const parts = ops.map((op) => ({ ...op, box: boxAt(op.ref, time) }));
  if (parts.some((p) => !p.box)) return null;
  for (const p of parts) { p.w ??= p.box.w - p.sx; p.h ??= p.box.h - p.sy; }
  const key = parts.map((p) => [p.box.ref, p.sx, p.sy, p.w, p.h, p.dx, p.dy, p.flip ? 1 : 0].join(',')).join(';');
  if (!pictures.has(key)) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = pictureSize(parts);
    const context = canvas.getContext('2d');
    for (const p of parts) {
      context.save();
      if (p.flip) { context.translate(p.dx * 2 + p.w, 0); context.scale(-1, 1); }
      context.drawImage(p.box.image, p.box.x + p.sx, p.box.y + p.sy, p.w, p.h, p.dx, p.dy, p.w, p.h);
      context.restore();
    }
    pictures.set(key, canvas);
  }
  return pictures.get(key);
}
