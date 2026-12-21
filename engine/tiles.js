// tiles.js: the terrain tiles, as pixel art written in code. Each tile is 16 × 16 pixels:
// one letter per pixel, a palette for the letters, '.' for "see the base through".
// A tile may have variants (the same grass with a tuft or flowers): the variant of a
// cell is picked from its position and the scene's id, so it never changes between
// loads (no Math.random). Pure data and functions: no DOM here (render.js paints).

export const PALETTE = {
  g: '#5da34b',   // grass
  d: '#478a3b',   // grass, shade
  l: '#7cbf5e',   // grass, light
  f: '#f4efd2',   // flower, white
  y: '#ffd35c',   // flower, middle
  r: '#e86a5c',   // flower, red
  w: '#3f80cf',   // water
  W: '#3270bb',   // water, deep
  s: '#8cc6f2',   // water, light on the waves
  t: '#b98a55',   // dirt
  T: '#9d7146',   // dirt, shade
  p: '#d2a875',   // dirt, light
  o: '#8d8b80',   // pebble
  O: '#6e6c63',   // pebble, shade
  m: '#857f73',   // stone, mortar
  n: '#bcb4a4',   // stone
  N: '#d8d1c2',   // stone, light
  M: '#9b9384',   // stone, shade
};

const GRASS = [
  'gggggggggggggggg',
  'gggggggggggggggg',
  'ggglgggggggggggg',
  'gggggggggggdgggg',
  'gggggggggggggggg',
  'ggggggdggggggggg',
  'gggggggggggggggg',
  'gggggggggggggglg',
  'gggglggggggggggg',
  'gggggggggggggggg',
  'ggggggggggdggggg',
  'gggggggggggggggg',
  'gdgggggggggggggg',
  'ggggggglgggggggg',
  'gggggggggggggggg',
  'gggggggggggggggg',
];
const WATER = [
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwssswwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwwwwsssww',
  'wwwwwWwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wssswwwwwwwwWwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwwwwssswwwww',
  'wwWwwwwwwwwwwwww',
  'wwwwwwwwwwwwwwww',
  'wwwwwsssswwwwwww',
  'wwwwwwwwwwwwwwWw',
  'wwwwwwwwwwwwwsss',
  'wwwwwwwwwwwwwwww',
];
const DIRT = [
  'tttttttttttttttt',
  'ttTttttttttttttt',
  'tttttttttptttttt',
  'tttttttttttttTtt',
  'tttttTtttttttttt',
  'tttttttttttttttt',
  'tptttttttttttttt',
  'ttttttttttTttttt',
  'tttttttttttttttt',
  'ttttTttttttttptt',
  'tttttttttttttttt',
  'tttttttptttttttt',
  'ttTttttttttttttt',
  'tttttttttttTtttt',
  'tttttptttttttttt',
  'tttttttttttttttt',
];
const SPARKLE = ['.f.', 'fsf', '.f.'];
const PEBBLE = ['oo.', 'oOT'];
const TUFT = ['l.l.l', 'd.d.d', '.ddd.'];

// Cobblestones: two rows of stones a tile, the second row offset by half a stone, so
// the tiles join with no seam. Each stone lit on its top and left, shaded bottom and right.
function cobbles(moss) {
  const g = Array.from({ length: 16 }, () => Array(16).fill('m'));
  const stone = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) for (let i = 0; i < w; i++) {
      const x = (x0 + i) % 16;
      g[y][x] = y === y0 || i === 0 ? 'N' : y === y0 + h - 1 || i === w - 1 ? 'M' : 'n';
    }
  };
  stone(0, 0, 7, 7); stone(8, 0, 7, 7);
  stone(4, 8, 7, 7); stone(12, 8, 7, 7);
  if (moss) for (const [x, y] of [[7, 3], [7, 4], [3, 15], [11, 7], [12, 7]]) g[y][x] = 'd';
  return g.map((row) => row.join(''));
}
const STONE = cobbles(false);
const FLOWER = ['.f.', 'fyf', '.f.'];
const RED_FLOWER = ['.r.', 'ryr', '.r.'];

// A copy of `base` with `stamp` drawn at (x, y); '.' in the stamp keeps the base.
function stamp(base, art, x, y) {
  const rows = base.map(row => row.split(''));
  art.forEach((line, dy) => [...line].forEach((pixel, dx) => {
    if (pixel !== '.') rows[y + dy][x + dx] = pixel;
  }));
  return rows.map(row => row.join(''));
}

// name -> { label, solid, variants: [{ weight, art }] }. Names are what project.json
// stores in a scene's terrain ("x,y": "grass").
export const TILES = {
  grass: {
    label: { pt: 'Grama', en: 'Grass' },
    solid: false,
    variants: [
      { weight: 6, art: GRASS },
      { weight: 3, art: stamp(stamp(GRASS, TUFT, 2, 4), TUFT, 9, 10) },
      { weight: 1, art: stamp(stamp(stamp(stamp(GRASS, FLOWER, 3, 2), FLOWER, 11, 6), RED_FLOWER, 5, 11), TUFT, 10, 12) },
    ],
  },
  dirt: {
    label: { pt: 'Terra', en: 'Dirt' },
    solid: false,
    variants: [
      { weight: 5, art: DIRT },
      { weight: 2, art: stamp(stamp(DIRT, PEBBLE, 3, 4), PEBBLE, 10, 11) },
    ],
  },
  stone: {
    label: { pt: 'Pedra', en: 'Stone' },
    solid: false,
    variants: [
      { weight: 4, art: STONE },
      { weight: 1, art: cobbles(true) },
    ],
  },
  // Water doesn't stop anyone yet: who may walk where is still being designed.
  water: {
    label: { pt: 'Água', en: 'Water' },
    solid: false,
    variants: [
      { weight: 5, art: WATER },
      { weight: 1, art: stamp(WATER, SPARKLE, 9, 6) },
    ],
  },
};

// A small deterministic hash of a cell (same cell, same scene: same number).
export function cellHash(sceneId, x, y) {
  let h = 2166136261;
  for (const c of `${sceneId}:${x},${y}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}

// Which variant a cell shows, weighted.
export function variantOf(tile, sceneId, x, y) {
  const total = tile.variants.reduce((sum, v) => sum + v.weight, 0);
  let pick = cellHash(sceneId, x, y) % total;
  for (let i = 0; i < tile.variants.length; i++) {
    pick -= tile.variants[i].weight;
    if (pick < 0) return i;
  }
  return 0;
}

// The edges between grounds, drawn over a cell (render.js): grass spills a little onto
// any other ground next to it, in a ragged line; water gets a shore (a dark bank, then a
// line of foam) on every side where the ground isn't water. sides: { up, right, down,
// left } -> the ground there. seed: a number for the ragged line (cellHash).
// Returns 16 rows, '.' where the cell shows through.
export function edgeArt(ground, sides, seed) {
  const g = Array.from({ length: 16 }, () => Array(16).fill('.'));
  // (side, i, depth) -> the pixel i along that side, depth into the cell.
  const at = {
    up: (i, d) => [i, d], down: (i, d) => [i, 15 - d], left: (i, d) => [d, i], right: (i, d) => [15 - d, i],
  };
  let n = seed >>> 0;
  const next = () => (n = (Math.imul(n, 1103515245) + 12345) >>> 0) >>> 16;
  for (const side of ['up', 'right', 'down', 'left']) {
    const other = sides[side];
    if (!other || other === ground) continue;
    const put = (i, d, c) => { const [x, y] = at[side](i, d); if (g[y][x] === '.' || c === 'g' || c === 'l') g[y][x] = c; };
    let shore = 0;
    if (ground === 'water') {
      for (let i = 0; i < 16; i++) put(i, 0, 'W');
      shore = 1;
    }
    if (other === 'grass' && ground !== 'grass') {
      for (let i = 0; i < 16; i++) {
        const depth = 1 + (next() % 3 === 0 ? 1 : 0) + (i % 6 === 2 ? 1 : 0);
        for (let d = 0; d < depth; d++) put(i, d, d === 0 && i % 4 === 1 ? 'l' : 'g');
        put(i, depth, 'd');
        if (ground === 'water') put(i, depth + 1, 's');
      }
    } else if (ground === 'water') {
      for (let i = 0; i < 16; i++) put(i, shore, 's');
    }
  }
  // Round corners: where grass is on two sides that meet, the corner is grass, cut in
  // a quarter circle (the rim and the foam follow it), so ponds and paths aren't square.
  if (ground !== 'grass') {
    const r = 8;
    for (const [a, b, fx, fy] of [['up', 'left', 0, 0], ['up', 'right', 1, 0], ['down', 'left', 0, 1], ['down', 'right', 1, 1]]) {
      if (sides[a] !== 'grass' || sides[b] !== 'grass') continue;
      for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) {
        const d = Math.hypot(r - x - 0.5, r - y - 0.5);
        const px = fx ? 15 - x : x, py = fy ? 15 - y : y;
        if (d > r - 0.5) g[py][px] = (x + y) % 5 === 1 ? 'l' : 'g';
        else if (d > r - 1.5) g[py][px] = 'd';
        else if (ground === 'water' && d > r - 2.5) g[py][px] = 's';
      }
    }
  }
  return g.map((row) => row.join(''));
}
