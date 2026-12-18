# Message to Moaz from Adham (B), Thu 17 Dec

Hi Moaz, a few things from the world side. Short version: my work is ready, but it is on my branch, not on main yet,
and your Unreal kit and mine overlap. Details below.

## 1. My branch is not on main yet

Everything since the grid course is on `claude/relaxed-archimedes-0oj5pi` (already merged with today's main, no
conflicts): the 5 real hazards with `course.placeHazard`, the lava look (bloom, embers, new lava shader, normal-mapped
stone path), the Unreal export and the report part. **Can you merge it into main** (or tell me and I open a pull
request)? `npm run build` passes on it.

## 2. Switch build.js to my real hazards (about 10 lines, tested)

My hazards now speak your effect names, so `racer.js` needs **no change**:

| Hazard | Effect (`course.hazardsAt`) |
|---|---|
| tar | `slow` (factor 0.45) |
| boostpad | `boost` (factor 1.45, 0.9 s) |
| log | `wall` (`push`, `normal`) |
| bumper | `knock` (`dir`, `strength` 14) |
| geyser | `launch` (only while erupting) |

Every effect also has `obstacle` (the type name) and `hazard` (the object, with `.phase` for the geyser). Each
hazard has `.type` and `.position`, so `course.hazards` works as your AI `obstacles` list.

The change in `src/gameplay/build.js` (your file, so I did not commit it; I tried it on my laptop, see the test
at the end of this section):

```js
// refresh(): the course gives the hazards now
buildCourseData(course, data, { obstacles: course.hazards, hazardsAt: null });

// addHazard(card, ci, lane): replace the createObstacle lines with
const obj = course.placeHazard(card.id, ci, { lane: lane * (course.width / 2 - 2.2) }); // same spot as the cursor
if (!obj) return;
state.hazards.push({ type: card.id, card: card.id, cell: ci, lane, obj });

// newMatch(): delete   for (const h of state.hazards) hazardGroup.remove(h.obj.object);
// tick():     delete   for (const h of state.hazards) h.obj.update(dt, time);   (course.update animates them)
```

`placeHazard` also marks the cell, so item boxes skip it (no need for `course.cells[ci].hazard = true`).
In `picks.js` the `type` of `log` and `bumper` can go back to `log` and `bumper` (it is not used for building any
more). The old `obstacles.js` stays for now; nothing else uses it after this.

**Also needed, in `src/gameplay/ai.js`:** the AI only knows the old names (`bones`, `stomper`), so it drives
straight into my log. In one test round a boost pad sat just before a log and the AI kept boosting into it,
falling and respawning before the pad: 200+ falls and the race never ended. Two lines fix it:

```js
const AVOID = new Set(['tar', 'bones', 'geyser', 'lava', 'stomper', 'log', 'bumper']);
// in bad():
const r = o.type === 'bones' || o.type === 'log' ? 4.2 : o.type === 'stomper' ? 0 : 3.6;
```

**Test (both changes, auto-play, 5 rounds):** hazards placed by the build phase (logs, boost pads, tar, geysers),
33 falls in 5 rounds, every race finished, boost, wall and launch hits counted, 0 console errors. With your
current files: 7 falls in 3 rounds (but only the old obstacles).

## 3. Turn on the lava look in main.js (shared file, so you decide)

The game still uses the daytime lighting. This adds the lava preset, bloom and embers (5 lines; the preview page
has used them for days):

```js
import { createPostFX } from './world/postfx.js';
import { createEmbers } from './world/embers.js';

const post = createPostFX(renderer, scene, camera);                        // bloom
const loop = createLoop({ renderer: post.asRenderer, scene, camera, stats }); // was: renderer
const lighting = createLighting(scene, { preset: 'lava' });                // was: createLighting(scene)
const embers = createEmbers(scene);
post.addGui(fB); embers.addGui(fB);                                        // after fB is made

// in loop.add:
embers.update(dt, time, match.focus);
```

`post.enabled = false` (or the bloom checkbox) turns bloom off if a laptop is slow.

Tried in the real game (auto-play into a race, 0 console errors): `2026-12-17-lava-in-game.jpg` next to this
file. From your top-down camera the lava is bright and busy; if the dinos are hard to see, lower "lava glow" in
the World (B) folder (0.6 looks calmer) and tell me the value, and I make it the default.

## 4. Unreal: your kit and mine overlap

You pushed `unreal-kit/` with a `BP_TrackBuilder.md`, `BP_Hazard.md` and Data Table CSVs. I also wrote
`unreal/` (scripts and guides for the world). To avoid two versions:

* **Your kit is the main one** (folders, Data Tables, the round manager). I will not make a second set of tables.
* **Hazards:** your `GetHit` / `S_HazardHit` design answers my open question. Use yours. But your `DT_Hazards.csv`
  copies the **old** obstacles (bone pile, stomper, ellipse tar). After my branch is merged, the real numbers are:
  tar r 460, boostpad r 380, log capsule r 80 half length 220 (tilted 20 deg), bumper r 220, geyser r 400 with a
  3 s cycle (off 1.4, warn 0.8, on 0.8) and offset cell x 0.77 s; lanes alternate side by cell. They are in
  `unreal/Data/world_b.json`. Can you regenerate your CSV from them, or shall I send you a new CSV?
* **Track art:** my `unreal/Scripts/b_import_world_art.py` imports the real cells (`SM_Cell_Straight`, `_TurnLeft`,
  `_TurnRight`, `_Finish`, one mesh each) and builds `M_Stone` with the normal map. Use them in place of
  `gb_piece_*`. Note: you have one corner mesh; I have a left and a right turn (the stone skirts are not
  symmetric), so `CornerTiles` becomes two ISMs.
* **M_Lava:** `unreal/Scripts/b_create_lava_material.py` builds it from `unreal/Shaders/M_Lava_Custom.hlsl` (the
  web shader ported). Your GRAPHICS-CHECKLIST can point to it.
* **Track builder:** my `docs/handoff/2026-12-17-bp-trackbuilder.md` has a test track with exact numbers from the
  web code (cells, spline length, spawns, item spots). Use it to check your BP_TrackBuilder. **Careful:** our
  direction numbers differ. Mine: 0 +X, 1 -Y, 2 -X, 3 +Y (left = +1). Yours: 0 +X, 1 +Y, 2 -X, 3 -Y (left = +3).
  Both give the same track; just do not mix the two documents.

## 5. Questions

1. Can you merge my branch, or should I open a pull request?
2. Will you make the build.js, ai.js and main.js changes, or do you want me to (I would only touch those lines)?
3. Regenerate DT_Hazards.csv yourself, or should I send one?

Adham
