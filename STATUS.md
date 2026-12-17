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
* Done: grey-box track (`src/world/track.js`), sun + shadows (`lighting.js`), sample lava shader (`lava.js`).
* Next: track shape (jungle, volcano pass, canyon jump), skybox, lava texture and glow, particles.
* Blocked: none.

## C: Moaz (gameplay)
* Done: driving, chase camera, AI path following, laps and positions, Egg Bomb, HUD (`src/gameplay/`).
* Next: tune the driving feel, then the other 3 weapons, start menu, win screen with lap times, sound.
* Blocked: none.
