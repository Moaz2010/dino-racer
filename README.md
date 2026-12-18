# Dino Racer

An original 3D party racing game with dinosaurs, made with Three.js for our CSC317 Computer Graphics course.
Each round the players **build the course together** (a hand of road pieces and a hazard each), then **race** it on
one shared screen. Fall off the road and you sink; drop off the screen and you are out for the round.
Winner **+3**, runner-up **+1**, **first to 10** wins. 1 to 4 local players on keyboards and gamepads; the AI fills
empty seats. Four species (Raptor, Triceratops, Pteranodon, T-Rex, plus a Stegosaurus), a shove for everyone and
four weapons (Egg Bomb, Tail Swipe, Roar Wave, Speed Meteor).

**Play it:** https://dino-racer-xi.vercel.app (game.iqraxis.com once its DNS record is added).

**Team:** Youssef Maged (A, dinos and animation), Adham Ahmed Atia (B, world and graphics), Moaz Hassan
El-Garawany (C, gameplay and integration). Each person has a guide in `docs/agents/`.

## Run it

You need Node.js 20 or newer.

```bash
npm install      # first time only
npm run dev      # open the link it prints (http://localhost:5173)
npm run build    # production build into dist/
npm run preview  # serve the production build
```

URL options: `?world=jungle` (pick the world), `?walls=1` (guard rails on), `?debug` (fps meter and Tuning panel), `?nopost` (no
post-processing).

## Controls

In the lobby each player presses their shove key (or a pad's A) to join and left / right to pick a dino; Enter
(or a pad's Start, or the Start race button) starts the match.

| Device | Drive | Shove (join) | Weapon | Drift |
|---|---|---|---|---|
| Keyboard 1 | W A S D | Q | E | Left Shift |
| Keyboard 2 | Arrow keys | Right Shift | Right Ctrl | |
| Keyboard 3 | I J K L | U | O | |
| Keyboard 4 | Numpad 8 4 5 6 | Numpad 7 | Numpad 9 | |
| Gamepad | Stick or D-pad, A / RT go, B / LT brake | X / RB (A joins) | Y / LB | |

* **C** (or a pad's Back): switch between the shared leader camera and your orbit chase camera.
* **Mouse:** drag to orbit the chase camera, wheel to zoom; in the build phase click a card to play it and use the
  wheel to zoom the map. **Gamepad right stick** orbits the chase camera.
* **G** (lobby): the world for the whole match: Volcano, Jungle, Canyon, Tar Swamp or Random (rolled once).
  **R** (lobby): walls on/off (guard rails you bounce off, or open edges over the lava). **T** (lobby): weapons on/off.
  The mouse works too: click the options, click a build card, point at the course and click to drop a hazard.
* **Esc** (or P) pause, **M** mute.

## The four worlds

| World | Floor (same shader, other uniforms) | Look |
|---|---|---|
| Volcano | lava with glowing cracks | basalt road, dusk light, cinder cones |
| Jungle | fast river | mossy stones, trees, lily pads |
| Canyon | sinking quicksand | red sandstone, hoodoos, cacti |
| Tar Swamp | bubbling tar | rotten boardwalk, dead trees, glowing mushrooms |

## Course requirements (details in the report)

The full report is `docs/submission/CSC317_FinalReport_DinoRacer.pdf` (source: `docs/submission/build_report.py`).

| Requirement | Where |
|---|---|
| Real-time 3D, 30 to 60 fps | Three.js scene; targets 60 fps with an adaptive quality ladder (`src/core/renderer.js`); about 55 fps average on an Iris Xe laptop in a play-test |
| User-controlled camera | Orbit chase camera, `createOrbitCamera` in `src/gameplay/camera.js` (C, mouse, wheel, right stick) |
| Light with diffuse / specular | Hemisphere + shadowed sun + rim light (`src/world/lighting.js`), `MeshStandardMaterial` |
| Textures and materials | Procedural normal and roughness mapped stone (`src/world/stoneTextures.js`), emissive walls, per-world tints (`src/world/themes.js`) |
| Custom shaders | Floor (`src/world/lava.js`), boost pad (`hazards.js`), build ghost (`src/gameplay/build.js`), particles (`effects.js`), post chain (`src/core/renderer.js`), sky dome, outlines (`match.js`) |
| 3 input types + animation | Keyboard, mouse, gamepad; skeletal dino clips, animated hazards, particles |
| Clear objective | +3 / +1 per round, first to 10 |

Submission pack: `docs/submission/` (report, team contribution sheet, demo video plan, gameplay capture).

## Folders (who owns what)

| Folder | Owner | What |
|---|---|---|
| `src/dinos/` | **A (Youssef)**: dinos and animation | racer visuals, weapon models, animations |
| `src/world/` | **B (Adham)**: world and graphics | grid course, hazards, lights, shadows, shaders, textures, themes, props |
| `src/gameplay/` | **C (Moaz)**: gameplay | match and rounds, build phase, driving, cameras, AI, weapons, HUD, menus, sound and music |
| `src/core/` | shared | renderer, game loop, keyboard input, `.glb` loader, tuning panel |
| `src/main.js` | shared | wires the parts together; keep it short |
| `public/assets/models/` | A and B | `.glb` files |
| `public/assets/textures/` | B (and A) | textures, normal maps, `fx_*.png` sprites |

## How to add a .glb model

1. Follow the asset rules below and export from Blender as **glTF Binary (.glb)**.
2. Check it in the glTF Viewer (gltf-viewer.donmccurdy.com): size, facing, animations.
3. Save it in `public/assets/models/` with the exact name, for example `dino_trex.glb`.
4. `npm run dev` picks it up and reloads; the grey box is replaced. No code change needed for the 4 dinos
   (names in `src/dinos/dino.js`: `dino_trex`, `dino_raptor`, `dino_triceratops`, `dino_stegosaurus`).
5. For a new kind of object, use `loadModelInto(group, 'my_file.glb', { placeholder })` from `src/core/assets.js`.
6. Add a line to `CREDITS.md` if you did not make it yourself.

Big model? Compress it: `npx @gltf-transform/cli optimize in.glb out.glb` (ask first if you are on limited data).

## Asset rules

* Format `.glb`, **1 unit = 1 metre**, **Y up**, the dino **faces -Z**, origin at the feet.
* Low-poly stylised: dinos about 3k to 8k triangles, track pieces about 20k total.
* One material per object (PBR: base colour, roughness, normal map), textures 1024 px.
* Animation names exactly: `idle`, `run`, `hit`, `attack`, `win`.
* File names: `dino_trex.glb`, `track_volcano.glb`, `weapon_egg.glb`, `fx_*.png`.
* Free licences only (CC0 best, CC-BY needs a credit). Every borrowed file gets a line in `CREDITS.md`.
* Original game: no characters, art, sounds or names copied from existing games.

## Deploy

`npm run build`, then deploy the `dist/` folder (Vercel: framework preset "Vite"). Live at https://dino-racer-xi.vercel.app.
