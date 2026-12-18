# Dino Racer: Team Contribution Sheet

CSC317 Computer Graphics, final project. Presented Sunday 20 December 2026.

**DRAFT: the percentages below are a draft, to be confirmed and signed by all three members.**

Each of us owned one folder of the code and wrote the matching part of the report. Commit messages start with the owner's letter (A, B or C); STATUS.md has each person's done, next and blocked notes.

## Moaz Hassan El-Garawany (ID: ________): C, gameplay and integration (draft 40%)

| Responsibility | Details |
|---|---|
| Match flow and rules | Lobby, build, countdown, race, scoreboard and winner screen; round rules, +3 / +1 scoring, first to 10 |
| Build phase | Hands of three cards, ghost piece, hazard cursor, AI card choices, mouse card picks and build zoom |
| Racing | Arcade handling (forward and sideways velocity, grip, drift, boosts), shove, falls and respawns, semi-fixed 1/60 s physics step |
| AI | Racing line, corner braking, hazard dodging, shoves and weapon use, catch-up |
| Weapons | Item boxes and the four weapons; Egg Bomb physics with cannon-es |
| Cameras | Shared leader camera, user-controlled orbit chase camera (mouse, wheel, right stick, C), hidden rule camera for knockouts, build camera |
| HUD, sound, input | HUD and menus, synthesised sound effects and music (Web Audio), 4 keyboard slots and gamepads |
| Integration and finishing pass | Shared renderer and post chain (bloom, vignette, danger glow, speed lines), adaptive quality ladder, four worlds, instanced props, sky dome, merging all three parts, Playwright play-tests, deploy, report and submission pack |
| Files and folders owned | `src/gameplay/`, shared `src/core/`, `src/main.js`, `tools/`, `docs/submission/` |

## Youssef Maged (ID: ________): A, dinosaurs and animation (draft 30%)

| Responsibility | Details |
|---|---|
| Dinosaur models | Five species (Raptor, Triceratops, Pteranodon, T-Rex, Stegosaurus) as rigged `.glb` files, made by our own model generator |
| Model generator | `src/dinos/modelgen/`: shapes, skeletons (rig), all animation clips, export with GLTFExporter, a checker script |
| Animation | Clips idle, run, shove, attack (plus egg, swipe, roar and meteor variants), hit, stunned, sink, knockout, win, Pteranodon glide; the animation state machine with priorities and cross-fades (`animator.js`) |
| Dino API for gameplay | `createDino(type, { color, name })`: player ring, name tag, ghost look, bump, attack, glide and "OUT!" pop |
| Weapon and item models | Egg, meteor and item box `.glb` models |
| Tools | Model preview page (`src/dinos/preview.html`) and animator tests |
| Files and folders owned | `src/dinos/`, the dino, weapon and item box `.glb` files in `public/assets/models/` |

## Adham Ahmed Atia (ID: 320240123): B, world and graphics (draft 30%)

| Responsibility | Details |
|---|---|
| Grid course | 12 m grid, the road pieces and the placement rule, on-track and progress queries, start and finish, item box spots |
| Hazards | Tar pit, boost pad, log, bumper and geyser with their effects and animations; build ghost and hazard cursor |
| Shaders | The lava ShaderMaterial (noise, cracks, glow, HDR), the boost pad chevron shader |
| Textures and materials | Procedural PBR stone textures: colour, normal and roughness maps made in code (`stoneTextures.js`) |
| Lighting and effects | Light rig with sun shadows, bloom and GPU embers (`postfx.js`, `embers.js`), world preview page with sliders |
| Unreal Engine export | Track cells as `.glb`, textures as `.png`, world data as `.json`, the lava material in HLSL, port plan and editor scripts |
| Report | Report part B (world and graphics) with screenshots and a 10 s clip |
| Files and folders owned | `src/world/`, `world-preview.html`, `unreal/`, track and texture files in `public/assets/`, `docs/report/` |

## Summary

| Member | Student ID | Area | Contribution (draft) |
|---|---|---|---|
| Moaz Hassan El-Garawany | ID: ________ | C: gameplay and integration | 40% |
| Youssef Maged | ID: ________ | A: dinosaurs and animation | 30% |
| Adham Ahmed Atia | ID: 320240123 | B: world and graphics | 30% |
| Total | | | 100% |

## Confirmation

By signing, each member confirms the responsibilities and percentages above.

| Member | Signature | Date |
|---|---|---|
| Moaz Hassan El-Garawany | | |
| Youssef Maged | | |
| Adham Ahmed Atia | | |
