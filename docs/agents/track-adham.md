# Guide for person B: Adham (track, world and graphics)

## Your goal
Dino Racer now plays in **rounds on one shared top-down screen** (read `docs/reference/makeway-breakdown.md`,
sections 6 to 8): players build the track together between races, then race until one dino is left. The first
world is a **stone path over a lava floor**. The four weapons stay on: **item boxes** sit on the course and each
player fires with their own weapon button, alongside the shove. You own the **track grid, the pieces, the
hazards, the item box spots and the world**, plus the graphics features the grade looks for: a custom shader (lava
floor, boost pad), lighting and shadows, normal-mapped textures, a skybox, particles, bloom, good performance.

Already on `main` from you: `src/world/pieces.js` (9 pieces in 3 themes), `course.js` (point-to-point course,
gate per piece, `rebuild`, `hazardsAt`, `heightAt`, `itemBoxes`), `obstacles.js` (8 obstacles with effect types),
`/world-preview.html`. Reuse what fits; the 9 themed pieces can come back later as unlockable pieces.

## What you own
* `src/world/` (grid course, pieces, hazards, item box spots, lava floor, lighting, sky, particles,
  post-processing, build ghost).
* In `public/assets/`: `models/track_*.glb` and prop `.glb` files, `textures/`, `fx_*.png`.
* Your lines in `CREDITS.md` and your section of `STATUS.md`.

Do not edit `src/dinos/` (Youssef) or `src/gameplay/` (Moaz) without asking.

## Scale
The design numbers are in pixels for a 2D prototype. In our 3D world use **1 cell = 12 m** (10 px = 1 m),
exported as `CELL = 12` so the whole team tunes one number.

## Tasks you can start now (in this order)
1. **Grid course.** The track is a chain of grid cells. Draw it as a thick stone path through the cell centres
   with **rounded corners** (a curve through each turn cell). Keep the fields gameplay already uses: `samples`,
   `width`, `nearest(pos, hint)`, `closed = false`, plus `cells` (list of `{ x, z, dir }`) and `endFrame`
   (position and heading of the last cell's exit).
2. **On-track test.** `course.onTrack(pos)` is true within **44% of a cell** (about 5.3 m) of the centre line.
   Off = the dino falls into lava (gameplay does the sink and respawn).
3. **Progress.** `course.progressAt(pos, hint)` returns `{ segment, along, total }`, searching only segments near
   `hint` so a dino cannot skip ahead across a bend. Gameplay uses it for the leader and the runner-up.
4. **Starting track.** `createCourse(scene)` builds **8 straight cells + 2 random pieces + a checkered finish
   cell**.
5. **Piece set as turn sequences.** `PIECES`: Straight (2 cells), Long straight (3), Left turn, Right turn,
   S-bend left, S-bend right. Each piece is a list of moves (`F`, `L`, `R`).
6. **Placement rule.** `course.canPlace(pieceId)`: a new cell may not overlap or touch any existing cell except the
   one it extends from. `course.addPiece(pieceId)` appends it and moves the finish cell to the new end.
7. **Item box spots on pieces.** Each piece can declare item box rows (for example a row of 2 or 3 across the path
   on its middle cell); `course.itemBoxes` lists every spot (`{ pos }`) for the whole course, rebuilt when a piece
   is added. Never on the first 2 cells, the finish cell or a cell with a hazard. Gameplay spawns and respawns the
   boxes there (Youssef makes `item_box.glb`).
8. **Hand helper.** `drawHand(course, random)` returns 2 track pieces that pass `canPlace` + 1 hazard id. Later,
   a `tier` per piece unlocks more pieces in later rounds.
9. **The 5 hazards** (one per cell, never on the first 2 cells or the finish cell), our own look for each:

   | Hazard | Effect for gameplay | Radius |
   |---|---|---|
   | Tar pit | `slow`, top speed x0.45 inside | 4.6 m |
   | Boost pad | `boost`, top speed x1.45 for 0.9 s (custom shader) | 3.8 m |
   | Fallen log | `wall`, solid, dinos bounce | 3 m |
   | Bumper | `bumper`, solid, launches away with extra force (squash animation on hit) | 2.2 m |
   | Lava geyser | `knockout` while erupting: 0.8 s every 3 s, a warning bubble first | 4 m |

   `course.placeHazard(type, cellIndex)` and `course.hazardsAt(pos)` returning these effects. Add the two new
   effect types (`bumper`, `knockout`) to the list at the top of `obstacles.js` and tell Moaz. Expose the geyser
   phase (`warn`, `on`, `off`) so the Pteranodon's immunity and the ghost rule can be checked.
10. **Lava floor world.** A big lava plane under the whole screen with your lava ShaderMaterial (flow, glow),
    bloom on the lava and geysers, dark rock edges on the path, heat-haze or ember particles. Keep near 60 fps.
11. **Build-phase visuals.** `course.showGhost(pieceId)` (translucent cells at the track end, red if
    `canPlace` fails) and `course.showHazardCursor(cellIndex)` (a glowing marker on a cell). Gameplay drives the
    input and the 12 s timer; you draw them.
12. **Piece = tool and weapon.** Hazards and turns should always leave a skilled line; write in each piece or
    hazard comment what the trap is.
13. **Later: our environments and the extinction round.** Themes beyond lava (jungle, volcano, canyon, tar swamp)
    with their own textures and props; a meteor round where the track **crumbles from behind**
    (`course.crumbleUpTo(progress)`: cells fall with dust, `onTrack` false there).

## Interfaces with the others
**With gameplay (Moaz, C).** Tell him before changing any of these:
* `createCourse(scene)`, `addPiece(id)`, `canPlace(id)`, `drawHand(course)`, `placeHazard(type, cell)`.
* `samples`, `width`, `cells`, `endFrame`, `itemBoxes`, `nearest(pos, hint)`, `onTrack(pos)`,
  `progressAt(pos, hint)`.
* `hazardsAt(pos)` effects: `slow | boost | wall | bumper | knockout` (plus the older `knock | lava | launch`).
* `heightAt(i)` stays (the lava world is flat for now; useful for crumbling later).
* `showGhost(id)`, `showHazardCursor(cell)`, `update(dt, time)` every frame.

**With dinos (Youssef, A).** Players wear **red, blue, yellow, green**: keep those four colours out of the path and
hazards (hazards glow orange, the path is grey-brown stone). Agree dino and item box size against `CELL`.

## Asset rules
* `.glb`, **1 unit = 1 metre**, **Y up**, about 20k triangles on screen at once, textures 1024 px, one PBR
  material per object (base colour, roughness, normal map).
* Free licences only: Kenney, Poly Pizza, Poly Haven, ambientCG (CC0 mostly). Every borrowed file in `CREDITS.md`.
* Our own piece and hazard designs and names. Never copy Make Way's pieces, levels, art or UI (breakdown section 11).

## How to test
* `/world-preview.html`: start track, add random pieces until `canPlace` fails, place each hazard, check item box
  spots never share a hazard cell, watch the geyser cycle, toggle the ghost.
* `npm run dev`: race a few rounds; the track grows, hazards act, item boxes appear, falling off counts.
* fps near 60 with 40+ cells; no red console errors; `npm run build` passes.

## Done when
* Grid course with rounded corners, on-track test, progress, start track, 6 pieces, placement rule, hand helper.
* Item box spots on pieces; all 5 hazards with effects; geyser warning and timing; ghost and hazard cursor.
* Lava floor shader, shadows, normal-mapped path, particles and bloom near 60 fps. `CREDITS.md` complete.

## First prompt (paste into Claude Code)
```
Read CLAUDE.md, docs/PLAN.md, docs/reference/makeway-breakdown.md (sections 6 to 8) and
docs/agents/track-adham.md. I am person B (Adham, world and graphics). Only edit src/world/, my files in
public/assets/ (track, props, textures, fx), CREDITS.md and my STATUS.md section. Start with tasks 1 to 7 of
my guide: a grid course (CELL = 12 m) drawn as a stone path with rounded corners over a lava floor, onTrack
(44% of a cell), progressAt, the start track (8 straight cells + 2 random pieces + checkered finish), the six
turn-sequence pieces, the no-overlap, no-touching placement rule, and item box spots per piece in
course.itemBoxes. Show it in /world-preview.html and keep samples, width and nearest working for Moaz.
Small steps, npm run build before each commit.
```
