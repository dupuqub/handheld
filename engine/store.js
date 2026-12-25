// store.js: what a game keeps in the player's own storage (localStorage), by its path:
// - the copy: the project as the player edited it in Dev Mode. There is one only after an
//   edit; without it the cartridge's own file plays, so whoever only plays always has the
//   newest map;
// - the kept projects: the ones that left the game when a newer file or an import took
//   their place, the latest last. Dev Mode brings them back (its project menu);
// - the save (save.js): what happened in the game. A new map never touches it.
// The storage is small (and shared with every other project of this address). When it is full,
// kept projects give way, the oldest first: the map being made and the save come before them.
// If that is not enough, or the storage is off, a write says false and the game goes on
// without it.

import { readProject } from './project.js';

const KEPT = 5;   // kept projects, at most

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
  // The same for a list `project` has just joined: when they don't all fit, the others give
  // way, the oldest first.
  function setKeptWith(project, list) {
    while (!setKept(list)) {
      const oldest = list.findIndex((other) => other !== project);
      if (oldest < 0) return false;   // it doesn't fit even alone
      list = list.filter((other, i) => i !== oldest);
    }
    return true;
  }
  const keep = (project) => setKeptWith(project, [...kept, project].slice(-KEPT));
  // The player's map and save: when one doesn't fit, the kept projects give way, all but the
  // latest. If that was for nothing, they stay.
  function writeFirst(key, value) {
    const before = kept;
    while (!write(key, value)) {
      if (kept.length > 1 && setKept(kept.slice(1))) continue;
      if (kept !== before) setKept(before);
      return false;
    }
    return true;
  }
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
    writeCopy: (project) => writeFirst(copyKey, project),

    // The project that plays is about to leave: keep it (false: it can't be).
    keep,
    get hasKept() { return kept.length > 0; },
    // The latest kept comes back and `project` goes to the other end of the line, so asking
    // again and again goes through all of them and back to this one. Null: there is none, or
    // no room to keep `project`.
    previous(project) {
      try {
        const next = readProject(kept.at(-1));
        return setKeptWith(project, [project, ...kept.slice(0, -1)]) ? next : null;
      } catch {
        return null;
      }
    },

    readSave: () => read(saveKey),
    writeSave: (save) => writeFirst(saveKey, save),
  };
}

// Reaching for localStorage throws where the player has blocked it.
function browserStorage() {
  try { return localStorage; } catch { return null; }
}
