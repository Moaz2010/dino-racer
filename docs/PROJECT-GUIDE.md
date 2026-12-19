# Dino Racer: project guide (for the discussion)

Unreal Engine 5.9, Blueprint only, 3 people. Originally a web game (this repo, TypeScript), ported to Unreal.
Deadline: 20 Dec 2026.

## 1. The game in one minute
A party racer for 1 to 4 players (keyboard sets or gamepads, bots fill empty seats) with dinosaurs.
Each round has two phases:
1. **Build**: every player in turn picks a card. A road card extends the course, a hazard card (tar, log, stomper,
   geyser, bumper, bones, boost pad) is placed on the course. The course is different every round.
2. **Race**: everybody races the course just built. Pick up item boxes (tail swipe, meteor, egg bomb, roar), shove
   other dinos. If you fall off the screen you are out. Round winner +3 points, runner-up +1.
First to the target score (5, 10, 15 or 20, chosen in the lobby) wins the match, then the podium scene.
There are **no laps**: the match ends on score.
Checkpoints every 60 m: if every dino still racing goes out at once, they all respawn at the last checkpoint.
**Three levels**: Volcano, Jungle, Canyon (`Gameplay/Maps/L_Race_*`).

Controls: keyboard sets K1 WASD + Q shove + E item, K2 arrows + RShift + RCtrl, K3 IJKL + U + O, K4 numpad;
gamepads (Enhanced Input, `IMC_Gamepad`): stick steer, triggers accelerate/brake, A shove, X item, Start.
Lobby keys: T weapons, G walls, B world, R winning score.

## 2. Who did what
| Person | Part | Main assets / folders |
|---|---|---|
| **A, Youssef** | Dinosaurs and animation, front end | `Dinos/` (5 dinos: raptor, triceratops, pteranodon, T-Rex, stegosaurus; skeletons, skin materials, armor, animation Blueprints, anim montages, IK retargeting), `Frontend/` (title screen, join and character select with turntables, countdown, podium scene, match setup/result save games) |
| **B, Adham** | Track, world, graphics | `World/` (track builder: road pieces, rails, kerbs, chevrons, arches, item pads; 4 themes with sky, fog, backdrop and post-process; checkpoint gate prop; hazard models and animation; Niagara FX; materials) |
| **C, Moaz** | Gameplay, weapons, integration | `Gameplay/` (round manager and the whole match state machine, pawn driving and shoving, items and weapons, build phase and AI builders, cameras, checkpoints and group respawn, scoring, HUD and menus, input mapping, audio, the three race levels), shared data (`Data/`, `Interfaces/`, `Input/`), merging everyone's work |

Everyone also wrote their report in `docs/unreal-log/A.md`, `B.md`, `C.md` (decisions, tests, screenshots).
Third-party content: scanned raptor "Raptor Photogrammetry test" by Nick G. Gizelis (CC-BY 4.0, used for the
raptor); the other dinos are credited downloads re-rigged on our skeletons (credits in `docs/unreal-log/A.md`).
Fab packs used for Moaz's local look test (Megascans, lava, VFX) are **not** in the repo or in the build.

## 3. How it is built (architecture)
- **Blueprint only.** The Blueprints were authored through the editor's MCP tools by an AI assistant per person, from
  a shared rule set (`docs/agents/unreal-rules.md`): each person owns a folder, shared code is additive and logged.
- **Round manager (`BP_RoundManager`)** is the game mode and a state machine: Lobby, Build, Countdown, Race, Scores,
  Final. It owns the players, scoring, camera, checkpoints, items and the build turns.
- **Interfaces decouple the parts**: the track builder implements `BPI_Track` (draw hand, add piece, place hazard,
  racing line, spawn points, theme); the dinos are driven through `BPC_DinoVisual`. That is why three people could
  work separately and merge.
- **Data driven**: `DT_Rules` (speeds, camera, scoring), `DT_Handling`, `DT_Species`, `DT_Pieces`, `DT_Hazards`,
  `DT_World`. Balance changes need no Blueprint edits.
- **Save games as the contract between menu and race**: `SG_MatchSetup` (who plays, species, winning score, map) is
  written by the front end and read by the round manager; `SG_MatchResult` goes the other way to the podium.
- **AI bots** race with a racing-line follower, pick cards, walk the hazard cursor and use items.
- **Menu to match flow**: `L_Frontend` (title, join, select) -> `L_Race_*` (match) -> `L_Podium` (results, rematch).

## 4. Graphics technology used (be honest about each)
| Technology | Where and why |
|---|---|
| **Lumen** global illumination and reflections (project setting: dynamic GI = Lumen, reflections = Lumen) | Real-time bounce light on the road, lava glow and sky in all levels, no baked lighting needed (tracks change every round) |
| **Virtual Shadow Maps** | Sharp shadows from the dinos and props at the top-down distance |
| **Nanite** | The engine's virtualized geometry. In the shipped game the track pieces are small instanced meshes with Nanite **off** (B found Nanite plus the additive FX materials fell back to the default material, so it is disabled per mesh on purpose). Nanite is used for the very dense photoscan/Megascans meshes in the local look test (100k to 340k triangles each) which are not in the repo |
| **Niagara** | 10 particle systems: ambient embers, fireflies, dust and spores per theme, geyser warning and eruption, tar, boost, bumper pop, checkpoint burst, and dino effects (dust, stun stars, win sparkle, knockout pop) |
| **Skeletal animation + Animation Blueprints + IK Retargeter** | Each dino has a skeleton, an Anim Blueprint and montages (run, idle, shove, hit, attack variants, stunned, sink, win, knockout). Animations were retargeted between dino skeletons with IK Rig and IK Retargeter assets |
| **Geometry Script** (procedural modelling) | A built the smooth HD dino meshes and the mech armor procedurally and bound it to bones |
| **Procedural and world-space materials** | Road, rail, lava and kerb materials tile by world position so every piece joins seamlessly and any course shape works; parameters per theme through material instances; dino skin with stripes, player-colour rim light and glow |
| **Post process per theme** | Colour grading, bloom, vignette, fixed exposure for each world; height fog and sky dome per theme |
| **Hardware ray tracing and DirectX 12** | Enabled in the project (`r.RayTracing`, DX12 RHI); the game also runs with software Lumen |
| **UMG** | HUD (round box, score board, player cards with place badges, build banner, card hand, lobby, results) |
| **Enhanced Input** | One action set mapped for four keyboard layouts and gamepads (`IMC_Gamepad`) |
| **Water plugin** | Enabled in the project and tried on the jungle floor, **not** used in the final levels (a plain floor mesh with the water material looked flat; a real water body needs a spline per level, out of time) |

## 5. Likely questions
- *Why Blueprint only?* Faster for a three-person course project, readable by everybody, merges through assets.
- *How did you avoid merge conflicts?* One owner per folder, a shared base that is only extended, a log file each.
- *What is procedural?* The course (rebuilt every round), the dino HD meshes and armor, the materials.
- *What was hardest?* Keeping the camera readable while the course grows and four dinos spread out; making
  bots build and race believably; the Blueprint loop limit in the track builder's look-ahead (fixed by lowering it).
- *What is not finished?* Real gamepad testing (no pad was available), true hand-painted textures and weapon
  models (the art prompt pack is in `docs/agents/art-prompts-2026-12-19.md`), a water body in the levels.

## 6. Run it
- **Editor**: open `unreal/Dino_overdrive/Dino_overdrive.uproject` (UE 5.9), open `Frontend/Maps/L_Frontend`, Play.
  Or open any `Gameplay/Maps/L_Race_*` and press Enter (lobby) or F8 (autopilot demo with 4 bots).
- **Packaged build**: see `docs/BUILD.md`.

## Final additions (19 Dec)
- Front-end settings on the Choose Your Dino screen: M map (Volcano, Jungle, Canyon, Random), R score target, T number of AI racers (0 to 3; one human always gets at least one AI).
- Press C on the title screen for the concept video (`L_Concept`): the early mesh concept we did not finish, shown for the presentation.
- Audio: our own music (menu, race, win) and effects (explosion, bump, whoosh, roar, boost, splash, hit) were synthesised with numpy (`_dsl/audio_final.py`); pickups and UI use the Interface and Item sounds pack; the male announcer calls the countdown and results.
- Environments: three levels with real scans (Megascans), WaterPlane lake water, Stone Pine Forest trees and cliffs, world-space road materials and stone checkpoint gates.
