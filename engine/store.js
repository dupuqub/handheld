// store.js: what a game keeps in the player's own storage (localStorage), by its path:
// - the copy: the project as the player edited it in Dev Mode. There is one only after an
//   edit; without it the cartridge's own file plays, so whoever only plays always has the
//   newest map;
// - the kept projects: the ones that left the game when a newer file or an import took
//   their place, the latest last. Dev Mode brings them back (its project menu);
// - the save (save.js): what happened in the game. A new map never touches it.
// The storage may be full or off: the game goes on without it (a write says false).

import { readProject } from './project.js';

const KEPT = 5;   // kept projects, at most: the storage is small, and a full one saves nothing

// storage: injectable for tests (Node has no localStorage).
export function createStore(path, storage = browserStorage()) {
  const saveKey = 'poketo-save-v1:' + path;
  const copyKey = 'poketo-project-v1:' + path;
  const keptKey = copyKey + '-kept';

  function read(key) {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  }
  function write(key, value) {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  }
  function remove(key) {
    try { storage.removeItem(key); } catch { /* storage off */ }
  }

  const saved = read(keptKey);
  let kept = Array.isArray(saved) ? saved : [];
  function setKept(list) {
    if (!write(keptKey, list)) return false;
    kept = structuredClone(list);   // the project that plays goes on changing
    return true;
  }
  const keep = (project) => setKept([...kept, project].slice(-KEPT));
  gatherOldKeys();

  // Until 2026-12-22 each one had a key of its own ('-r<revision>', '-before-import'), and
  // nothing brought it back.
  function gatherOldKeys() {
    const old = [];
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const key = storage.key(i);
      if (key.startsWith(copyKey + '-') && key !== keptKey) old.push(key);
    }
    const found = old.sort().map(read).filter(Boolean);
    if (old.length && setKept([...found, ...kept].slice(-KEPT))) old.forEach(remove);
  }

  function readCopy() {
    try { return readProject(read(copyKey)); } catch { return null; }   // none, or unreadable
  }

  return {
    // The project that plays: the player's copy, unless the cartridge's own file (null when
    // it can't be reached) is a newer revision, a new town: then the file, and the copy is
    // kept (with no room to keep it, it goes on playing: an edit is never lost). A copy equal
    // to the file is no edit (until 2026-12-22 everybody who played got one): it goes, or it
    // would hold back the next map.
    choose(file) {
      const copy = readCopy();
      if (!copy || !file) return copy ?? file;
      const edited = JSON.stringify(copy) !== JSON.stringify(file);
      const newer = file.revision > copy.revision;
      if (edited && !(newer && keep(copy))) return copy;
      remove(copyKey);
      return file;
    },
    writeCopy: (project) => write(copyKey, project),

    // The project that plays is about to leave: keep it.
    keep,
    get hasKept() { return kept.length > 0; },
    // The latest kept comes back and `project` goes to the other end of the line, so asking
    // again and again goes through all of them and back to this one. Null: there is none.
    previous(project) {
      try {
        const next = readProject(kept.at(-1));
        return setKept([project, ...kept.slice(0, -1)]) ? next : null;
      } catch {
        return null;
      }
    },

    readSave: () => read(saveKey),
    writeSave: (save) => write(saveKey, save),
  };
}

// Reaching for localStorage throws where the player has blocked it.
function browserStorage() {
  try { return localStorage; } catch { return null; }
}
