# STATUS

One section per person. Keep each to three lines: **Done**, **Next**, **Blocked**. Update before you push.

## Setup (2026-12-17)
* Done: repo, Vite + Three.js skeleton, grey-box prototype (track loop, 8 checkpoint gates, drivable box dino,
  chase camera, 3 AI racers, 3-lap counter and position HUD, item boxes with Egg Bomb thrown by cannon-es
  physics, shadows, lava ShaderMaterial, `.glb` auto swap). `npm run build` passes; tested in Chromium at 60 fps.
* Gameplay since then: see C below. Not done yet: real models, skybox, particles, bloom, mini-map, real sounds.

## A: Youssef (dinos and animation)
* Done: tasks 1 to 10 of my guide. `DINO_TYPES` has the species table (stats, twist, file) for Raptor,
  Triceratops, Pteranodon, T-Rex (+ Stegosaurus, still in gameplay's list). 5 rigged `.glb` dinos with all 9 clips
  (idle, run, shove, attack, hit, stunned, sink, knockout, win) + `attack_egg/swipe/roar/meteor` + Pteranodon
  `glide`; accent material takes the player colour. `createDino(type, { color, name })` adds ring, name tag,
  `playAttack`, `setGhost`, `bump`, `setGlide` and an "OUT!" pop; old calls work unchanged (tested: 5 autopilot
  rounds, 0 errors). Egg, meteor, item box models. Checked from the 66 m race camera (`preview.html?view=top`).
* Next: Moaz switches gameplay to the new calls (list in `src/dinos/README.md`); style pass with Adham's colours.
* Blocked: none (waiting on Moaz only to see the new states in a real match).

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
* Done: export for Unreal (`src/world/exportUnreal.js`, preview button "Export for Unreal"): 4 cell meshes
  (`public/assets/models/track_cell_*.glb`, a few KB each), stone PNGs with a DirectX normal map
  (`public/assets/textures/T_Stone_*.png`, `T_Checker.png`), every number in `unreal/Data/world_b.json`.
  Checked by loading them back and tiling a track from them. List in the port plan, section 4.
* Note for Moaz: my hazards are ready (`course.placeHazard`, `hazardsAt` with slow, boost, wall, bumper,
  knockout); `build.js` still builds them from the old `obstacles.js`. For the lava look in the game:
  `createLighting(scene, { preset: 'lava' })` and bloom via `post.asRenderer` in `main.js` (shared file).
* Done: Unreal lava material: `unreal/Shaders/M_Lava_Custom.hlsl` (web lava shader ported to a Custom node) and
  `unreal/Scripts/b_create_lava_material.py` (builds M_Lava, MI_Lava and a test floor). HLSL compiles as plain
  HLSL; not yet run in Unreal (steps, look settings and a no-code fallback in the port plan, section 5b).
* Done: my report part, `docs/report/b-world-graphics.md` (with screenshots in `docs/report/img/`).
* Done: Unreal port steps 1 and 2 (scripts, not yet run in Unreal): `unreal/Scripts/b_create_world_data.py`
  fills DT_World, DT_Pieces, DT_Hazards from new row files `unreal/Data/DT_*.json` (the 3 row structs are made by
  hand, list in the port plan section 2); `unreal/Scripts/b_import_world_art.py` imports the 4 cells and stone
  textures, builds M_Stone and M_Checker, sets the collision and checks size and direction. The finish cell now
  exports as one mesh with two material slots.
* Done: port steps 3 and 4 written: `docs/handoff/2026-12-17-bp-trackbuilder.md` (BP_TrackBuilder node by node:
  grid, placement rule, AddPiece, Rebuild with meshes, spline, spawns, item spots, lava floor size; OnTrack and
  ProgressAt; a test track with the expected numbers taken from the web code). Not built in Unreal yet.
* Done: hazard effects renamed to gameplay's names (bumper = `knock`, geyser = `launch`, plus `obstacle` and
  `position`), so `course.hazardsAt` can replace the old obstacles without changing racer.js. Message to Moaz with
  the tested build.js, ai.js and main.js changes: `docs/handoff/2026-12-17-message-to-moaz.md`.
* Next: port step 6 hazards, using Moaz's `GetHit` / `S_HazardHit` design (unreal-kit/blueprints/BP_Hazard.md).
* Blocked: my branch is not merged into main yet; Moaz to apply (or let me apply) the build.js, ai.js and main.js
  changes.
* Done: 10 s clip of the lava world, `docs/report/clip/b_lava_world.mp4`.
* Blocked (questions in the plan, section 7): who builds B's Blueprints and on which laptop; Moaz to confirm the
  `ApplyHazard` effect struct (Type, Factor, Duration, Force, Normal, Hazard).

## C: Moaz (gameplay)
* Done (Thu 17, built by Claude, tested in Playwright): **rounds mode on Adham's grid course** (lap race v1 is in
  `archive/gameplay-v1-laps/`). Files: `match.js` (flow), `rounds.js` (rules), `build.js` + `picks.js` (build
  phase), `racer.js` (handling), `species.js`, `controls.js`, `ai.js`, `camera.js`, `hud.js`, `courseData.js`.
  * **Round loop:** lobby (1 to 4 humans join with their shove key or a pad's A, left/right picks a dino, T = weapons
    on/off, Enter starts; empty seats are AI) -> build -> 3-2-1-GO -> race -> animated scoreboard (2.5 s minimum,
    next round after 7 s or on shove/Enter) -> ... -> winner screen. Course starts as Adham's 8 straight cells +
    2 random pieces + finish and carries over between rounds.
  * **Build:** builders take turns, first builder rotates each round (round r starts at seat (r-1) mod 4). Hand =
    `drawHand(course)`: 2 fitting road pieces + 1 hazard. 12 s to choose (left/right + shove), auto-plays the
    highlighted card on timeout. Piece = ghost strip in the builder's colour, then `course.addPiece`. Hazard =
    cursor along the course cell by cell (left/right, hold to repeat) and across it (up/down, 3 lanes), 10 s,
    shove drops it; one per cell, never cells 0-1 or the finish. AI picks: leader in points prefers harder cards,
    last place easier ones.
  * **Race rules:** start side by side on cell 0. Round ends when someone reaches the finish cell, when 1 racer is
    left, or when everyone is out (120 s safety limit). Winner +3 (finisher, else last one standing), runner-up +1
    (still racing and furthest along, else the last knocked out). **First to 10** wins; tie = better finish this
    round.
  * **Falling and out:** off the path (distance to centre > 44% of a cell + 0.3 m) = falls into the lava: sinks 0.7 s,
    respawns 6 m (half a cell) back on the centre line facing forward (first lane in 0, 3, -3, 5, -5 m that is on the
    path and hazard free), stunned 0.4 s, ghost 1.0 s (no collisions, immune to every hazard except solid logs).
    If the respawn spot is off screen, out. A racer fully outside the shared camera's view for 0.15 s is out
    (checked from 1.5 s after GO). Geyser eruption = knocked out (tossed up, then the same respawn rule).
  * **Handling (spec px x 0.1 m, CELL 12 m = 120 px):** steer first 3.3 rad/s x min(1, speed / 6 m/s); split velocity
    into forward and sideways; forward accel 95 m/s^2 (never past top on throttle), brake 76, top 43 m/s,
    reverse 9, drag 0.4/s on throttle (none at top speed) and 1.6/s off; sideways grip 7/s (2.2/s while holding
    drift, Keyboard 1 Left Shift; drift 0.7 s / 1.5 s = 0.5 s / 1.0 s boost); boost = top x1.45; air control x0.6.
    Bumps: circle radius 1.1 m, mass-weighted push-out and velocity exchange, restitution 0.5.
  * **Shove (action):** range 7 m (T-Rex x95/70 = 9.5 m), push 42 m/s x (my mass / their mass), stun 0.3 s
    (Stegosaurus x2), cooldown 2.2 s.
  * **Species:** Raptor x1.12 speed, mass 0.8; Triceratops x0.92, 1.5; Pteranodon x1.0, 0.9, glides over tar and
    geysers; T-Rex x1.0, 1.2, longer shove; Stegosaurus (extra, has a model) x0.97, 1.35, longer shove stun.
    Colours by seat: red, blue, yellow, green (ring under the dino, name tag, cards, scoreboard).
  * **Hazards (Adham's obstacles, effects applied by gameplay):** tar = top speed x0.45; boost pad = top x1.45 for
    0.9 s; fallen log (Adham's bones for now) = solid, bounce 1.6 x the speed into it; bumper (Adham's stomper for
    now) = thrown away at strength x1.6 / sqrt(mass), stun 0.5 s; lava geyser = knocked out while erupting.
  * **Weapons on by default** (item boxes from `course.itemBoxes`, own button: K1 E, K2 Right Ctrl, K3 O,
    K4 Numpad 9, pad Y/LB): Egg Bomb, Tail Swipe, Roar Wave, Speed Meteor; weapon hit = 1 s spin + 1.2 s blink.
    T in the lobby turns items off for a clean race.
  * **Shared camera:** near top-down, 66 m above and 6 m behind the leader, fov 55, looks 0.08 s ahead of its
    velocity, screen up = down the road. At 720 p that is about 10 px per metre, the spec's 120 px per cell; you see
    about 35 m behind the leader.
  * **Controls:** K1 WASD + Q shove + E weapon + Left Shift drift; K2 arrows + Right Shift + Right Ctrl; K3 IJKL + U + O;
    K4 Numpad 8456 + 7 + 9; gamepads: stick/D-pad steer, A/RT go, B/LT brake, X/RB shove, Y/LB weapon, Start
    starts. Esc pause, M mute.
  * **AI:** racing line with its own lane and wobble, brakes for corners (30 m/s gentle to 17 m/s sharp), dodges
    tar, logs, geysers and bumpers, aims for boost pads, stays 2 m inside the edge, shoves only when the push would
    send a rival off the path (or one blocks it ahead) and never in the first 2.5 s, uses weapons, backs out when
    stuck, catch-up up to +15% top speed when 20 m behind the leader.
  * Tested (Playwright, Chromium): full autopilot match to 10 (8 rounds, final 11/8/7/6, races about 10 s), 55 to
    61 fps, 0 console errors; every hazard effect fires (slow, boost, wall, knock, launch, lava) and every weapon
    through the real E key; 2 keyboard players join, build and drive with their own keys. `npm run build` passes.
* Shared-file change (announced here): `src/main.js` now creates Adham's `createCourse(scene)` and `createMatch`
  (no more `track.js` / single lava strip); `course.update` runs every frame.
* For Adham (B): gameplay places hazards with your `createObstacle` into its own group and marks
  `course.cells[i].hazard = true` so item boxes skip that cell. When task 9 lands (`placeHazard`, a real
  `log` and `bumper`), change the `type` of `log` and `bumper` in `src/gameplay/picks.js` (now `bones` and
  `stomper`) or tell me the API and I switch `build.js`. Ghost preview and the hazard cursor already exist in
  `build.js` (a see-through strip and a ring with a pin): replace the visuals if you like, keep the flow.
* For Youssef (A): `pteranodon` has no `DINO_TYPES` entry yet, so it shows a winged placeholder box; add
  `dino_pteranodon.glb` and the entry. Animations used: idle, run, hit, attack (shove and weapons), win.
* Unreal kit (Thu 17): `unreal-kit/` has the conversion guide, Data Table CSVs generated from our code (cm, s,
  deg), 5 editor Python scripts (folders, .glb import with an axis check, Data Tables, Enhanced Input for 4
  keyboard slots + pads, grey-box test track), node-by-node Blueprint guides and 21 grey-box .glb exports.
  Checked here (CSV types, script syntax, 300 random courses, glb headers); not yet run inside Unreal.
* Next: play-test with real people and tune (camera height, shove force, corner speeds); real sounds; a
  Pteranodon glide visual; "OUT!" and sink animations once Youssef's clips exist.
* Blocked: none.
