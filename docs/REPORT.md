# CSC317 Final Report: Dino Overdrive

Team: <TEAM NAME>
Members: Youssef <FULL NAME> (ID <ID>), Adham <FULL NAME> (ID <ID>), Moaz <FULL NAME> (ID <ID>)

Export this file to PDF as `CSC317_FinalReport_<TeamName>.pdf` (8 to 10 pages with screenshots).

## 1. Game title and team
**Dino Overdrive**, a 4-player lava party racer with dinosaurs. Originally a web game (Dino Racer, TypeScript), rebuilt in Unreal Engine.

## 2. Tools and frameworks
- Unreal Engine 5.9, Blueprint only (no C++), Windows, DirectX 12.
- Enhanced Input, UMG (UI), Niagara (particles), Lumen, Virtual Shadow Maps, Geometry Script, Water plugin, Media Framework.
- Content: Quixel Megascans scans, Stone Pine Forest pack, lava and VFX packs, announcer and UI sound packs (Fab), our own generated music and sound effects (numpy synthesis), AI generated UI art.
- Python scripts for importing assets and building audio.

## 3. Game overview and objective
One to four players (keyboard sets or gamepads, bots fill empty seats) race dinosaurs on a track that the players build themselves.
Every round has two phases:
1. **Build**: players take turns picking a card. A road card extends the course; a hazard card (tar pit, log, stomper, geyser, bumper, bones, boost pad) is placed on the course.
2. **Race**: everybody races the track just built. Pick up item boxes (tail swipe, meteor, egg bomb, roar), shove opponents off the screen. Round winner gets 3 points, runner-up 1.

**Objective:** be the first to reach the target score (5, 10, 15 or 20, chosen at the start). Then the podium scene shows the results.
Checkpoints every 60 m: if all remaining dinos go out at once, they respawn at the last checkpoint.
Three levels: Volcano, Jungle, Canyon, chosen or random.

## 4. Graphics techniques
### 4.1 Lighting
- Lumen dynamic global illumination and reflections: bounce light on road and dinos, lava glow lights the scene without baked lighting, so the course can change every round.
- A directional sun per level (colour, intensity and angle tuned per world: warm volcanic, neutral jungle, bright desert), sky light, height fog.
- Virtual Shadow Maps give sharp contact shadows from dinos and props at the top-down camera distance.
- Materials use PBR shading (diffuse base colour, roughness for specular response, normal maps). Lava and checkpoint beams are emissive.
- Hardware ray tracing is enabled as an option; software Lumen is the default.

### 4.2 Camera transformations
- Perspective projection with a tuned field of view; the race camera follows the leader and the heading of the track with a lag (`BP_LeaderCamera.Place`): world position, look-at rotation (view matrix) and zoom depend on how far the pack spreads.
- The build camera frames the whole course (`PlaceBuild`): computes the bounding box of the track points and picks a height from the field of view and screen aspect (projection maths).
- Screen-space tests (`ProjectWorldToScreen`) keep the leader away from the top of the screen.
- Cinematic fly-over at the start of a match: the camera moves along the racing line, then blends position and rotation into the exact start pose of the race camera.
- Camera shake and FOV punch on impacts.

### 4.3 Texture mapping and material properties
- World-space tiling materials (`M_RealGround`) so every road piece joins seamlessly whatever the course shape; per-theme texture swaps through material instances (mud for the jungle, sand rock for the canyon, volcanic ground for the volcano).
- Megascans scanned rocks and cliffs, Stone Pine Forest trees, stone gate texture on checkpoints.
- Dinosaur skin materials with colour, plate and rim parameters per player colour.
- Water plane material (jungle lake), animated lava material.

### 4.4 Shaders
- Custom material graphs (no HLSL): world-space UV projection, lava flow with emissive noise, additive FX materials, rim lighting parameter on dinos, media texture material for the concept video screen (unlit emissive).

### 4.5 Animation and physics-like effects
- Skeletal animation with Animation Blueprints and montages (run, idle, shove, hit, stun, win, knockout), retargeted with the IK Retargeter.
- Niagara particle systems: embers, fireflies, dust, geyser eruption, tar, boost, bumper pop, checkpoint burst, stun stars.
- Hand-written driving model: acceleration, drag, steering, shove impulses, knock-back, falling off the course, tar slow-down, boost pads.
- Animated hazards (stomper, geyser, bumper) and a fly-over camera animation.

## 4.6 User interface
Built in UMG with our own generated art: logo on the title screen, gold/silver/bronze/iron medals on the in-race score board and the results list, weapon icons (egg bomb, tail swipe, meteor, roar) on each HUD player card, settings line on the select screen, round box, build card hand, round results, countdown numbers and a podium scene. Audio: the provided mp3 music per screen and map (N swaps to our generated set) and announcer and effect sounds.

## 4.7 Match flow and cinematic
In round 1 the 10 second countdown (matching the announcer) is combined with a camera fly-over of the track, ending on the start pose. The countdown runs on real time so it stays in sync with the narrator even if the game lags. Music keeps playing across rounds.

## 5. Screenshots
Add 8 or more here (see `_dsl/cap/` and the editor): title screen with logo, choose-your-dino with the settings line (map, score, AI count, walls), build phase top view, race on each of the three maps, hazards and items, countdown with fly-over, podium. Show different camera angles and lighting.

## 6. How to run the game
Editor: install Unreal Engine 5.9, open `Dino_overdrive/Dino_overdrive.uproject`, open map `Content/DinoRacer/Frontend/Maps/L_Frontend`, press Play.
Standalone build: run `PACKAGE.bat` (or Platforms > Windows > Package Project) with the editor closed. It needs Visual Studio 2022 (17.14 or later) with the C++ game development workload, MSVC v14.5 build tools and the Windows 11 SDK, because the engine builds a tiny game executable even for a Blueprint project. The packaged game then runs without the engine.
Controls: K1 WASD + Q shove + E item, K2 arrows + RShift + RCtrl, K3 IJKL + U + O, K4 numpad; gamepad stick, triggers, A shove, X item. Title: Esc exit, C concept video (1 mesh concept, 2 original concept). Select screen: M map, R score, T AIs, G walls. Esc or Backspace in a match returns to the menu.

## 7. Division of work
| Member | Contribution |
|---|---|
| Youssef | Dinosaurs: meshes, skeletons, skin materials, animation Blueprints and montages, IK retargeting; front end (title, join, select, podium) |
| Adham | Track builder, world themes, sky, fog, post process, hazard models, Niagara effects, checkpoint gate, graphics |
| Moaz | Gameplay: round manager state machine, driving, shoving, items and weapons, build phase, bots, cameras, checkpoints, HUD, audio, final environments, integration |

Contribution sheet (fill in and sign): Youssef <__>%, Adham <__>%, Moaz <__>%.

## 8. Limits and honest notes
The Fab content packs (Megascans, Stone Pine Forest, lava and VFX, sound packs) are not in the source zip because of their licence and size; they are listed in `docs/SOURCE-README.md`.
The unused art in `media/art prompt` is kept for reference (icons, textures, characters) but not all of it is in the game.
Gamepads were not tested on real hardware. Some dino meshes are rough (stegosaurus plates). The unfinished 3D concept is shown as videos from the title screen (C).
