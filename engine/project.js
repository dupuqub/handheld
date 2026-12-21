// project.js: the project file (games/<id>/project.json), the cartridge as data.
// A project holds everything that was built: scenes, and in each scene its layers in
// the order they are built (background, terrain, blockade, buildings, actors, logic). The engine
// knows how to run all of it; the project only remembers what exists.
// Rules:
// - `format` is the version of this shape. Every file carries it; a newer engine
//   reads every older format (add a step to upgrade() when the shape changes).
// - Every thing has an id. Saves and logic point to things by id, never by position.
// - Missing layers are empty, so a file only needs what it uses.
// - Plain JSON with readable names: meant to be read and edited by hand too.

export const FORMAT = 1;
export const TILE = 16;   // pixels per grid cell
// Internal screen in pixels: 11.25 × 15 cells standing, 15 × 11.25 lying, scaled 2×.
export const VIEW = { standing: { width: 180, height: 240 }, lying: { width: 240, height: 180 } };
export const ORIENTATIONS = ['standing', 'lying', 'any'];

// Brings an older file up to FORMAT. Nothing to do yet: format 1 is the first.
function upgrade(data) {
  if (!Number.isInteger(data.format) || data.format < 1) throw new Error('project: missing format');
  if (data.format > FORMAT) throw new Error(`project: format ${data.format} is newer than this engine (${FORMAT})`);
  return data;
}

function scene(data, index) {
  const id = String(data.id || `scene-${index + 1}`);
  return {
    id,
    name: String(data.name || id),
    width: Math.max(1, Math.floor(data.width) || 20),     // in cells
    height: Math.max(1, Math.floor(data.height) || 20),
    // The layers, in building order. Only the shape exists for now; each gets its
    // tools and its drawing as the editor grows (see engine/README.md, roadmap).
    background: Array.isArray(data.background) ? data.background : [],   // layers: colour, image or tiles, with parallax
    terrain: data.terrain && typeof data.terrain === 'object' ? data.terrain : {},   // "x,y" -> tile name
    // Where nobody may walk, whatever the art: "x,y" -> true. Its own layer, so a wall can
    // be invisible and a bridge can cross water.
    blockade: data.blockade && typeof data.blockade === 'object' ? data.blockade : {},
    buildings: Array.isArray(data.buildings) ? data.buildings : [],
    actors: Array.isArray(data.actors) ? data.actors : [],
    logic: Array.isArray(data.logic) ? data.logic : [],
  };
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
    orientation: ORIENTATIONS.includes(data.orientation) ? data.orientation : 'any',
    scenes,
    // Where a new game begins. The save, not the project, knows where the player is now.
    start: {
      scene: startScene.id,
      x: clamp(Math.floor(start.x) || 0, 0, startScene.width - 1),
      y: clamp(Math.floor(start.y) || 0, 0, startScene.height - 1),
    },
  };
}

export function findScene(project, id) {
  return project.scenes.find(s => s.id === id) || null;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
