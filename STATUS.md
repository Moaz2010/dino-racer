# STATUS

One section per person. Keep each to three lines: **Done**, **Next**, **Blocked**. Update before you push.

## Setup (2026-12-17)
* Done: repo, Vite + Three.js skeleton, grey-box prototype (track loop, 8 checkpoint gates, drivable box dino,
  chase camera, 3 AI racers, 3-lap counter and position HUD, item boxes with Egg Bomb thrown by cannon-es
  physics, shadows, lava ShaderMaterial, `.glb` auto swap). `npm run build` passes; tested in Chromium at 60 fps.
* Gameplay since then: see C below. Not done yet: real models, skybox, particles, bloom, mini-map, real sounds.

## A: Youssef (dinos and animation)
* Done: placeholder boxes in `src/dinos/dino.js` with the 4 file names wired up.
* Next (see `docs/agents/dinos-youssef.md`): species table in `DINO_TYPES` (Raptor, Triceratops, Pteranodon,
  T-Rex: speed, mass, twist), player colours and big name tags, then `dino_trex.glb` with clips idle, run, shove,
  attack, hit, stunned, sink, knockout, win; ghost state; egg, meteor and item box models with attack motions.
* Blocked: none.

## B: Adham (world and graphics)
* Done: grid course, tasks 1 to 8 of my guide (`src/world/course.js`, `pieces.js`). `CELL = 12` m; stone path
  with rounded corners over a lava floor (lava shader); `onTrack` (44% of a cell), `progressAt` (searches near
  the hint), start track (8 straight + 2 random pieces + checkered finish), 6 turn-sequence pieces, placement
  rule (`canPlace`, `addPiece`), item box spots in `course.itemBoxes`, `drawHand(course)` returns
  `{ pieces: [2 ids], hazard }` (fewer pieces if the track is boxed in). Old themed course in `archive/world-v1-themed/`.
* Done: the 5 hazards, task 9 (`src/world/hazards.js`). `course.canPlaceHazard(type, cell)`,
  `course.placeHazard(type, cell)`, `course.hazards` (each `{ type, cell, pos, radius, phase }`),
  `course.hazardsAt(pos)` effects, each with `hazard` attached:
  tar `{ slow, factor 0.45 }`, boost pad `{ boost, factor 1.45, duration 0.9 }` (custom shader),
  log `{ wall, normal, push }`, bumper `{ bumper, normal, push, force 18 }` (squashes on hit),
  geyser `{ knockout }` only while `phase === 'on'` (cycle 3 s: off 1.4, warn 0.8, on 0.8; `nextIn` = seconds
  to the next eruption). Solid hazards and geysers always leave a free line (tested on 20 random tracks).
* Done: build-phase visuals, task 11. `course.showGhost(id)` (see-through piece at the track end, pale if it
  fits, red cells where it breaks the rule; `showGhost(null)` hides; returns `canPlace(id)`),
  `course.showHazardCursor(cell, type)` (cell outline, the hazard's area at its real lane, bobbing arrow; orange
  = allowed, red = not; `-1` hides; returns allowed), `course.hazardCells(type)` for moving the cursor.
  Both survive `addPiece` and `placeHazard`.
* Done: lava world graphics, task 10. Lava shader rewritten (`lava.js`: domain-warped noise, dark crust plates,
  glowing cracks, molten rivers, breathing pulse, HDR output); bloom (`postfx.js`, UnrealBloomPass at half
  resolution, only colours above 1.0 glow); 600 GPU embers rising from the lava (`embers.js`); `lighting.js`
  preset `'lava'` (smoky sky, lava-orange bounce light); geyser, bumper band and boost pad glow into the bloom.
  Sliders in the preview's World (B) folder (bloom on/off and strength, embers, lava flow and glow).
  Not measured: real fps (no GPU here); check on a laptop and turn bloom or embers off if it drops.
  For the web game: bloom needs `main.js` to pass `post.asRenderer` to `createLoop` (shared file, ask first).
* Done: normal-mapped stone path (`stoneTextures.js`): base colour, normal map and roughness map (512 px) all
  generated in code from one height map (running-bond cobbles, bevelled and slightly domed), one shared PBR
  material (`getPathMaterial()`). No downloads, nothing to credit. Preview sliders: path bumps, normal map on/off.
* Done: Unreal port plan for the world: `docs/handoff/2026-12-17-world-to-unreal.md` (axes and units, Data
  Tables with every number, BP_TrackBuilder functions, on-track by line trace, progress by spline, hazards with
  overlap events and a `BPI_HazardTarget` interface, materials and Niagara, order and who does what).
* Next: web-side prep for Unreal (export cell meshes and stone PNGs, world data JSON, lava HLSL), then the steps
  in the plan.
* Blocked (questions in the plan, section 7): who builds B's Blueprints and on which laptop; Moaz to confirm the
  `ApplyHazard` effect struct (Type, Factor, Duration, Force, Normal, Hazard).
* Blocked: none.

## C: Moaz (gameplay)
* Done (Thu 17, built by Claude, tested in Playwright):
  * Driving: arcade kart physics shared by player and AI (acceleration curve, drift on Shift with blue/orange
    boost on release, drift hop, ramp jumps with airtime and a stunt-landing boost, grass slowdown, lava slowdown,
    bumps between racers, off-map respawn at the last checkpoint with an invulnerable blink, R to respawn).
  * Camera: smooth chase camera that turns with a lag, follows jumps, widens FOV with speed and boost, shakes on hits.
  * Race: start menu (Play, Controls, graphics features list), 3-2-1-GO countdown, checkpoints in order, 3 laps,
    positions from track progress, lap times and best lap, wrong-way warning, pause (Esc), results screen.
  * AI: follows a racing line (inside of corners) with its own lane and wobble, steers around lava, keeps off the
    walls, mild rubber-banding (+-8%), respawns if stuck, picks up and uses all items with simple rules.
  * Items: boxes respawn after 3 s; catch-up odds by position; Egg Bomb (cannon-es arc, blast radius), Tail Swipe,
    Roar Wave, Speed Meteor (boost + ram); hit = spin, hop, then invulnerable blink.
  * HUD: lap, race time, lap time, best lap, position, item slot, speedometer, drift charge bar.
  * Sound hooks (`sound.js`): placeholder beeps for every event and an engine hum; real files in
    `public/assets/audio/<name>.mp3` replace them automatically. M mutes.
  * Track adapter (`trackData.js`): reads Adham's named empties from `track_main.glb` when present, else grey box.
* Shared-file changes (announced here): `index.html` (static HUD removed; hud.js builds it), `src/style.css`
  (trimmed), `src/main.js` (now world + race), `src/core/input.js` (Shift = drift), `vite.config.js`
  (also lists audio files).
* Next: play and tune the feel (Tuning panel > Gameplay), real sounds (Kenney CC0), check everything on Adham's track.
* Blocked: none.
