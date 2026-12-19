# A Youssef: Unreal log (dinos and animation)

Own project: `C:/Users/DELL/Documents/Unreal Projects/Dino_overdrive`. Test bench: `Dinos/Maps/L_DinoShowroom`.

## Report (latest on top)

### 2026-12-19: mech armor on the realistic dinos (Youssef asked: "make armors for the dinos")
* Each `Dinos/Meshes/Real/SK_<species>_Real` now has a third material slot `armor` (`MI_DinoArmor`, the worn
  gunmetal material from the HD dinos): back pack with two thrusters and glowing nozzles, shoulder plates, helmet
  with visor lines, thigh plates, tail plate. Every piece is bound rigidly to its bone, so it moves with all the
  animations. About 250 to 420 extra triangles per dino.
* Pieces are seated on the real skin (height and tilt measured from the body), not floating boxes.
  Stegosaurus: side pods instead of the back pack (its plates fill the back). Triceratops: no helmet (the frill is
  its armor). Pteranodon: back pack only (its chest and legs run into the wings).
* Glow strips light up in the player colour (the armor material reads GhostColor, which BPC_DinoVisual sets on
  every slot), so no Blueprint change.
* Script `Saved/AScripts/real_armor.py` (re-runnable: it removes the old armor first, refuses an empty mesh and never
  saves a failed write). One failed write during development emptied SK_raptor_Real in memory; restored from git.
* Tested in PIE on the L_Frontend turntables: armor follows idle and roar, glow takes the seat colour
  (img/A-real-armor-frontend.png, A-real-armor-trex.png, A-real-armor-raptor.png, A-real-armor-triceratops.png).
* Known, older: SK_triceratops_Real and SK_stegosaurus_Real name their body slot `Body`, not `accent`, so their skin
  does not take the seat tint (the armor glow does). Raptor textures set to 2048 and never streamed.

### 2026-12-19: new realistic raptor (scanned raptor model from Youssef)
* `SK_raptor_Real` is now the "Raptor Photogrammetry test" by Nick G. Gizelis (CC-BY 4.0, a scan of an unbranded
  plastic raptor miniature), replacing the reshaped T-Rex. The Reaper Raptor and the Indoraptor files were not used:
  the Reaper Raptor FBX froze the editor on import twice, and the Indoraptor files are ripped game assets.
* Built straight from the OBJ by script (no importer): the curled tail is straightened, the striding legs are
  brought under the hips, joints placed by hand on our raptor skeleton, skin weights by distance along the surface
  (so the touching arms and thighs do not tear). Raptor animations re-tracked; checked run, idle, attacks, win and
  knockout with no stretched skin (img/A-real-raptor.png).
* Texture: `Dinos/Meshes/Imported/raptor/Textures/RAPTOR_DIFFUSE_4k`, `RAPTOR_NORMAL_4k` on `MI_DinoTex_raptor_Body`.
  The scan has white unscanned spots, so `M_DinoTextured` got an off-by-default `WhiteFix` option (on for the raptor
  only) that paints bright colourless spots with skin colour. Other dinos are unchanged.
* Fix in `BPC_DinoVisual.ApplyMaterials`: switching species on the same mesh (front end turntables) kept the old
  species' material, so a raptor could show the T-Rex or Triceratops skin. Each slot is now reset first.
* Tested in PIE on the L_Frontend turntables: raptor shows its own skin with the seat colour, roar plays
  (img/A-real-raptor-frontend.png).

### 2026-12-19: realistic stegosaurus (all 5 dinos are realistic now)
* There is no usable stegosaurus model, so `SK_stegosaurus_Real` is the realistic Triceratops body reshaped:
  the frill is removed (its rim tucked into the neck), the three horns are flattened into small bony bumps,
  the hips and hind legs are raised into the high arched back, the head is smaller and lower, and the tail is
  longer. This is one smooth warp of the whole mesh, so the skin cannot tear.
* The back plates are our own (from our stegosaurus model), seated on the new back line, 1.7x bigger, with a
  new natural plate material `MI_DinoSkin_Plates_stegosaurus`. Body material `MI_DinoTex_stegosaurus_Body`
  (seat colour tint like the other Real dinos).
* Own skeleton `SKEL_stegosaurus_Real`, stegosaurus animations copied and re-tracked
  (`Dinos/Anim/stegosaurus_real/`). BPC_DinoVisual now uses Real meshes for all 5 species.
* Tested in PIE on turntables: idle, roar and win play, seat colours show (img/A-real-stegosaurus.png).
* Licence: derived from the D.art Triceratops, so it is CC-BY-NC like it (non-commercial only, CREDITS.md).
  No tail spikes yet (our cartoon model has none either).

### 2026-12-19: realistic pteranodon and raptor
* Pteranodon: the downloaded rigged pteranodon (dinomaster, CC-BY 4.0) was sculpted mid-flight. Its own skin
  weights were used to swing the legs down under the body (feet flat); the spread wings already match our rest
  pose. Scaled to our wingspan, our joints placed inside it from its own bones, own skeleton
  `SKEL_pteranodon_Real`, animations copied and re-tracked like the T-Rex (`Dinos/Anim/pteranodon_real/`).
  Standing, it rests on its folded wings like a real pterosaur (img/A-real-pteranodon.png).
* Raptor: there is no usable raptor model, so `SK_raptor_Real` is the realistic T-Rex body reshaped into a
  dromaeosaur: legs 1.5x longer, slimmer body (0.8), longer raised neck, head 0.55 to 0.65 of the T-Rex head,
  longer tail. Every T-Rex bone is moved, turned and stretched onto designed raptor joints, stretching only
  between joints so nothing tears. Own skeleton, raptor animations re-tracked (img/A-real-raptor.png).
* BPC_DinoVisual now uses Real meshes for 4 of 5 species (trex, triceratops, pteranodon, raptor).
  Stegosaurus stayed HD armored at that point (done in the entry above).
* Credits added to CREDITS.md. Tested in PIE: idle and roar play on both.

### 2026-12-19 night: REPORT (overnight tasks 1 to 5 all done)
* 1 Readability from the race camera: done ("Far" pass in the dino materials, details below).
* 2 Per-species display size: done (`BPC_DinoVisual.DisplayScales`, trex 2.04 to raptor 1.4, collision untouched).
* 3 Front end: done, `Frontend/Maps/L_Frontend` (title, join, select with turntables, countdown, writes
  SG_MatchSetup, opens the race). Tested in PIE with keyboard sets K1-K4; pads tested through the director only.
* 4 Results scene: done, `Frontend/Maps/L_Podium` + `Frontend/SG_MatchResult` (fields in "Requests for A/B/C").
* 5 Style kit: done, `Frontend/UI/` (BFL_DinoStyle, WBP_Panel, WBP_Prompt), request for C below.
* Open: a real gamepad test (no pad here), and C has to write SG_MatchResult and open L_Podium after the match.
* Incident: the editor restarted once during task 4 before two new assets were saved; I checked everything on
  disk, rebuilt the lost podium director and the "?Select" change, and retested. Nothing delivered was lost.

### 2026-12-19 night, task 4: results / podium scene (`Frontend/Maps/L_Podium`)
* Open `Frontend/Maps/L_Podium` and press Play. It reads `SG_MatchResult` (slot `MatchResult`, user 0). Top 3
  stand on BP_DinoStand (1st in the middle) in their player colours, facing the camera; the winner plays the win
  animation (loops). Big "P# WINS!" in the winner colour, a standings list (place, player, dino, points) top
  left, buttons REMATCH / CHANGE DINOS / QUIT at the bottom.
* Controls are the front-end ones (same controller): left / right moves the choice, Confirm selects.
  Rematch = OpenLevel the RaceMap from SG_MatchSetup (same setup, still Valid). Change dinos = opens L_Frontend
  with `?Select`: straight to character select with the same players and their last picks (tested).
  Quit = QuitGame.
* Without a valid MatchResult it shows a demo order, so the map can be opened on its own.
* Assets: `SG_MatchResult`, `BP_PodiumDirector` (child of BP_FrontDirector), `UI/WBP_Podium`.
  Image: img/A-podium.png.

### 2026-12-19 night, task 5: style kit (`Frontend/UI/`)
* Font: Roboto (engine font `/Engine/EngineFonts/Roboto`), Bold for titles and labels, Regular for hints.
* `BFL_DinoStyle` (function library, usable from any Blueprint or widget):
  `PlayerColor(Index)` seat colours from DT_Rules (red, blue, amber, green);
  `Token(Name)` colours: Bg, Panel, PanelHi, Text, TextDim, Accent (lava orange), Good, Bad, Ink;
  `Font(Size, Bold)` Roboto SlateFontInfo; `SpeciesLabel(Species)` display name ("T-REX", "RAPTOR", ...).
* `WBP_Panel`: rounded panel (Border, 14 px radius) with a named slot `Content`, `Color` to tint it.
* `WBP_Prompt`: button prompt icon. Keyboard = light keycap with the key letter (`Label`), pad = round face
  button in the Xbox colours (`Pad` true, `PadButton` A, B, X or Y). All exposed on spawn.
* Rounded brushes: Border background, draw as Rounded Box, fixed radius 12 to 20, optional 3 px outline in the
  player colour (as on the select cards). Used by WBP_Frontend and WBP_Podium.

### 2026-12-19 night, task 3: front end (`Frontend/Maps/L_Frontend`)
* Open `Frontend/Maps/L_Frontend` and press Play. Flow: title, then press-to-join character select for 4 seats
  with a 3D turntable per seat (dino spins in its player colour, roars on lock-in), then a 3 s countdown once every
  joined player is locked. Then it writes `SG_MatchSetup` (slot `MatchSetup`, user 0) and opens `RaceMap`.
* Keys are the race keys. Confirm (join, lock) = shove/confirm key: K1 Q, K2 R-Shift, K3 U, K4 Num 7, pad A or X.
  Back = item key: K1 E, K2 R-Ctrl, K3 O, K4 Num 9, pad Y, LB or B. Pick = left/right of each move set (A/D,
  arrows, J/L, Num 4/6, stick or d-pad). Enter/Space or pad Start = start from the title; Escape = back to title.
* Back goes one step: locked, then unlocked, then seat freed; with no seat taken it returns to the title.
* SaveGame fields as specified: Species (4 names), Human (joined seats), Device (K1..K4 / Pad1..Pad3, empty name
  for bot seats), WinScore 10, Walls false, RaceMap L_GameplayTest, Valid true. Bot seats get a random species.
  WinScore, Walls, RaceMap are instance-editable on the FrontDirector actor in the map.
* Assets: `GM_Frontend` (no pawn), `BP_FrontController` (same mapping contexts as BP_CouchController: player 0
  owns the 4 keyboard sets, players 1-3 are Pad1-3; pad B read as a raw key since it is not in the race mapping),
  `BP_FrontDirector` (all state), `BP_FrontTurntable`, `UI/WBP_Frontend`. Split screen forced off in the map.
* Tested in PIE with injected keys: title, 4 keyboard players join, pick, lock, countdown, MatchSetup.sav written
  with the right values, L_GameplayTest opened. Every Back path checked. Pads checked through the director
  (Pad1-3 assigned to players 1-3, join/pick/lock/back); no physical pad here, so a real pad test is still open.
  Images: img/A-frontend-title.png, A-frontend-select.png, A-frontend-countdown.png.
* Note: the select turntables use their own stone discs; BP_DinoStand (3-step podium) is used for the results scene.

### 2026-12-19 night, tasks 1 and 2: dino readability from the race camera, per-species size
* Readability (C's request too): M_DinoSkin, M_DinoArmor and M_DinoTextured get a "Far" pass. Past `FarStart`
  (15 m from the camera, full at 40 m) the base colour is brightened (`FarBoost` 2.2) and saturated
  (`FarSaturation` 1.5), and a fresnel rim in the player colour fades in (`FarRim` 2, uses GhostColor which
  BPC already sets). Up close (showroom, podium) nothing changes. Tested from 37 m up at the race camera angle:
  species and the 4 player colours read clearly (img/A-readability-race-cam.png).
* Size: new `BPC_DinoVisual.DisplayScales` (Name to Float), used by SetupDino, falls back to DisplayScale 1.7.
  Values: trex 2.04, triceratops 1.9, stegosaurus 1.85, pteranodon 1.5, raptor 1.4 (all within +-20% of 1.7).
  Visual only: the mesh component scale; the pawn collision is not touched. Checked in PIE on 5 test pawns.

### 2026-12-19: realistic T-Rex and triceratops from Youssef's downloaded models
* Youssef downloaded Sketchfab models. Licence check: used **Tyrant King T-Rex** (mschanz, CC-BY 4.0) and
  **Triceratops** (D.art, CC-BY-NC 4.0, non-commercial only: fine for the school demo, replace before any sale).
  Credited in CREDITS.md. Not used: the stego (texture names and a "credit to" note point to a ripped game asset),
  the Indoraptor / film T-Rex / spino / gorgosaurus (film IP), and the rigged pteranodon (see below). No raptor model.
* New `Dinos/Meshes/Real/SK_trex_Real`, `SK_triceratops_Real`, each on its own skeleton (`SKEL_<sp>_Real`, same
  bone names as ours): the realistic body is scaled to our dino, our joints are moved inside it (quadruped legs
  found by splitting front and hind feet), and skin weights come from our skinned body reshaped onto those joints.
* Animations: copies of ABP, montages and sequences in `Dinos/Anim/trex_real/` and `triceratops_real/` (suffix
  `_Real`), made with the IK Retargeter batch, then every track rewritten exactly: rotations from our animation,
  bone lengths from the new mesh, hip motion scaled by hip height. The engine IK retarget alone mangled the legs.
* `Dinos/Materials/M_DinoTextured` (+ `MI_DinoTex_<sp>_Body/Eye`): the authors' textures (colour, normal, gloss)
  with the same FX contract as M_Dino (Flash, Ghost, GhostColor, Color). The body slot is named `accent` so
  BPC_DinoVisual tints it lightly with the player colour (`TintAmount` 0.22).
* BPC_DinoVisual: Meshes, AnimClasses and Montages for trex and triceratops now point to the Real assets; the
  other three species keep their HD armored meshes. Rebuild scripts are local (Saved/AScripts).
* Pteranodon not converted: that model is sculpted mid-flight (wings locked flat, legs trailing) so our standing
  run and attack animations cannot drive it without a new rig and new clips. It stays HD armored.
* Tested in PIE with BP_DinoTestPawn: idle, roar and attack montages play cleanly on both (img/A-real-trex-roar.png,
  A-real-triceratops-attack.png). Lineup map re-saved with both (img/A-real-lineup.png). Unused imported parts
  deleted; source files stay local in Dino_overdrive/SourceArt (not in git).

### 2026-12-19: dinos on the track, sized to the track (`Dinos/Maps/L_DinoTrackLineup`)
* New level in my folder, a copy of L_TestTrack (the shared L_TestTrack itself is not changed or delivered) with the 5
  armored dinos (SkeletalMeshActors, HD mesh + ABP, idle) side by side on the start line, sized to the 12 m road while
  keeping the species order: T-Rex 6.3 m long, triceratops 5.7 m, stegosaurus 5.5 m, raptor 3.9 m, pteranodon 1.9 m
  tall (wings folded). Feet on the road, `DinoViewStart` player start in front looking back. Open it and press Play.
* Tried real-world sizes first (T-Rex 11.5 m, raptor 5 m): the row did not fit the road; Youssef asked to fit them to
  the track. The game itself still uses BPC_DinoVisual.DisplayScale (1.7 for every species); per-species sizes in the
  race would need Moaz (camera and collision), not changed.

### 2026-12-19: armored "overdrive" dinos (from Youssef's reference picture)
* Each `Dinos/Meshes/SK_<species>_HD` now carries procedural mech armor, built with Geometry Script and bound rigidly
  to its bone so it moves with the animation: back pack with two thrusters and glowing nozzles plus a glow strip
  (spine), shoulder plates (chest), helmet plate with visor lines (head), thigh plates, tail plate. Stegosaurus gets
  two side pods instead of the back pack (its plates fill the spine). About 400 extra triangles per dino.
* `Dinos/Materials/M_DinoArmor` (+ `MI_DinoArmor`, new third slot `armor`): worn gunmetal with metallic sheen and
  rust/bronze wear; glow strips are lit in the player colour (it reads `GhostColor`, which BPC_DinoVisual already
  sets to the player colour on every slot, so no Blueprint change). Ghost and hit flash work like M_Dino.
* M_DinoSkin: dark bands across the back (`StripeAmount`, `StripeScale`).
* Decision: armor positions are computed from each dino's bone regions, so new species get armor automatically.
* Tested: all 5 build, slots correct (img/A-armor-raptor.png, A-armor-trex.png, A-armor-stegosaurus.png).
  Not yet seen moving in PIE.
* Crash note: the editor crashed once (assertion in a Map property) when my script edited BPC_DinoVisual right after
  deleting and recreating the meshes it references; the raptor entry was left empty. Fixed the entry; the script now
  writes into the existing meshes and never deletes them.

### 2026-12-19: realistic dinos (Youssef asked: "as real as possible")
* **Smooth high-detail meshes** `Dinos/Meshes/SK_<species>_HD` (made with Geometry Script from the imported dinos, which
  stay untouched): the web models are triangle soups (every triangle separate, hence the facets); the copies are
  welded, smooth-shaded (normals split only above 50 degrees, so horns, teeth, claws and plates stay crisp) and PN
  tessellated x2 (curved surfaces, 9 900 to 18 900 triangles), bone weights transferred from the originals, same
  skeleton, so the animation Blueprints and montages work unchanged.
* **Skin material** `Dinos/Materials/M_DinoSkin` (same parameters as M_Dino, so BPC_DinoVisual, ghost and flash work):
  procedural 3D scales (bump + darker grooves + glossier scale tops) and mottled patches computed on the bind pose
  (they do not slide when the dino moves), lighter belly and darker back, Subsurface Profile shading, natural colour
  toning (`Natural`, per-species `EarthTint`) that keeps a hint of each species colour. Accent parts keep the player
  colour (less toned). MIs: `MI_DinoSkin_Body_<species>`, `MI_DinoSkin_Accent_<species>`.
* `BPC_DinoVisual.Meshes` now points at the HD meshes. To go back to the low-poly look, set the map back to
  `Meshes/Dinos/dino_<species>` (they still use M_Dino).
* Tested: all 5 build and render (img/A-hd-raptor.png, A-hd-trex.png, A-hd-stegosaurus.png, before:
  img/A-hd-before-raptor.png); skinning checked in animation poses with the HD mesh as preview (img/A-hd-trex-win-pose.png):
  no tearing. M_DinoSkin compiles with no errors. Not yet seen in PIE (L_TestTrack is open in the editor).
* Limits: the shapes are still the web game's simple primitives (body segments, box plates); only new sculpted
  models would make them anatomically real. Toned colours are a bit harder to tell apart from the 37 m camera;
  the player colour on the accent parts is unchanged.
* Performance: about 15 000 triangles per dino (4 in a race: about 60 000), one material with a small HLSL node.

### 2026-12-19: A part done (final report)
**Done and tested**
* `Dinos/BPC_DinoVisual` implements `BPI_DinoVisual` (SetupDino, SetMotion, PlayAction, SetStatus, SetGhost, Bump);
  compiles with 0 errors 0 warnings. Moaz ran it in a full autopilot match in `L_GameplayTest` (5 rounds, 0 errors).
* 5 animation Blueprints `Dinos/Anim/ABP_<species>` (Idle, Run with play rate from speed, Glide, Stunned, Spin, Sink,
  Out, Win; one-shots on `DefaultSlot`; lean, drift yaw, boost pitch and bump squash on the root bone), 35 montages.
* Look: `Dinos/Materials/M_Dino` (vertex colours, player accent colour, dithered ghost with pulse, hit flash).
  Dinos, weapons and item box were grey in Unreal; all now use it (img/A-showroom-row.png, img/A-items-37m.png).
* Effects `Dinos/FX/`: dust, stun stars, bubbles, win sparkle, knockout pop (img/A-fx-*.png, img/A-ghost.png).
* Pteranodon glide uses its glide clip (img/A-glide.png). Win pose on the new podium `Dinos/Props/BP_DinoStand`
  (gold, silver, bronze steps from engine shapes, `Spot1..3` scene points, its own `PodiumCamera`)
  (img/A-podium-win.png).
* Showroom `Dinos/Maps/L_DinoShowroom`: 5 dinos, `BP_ShowroomDirector` runs a 20-step program by itself (idle, run,
  turns, drift, boost, every action, hit, stun, spin, ghost, bump, sinking, out + knockout, glide, podium win), then
  rotates species and seat colours and switches close / 37 m race camera every loop. Race camera check:
  img/A-racecam-37m.png (display scale 1.7 needed to read from 37 m).
* Performance: per dino 4 Niagara systems spawned once (inactive until their state) + 1 one-shot pop; CPU sprites,
  10 to 28 particles per second each; no tick work beyond one interface message to the ABP per frame.

**Not done or only partly tested**
* The director's podium step (step 18, key U) compiles but has not run in PIE yet: `L_TestTrack` was open in the
  editor at the end and I did not switch levels. The same moves (3 dinos onto Spot1..3, then win) were tested by
  hand in PIE (img/A-podium-win.png).
* Knockout pop, Out pose, spin, bump and hit flash were run in PIE with no errors, but no capture was saved for them.

**Decisions** (details below): vertex-colour master material on my meshes; display scale 1.7 in SetupDino;
per-species assets as Map defaults on the component; win and knockout latch until Normal; item MIs with light glow.

**Requests**: see "Requests for A/B/C" (egg projectile scale for B / C).

**How to see it**: open `Dinos/Maps/L_DinoShowroom`, Play. It runs by itself. Keys: 1-5 species, arrows run / turn,
D drift, V boost, Q shove, E/R/T/Y attacks, H hit, K knockout, W win, U podium, S stun, P spin, L sinking, O out,
F glide, N normal, G ghost, B bump, M auto on/off, C camera.

## Plan
- [x] 1. `Dinos/Maps/L_DinoShowroom` + `Dinos/Stubs/BP_DinoTestPawn` (Root > Visual > DinoMesh tagged DinoMesh, + BPC_DinoVisual) + `Dinos/Stubs/BP_ShowroomDirector` (runs a 20-step program on all 5 dinos by itself; keys too). (tested: PIE, 0 runtime errors, `[A] showroom step:` lines in the log, captures)
- [x] 2. `Dinos/Anim/ABP_<species>` x5 + `Dinos/Anim/BPI_DinoAnim`: state machine Idle, Run (play rate from speed), Glide, Stunned, Spin, Sink, Out, Win (aliases, web cross-fade times); `DefaultSlot` for one-shots; root ModifyBone for lean, drift yaw, boost pitch, bump squash. 35 montages `Dinos/Anim/<species>/AM_<species>_<action>`. (tested: compile 0 errors 0 warnings on all 5; PIE)
- [x] 3. `Dinos/BPC_DinoVisual` implements BPI_DinoVisual (SetupDino, SetMotion, PlayAction, SetStatus, SetGhost, Bump). (tested: all 5 species in the showroom, every action and status driven from Python in PIE; compile 0/0)
- [x] 4. Looks: `Dinos/Materials/M_Dino` (vertex colour x Color, player accent, dithered ghost 0.65 + player-colour pulse, hit flash on hit / Spin / knockout). FX in `Dinos/FX/`: `NS_DinoDust` (grounded, faster than 900 cm/s), `NS_DinoStunStars` (Stunned, Spin), `NS_DinoBubbles` (Sinking), `NS_DinoWinSparkle` (win), `NS_DinoKnockoutPop` (one-shot on knockout). CPU sprites, 10 to 28 per second each, spawned once per dino and switched on by state. (tested: every system compiles with 0 errors 0 warnings; PIE captures `img/A-fx-*.png`, `img/A-ghost.png`)
- [x] 5. Weapon and item models checked from 37 m: they were plain grey (same vertex colour problem). `Meshes/Items` now use `Dinos/Materials/MI_Item_Box` (yellow, light glow), `MI_Item_Egg` (speckled cream, faint glow), `MI_Item_Meteor` (dark rock, orange faces, faint glow). (tested: race-camera capture `img/A-items-37m.png`; box and meteor read well, egg reads but is small at native size)
- [x] 6. Pteranodon glide (clip used in the Glide state), win pose, `Dinos/Props/BP_DinoStand` with Spot1..3 and PodiumCamera. (tested: PIE captures `img/A-glide.png`, `img/A-podium-win.png`)
- [x] 7. Showroom cycles everything by itself (podium added as step 18, key U; director finds the stand itself); race-camera captures; final report. (tested: earlier 20-step PIE run with 0 runtime errors; podium step compiled, not yet run, see report)

## Decisions to confirm
- **Dino colours were lost in Unreal**: the web models use vertex colours and the Interchange materials ignored them (all dinos were grey). New master `Dinos/Materials/M_Dino` (BaseColor = VertexColor x Color); the meshes in `Meshes/Dinos` now use `MI_Dino_Body` and `MI_Dino_Accent_<species>`. No mesh was moved or renamed.
- **Display scale 1.7** (web `dinoTuning.displayScale`): `SetupDino` sets the DinoMesh relative scale to `DisplayScale` (1.7, a config variable on BPC_DinoVisual). Without it the dinos are about 30 px long from the 37 m camera. Moaz: please do not scale the DinoMesh in BP_DinoPawn as well (or set DisplayScale to 1 there).
- Per-species assets (mesh, anim class, montages, run speed) are Map defaults on BPC_DinoVisual, not a Data Table: user structs cannot hold class references. Gameplay numbers still come only from `Data/` (Mass from DT_Species, seat colours from DT_Rules in the test pawn).
- Run play rate = clamp(Speed / RunSpeed, 0.6, 1.8), RunSpeed from the web `DINO_TYPES.runSpeed` (raptor 1800, triceratops 1600, pteranodon 1700, trex 1800, stegosaurus 1700 cm/s), x1.15 while boosting. Idle below 100 cm/s.
- `PlayAction('win')` and `PlayAction('knockout')` latch a looping win / held knockout pose until `SetStatus('Normal')` (like the web animator's priorities). Sinking / Out ignore shove, attack and hit. A hit still playing is not cut by a shove or attack.

## Requests for A/B/C
- C (Moaz), results: after the match, fill `/Game/DinoRacer/Frontend/SG_MatchResult` and
  SaveGameToSlot "MatchResult" user 0, then OpenLevel `/Game/DinoRacer/Frontend/Maps/L_Podium`. Fields, all per
  seat 0..3 unless noted: `Order` (Array Int: seat numbers by finishing place, winner first), `Species` (Array
  Name), `Points` (Array Int), `Human` (Array Bool), `Device` (Array Name, K1..K4 / Pad1..Pad3), `Valid` (Bool,
  set true). The podium leaves SG_MatchSetup as it is, so Rematch replays the same setup.
- C (Moaz), front end: `Frontend/Maps/L_Frontend` writes SG_MatchSetup as specified. Bot seats: Human false,
  Device empty name, random species. Player controllers 1-3 are created by the front end the same way as the race.
- C (Moaz), HUD style kit: please build the HUD from `Frontend/UI/` (BFL_DinoStyle PlayerColor / Token / Font,
  WBP_Panel for boxes, WBP_Prompt for key and pad prompts) so the menus and the HUD match. Details in the task 5 entry.
- B / C: the egg projectile is about 1 m tall at scale 1 and is small from 37 m; scale 1.5 to 2 on the projectile actor would read better (your call, I did not change the mesh).
- C (Moaz): BP_DinoPawn needs a Scene `Visual` > Skeletal Mesh tagged `DinoMesh` (as in `Dinos/Stubs/BP_DinoTestPawn`), and the BPC_DinoVisual component; call `SetMotion` every frame. Leave the DinoMesh scale at 1 (see display scale above).

## Notes
- 2026-12-19: while L_TestTrack was open in the editor, one of my scripts spawned a camera there by mistake; I deleted it at once and did not save the level (the file on disk is unchanged).
- Editor scripts used to build assets are kept in the project's `Saved/AScripts/` (local).
- PIE in the editor runs throttled when the editor window is in the background, so fps from these runs is not meaningful.
