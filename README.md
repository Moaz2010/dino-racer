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

## Unreal Engine version: Dino Overdrive (course submission)

The same game rebuilt in **Unreal Engine 5.9, Blueprint only** (no C++), in `unreal/Dino_overdrive/`.
The web version below is the original prototype.

### What you need
- Windows 10/11 with a DirectX 12 GPU, about 16 GB RAM.
- Unreal Engine **5.9** (Epic Games Launcher).
- Git and **Git LFS** (the `.uasset` and `.umap` files are stored with LFS).
- To make a standalone game: Visual Studio 2022 (17.14 or later) with *Game development with C++*, *MSVC v14.5 build tools* and *Windows 11 SDK*.

### Run it in the editor (step by step)
1. Install Git LFS once: `git lfs install`.
2. Clone: `git clone https://github.com/Moaz2010/dino-racer.git`, then inside the folder run `git lfs pull`.
   (If you skip this, assets are empty pointer files and the editor will report corrupt packages.)
3. Open `unreal/Dino_overdrive/Dino_overdrive.uproject` with Unreal Engine 5.9. If it asks to rebuild modules, say yes (the project has no code, so it is quick).
4. In the Content Browser open `DinoRacer/Frontend/Maps/L_Frontend`.
5. Press **Play** (Selected Viewport).
6. On the title screen press **Q** (keyboard 1) or **A** (gamepad) to join. Pick a dino with left/right and confirm. Press start when everybody is ready.

### Menu and game controls
| Where | Keys |
|---|---|
| Title | Q or A start, **Esc** exit game, **C** concept videos (1 mesh concept, 2 original concept, Esc back) |
| Choose your dino | **M** map (Volcano, Jungle, Canyon, Random), **R** score to win (5/10/15/20), **T** number of AI racers, **G** walls on/off, **N** music set (provided or generated) |
| Keyboard 1 | WASD move, Q shove, E item |
| Keyboard 2 | arrows, RShift shove, RCtrl item |
| Keyboard 3 | IJKL, U shove, O item |
| Keyboard 4 | numpad 8456, 7 shove, 9 item |
| Gamepad | stick steer, triggers accelerate and brake, A shove, X item |
| In a match | **Esc** or **Backspace** back to the main menu, F8 autopilot demo (4 bots) |

How a match works: each round has a **build** phase (pick road and hazard cards) and a **race** phase (item boxes, shoves, checkpoints).
Round winner +3, runner-up +1, first to the target score wins, then the podium. Round 1 starts with a camera fly-over and a 10 to 1 countdown.

### The Fab content is not in the repo
Big third-party packs are not stored in git (licence and size). Without them the **menus, HUD, gameplay, bots and podium work**, but the three race maps show missing scenery (trees, rocks, lava, water meshes and some materials). To see the maps exactly as presented:
- ask the team for the full project copy (about 6 GB), or
- download these from Fab into the project `Content/` folder: Quixel Megascans (rocks, ground), Stone Pine Forest, lava and VFX packs, WaterPlane content, Paragon announcer sounds, Interface and Item Sounds, music packs. The full list is in `docs/SOURCE-README.md`.

### Make a standalone game (no engine needed to play it)
1. Close the Unreal editor and install the Visual Studio parts listed above.
2. Run `unreal/Dino_overdrive/PACKAGE.bat` (edit the `ENGINE` path at the top if UE 5.9 is installed elsewhere), or in the editor use *Platforms > Windows > Package Project*.
3. The game is written to the `Build/Windows` folder next to the project. Run the `.exe` inside.
4. Details and known problems (compiler, SDK, plugins): `docs/BUILD.md`.

### Where to look (for the code review)
- Blueprints: `unreal/Dino_overdrive/Content/DinoRacer/` (`Gameplay/BP_RoundManager` is the match state machine, `Gameplay/BP_LeaderCamera` the cameras, `Gameplay/BP_DinoPawn` driving and shoving, `Frontend/` the menus and podium, `Dinos/` meshes and animation, `World/` track builder).
- Readable text versions of the Blueprint logic: `docs/blueprint-text/` (for example `rm_core.src`, `camera2.dsl`, `frontdir.dsl`).
- Documents: `docs/REPORT.md`, `docs/PROJECT-GUIDE.md`, `docs/SPEECH.md`, `docs/BUILD.md`, work logs in `docs/unreal-log/`.

### Troubleshooting
- *Editor says packages are corrupt or assets are tiny*: run `git lfs pull`.
- *Race map has grey or missing scenery*: the Fab packs are missing, see above.
- *Concept video is black*: close and reopen the editor once so the Windows Media plugin loads, then press C on the title screen.
- *Play starts on a race map*: Play starts the open level, so open `L_Frontend` first.

---

## Web version (original prototype)

### Run the web version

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
