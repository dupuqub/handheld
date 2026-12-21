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
