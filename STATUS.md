# STATUS

One section per person. Keep each to three lines: **Done**, **Next**, **Blocked**. Update before you push.

## Setup (2026-12-17)
* Done: repo, Vite + Three.js skeleton, grey-box prototype (track loop, 8 checkpoint gates, drivable box dino,
  chase camera, 3 AI racers, 3-lap counter and position HUD, item boxes with Egg Bomb thrown by cannon-es
  physics, shadows, lava ShaderMaterial, `.glb` auto swap). `npm run build` passes; tested in Chromium at 60 fps.
* Not done yet: Tail Swipe, Roar Wave, Speed Meteor, menus, win screen, sound, skybox, particles, bloom, mini-map.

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
* Done: driving, chase camera, AI path following, laps and positions, Egg Bomb, HUD (`src/gameplay/`).
* Next: tune the driving feel, then the other 3 weapons, start menu, win screen with lap times, sound.
* Blocked: none.
