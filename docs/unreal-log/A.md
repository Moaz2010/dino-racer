# A Youssef: Unreal log (dinos and animation)

Own project: `C:/Users/DELL/Documents/Unreal Projects/Dino_overdrive`. Test bench: `Dinos/Maps/L_DinoShowroom`.

## Report (latest on top)
(in progress)

## Plan
- [x] 1. `Dinos/Maps/L_DinoShowroom` + `Dinos/Stubs/BP_DinoTestPawn` (Root > Visual > DinoMesh tagged DinoMesh, + BPC_DinoVisual) + `Dinos/Stubs/BP_ShowroomDirector` (runs a 20-step program on all 5 dinos by itself; keys too). (tested: PIE, 0 runtime errors, `[A] showroom step:` lines in the log, captures)
- [x] 2. `Dinos/Anim/ABP_<species>` x5 + `Dinos/Anim/BPI_DinoAnim`: state machine Idle, Run (play rate from speed), Glide, Stunned, Spin, Sink, Out, Win (aliases, web cross-fade times); `DefaultSlot` for one-shots; root ModifyBone for lean, drift yaw, boost pitch, bump squash. 35 montages `Dinos/Anim/<species>/AM_<species>_<action>`. (tested: compile 0 errors 0 warnings on all 5; PIE)
- [x] 3. `Dinos/BPC_DinoVisual` implements BPI_DinoVisual (SetupDino, SetMotion, PlayAction, SetStatus, SetGhost, Bump). (tested: all 5 species in the showroom, every action and status driven from Python in PIE; compile 0/0)
- [x] 4. Looks: `Dinos/Materials/M_Dino` (vertex colour x Color, player accent, dithered ghost 0.65 + player-colour pulse, hit flash on hit / Spin / knockout). FX in `Dinos/FX/`: `NS_DinoDust` (grounded, faster than 900 cm/s), `NS_DinoStunStars` (Stunned, Spin), `NS_DinoBubbles` (Sinking), `NS_DinoWinSparkle` (win), `NS_DinoKnockoutPop` (one-shot on knockout). CPU sprites, 10 to 28 per second each, spawned once per dino and switched on by state. (tested: every system compiles with 0 errors 0 warnings; PIE captures `img/A-fx-*.png`, `img/A-ghost.png`)
- [x] 5. Weapon and item models checked from 37 m: they were plain grey (same vertex colour problem). `Meshes/Items` now use `Dinos/Materials/MI_Item_Box` (yellow, light glow), `MI_Item_Egg` (speckled cream, faint glow), `MI_Item_Meteor` (dark rock, orange faces, faint glow). (tested: race-camera capture `img/A-items-37m.png`; box and meteor read well, egg reads but is small at native size)
- [ ] 6. Pteranodon glide (clip exists, used), win pose, `Dinos/Props/BP_DinoStand`
- [ ] 7. Showroom cycles everything by itself; race-camera captures; final report

## Decisions to confirm
- **Dino colours were lost in Unreal**: the web models use vertex colours and the Interchange materials ignored them (all dinos were grey). New master `Dinos/Materials/M_Dino` (BaseColor = VertexColor x Color); the meshes in `Meshes/Dinos` now use `MI_Dino_Body` and `MI_Dino_Accent_<species>`. No mesh was moved or renamed.
- **Display scale 1.7** (web `dinoTuning.displayScale`): `SetupDino` sets the DinoMesh relative scale to `DisplayScale` (1.7, a config variable on BPC_DinoVisual). Without it the dinos are about 30 px long from the 37 m camera. Moaz: please do not scale the DinoMesh in BP_DinoPawn as well (or set DisplayScale to 1 there).
- Per-species assets (mesh, anim class, montages, run speed) are Map defaults on BPC_DinoVisual, not a Data Table: user structs cannot hold class references. Gameplay numbers still come only from `Data/` (Mass from DT_Species, seat colours from DT_Rules in the test pawn).
- Run play rate = clamp(Speed / RunSpeed, 0.6, 1.8), RunSpeed from the web `DINO_TYPES.runSpeed` (raptor 1800, triceratops 1600, pteranodon 1700, trex 1800, stegosaurus 1700 cm/s), x1.15 while boosting. Idle below 100 cm/s.
- `PlayAction('win')` and `PlayAction('knockout')` latch a looping win / held knockout pose until `SetStatus('Normal')` (like the web animator's priorities). Sinking / Out ignore shove, attack and hit. A hit still playing is not cut by a shove or attack.

## Requests for A/B/C
- B / C: the egg projectile is about 1 m tall at scale 1 and is small from 37 m; scale 1.5 to 2 on the projectile actor would read better (your call, I did not change the mesh).
- C (Moaz): BP_DinoPawn needs a Scene `Visual` > Skeletal Mesh tagged `DinoMesh` (as in `Dinos/Stubs/BP_DinoTestPawn`), and the BPC_DinoVisual component; call `SetMotion` every frame. Leave the DinoMesh scale at 1 (see display scale above).

## Notes
- Editor scripts used to build assets are kept in the project's `Saved/AScripts/` (local).
- PIE in the editor runs throttled when the editor window is in the background, so fps from these runs is not meaningful.
