# Poketo engine

The Poketo is the engine. A cartridge is **data**: `games/<id>/project.json` holds
what was built (scenes, terrain, things, logic), and the engine knows how to run all of
it. The goal is a digital Lego: games like Zelda, Pokémon or Stardew Valley on the phone,
and at any time **Dev Mode** (SYSTEM → Dev Mode) pauses the game and lets
anyone edit everything with the controller, mouse or touch, as if the developer were
playing.

This folder holds the **pre-slice** (the clock, the rules, the drawing, the project file
and the save, with one world to walk in: `games/adventure/`) and a **first Dev Mode**
that paints terrain and blockade on scenes with no size. Its layout was approved by the
user (2026-12-21); what each part of the game gets next is still to be designed with them.

## Decisions (from the user, 2026-12-20)

- **Cartridge = data.** The engine must cope with anything a project holds; the project only
  remembers what exists. Old page cartridges (`games/input-test/`) keep working as before
  and are set apart until they are ported.
- **Freedom.** Anyone edits anything, any time. No accounts, no owners, no locks. Each game
  keeps the copy it came with, so a broken game can be restored. Nothing proves who did
  what (no verified achievements): the point is showing each other what we made.
- **Grid.** Everything sits on a grid of 16 px cells, classic Zelda/Pokémon.
- **Screen.** The internal screen is 180×240 standing and 240×180 lying, scaled 2×
  (about 11×15 cells). Lying sees more to the sides. A project is `standing`, `lying` or
  `any` (any = its interface is made for both); that is the creator's only screen choice.
- **Steps, not frames.** 30 steps a second, driven by `requestAnimationFrame`, never
  more than one step per frame. The step is the unit of time of everything.
- **Two truths.** The project is the truth about what was built, the save about what
  happened in a game. A save points to things by id; an entry whose id no longer
  exists is ignored. Saves live in localStorage. Our own demo projects are also kept in
  this repository, as a backup.
- **One of each.** Every thing has an id and exists in one place. Copies come from a
  model (ten vases are ten things), but unique things (the player, a named character,
  *that* key) are moved, never duplicated. Leaving Dev Mode returns to wherever the
  player is.
- **Ready for 2.5D, later.** A future renderer may stand the 2D art up like cardboard on
  a 3D ground (Ragnarok style). It only reads the 2D data, so keep the data 2D and
  meaningful (cells, rows, names). A height field may be added; don't invent 3D now.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `main.js` | The engine's page. The console opens it as `engine/?project=games/<id>/` in the cartridge iframe, so pause, input, language and exit work as for any cartridge (`sdk/handheld.js`). Loads the project and the save, runs the loop. `/?debug` on the console adds a line with the scene, the cell and the real steps a second. |
| `loop.js` | The clock: 30 steps a second, at most one per frame, slow motion on slow machines, no catch-up burst after a pause. |
| `sim.js` | The rules: `step(world, project, input)`. No DOM, no time, no randomness without a seed. |
| `render.js` | Paints the world. Reads, never writes. The ground, its edges (grass spilling over, shores, round corners), then everything that stands sorted by row. The game's camera stops at the painted box. |
| `project.js` | Reads `project.json` (format, revision, scenes, layers, start) and upgrades older formats. `bounds()` of a scene, `BLOCKADES`, `projectText()` (the project as a file). Constants: `TILE`, `VIEW`. |
| `cells.js` | The map's pieces as a game left them (a tree cut, a rock gone), by cell: `pieceAt` and `canEnter` say what is on a cell in this game, `changePiece` changes it. The project is not touched. |
| `save.js` | `makeSave` / `applySave`: a save by ids (pieces, by cell), tolerant of a project that changed. Upgrades older formats. |
| `store.js` | What a game keeps on the player's device (localStorage): their edited copy of the project, the projects that left the game (kept, so they can come back) and the save. Picks which project plays. |
| `tiles.js` | The terrain tiles as pixel art in code (one letter per pixel, a palette), with weighted variants picked per cell from a hash (stable across loads): grass, dirt, stone, water. `edgeArt()`: the edges drawn over a cell from its neighbours. Tiles never block: the blockade layer does. |
| `pieces.js` | The building kit, like Lego: one-cell pieces (their look: `art.js`; here, their pixel art in code, the fallback) that join their neighbours by themselves (wall, window, door, red and blue roofs, fence) and ready ones (tree, pine, bush, lamp, crate, rock, stump). One outline colour and light from the top left for all. Each says the `blockade` its cell gets. |
| `art.js` | The kit's look from picture sheets (`engine/art/`: `sheets.json` and one colour PNG a sheet, cells of 16 px), drawn instead of the code's pixel art, which stays as the fallback. Pure tables say which parts of which boxes a cell shows: ground edges by quarters from an island and a hole sample per pair of grounds, the higher one making the edge (`ABOVE`: grass, stone, dirt, water; any shape: a lone cell, a path one cell wide; pairs still to come, `ARRIVING`, stay a straight cut), roofs cut by cell from a whole house, walls with the house's beams where it ends, fences from a post and rails, the hero (one cell, 16 x 16: a boy and a girl, `player.look`, 4 pictures a way it faces). Animations come from `sheets.json` (`replaces`). Nothing about the art is in `project.json`. |
| `edit.js` | What Dev Mode does to a project: `paint`, `erase`, `fill`, `block`, `fillBlock`, `line`, `place`, `unplace`, `fillPieces`, and `createHistory` (undo). Pure. |
| `editor.js` | Dev Mode's page side: header, footer, zoom tabs, our pointer (mouse and right stick), the cell cursor, mouse, touch and console buttons. |
| `dropdown.js` | Our drop-down (the native one was ugly and unreadable on the phone). |
| `tests/run.mjs` | `node engine/tests/run.mjs`. No dependencies. |

A data cartridge is listed in `games/list.json` like any other, with `"engine": 1` in its
`info.json` (the Library then opens it in the engine).

## The step

Every step runs the same phases in the same order (`sim.js`):

1. **input**: what is held now, and what was just pressed (`readInput`)
2. **behaviors**: each thing's behaviors, in id order (none yet)
3. **logic**: triggers, keys, doors (doors: the step after the hero walks onto one, it takes them where it leads; arriving by a door doesn't trigger the door there)
4. **movement**: things move (the player walks one cell in `WALK_STEPS` = 8 steps)
5. **collision**: what may not overlap is put back (the scene's edges and the blockade;
   checked when a walk starts and again when it ends, since Dev Mode can change the cell)
6. the step counter goes up

New rules go into their phase, never between phases. Then the page draws once. Pause,
the console's menu, Dev Mode and a hidden page stop the steps; the picture stays.

## project.json

```json
{
  "format": 4,
  "revision": 1,
  "title": "Adventure",
  "orientation": "any",
  "start": { "scene": "inicio", "x": 14, "y": 12 },
  "scenes": [
    {
      "id": "inicio", "name": "Início",
      "background": [], "terrain": { "0,0": "grass", "1,0": "water" },
      "blockade": { "1,0": "solid" }, "buildings": { "2,3": "wall", "2,2": "roof-red" }, "actors": [], "logic": []
    }
  ]
}
```

- `format`: the version of this shape. A newer engine reads every older format
  (`upgrade()` in `project.js`); an older engine refuses a newer file.
- `revision`: goes up when the cartridge's own file changes for real (a new town). A
  player's edited copy (in their storage) made from an older revision gives way to the
  file and is kept: Dev Mode brings it back. The save stays, so nobody starts over. Whoever
  never edited has no copy, and always plays the file.
- Positions are in cells, "x,y" keys. A missing layer is empty.
- `start`: where a new game begins (`scene`, `x`, `y`) and who plays (`look`: a hero of
  `art.js`, `"boy"` or `"girl"`; a file without it plays the boy, so no format changed).
  Dev Mode's actors part picks the hero and places it.
- **A scene has no size** (format 2): it is what is painted, as far as it goes, and it
  grows as it is built (negative cells too). Its bounds are the painted cells' box
  (`bounds()` in `project.js`): the game's camera stops there. The player walks only onto
  painted ground that is not blocked; the void beyond is the scene's edge. Format 1 had a
  width and height: reading it fills the empty cells of that rectangle with grass (they
  were walkable) and drops the size.
- `blockade`: "x,y" → its kind (`BLOCKADES` in `project.js`), what the cell does to
  walking and to seeing through. Only two kinds exist:
  - `"solid"`: nobody walks, never see-through (walls, windows, fence, water, rock);
  - `"veil"`: the hero walks through/under it, and it dithers away around him
    (a house's top row) — the sprite knows somebody is beneath it.
    Not a smooth fade: checkerboard rings centred on the hero, about 8% of the pixels
    left where he stands, thickening outward until whole again halfway through the
    neighbouring cells (`engine/veil.js`; the radius is small on purpose).
  A house is special: only its topmost row is veil. In each column's contiguous run
  of house pieces (wall, window, door, roofs) the top cell is veil and every house
  cell below it is solid, except a door, which keeps no blockade. The editor
  recomputes this on every house place/remove (`houseBlockades` in project.js):
  building bottom-up or top-down, placing above demotes the old top to solid, and
  removing the top promotes the new top to veil. The auto rule governs house pieces:
  a blockade painted by hand on one is overwritten by the next house edit in its
  column, and on load: reading any project recomputes house tops and tree cells, so a
  saved local copy cannot keep a whole roof veil. A tree/pine is solid below, veil
  above: its cell is `"solid"` (nobody walks onto the trunk) and its canopy is the
  veil, in render only (`canopy` in pieces.js), dithering checkerboard around the
  hero behind it; in front of it, it is whole. The dither applies only when the
  sprite actually obscures him (`veilObscures` in veil.js: sprite overlaps his
  cell and he is behind its front, or on the veil cell): walking above a roof or
  beside a tree obscures nothing, so nothing dithers (the user, 2026-12-24).
  History, so nobody rebuilds it: there was once an `"opaque"` kind (walkable, never
  see-through, for doors). It proved useless — a door cell needs no blockade at all,
  the hero steps on it and leaves — so on 2026-12-24 opaque died and veil took the
  fading job. A `"block"` kind identical to solid died the same day. Format 6
  (project.js `upgrade()`): old files read opaque cells free, roofs/trees that were
  `"block"` as `"veil"`, every other `"block"` as `"solid"`. Format 7: house columns
  recompute to the top-row rule above (lower roof rows become solid). Format 8:
  tree/pine cells become solid, canopy veil in render.
  Others may come (swim only, a ledge you only jump down...); the table will grow.
  An unknown kind blocks and never fades.
- `buildings` (format 3): "x,y" → a piece of the kit (`pieces.js`). Format 2 had a list
  that nothing could fill; it reads as empty. Placing a piece sets the cell's blockade as
  the piece says (tree solid, fence solid, a door none), and the blockade stays
  editable by hand — except house pieces, governed by the top-row rule above.
  Taking a non-house piece off frees the cell only if its blockade is still the
  piece's own kind: one changed by hand stays.
- `actors` (format 4): a list of things with an id and a place. For now doors:
  `{ "id": "door-1", "kind": "door", "x": 15, "y": 12, "to": { "scene": "cena-2", "x": 7, "y": 7 } }`
  (`to` is null while it leads nowhere). A door is apart from the door piece: the piece is
  the drawing, with no blockade on its cell, the actor is where it leads, so a passage
  without a drawing (the edge of a map) works too. Format 3 reads as it is.
  A piece may be taller than its cell (a tree): its bottom sits on the cell's bottom.
  Things are drawn by the row they stand on, a structure by its front (`standingRow`):
  structures are general, not only houses — joined pieces, veil pieces and canopy
  pieces (tree, pine) in a column draw as one, over the hero behind or beneath them,
  and veil/canopy dither away around him. The hero walks onto veil cells, behind the
  roof's top row; never onto a tree.
- The layers are listed in **building order**, the tabs of the editor: background
  (layers of colour, image or tiles, with parallax), terrain (tiles, autotile recipes,
  variants), buildings (the kit's pieces), actors (any thing; standing still or walking is
  only a matter of its behaviors), logic. **Drawing order is by depth**, not by layer:
  the ground first, then everything that stands, sorted by row, so you can walk behind
  a tree or a house (later, a house in front of the player may turn see-through).
- Names are readable on purpose (`"grass"`, `"chest-12"`): the file is open data.

## Dev Mode (provisional)

SYSTEM → **Dev Mode** (the console shows the item for a game that calls
`Handheld.offerDevMode()`; while editing it says **Play Mode**, which leaves). The steps
stop. The layout follows one idea: **the header is what is being edited, the footer is
how**.

- header: the scene | the part of the game (background, terrain, blockade, buildings,
  actors, logic: terrain, blockade, buildings and actors work yet, the others are greyed out), half and half.
  Actors: the footer lists the heroes with their pictures, then the door. A puts the
  picked one on the cursor's cell (the hero: the start, and the player with it; a door: a
  new one, leading nowhere), B takes a door away. The hand (C) on a door opens its sheet,
  the scenes it may lead to: picking one goes there, A (or a click) marks the arrival cell
  and comes back, B cancels. The hero and an arrival go only on a cell where the hero can be:
  elsewhere the cursor is red (and a door whose arrival was later blocked or erased does nothing). Doors are marked in Actors (blue: leads somewhere; red:
  nowhere), and with the cursor on one the hints say where it leads.
  Then a small button for the whole project: **Export project** (on a phone the share
  sheet, elsewhere a download of `<game>-project.json`, laid out like the cartridge's own
  file by `projectText()`: one map row per line), **Import project** (a file takes the
  project's place) and, once a project has left the game (an import, a newer map), **Back to
  the previous project**: the last one comes back and this one is kept in its turn (the last
  5, fewer when the device's storage is full: `store.js`). When there is no room to keep this
  one, Import asks first and Back to the previous says no. Picked with A, all three happen as
  A is let go: browsers open files and the share sheet only right after a touch ends.
- footer, one row: the part's material (terrain: the ground; blockade: solid / veil; buildings: the piece, with its picture; the bucket turns a
  joined group of one piece into another, a red roof into a blue one) | the tools, a light face each with its real button and an
  icon: **A pencil · B eraser · C bucket** (in Actors, where nothing is filled, C is a **hand**: on the hero it opens who plays; later it opens a thing's sheet, like a door's destination), then **D**: held, it turns L and R into
  **undo and redo** (their tabs show arrows instead of magnifiers while D is held); D alone
  does nothing. Tapping D's face undoes; Ctrl+Z undoes, Ctrl+Shift+Z or Ctrl+Y redo. One
  undo is one action: a whole stroke (from pressing to letting go), a bucket, a piece, the
  hero (who, or where); a new action forgets what could be redone. The last 100, in any scene (undo goes there), for as long as the page is open.
- zoom: tabs growing out of the footer in its corners (L with a magnifier −, a
  magnifier + with R); lying they hang from the header, where L and R are on the console.
  The tabs have the bars' margin and edge line and reach into the bar, so the space
  between a tab and the bar's controls is one margin.

L, R, A, B, C, D are the console's pictures of the buttons (`Handheld.art()`: the player's
colours and gamepad profile), placed in the editor's own page, so an open list goes over
them; the console's hints (`Handheld.hints()`) show only while a list is open.

**Blockade** is its own layer (`scene.blockade`): what a cell does to walking and
seeing, whatever the art, so a wall can be invisible and a bridge can cross water.
Editing it dims the terrain and marks each cell with its kind (solid: a red cross,
filled; veil: an amber checkerboard), picked in the footer's list; A puts it, B frees, D puts it on a
whole joined area of the same ground (a lake in one tap).

**The cursor goes up to 8 cells past what is painted** (past the player, in an empty
scene), so nobody gets lost in the void; painting near the edge pushes the limit, so a
scene still grows anywhere. The
buckets fill within the painted box (outside it, only the cell), so an empty region can't
fill forever. Zoom: 4 steps (the canvas gets 2× more pixels, the same,
half, a quarter).

- console buttons: the analog or D-pad moves the cursor a cell at a time (held, it
  repeats); A paints, B erases (hold them while moving to keep going), C fills; L / R zoom, and with D held undo / redo;
  **L and R held together (0.4 s): back to the normal zoom, the cursor on the player**;
  in an open list up / down choose, A picks, B closes.
- mouse: the left button uses the tool picked in the footer, the right one erases, the
  wheel zooms, the **middle button drags the scene** (the pointer becomes a hand; the view
  can't be dragged off the reachable area).
- gamepad right stick: a mouse (`Handheld.on('aim')`, sent by the console): it moves the
  pointer, faster the further it leans; **L2 or L3 is the left button, R2 or R3 the right
  one** (erases on the grid, nothing on a control; the user's choice), and **A is the left one
  while the pointer is on a control** (drop-down, option, tool, zoom tab); on the grid A
  paints as ever. The pointer is
  an arrow of ours, for the mouse too (the system's is hidden in Dev Mode).
- touch: a finger uses the tool picked in the footer; the zoom tabs zoom.

The bucket fills the cell and every cell joined to it with the same terrain (`fill` in
`edit.js`). **Buttons are scarce**: any binding beyond these is the user's decision (L/R
switching scenes was tried and removed; C reaching the header was tried and removed).

Leaving returns to wherever the player is. Edits go to the player's own copy of the
project, `localStorage['poketo-project-v1:games/<id>/']` (there is one only after an edit), played from then on; the
cartridge's `project.json` stays the copy the game came with (restoring it: to come).
While the device has no room for them, the header says that the map is not being saved.
Still missing: the right stick as a mouse, panning with touch, undo.

## Save

`localStorage['poketo-save-v1:games/<id>/']`, written when the game pauses or the page
hides:

```json
{ "format": 2, "step": 812, "player": { "scene": "inicio", "x": 4, "y": 9, "facing": "up" },
  "things": { "chest-12": { "open": true } },
  "cells": { "inicio": { "9,15": { "was": "tree", "now": "stump" }, "7,13": { "was": "rock", "now": null } } } }
```

- `things`: what happened to things, by id.
- `cells` (format 2; format 1 reads as nothing changed): what happened to the map's pieces,
  which have no ids, by scene and cell: the piece the project has there (`was`) and what
  stands there in this game (`now`; null: nothing). A piece's blockade goes with it and the
  next one brings its own, so the hero walks where a rock was and a stump blocks; a
  blockade changed by hand stays.
- The project never changes: Dev Mode shows the map as it was built (the user's choice).
  Where another piece is built, what happened there is forgotten: a tree erased and put
  again stands whole in the game.
- Nothing in the game changes a piece yet: hits will (`changePiece` in `cells.js`).

The map may change under it (Dev Mode, a new revision): the player stays where they were
while they can walk off that cell; with no way out they begin again at the start.

## Rules for agents

- `sim.js` and everything it imports stay pure: no `window`, `document`, `Date`,
  `performance` or `Math.random`. Randomness comes from a seed kept in the world or the
  project (terrain variants too, or the flowers would move on every load).
- Same world + same inputs = same world. A test checks it; keep it passing.
- Point to things by id. An order for an id that doesn't exist does nothing.
- In a rule of the game, ask `cells.js` what is on a cell: `scene.buildings` and
  `scene.blockade` are the map as it was built, not as the game left it.
- Any change to the shape of `project.json` or of a save bumps its `format` and adds
  an upgrade step. Old files must keep loading.
- Time is counted in steps, never in milliseconds, inside the game.
- Add a test in `tests/run.mjs` for every rule you add.
- Don't draw final game art before the game's contents are agreed with the user.
  The yellow square is a placeholder. The ground and the building kit were asked for by
  the user (2026-12-21): keep their style (one outline colour, light from the top left).

## Roadmap

- **Pre-slice (done):** loop, step phases, project format, save by ids, an empty
  Adventure with 3 scenes, walking on the grid, tests.
- **Slice 1 (in):** SYSTEM → Dev Mode: the game pauses; header (scene | part), footer
  (material | A pencil, B eraser, D bucket), zoom tabs; terrain and blockade; scenes with
  no size; mouse, touch, buttons, and the right stick as a mouse; leave with SYSTEM → Play
  Mode and keep playing. The user has their own plan for the editor: agree on it before
  growing this one.
- **Slice 2 (in):** the buildings layer (a Lego-like kit of pieces that join), stone
  ground, edges between grounds, and a small town in Adventure's first scene.
- Then, each to be discussed with the user first: autotile recipes and variants,
  background layers, more pieces (and a see-through house), actors and a catalog of behaviors, logic (keys,
  doors, triggers), the sprite maker, restoring the original copy, exporting a project.

## Open questions

- Behaviors: start with a fixed catalog with parameters (walk, talk, pushable,
  collectible)?
- Is the player just a unique actor with the behavior "controlled by the player"?
- Backup to GitHub: an export button, or a commit when asked?
- Does the scroll at 30 steps a second feel smooth enough on a phone?
