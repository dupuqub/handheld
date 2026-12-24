// pieces.js: the building kit, the things that stand on the ground (scene.buildings,
// "x,y" -> piece). Like Lego: walls, windows, doors and roofs join their neighbours by
// themselves, so a house of any size is built cell by cell; fences join too. Trees,
// bushes, lamps and crates stand alone.
// Pixel art written in code, one letter per pixel (PIECE_PALETTE), with one rule for
// every piece so they all look like one set: a 1-pixel outline in the same dark colour
// (OUTLINE) around everything that stands, light from the top left.
// A piece may be taller than its cell (a tree's crown): its art is drawn with its bottom
// on the cell's bottom, so it reaches into the cells above. Pure: no DOM here.

import { cellHash } from './tiles.js';

export const PIECE_PALETTE = {
  k: '#2b1f27',     // the outline of everything
  z: '#1f2a1a40',   // a soft shadow on the ground
  // plaster walls
  P: '#efe1c1', q: '#e3d2ae', h: '#fff6e2', p: '#d7c29a', S: '#b39c77', s: '#c9b38c',
  b: '#b48e64', B: '#8f6c49',
  // wood
  o: '#b07a4b', O: '#8a5a35', l: '#d39d66', f: '#7a5236', F: '#5c3d27',
  // glass and light
  g: '#9fd0ef', G: '#6aa2d2', w: '#eef8ff', y: '#ffe08a', Y: '#ffc04d',
  // roofs: red, blue
  r: '#c9553f', R: '#a9412f', L: '#e2785e', D: '#7f2e22',
  u: '#4f78b8', U: '#3d5f9a', v: '#749bd6', V: '#2c4473',
  // leaves, trunks, fruit, flowers
  e: '#8fd16a', n: '#5aa548', N: '#3f8540', E: '#2a6033', t: '#8a5a36', T: '#64402a',
  a: '#e0503f', c: '#fff1f4', x: '#f7c948',
  // metal
  m: '#565c6b', M: '#3a3e4a', j: '#7f8798',
};
const OUTLINE = 'k';

// A grid of letters, w × h, all '.' (nothing).
function grid(w, h) {
  return Array.from({ length: h }, () => Array(w).fill('.'));
}
const rows = (g) => g.map((row) => row.join(''));
function rect(g, x0, y0, x1, y1, c) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y]?.[x] !== undefined) g[y][x] = c;
}
// The outline: every empty pixel touching (up, down, left, right) something drawn.
function outline(g) {
  const h = g.length, w = g[0].length;
  const drawn = (x, y) => x >= 0 && y >= 0 && x < w && y < h && g[y][x] !== '.' && g[y][x] !== OUTLINE && g[y][x] !== 'z';
  const out = g.map((row) => row.slice());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y][x] === '.' && (drawn(x - 1, y) || drawn(x + 1, y) || drawn(x, y - 1) || drawn(x, y + 1))) out[y][x] = OUTLINE;
  }
  return out;
}
// A soft shadow on the ground under a standing thing (only where nothing is drawn).
function shadow(g, cx, cy, rx, ry) {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    if (dx * dx + dy * dy <= 1 && g[y][x] === '.') g[y][x] = 'z';
  }
}
// Round leaves: a union of circles, shaded by which way each pixel faces (light from
// the top left), with a fixed sprinkle of texture.
function foliage(g, circles, tones) {
  const [light, base, shade, deep] = tones;
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    let best = null;
    for (const [cx, cy, r] of circles) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r && (!best || r - d > best.depth)) best = { depth: r - d, nx: (x + 0.5 - cx) / r, ny: (y + 0.5 - cy) / r };
    }
    if (!best) continue;
    let v = -(best.nx * 0.55 + best.ny * 0.85);
    if ((x * 7 + y * 13) % 9 === 0) v -= 0.35;        // leaf texture
    if ((x * 5 + y * 3) % 11 === 0) v += 0.3;
    g[y][x] = v > 0.5 ? light : v > -0.05 ? base : v > -0.6 ? shade : deep;
  }
}

// ---- houses: walls, windows, doors (one family: they join), roofs ----

const HOUSE = new Set(['wall', 'window', 'door']);
// around: { up, down, left, right } -> the piece names there (or undefined).
function wall(around) {
  const g = grid(16, 16);
  rect(g, 0, 0, 15, 15, 'P');
  for (const [x, y] of [[3, 2], [11, 4], [6, 7], [13, 9], [2, 11], [9, 12]]) g[y][x] = 'q';
  const roofAbove = ROOFS.has(around.up);
  if (roofAbove) { rect(g, 0, 0, 15, 1, 'S'); rect(g, 0, 2, 15, 2, 's'); }
  else if (!HOUSE.has(around.up)) { rect(g, 0, 0, 15, 0, OUTLINE); rect(g, 0, 1, 15, 1, 'h'); }
  if (!HOUSE.has(around.down)) { rect(g, 0, 13, 15, 13, 'b'); rect(g, 0, 14, 15, 14, 'B'); rect(g, 0, 15, 15, 15, OUTLINE); }
  if (!HOUSE.has(around.left)) { rect(g, 1, 0, 1, 15, 'h'); rect(g, 0, 0, 0, 15, OUTLINE); }
  if (!HOUSE.has(around.right)) { rect(g, 14, 0, 14, 15, 'p'); rect(g, 15, 0, 15, 15, OUTLINE); }
  if (roofAbove) {   // the eave's shadow goes over the side light, under the outline
    if (!HOUSE.has(around.left)) rect(g, 1, 0, 1, 2, 'S');
    if (!HOUSE.has(around.right)) rect(g, 14, 0, 14, 2, 'S');
  }
  return g;
}
function windowPiece(around) {
  const g = wall(around);
  rect(g, 3, 3, 12, 11, OUTLINE);
  rect(g, 4, 4, 11, 10, 'f');
  rect(g, 5, 5, 10, 6, 'g');
  rect(g, 5, 7, 10, 9, 'G');
  rect(g, 7, 5, 8, 9, 'f');       // the mullion
  rect(g, 5, 7, 10, 7, 'f');
  g[5][5] = 'w'; g[5][6] = 'w'; g[6][5] = 'w'; g[5][9] = 'w';
  rect(g, 2, 12, 13, 12, 'F');    // the sill
  return g;
}
function door(around) {
  const g = wall(around);
  rect(g, 3, 3, 12, 15, OUTLINE);
  rect(g, 4, 4, 11, 15, 'f');     // the frame
  rect(g, 5, 5, 10, 15, 'o');
  rect(g, 7, 5, 8, 15, 'O');      // two leaves
  rect(g, 5, 5, 10, 5, 'l');
  g[10][6] = 'Y'; g[10][9] = 'Y'; // the knobs
  rect(g, 4, 15, 11, 15, 'F');    // the step
  return g;
}
// A roof: rows of shingles; its edges (ridge, eave, sides) where no roof of the same
// colour goes on. tones: [base, shade, light, eave].
const ROOFS = new Set(['roof-red', 'roof-blue']);
function roof([base, shade, light, eave]) {
  return (around, self) => {
    const same = (name) => name === self;
    const g = grid(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const band = Math.floor(y / 4);
      const seam = (x + (band % 2) * 4) % 8 === 0;
      g[y][x] = y % 4 === 3 ? shade : seam ? shade : y % 4 === 0 && (x + (band % 2) * 4) % 8 < 3 ? light : base;
    }
    if (!same(around.up)) { rect(g, 0, 0, 15, 0, OUTLINE); rect(g, 0, 1, 15, 1, light); rect(g, 0, 2, 15, 2, base); }
    if (!same(around.down)) { rect(g, 0, 12, 15, 12, shade); rect(g, 0, 13, 15, 14, eave); rect(g, 0, 15, 15, 15, OUTLINE); }
    if (!same(around.left)) { rect(g, 1, 0, 1, 15, light); rect(g, 0, 0, 0, 15, OUTLINE); }
    if (!same(around.right)) { rect(g, 14, 0, 14, 15, eave); rect(g, 15, 0, 15, 15, OUTLINE); }
    // Rounded corners: the corner pixel goes, the one inside it is outline.
    const corner = (cx, cy, ix, iy) => { g[cy][cx] = '.'; g[iy][ix] = OUTLINE; };
    if (!same(around.up) && !same(around.left)) corner(0, 0, 1, 1);
    if (!same(around.up) && !same(around.right)) corner(15, 0, 14, 1);
    if (!same(around.down) && !same(around.left)) corner(0, 15, 1, 14);
    if (!same(around.down) && !same(around.right)) corner(15, 15, 14, 14);
    return g;
  };
}

// ---- fences ----

function fence(around) {
  const g = grid(16, 16);
  const rail = (x0, x1) => {
    for (const y of [6, 10]) { rect(g, x0, y, x1, y, OUTLINE); rect(g, x0, y + 1, x1, y + 1, 'o'); rect(g, x0, y + 2, x1, y + 2, OUTLINE); }
  };
  if (around.left === 'fence') rail(0, 6);
  if (around.right === 'fence') rail(9, 15);
  // the post, and down or up a beam when fences go on that way
  const top = around.up === 'fence' ? 0 : 3;
  const bottom = around.down === 'fence' ? 15 : 14;
  rect(g, 6, top, 9, bottom, OUTLINE);
  rect(g, 7, top + (top ? 1 : 0), 7, bottom - (bottom === 15 ? 0 : 1), 'l');
  rect(g, 8, top + (top ? 1 : 0), 8, bottom - (bottom === 15 ? 0 : 1), 'O');
  if (top) { g[top][6] = '.'; g[top][9] = '.'; g[top + 1][6] = OUTLINE; g[top + 1][9] = OUTLINE; g[top + 1][7] = 'l'; g[top + 1][8] = 'o'; }
  if (bottom === 14) shadow(g, 8, 15, 4, 1.2);
  return g;
}

// ---- things that stand alone ----

function tree(fruit) {
  const g = grid(16, 26);
  rect(g, 6, 15, 9, 23, 't');
  rect(g, 8, 15, 9, 23, 'T');
  g[23][5] = 't'; g[23][10] = 'T';           // the roots
  foliage(g, [[8, 7.5, 6.4], [4.6, 11.5, 4.3], [11.4, 11.5, 4.3], [8, 13, 4.8]], ['e', 'n', 'N', 'E']);
  if (fruit) for (const [x, y] of [[5, 8], [10, 6], [12, 11], [7, 12], [3, 12]]) { g[y][x] = 'a'; g[y - 1][x] = 'c'; }
  const out = outline(g);
  shadow(out, 8, 24.5, 6.5, 1.6);
  return out;
}
function pine() {
  const g = grid(16, 28);
  rect(g, 7, 20, 8, 25, 't');
  g[25][8] = 'T';
  for (const [top, bottom, half] of [[1, 8, 3.6], [5, 14, 5.4], [10, 21, 7]]) {
    for (let y = top; y <= bottom; y++) {
      const w = half * (y - top + 1) / (bottom - top + 1);
      for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - 8;
        if (Math.abs(dx) > w) continue;
        g[y][x] = y === bottom ? 'E' : dx < -w * 0.35 ? 'e' : dx < w * 0.25 ? 'n' : 'N';
        if (y === bottom && dx < 0 && (x + y) % 3 === 0) g[y][x] = 'N';
      }
    }
  }
  const out = outline(g);
  shadow(out, 8, 26.5, 6, 1.4);
  return out;
}
function bush(flowers) {
  const g = grid(16, 16);
  foliage(g, [[5.2, 9.5, 4.2], [10.8, 9.5, 4.2], [8, 7.5, 4.8]], ['e', 'n', 'N', 'E']);
  if (flowers) for (const [x, y] of [[5, 7], [10, 6], [8, 10], [11, 11], [3, 10]]) { g[y][x] = 'c'; g[y][x + 1] = 'x'; }
  const out = outline(g);
  shadow(out, 8, 14.6, 6.5, 1.3);
  return out;
}
const LAMP = [
  '......kkkk......',
  '.....kYYYYk.....',
  '....kYywwyYk....',
  '....kYyyyyYk....',
  '....kYyyyyYk....',
  '....kkkkkkkk....',
  '.....kjmmMk.....',
  '......kmMk......',
  '......kjMk......',
  '......kmMk......',
  '......kjMk......',
  '......kmMk......',
  '......kjMk......',
  '......kmMk......',
  '......kjMk......',
  '......kmMk......',
  '......kjMk......',
  '......kmMk......',
  '......kjMk......',
  '......kmMk......',
  '.....kjmmMk.....',
  '....kjmmmmMk....',
  '....kkkkkkkk....',
  '...zzzzzzzzzz...',
];
const CRATE = [
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '..kllllllllllk..',
  '..klooooooooOk..',
  '..kffffffffffk..',
  '..klokooookoOk..',
  '..klookookooOk..',
  '..klooookoooOk..',
  '..klookookooOk..',
  '..klokooookoOk..',
  '..kffffffffffk..',
  '..klooooooooOk..',
  '..kOOOOOOOOOOk..',
  '..kkkkkkkkkkkk..',
  '..zzzzzzzzzzzz..',
];

const ROCK = [
  '................',
  '................',
  '................',
  '................',
  '.....kkkkk......',
  '....kjjjjmkk....',
  '...kjjjjmmmmk...',
  '..kjjjmmmmmmMk..',
  '..kjjmmmmmmmMk..',
  '.kjjmmmmmmmMMMk.',
  '.kjmmmmmmmMMMMk.',
  '.kmmmmmmmMMMMMk.',
  '.kMmmmmMMMMMMMk.',
  '..kkMMMMMMMMkk..',
  '...zkkkkkkkkz...',
  '....zzzzzzzz....',
];
const STUMP = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '....kkkkkkkk....',
  '...kllllllllk...',
  '...kloootolTk...',
  '...kTllllllTk...',
  '...ktttttttTk...',
  '...ktTttttTTk...',
  '...ktttTtttTk...',
  '..kktttttttTkk..',
  '.kTTkTtttTkkTTk.',
  '.kkkzkkkkkkzkkk.',
  '....zzzzzzzz....',
];

// name -> { label, blockade (what its cell gets when placed: a kind of project.js
// BLOCKADES, or nothing), canopy (a tree/pine: cell solid below, canopy veil above —
// render dithers it when the hero is behind it), join (it looks at its neighbours),
// art(around, self, variant) -> rows, variants (how many) }.
export const PIECES = {
  wall: { label: { pt: 'Parede', en: 'Wall' }, blockade: 'solid', join: true, art: (a) => rows(wall(a)) },
  window: { label: { pt: 'Janela', en: 'Window' }, blockade: 'solid', join: true, art: (a) => rows(windowPiece(a)) },
  // The door has no blockade: the hero steps on it and leaves.
  door: { label: { pt: 'Porta', en: 'Door' }, join: true, art: (a) => rows(door(a)) },
  'roof-red': { label: { pt: 'Telhado vermelho', en: 'Red roof' }, blockade: 'veil', join: true, art: (a, s) => rows(roof(['r', 'R', 'L', 'D'])(a, s)) },
  'roof-blue': { label: { pt: 'Telhado azul', en: 'Blue roof' }, blockade: 'veil', join: true, art: (a, s) => rows(roof(['u', 'U', 'v', 'V'])(a, s)) },
  fence: { label: { pt: 'Cerca', en: 'Fence' }, blockade: 'solid', join: true, art: (a) => rows(fence(a)) },
  tree: { label: { pt: 'Árvore', en: 'Tree' }, blockade: 'solid', canopy: true, variants: 2, art: (a, s, v) => rows(tree(v === 1)) },
  pine: { label: { pt: 'Pinheiro', en: 'Pine' }, blockade: 'solid', canopy: true, art: () => rows(pine()) },
  bush: { label: { pt: 'Arbusto', en: 'Bush' }, blockade: 'solid', variants: 2, art: (a, s, v) => rows(bush(v === 1)) },
  lamp: { label: { pt: 'Poste', en: 'Lamp' }, blockade: 'solid', art: () => LAMP },
  crate: { label: { pt: 'Caixote', en: 'Crate' }, blockade: 'solid', art: () => CRATE },
  rock: { label: { pt: 'Pedra', en: 'Rock' }, blockade: 'solid', art: () => ROCK },
  stump: { label: { pt: 'Toco', en: 'Stump' }, blockade: 'solid', art: () => STUMP },
};

// What a piece on a cell looks like: its art and a key for caching the picture (the same
// key, the same art), and what it was chosen from (the pieces around, its variant), for
// the sheets' art (art.js). pieceAt(dx, dy) gives the piece next to it.
// A structure stands on its front: the lowest row of structure below a piece in its
// column. Structures are not only houses: any joined piece (wall, window, door, roof,
// fence), any veil piece (roof) and any canopy piece (tree, pine) belongs to one, so a
// huge tree or a building of joined pieces draws as one thing, over whatever is behind
// it — the hero walking behind it too (veil/canopy then dither around him, veil.js).
// Per column, not a collected object: two structures sharing a column read as one
// front (accepted; the dither is radial around the hero, so only what covers him goes).
// at(x, y): the piece on a cell.
export function isStructure(name) {
  const piece = PIECES[name];
  return Boolean(piece && (piece.join || piece.canopy || piece.blockade === 'veil'));
}
export function standingRow(at, x, y) {
  if (!isStructure(at(x, y))) return y;
  let row = y;
  while (isStructure(at(x, row + 1))) row++;
  return row;
}

export function pieceLook(sceneId, x, y, name, pieceAt) {
  const piece = PIECES[name];
  const around = piece.join ? { up: pieceAt(0, -1), down: pieceAt(0, 1), left: pieceAt(-1, 0), right: pieceAt(1, 0) } : {};
  const variant = piece.variants ? cellHash(sceneId, x, y) % piece.variants : 0;
  const key = [name, variant, around.up, around.down, around.left, around.right].join('|');
  return { key, art: () => piece.art(around, name, variant), around, variant };
}
