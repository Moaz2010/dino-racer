# STATUS

One section per person. Keep each to three lines: **Done**, **Next**, **Blocked**. Update before you push.

## Setup (2026-12-17)
* Done: repo, Vite + Three.js skeleton, grey-box prototype (track loop, 8 checkpoint gates, drivable box dino,
  chase camera, 3 AI racers, 3-lap counter and position HUD, item boxes with Egg Bomb thrown by cannon-es
  physics, shadows, lava ShaderMaterial, `.glb` auto swap). `npm run build` passes; tested in Chromium at 60 fps.
* Gameplay since then: see C below. Not done yet: real models, skybox, particles, bloom, mini-map, real sounds.

## A: Youssef (dinos and animation)
* Done: placeholder boxes in `src/dinos/dino.js` with the 4 file names wired up.
* Next: first dino (`dino_trex.glb`, faces -Z, 5 clips), then the egg and item box models.
* Blocked: none.

## B: Adham (world and graphics)
* Done: round-based course builder. 9 road pieces in 3 zones (`src/world/pieces.js`) that snap together into one
  point-to-point course (`course.js`), with a checkpoint gate at the end of every piece and a checkered finish.
  8 obstacles (`obstacles.js`): rolling boulder, swinging log, stomper foot, steam geyser, tar pit, boost pad
  (custom shader), bone wall, lava strips. Jump ramp with a canyon gap. Preview page: `/world-preview.html`.
* Next: skybox, lava glow and bloom, particles, textures with normal maps on the road.
* Blocked (needs Moaz, C): the game switches from "3 laps" to rounds (team to agree). Gameplay side: piece-pick
  screen each round, use `createCourse(scene, picks)` and `course.rebuild(picks)` instead of `createTrack`,
  give points per `course.checkpoints` passed (first to 5000 wins), apply `course.hazardsAt(pos)` effects
  (knock, wall, slow, lava, launch, boost) and `course.heightAt(i)` for ramps and the jump gap. The course is
  open (`course.closed = false`), so `% n` index wrapping in ai.js and laps.js must become a clamp.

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
