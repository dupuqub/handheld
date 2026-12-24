// project.js: the project file (games/<id>/project.json), the cartridge as data.
// A project holds everything that was built: scenes, and in each scene its layers in
// the order they are built (background, terrain, blockade, buildings, actors, logic). The engine
// knows how to run all of it; the project only remembers what exists.
// A scene has no size (format 2): it is what is painted, as far as it goes.
// Buildings are pieces on cells, like terrain (format 3): "x,y" -> a piece (pieces.js).
// Actors are things with an id and a place (format 4): a door { id, kind: 'door', x, y,
// to: { scene, x, y } or null } takes the hero who steps on it to its destination.
// Rules:
// - `format` is the version of this shape. Every file carries it; a newer engine
//   reads every older format (add a step to upgrade() when the shape changes).
// - Every thing has an id. Saves and logic point to things by id, never by position. (A
//   piece is not a thing, it is its cell: saves point to it by the cell, cells.js.)
// - Missing layers are empty, so a file only needs what it uses.
// - Plain JSON with readable names: meant to be read and edited by hand too.

export const FORMAT = 8;
export const TILE = 16;   // pixels per grid cell
// Internal screen in pixels: 11.25 × 15 cells standing, 15 × 11.25 lying, scaled 2×.
export const VIEW = { standing: { width: 180, height: 240 }, lying: { width: 240, height: 180 } };
export const ORIENTATIONS = ['standing', 'lying', 'any'];

// House pieces join into a house column. Only its topmost row is veil: in a column's
// contiguous run of house pieces, the top cell is veil and the rest are solid, except a
// door, which never carries a blockade (the hero steps on it and leaves). The editor
// recomputes this on every house place/remove (edit.js), so building bottom-up or
// top-down, and removing the top piece, always leaves exactly the top row veil. The
// auto rule governs house pieces: a blockade painted by hand on one is overwritten by
// the next house edit in its column, and on load (upgrade always recomputes). A tree/
// pine is solid below, veil above: its cell is solid (nobody walks onto the trunk),
// its canopy dithers in render (pieces.js canopy).
export const HOUSE_PIECES = new Set(['wall', 'window', 'door', 'roof-red', 'roof-blue']);
export function houseBlockades(buildings, blockade) {
  let changed = 0;
  const set = (key, kind) => {
    if ((blockade[key] ?? null) === kind) return;
    if (kind) blockade[key] = kind; else delete blockade[key];
    changed++;
  };
  const columns = new Map();
  for (const [key, piece] of Object.entries(buildings)) {
    if (!HOUSE_PIECES.has(piece)) continue;
    const [x, y] = key.split(',').map(Number);
    if (!columns.has(x)) columns.set(x, []);
    columns.get(x).push(y);
  }
  for (const [x, ys] of columns) {
    ys.sort((a, b) => a - b);
    for (let i = 0; i < ys.length; i++) {
      const key = x + ',' + ys[i];
      const top = i === 0 || ys[i - 1] !== ys[i] - 1;
      set(key, buildings[key] === 'door' ? null : top ? 'veil' : 'solid');
    }
  }
  return changed;
}

// Brings an older file up to FORMAT, one format at a time.
function upgrade(data) {
  if (!Number.isInteger(data.format) || data.format < 1) throw new Error('project: missing format');
  if (data.format > FORMAT) throw new Error(`project: format ${data.format} is newer than this engine (${FORMAT})`);
  if (data.format === 1) {
    // 1 → 2: scenes lose their size, a scene is what is painted. In format 1 every cell
    // of the rectangle could be walked, painted or not: it becomes grass where empty, so
    // nothing that was walkable stops being. A blocked cell (true) gets its kind.
    for (const scene of Array.isArray(data.scenes) ? data.scenes : []) {
      const width = Math.max(1, Math.floor(scene.width) || 20);
      const height = Math.max(1, Math.floor(scene.height) || 20);
      scene.terrain = scene.terrain && typeof scene.terrain === 'object' ? scene.terrain : {};
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) scene.terrain[x + ',' + y] ??= 'grass';
      for (const key of Object.keys(scene.blockade || {})) if (scene.blockade[key] === true) scene.blockade[key] = 'block';
      delete scene.width;
      delete scene.height;
    }
    data.format = 2;
  }
  if (data.format === 2) {
    // 2 → 3: buildings become pieces on cells, like terrain ("x,y" -> piece). Format 2
    // had a list that nothing could fill yet: it is dropped.
    for (const scene of Array.isArray(data.scenes) ? data.scenes : []) {
      if (Array.isArray(scene.buildings)) scene.buildings = {};
    }
    data.format = 3;
  }
  if (data.format === 3) {
    // 3 → 4: actors get their shape (doors). Format 3 had a list nothing could fill: it
    // reads as it is.
    data.format = 4;
  }
  if (data.format === 4) {
    // 4 → 5: "veil" arrives (2026-12-24) and "opaque" dies. Opaque was a walkable,
    // never-see-through kind for doors; a door cell needs no blockade at all (the hero
    // steps on it and leaves), so its cells read free. Roofs and trees, which were
    // "block", become "veil": they cover the hero and dither away around him (veil.js).
    // A blockade changed by hand (not the piece's old "block") stays as painted.
    for (const scene of Array.isArray(data.scenes) ? data.scenes : []) {
      const blockade = scene.blockade && typeof scene.blockade === 'object' ? scene.blockade : {};
      const buildings = scene.buildings && typeof scene.buildings === 'object' ? scene.buildings : {};
      for (const [key, kind] of Object.entries(blockade)) {
        if (kind === 'opaque') delete blockade[key];
        else if (kind === 'block' && ['roof-red', 'roof-blue', 'tree', 'pine'].includes(buildings[key])) blockade[key] = 'veil';
      }
    }
    data.format = 5;
  }
  if (data.format === 5) {
    // 5 → 6: only two kinds remain (2026-12-24, the user's model): "veil" (walkable;
    // the hero walks under it and it dithers away around him) and "solid" (nobody
    // walks, never see-through). "block" meant exactly what solid means, so it dies:
    // its cells become "veil" on a roof/tree/pine, "solid" everywhere else.
    for (const scene of Array.isArray(data.scenes) ? data.scenes : []) {
      const blockade = scene.blockade && typeof scene.blockade === 'object' ? scene.blockade : {};
      const buildings = scene.buildings && typeof scene.buildings === 'object' ? scene.buildings : {};
      for (const [key, kind] of Object.entries(blockade)) {
        if (kind === 'block') blockade[key] = ['roof-red', 'roof-blue', 'tree', 'pine'].includes(buildings[key]) ? 'veil' : 'solid';
      }
    }
    data.format = 6;
  }
  if (data.format === 6) {
    // 6 → 7: only a house's topmost row is veil (2026-12-24). In each column's
    // contiguous run of house pieces the top cell is veil (walk under the top row,
    // behind the house) and every house cell below it is solid, except a door, which
    // keeps no blockade. Lower roof rows stop being veil. The auto rule governs house
    // pieces (houseBlockades).
    for (const scene of Array.isArray(data.scenes) ? data.scenes : []) {
      scene.blockade = scene.blockade && typeof scene.blockade === 'object' ? scene.blockade : {};
      houseBlockades(scene.buildings && typeof scene.buildings === 'object' ? scene.buildings : {}, scene.blockade);
    }
    data.format = 7;
  }
  if (data.format === 7) {
    // 7 → 8: a tree is solid below, veil above (2026-12-24). The trunk cell is solid:
    // nobody walks onto it. The canopy is the veil, in render only (pieces.js canopy),
    // dithering when the hero is behind it. Tree/pine cells veil -> solid.
    data.format = 8;
  }
  // Every load recomputes the auto rules, whatever the file's format: a saved local
  // copy (Dev Mode, localStorage) can never keep a whole roof veil or a walkable tree
  // from before the rule. House top row veil, below solid, door none; tree/pine solid.
  for (const scene of Array.isArray(data.scenes) ? data.scenes : []) {
    scene.blockade = scene.blockade && typeof scene.blockade === 'object' ? scene.blockade : {};
    const buildings = scene.buildings && typeof scene.buildings === 'object' ? scene.buildings : {};
    houseBlockades(buildings, scene.blockade);
    for (const [key, piece] of Object.entries(buildings))
      if (piece === 'tree' || piece === 'pine') scene.blockade[key] = 'solid';
  }
  return data;
}

// The kinds of blockade: what a cell does to walking and to seeing through. walk: the
// hero may walk onto it. fade: it dithers away around the hero when it covers him
// (veil.js: checkerboard rings, ~8% left at the centre, opaque again with distance).
// More may come (swim only, a ledge you only jump down...); the table is expected to grow.
// Only two kinds (the user's model, 2026-12-24): veil and solid. History: there was
// once an "opaque" kind (walkable, never fades, for doors) — useless, a door cell
// needs no blockade at all, the hero steps on it and leaves — and a "block" kind
// identical to solid. Both died; old files migrate in upgrade().
export const BLOCKADES = {
  solid: { walk: false, fade: false },   // walls, fence, water, rock: nobody walks, never see-through
  veil: { walk: true, fade: true },      // a house's top row: the hero walks under it, it dithers away around him
};
// May the hero walk onto a cell with this blockade (none, or a kind)? An unknown kind blocks.
export function walkable(kind) {
  return !kind || BLOCKADES[kind]?.walk === true;
}
// Does a cell with this blockade dither away around the hero? Only veil does.
export function fades(kind) {
  return BLOCKADES[kind]?.fade === true;
}

function scene(data, index) {
  const id = String(data.id || `scene-${index + 1}`);
  return {
    id,
    name: String(data.name || id),
    // The layers, in building order. Only the shape exists for now; each gets its
    // tools and its drawing as the editor grows (see engine/README.md, roadmap).
    background: Array.isArray(data.background) ? data.background : [],   // layers: colour, image or tiles, with parallax
    terrain: data.terrain && typeof data.terrain === 'object' ? data.terrain : {},   // "x,y" -> tile name
    // What each cell does to walking and seeing through, whatever the art: "x,y" -> its
    // kind (BLOCKADES). Its own layer, so a wall can be invisible and a bridge can cross water.
    blockade: data.blockade && typeof data.blockade === 'object' ? data.blockade : {},
    // The pieces that stand on the ground (walls, roofs, fences, trees...): "x,y" -> piece
    // name (pieces.js). Placing one also sets its cell's blockade (its own default), and the
    // blockade can still be changed by hand.
    buildings: data.buildings && typeof data.buildings === 'object' && !Array.isArray(data.buildings) ? data.buildings : {},
    // The things with an id and a place (doors for now): a list, see actor().
    actors: Array.isArray(data.actors) ? data.actors.map(actor).filter(Boolean) : [],
    logic: Array.isArray(data.logic) ? data.logic : [],
  };
}

// An actor as the engine uses it. A door: where it is, and where it leads (to: a scene and
// a cell, or null while it leads nowhere). A kind this engine doesn't know is kept as it is.
function actor(data) {
  if (!data || typeof data !== 'object' || !data.id) return null;
  if (data.kind !== 'door') return data;
  const to = data.to && typeof data.to === 'object' && data.to.scene
    ? { scene: String(data.to.scene), x: Math.floor(data.to.x) || 0, y: Math.floor(data.to.y) || 0 }
    : null;
  return { id: String(data.id), kind: 'door', x: Math.floor(data.x) || 0, y: Math.floor(data.y) || 0, to };
}
// The actor on a cell of a scene, or null.
export function actorAt(scene, x, y) {
  return scene?.actors.find((a) => a.x === x && a.y === y) ?? null;
}

// Reads a project file into the shape the engine uses. Throws on a file it can't read.
export function readProject(data) {
  data = upgrade(structuredClone(data));
  const scenes = (Array.isArray(data.scenes) ? data.scenes : []).map(scene);
  if (!scenes.length) throw new Error('project: no scenes');
  const ids = new Set();
  for (const { id } of scenes) {
    if (ids.has(id)) throw new Error('project: two scenes with id ' + id);
    ids.add(id);
  }
  const first = scenes[0];
  const start = data.start || {};
  const startScene = scenes.find(s => s.id === start.scene) || first;
  return {
    format: FORMAT,
    title: String(data.title || ''),
    // Goes up when the cartridge's own file changes for real (a new town...): a player's
    // edited copy made from an older revision gives way to it, and is kept (store.js).
    revision: Math.max(0, Math.floor(data.revision) || 0),
    orientation: ORIENTATIONS.includes(data.orientation) ? data.orientation : 'any',
    scenes,
    // Where a new game begins, and who plays (look: the hero's picture, art.js; the boy
    // if none, so files without it read the same). The save, not the project, knows
    // where the player is now.
    start: { scene: startScene.id, x: Math.floor(start.x) || 0, y: Math.floor(start.y) || 0, look: typeof start.look === 'string' && start.look ? start.look : 'boy' },
  };
}

// A scene has no size: it is what is painted, and it grows as it is built. Its bounds are
// the painted cells' box, in cells (null when nothing is painted). Walking only goes
// onto painted ground.
export function bounds(scene) {
  let box = null;
  for (const key of Object.keys(scene.terrain)) {
    const [x, y] = key.split(',').map(Number);
    if (!box) box = { left: x, top: y, right: x, bottom: y };
    else {
      box.left = Math.min(box.left, x);
      box.top = Math.min(box.top, y);
      box.right = Math.max(box.right, x);
      box.bottom = Math.max(box.bottom, y);
    }
  }
  return box;
}

export function findScene(project, id) {
  return project.scenes.find(s => s.id === id) || null;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// The project as a file, laid out like the cartridge's own project.json: a scene's cells
// one row of the map per line, so a change shows as a small diff. Read back with
// readProject(JSON.parse(text)).
const CELL_LAYERS = new Set(['terrain', 'blockade', 'buildings']);
export function projectText(project) {
  const cells = (map, indent) => {
    const keys = Object.keys(map);
    if (!keys.length) return '{}';
    const at = (key) => key.split(',').map(Number);
    keys.sort((a, b) => at(a)[1] - at(b)[1] || at(a)[0] - at(b)[0]);
    const rows = [];
    for (const key of keys) {
      const y = at(key)[1];
      if (rows.at(-1)?.y !== y) rows.push({ y, items: [] });
      rows.at(-1).items.push(JSON.stringify(key) + ': ' + JSON.stringify(map[key]));
    }
    return '{\n' + rows.map((row) => indent + '  ' + row.items.join(', ')).join(',\n') + '\n' + indent + '}';
  };
  const scene = (s) => '    {\n' + Object.entries(s).map(([key, value]) =>
    '      ' + JSON.stringify(key) + ': ' + (CELL_LAYERS.has(key) ? cells(value, '      ') : JSON.stringify(value))).join(',\n') + '\n    }';
  return '{\n' + Object.entries(project).map(([key, value]) =>
    '  ' + JSON.stringify(key) + ': ' + (key === 'scenes' ? '[\n' + value.map(scene).join(',\n') + '\n  ]' : JSON.stringify(value))).join(',\n') + '\n}\n';
}
