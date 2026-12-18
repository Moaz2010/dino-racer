# STATUS

One section per person. Keep each to three lines: **Done**, **Next**, **Blocked**. Update before you push.

## Setup (2026-12-17)
* Done: repo, Vite + Three.js skeleton, grey-box prototype (track loop, 8 checkpoint gates, drivable box dino,
  chase camera, 3 AI racers, 3-lap counter and position HUD, item boxes with Egg Bomb thrown by cannon-es
  physics, shadows, lava ShaderMaterial, `.glb` auto swap). `npm run build` passes; tested in Chromium at 60 fps.
* Gameplay since then: see C below. Not done yet: real models, skybox, particles, bloom, mini-map, real sounds.

## Game feel and visuals pass (Fri 18, Claude for Moaz, after his play-test)
Moaz played the live build and found it bad: specks for dinos, noisy lava, a black hole on the track, a skewed
build camera, 10 s rounds, debug panels on screen, no feedback. What changed, by folder (please pull before you work):
* **For Adham (B), `src/world/`:** `lava.js` fragment shader rewritten (Voronoi basalt crust that drifts, glowing
  cracks that widen in slowly moving hot spots, `uGlow` uniform; the API is unchanged). `course.js`: new flagstone
  texture (`getStoneTexture` is now exported, the build ghost uses it), the path is a group of a top surface and rock
  walls that glow orange where they meet the lava, START and FINISH gates, the lava floor is 320 m wider than the
  course (the build camera never sees its edge), `reset()` tries up to 30 random tracks so long start tracks fit.
  `lighting.js`: volcano dusk (dark haze + fog, violet sky / lava-orange hemisphere, warm sun, cool rim light).
  `obstacles.js`: the tar pit was a pure black disc that read as a hole: now a glossy purple-black pool with a brown
  rim and swelling bubbles; the geyser vent glows hot (blooms) and gets a pulsing warning ring before it erupts.
* **For Youssef (A), `src/dinos/`:** only `dinoTuning.displayScale` 1.2 -> 1.7 (collision radius unchanged).
  Gameplay now calls `createDino(type, { color })` (your ring), `setAnimation('shove' | 'stunned' | 'sink')`,
  `bump()`, `setGhost()` and `playAttack(item)`. Gameplay adds a player-colour outline (an inverted hull of your
  skinned meshes, made in `match.js`), so P1 is red even on the blue Raptor; tell me if it fights your materials.
* **Shared:** `src/core/renderer.js` renders through a post chain (half-res bloom, then one output pass with
  vignette, a red danger glow on the screen edges, flashes and speed lines; `?nopost` turns it off) and lowers its
  own resolution, then drops bloom, if a laptop cannot hold about 55 fps. `debug.js`: the fps box and the Tuning
  panel only show with `?debug` in the URL. `index.html` loads Lilita One + Nunito. `main.js`: start track is
  8 straight + 16 random pieces (about 45 cells).
* **Gameplay (C):** race camera tilted about 60 degrees and 2.5x closer (`camera.js`), leans back towards a
  stretched pack, looks up the road during the countdown; build view = whole course for 1.8 s, then the end of the
  course; ghost piece = see-through real stones in the builder's colour with glowing edges and chevrons, drops into
  place with a flash; hazard placement shows the real obstacle at the cursor plus a label. Particles (`effects.js`:
  dust, sparks, lava splash, OUT burst, confetti, shockwave rings, embers), camera shake and FOV punch, slow motion
  on the winning finish, a 1.7 s end-of-round beat, synthesized sounds for every event (`sound.js`, Web Audio, no
  files), new HUD and 3D lobby (`hud.js`, `hud.css`), knockout banners, edge warning on name tags.
* **Rule and number changes (play-test, all noted in code):** top speed 43 -> 30 m/s (accel and brake x0.7),
  AI corner speeds 25/13; off-screen grace 0.15 -> 0.4 s and 6% past the edge; weapon hit spin 1.0 -> 0.7 s and
  speed x0.5 (was x0.3); no weapons in the first 3.5 s. Measured rounds: about 20 to 35 s (was about 10 s).

## Finishing pass for the Sunday demo (Fri 18 night, Claude for Moaz) - LIVE CHECKPOINT
A fresh agent can continue from here. Plan, in order (tick as done):
1. [x] Committed the paused feel-pass edits (6b66fa5). Merged Adham's branch `claude/relaxed-archimedes-0oj5pi`
   (0a9c3b1): lava.js and lighting.js keep main's play-test look, course.js keeps main's glowing walls and now uses
   B's normal-mapped PBR path material (`getPathMaterial`). Youssef's PR #1 was already merged. No open PRs.
2. [x] Gameplay uses B's real hazards: `build.js` places with `course.placeHazard`, preview with `createHazard`;
   `picks.js` types are `log` / `bumper`; AI avoids them by geometry (no more probing `hits`, which squashed bumpers).
3. [x] Themes (world/themes.js, world/props.js, lighting.setTheme, course.setTheme, fx.setTheme): volcano, jungle,
   canyon, tar swamp; G in the lobby cycles rotate / fixed world; ?world=jungle in the URL; ROUND n: WORLD banner.
4. [x] User camera (camera.js createOrbitCamera, match.js ruleCam/syncView): C or a pad's Back toggles the shared
   leader camera and P1's orbit chase camera (mouse drag orbits, wheel zooms, pad right stick orbits). Knockouts
   use a hidden rule camera. Mouse also: click build cards, wheel zooms the build map. Gradient sky dome per world.
5. [x] Pacing and AI (round 2 of fixes): a fall whose respawn spot scrolled off screen now comes back at the
   bottom of the screen (still in, in the danger zone) instead of OUT; weapons from 6 s with AI use staggered; meteor
   1.5 s; early race camera room 40 m -> 18 m over 6 s; off-screen grace 1.5 s before 12 s, 0.6 s after; semi-fixed
   physics step (1/60). Measured on the production build (autopilot, 5 rounds): races 15 to 42 s, first knockout at
   10 s or later, 30 falls, 55 fps average (37 min). Earlier notes for this item:
   [~] Pacing and AI: AI dodges with lanes near the edge (bumper/log gaps), skips boost pads before corners, no AI
   shoves before 6 s (one shove at 2.5 s used to wipe three dinos), respawn falls back to the fall point when the
   6 m-back spot is off screen. Measured: races 17 to 21 s, falls down from 50+ to 6 per 4 rounds. Still: some AI
   drop off screen at 5 to 10 s without falling (catch-up or camera room): next.
5b. [x] Performance (Iris Xe laptop): MSAA 4x -> 2x, shadow map 2048 -> 1024, cheaper floor shader noise, pixel
   ratio cap 1.25, adaptive quality ladder (MSAA off, 80% res, bloom off, half-rate shadows). NOTE: other sessions'
   Playwright captures were running on the same GPU, so fps numbers tonight are pessimistic.
6. [x] Music (music.js, live Web Audio sequencer, a song per world, modes menu/build/race/final). Mocked Gamepad
   API test `node tools/gamepad-test.cjs` (BASE=... for another server): 8/8 pass (2 pads join, D-pad picks a dino,
   Start, RT drives, Back = chase cam, right stick orbits). Lobby: World button (G), camera chip, footprint favicon,
   new OG card.
7. [~] Deployed to https://dino-racer-xi.vercel.app (Fri 18 ~04:30). game.iqraxis.com: DNS already points to Vercel,
   but the domain is attached to another Vercel project, `amber-rush`; moving it (`vercel domains add
   game.iqraxis.com dino-racer --force`) was blocked by the auto-mode safety check, so Moaz must OK it (one command,
   no DNS change). Submission pack (docs/submission/) and an independent design review are being produced by two
   helper agents; stills in docs/submission/img, before/after in docs/finishing-pass/.
   Review fixes deployed (f3bab01): build view far plane (first frames showed only fog), no double fall after a
   respawn (a physics substep drove the sunk dino on), banners fit the screen, no red edge glow in the chase view,
   winner framing, 1.5 s off-screen grace until 15 s. Re-test: races 33 to 37 s, no double falls, 0 errors.
8. [x] Independent design review (Opus designer, live build): all race screens, lobby, countdown, settled build view
   scored 4 on every axis; the two under-4 items (blank first build frames, banner clip) are fixed above; scoreboard
   delight 3 and final-screen polish 3 were improved (framing) but not re-scored.
9. [x] Submission pack in docs/submission/: CSC317_FinalReport_DinoRacer.pdf (9 pages), team contribution sheet
   (draft 40/30/30, to be signed), demo-video-plan.md, record_gameplay.cjs; a 146 s gameplay WebM is local only
   (gitignored, 24 MB). README rewritten.
Open for Moaz / the team: OK the game.iqraxis.com move from Vercel project amber-rush; fill the two missing student
IDs; confirm the contribution split; teammates should push at least one commit under their own GitHub accounts (git
history shows only Moaz2010 and Claude as authors); record the final demo video with sound (plan in docs/submission).

## Demo fixes from Moaz's play (Sat 19, Claude for Moaz) - LIVE CHECKPOINT
Moaz's list after playing the live build. A fresh agent continues from here (tick as done):
1. [x] "Some cards can't be put": the track spiralled into a pocket, then no road piece fitted and hands came
   with 1 card (reproduced: 282 of 2400 simulated turns had no road piece). Fix (world/course.js): drawHand only
   offers pieces that keep the track open (flood fill of free cells + 2 pieces of lookahead, `isOpenAfter`), the
   start track uses the same rule, the hand is always 3 playable cards (extra hazards fill it). After: 0 empty
   hands in 2400 turns, worst drawHand 25 ms. Hazard cursor (gameplay/build.js): starts on a free cell, arrows
   skip forbidden cells, mouse aims it (point at the course, click drops), a refused drop says why ("start zone
   stays clear", "a hazard is already here", "not on the finish line") with a buzz and a shake. Tool:
   `tools/build-test.cjs` (P1 plays build turns with real keys and clicks, checks every hand).
2. [x] Arrows pointed backwards: the chevron shaders used (v - |u|) so the tips pointed up the track. Fixed in
   the build ghost (build.js), boost pad (world/hazards.js) and the old obstacles.js pad. New: a WRONG WAY warning
   for players driving back up the course. Start gate, start line and the dino ring notches checked: correct.
3. [x] Walls On/Off lobby option (R or click): guard rails along both edges (world/course.js buildRails: a low
   wall, a kerb-striped top in the theme colours, posts with glowing caps, end walls), dinos bounce off them
   (gameplay/racer.js bounceOffWalls, exact closest point from course.closestOnCentre), sparks and a thud.
   Off = open edges over the lava (as before). URL: ?walls=1.
4. [x] One world per match: lobby world picker (Volcano, Jungle, Canyon, Tar Swamp, Random); Random rolls once at
   the match start; no per-round rotation. URL: ?world=jungle or ?world=random.
5. [x] Finish and polish: lobby options card, ROUND n title card (world and walls rule), soft fade between
   phases, final screen with the champion on a basalt pedestal in a golden light 30 m past the finish (others
   hidden, card on the left), floor big enough for the whole-course overview, ?test exposes window.__game without
   debug panels (a backspace byte had replaced  in the regex). Review fixes: build ghost kept below the bloom
   threshold (was a white blob on bright floors), build camera settles on the last 8 cells, hazard label clamped
   on screen, banners fade in, weapon chip no longer re-pops 10 times a second, opaque scores card, no "still
   racing" on the final card, ghost opacity 0.4 -> 0.65 (dino.js tuning), "Geyser" card name in every world.
   Tested in Playwright: every world with walls on and off (walls on: 0 lava falls; off: 4 to 7), Random keeps one
   world, phone 390 lobby/build/race, 36 hands checked (all 3 playable cards), every piece type played by P1,
   mouse drops and refused clicks; 47 to 57 fps (GPU shared). Deployed (dino-racer-xi.vercel.app, index-BAKXHqdP).
   docs/submission/img and the report PDF regenerated (13-final.png, 14-boostpad.png added).
   Independent Opus designer re-score on the live build: every key screen 4 or more except Scores delight (3)
   and phone lobby (3); both then fixed (ember "X reaches 10!" pill, "still in the race", tighter phone
   seats, softer danger glow x0.6) and redeployed (index-B0dHuliL), not re-scored by the reviewer.
   Open (minor): confetti reads as dots, Roar Wave ring size, volcano rock tops bloom white in the build view.

### Course requirements map (for the report and the demo)
| Requirement | Where |
|---|---|
| Real-time 3D, 30 to 60 fps | Three.js WebGL, adaptive quality ladder in src/core/renderer.js; about 55 fps avg on an Iris Xe laptop |
| User-controlled camera | C (or pad Back): orbit chase camera on P1, mouse drag / wheel / right stick (camera.js createOrbitCamera) |
| Light with diffuse/specular | hemisphere + sun (PCF shadows) + rim light (world/lighting.js), MeshStandardMaterial everywhere |
| Two textured objects / distinct materials | normal + roughness mapped stone path (stoneTextures.js), Voronoi floor shader, emissive walls, glossy tar, props |
| 3 input types + animation | keyboard (4 slots), mouse (orbit, zoom, card clicks, buttons), gamepad (any number); skeletal dinos, geysers, particles |
| Clear objective | win rounds (+3/+1), first to 10 points |

### Skill proposal for the A/B gate (not installed)
From github.com/gamedev-skills/awesome-gamedev-agent-skills: **web-game-playtest** (real-input browser play-tests with
screenshots and error capture) is the one worth a permanent place; tonight's `tools/playtest.cjs` +
`tools/gamepad-test.cjs` are a home-made version and found every real bug (start wipe-outs, the boost-pad loop, the
bumper no-lane trap, instant knockouts). Proposal: run it through `iqraxis-workflow:ab-tester` on a web-game scenario
before adopting. Practices applied tonight from these sources: measure first, CPU vs GPU bound (perf numbers above),
semi-fixed physics timestep, pooled particles (already), no per-frame allocations in the AI, named actions per
device (controls.js already maps keys to actions), stick dead zones, playtest loop with logged metrics.
Tools: `node tools/playtest.cjs <out> <seconds> [query]` with `npm run dev` running (screenshots + round log + fps).

## Unreal port (Fri 18, Claude in the Unreal editor on Moaz's laptop) - LIVE CHECKPOINT
Project: `unreal/Dino_overdrive/` (UE 5.9, Blueprint only, Git LFS). Full note: `docs/handoff/2026-12-18-unreal-setup-moaz.md`.
1. [x] Kit steps 1 to 8: folders, real art + grey boxes imported (+90 yaw fix, all face +X), 6 structs, 6 Data Tables
   (regenerated from today's web code, stale constants fixed), 40 input actions + 6 mapping contexts, L_TestTrack
   (22 cells, lava floor, spawns, item boxes, 5 hazards), local multiplayer settings. Kit scripts patched to match.
2. [x] Separate projects + contracts: owner folders `Gameplay/` (C), `Dinos/` (A), `World/` (B); shared base
   `Data/`, `Input/`, `Interfaces/` (BPI_DinoVisual, BPI_Track, BPI_Hazard, S_HazardHit). All structs use double
   floats now. Rules: `docs/agents/unreal-rules.md`; guides `docs/agents/unreal-*.md`.
3. [x] C (Moaz): whole part done and tested in PIE (Fri 18): stubs, BP_DinoPawn, camera, rounds, shove, 4 weapons,
   hazard effects, 4 local players + AI, UI, effects, synth sounds, autopilot match. Report: `docs/unreal-log/C.md`.
4. [ ] A (Youssef): copy the project, `Dinos/BPC_DinoVisual` (BPI_DinoVisual) + animation Blueprints + showroom.
5. [ ] B (Adham): copy the project, `World/BP_TrackBuilder` (BPI_Track) + hazards (BPI_Hazard) + lava, themes, L_Race.
Blocked: none. Ask Moaz for new struct fields or Data Table rows (shared base lives once).

## A: Youssef (dinos and animation)
* Done: tasks 1 to 10 of my guide. `DINO_TYPES` has the species table (stats, twist, file) for Raptor,
  Triceratops, Pteranodon, T-Rex (+ Stegosaurus, still in gameplay's list). 5 rigged `.glb` dinos with all 9 clips
  (idle, run, shove, attack, hit, stunned, sink, knockout, win) + `attack_egg/swipe/roar/meteor` + Pteranodon
  `glide`; accent material takes the player colour. `createDino(type, { color, name })` adds ring, name tag,
  `playAttack`, `setGhost`, `bump`, `setGlide` and an "OUT!" pop; old calls work unchanged (tested: 5 autopilot
  rounds, 0 errors). Egg, meteor, item box models. Checked from the 66 m race camera (`preview.html?view=top`).
* Unreal (Sat 19): A: BPC_DinoVisual ready. `Dinos/BPC_DinoVisual` (BPI_DinoVisual), 5 animation Blueprints,
  M_Dino (vertex colours, accent, ghost, flash), 5 effects, item models coloured, podium `Dinos/Props/BP_DinoStand`,
  showroom `Dinos/Maps/L_DinoShowroom` that runs everything by itself. Report: `docs/unreal-log/A.md`.
* Next: Moaz switches gameplay to the new calls (list in `src/dinos/README.md`); style pass with Adham's colours.
* Blocked: none (waiting on Moaz only to see the new states in a real match).

## B: Adham (world and graphics)
* Unreal (Sat 19): B: BP_TrackBuilder + hazards ready. `World/BP_TrackBuilder` (all of BPI_Track), 5 hazards
  (BPI_Hazard, real animated models), rails, lips, chevrons, arches, item pads, theme props, lava with molten rivers,
  `World/BP_WorldLook` (lights, sky, fog, backdrop, post for 4 themes), 10 Niagara systems, `World/Props/
  BP_CheckpointGate`, `World/Maps/L_Race`, tester bench `World/Maps/L_WorldTest`. 311 m course at 60 fps (GPU 6 ms).
  Report: `docs/unreal-log/B.md`. Next: C spawns BP_CheckpointGate (contract in B.md). Blocked: none.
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
  * **Shared camera:** since Fri 18: 37 m up, 20 m behind, tilted, fov 45, aimed 6 m behind the leader (up to 13 m
    more when the pack stretches); about 27 m of road behind the leader on screen. Off screen (6% past the bottom or
    a side edge) for 0.4 s = out; the bottom edge glows red and name tags pulse before that.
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
* Unreal (Fri 18): done, everything in `Content/DinoRacer/Gameplay`, test map `Gameplay/Maps/L_GameplayTest`;
  report and decisions to confirm in `docs/unreal-log/C.md`. Next: merge with A and B (swap the two stub classes).
* Blocked: none.
