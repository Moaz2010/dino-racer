# C Moaz: Unreal log (gameplay and weapons)

Own project: `D:/Unreal Engine/Projects/Dino_Overdrive/Dino_overdrive`. Test map: `Gameplay/Maps/L_GameplayTest`.

## Report (latest on top)
### 2026-12-19: realistic water for jungle and swamp
* `Gameplay/Materials/M_RealWater`: own water material (two panning tiling normal maps from the engine's Water plugin
  textures, world-space so it never stretches, fresnel deep/shallow colour, low roughness for Lumen reflections). The
  round manager's `ApplyWater` swaps the track's floor to it on Jungle and Swamp at each build start. Tried the Water
  plugin bodies (WaterZone + Ocean): nothing rendered under the track floor, so not used. Shot: img/C-jungle-water.png.
* Raptor "running sideways": checked in a race, the mesh forward matches the velocity within 8 degrees for all 4 dinos,
  so the orientation is right in the race; waiting for a screenshot of where it looks wrong.

### 2026-12-19: music
* Sound effects already existed (24 synthesized one-shots in `Gameplay/Audio`, ported from the web game). Added an
  original synthesized race music loop (`Gameplay/Audio/MUS_race_loop`, 30 s, 128 bpm, Am F C G; generator in
  `docs/agents/music-synth.py`, no downloads, no licence issue). Started by the round manager at BeginPlay at low
  volume; the mute key (M) silences it. Tested: playing, mute sets the volume to 0.
* Disabled the unused editor-only MultiUserClient plugin in the .uproject (needed for packaging). Not packaged yet on purpose.

### 2026-12-19: cameras (closer race view, smoother build view), default map, guide
* Race camera is about 30% closer (zoom factor x0.7, still widens as the pack spreads, leader and last dino kept in
  view). Build camera: back to the whole-course framing you liked, now with a slower smoothing (1.3) so it glides.
  AI builders still show their card ghost and walk the hazard cursor. Shot: img/C-cameras-v3.jpg.
* Default map is now `Frontend/Maps/L_Frontend` (title screen first).
* New docs: `docs/PROJECT-GUIDE.md` (game, who did what, graphics technology, likely questions) and `docs/BUILD.md`.
* Packaging attempt failed: the project counts as code based because the MultiUserClient plugin is enabled, so UAT
  tries to compile the editor target (and the PC had under 0.5 GB free RAM with the editor open). Package with the
  editor closed, or disable MultiUserClient (editor-only), see docs/BUILD.md.

### 2026-12-19: three race levels, build camera fixed zoom
* Three levels (project requirement): `Gameplay/Maps/L_Race_Volcano`, `L_Race_Jungle`, `L_Race_Canyon`. Each is a copy
  of B's `World/Maps/L_Race` (BP_WorldLook sky, fog, backdrop, FX) with the round manager as game mode and the theme set
  in the track builder. The round manager picks the theme from the level name at BeginPlay (Swamp also works for a 4th
  level). Lobby key B still switches the world inside a level. Tested: autopilot in all 3, 0 errors (img/C-3-levels.jpg).
* If `SG_MatchSetup.RaceMap` names one of the `L_Race_*` levels, the round manager opens that level first, then
  starts. **Request for A:** add a map picker (Volcano, Jungle, Canyon) to the select screen and write RaceMap as
  `L_Race_Volcano`, `L_Race_Jungle` or `L_Race_Canyon` (today it writes L_GameplayTest, which has no world look).
* Build camera: constant zoom per mode and always centred on the thing being placed (the end of the course where the
  ghost piece goes, or the hazard cursor), so it no longer zooms in and out (img/C-buildcam-fixed.jpg).

### 2026-12-19: choose the winning score in the lobby
* New `WinTarget` on the round manager (5, 10, 15 or 20; key R in the lobby, shown as "First to N (R)"; the world is
  still key B). The match and the score bars use it. If a valid `SG_MatchSetup` has `WinScore` > 0 it is used instead,
  so A's front end only has to write that field. Map choice: the 4 worlds (volcano, jungle, canyon, swamp) via B's theme.
* The realistic look (Fab packs) stays local only in `Gameplay/Look` + `L_RaceReal` (not deleted, not in the repo).

### 2026-12-19: merged A and B, checkpoint gates, front-end flow (tasks 4 and 5)
* Merged everything A and B pushed overnight into my project (all 5 realistic dinos, front end, podium, world, FX).
* Checkpoints now spawn B's `World/Props/BP_CheckpointGate` (SetIndex when spawned, SetPassed(true) when the pack
  passes it) instead of my orange gate. Same rules: every 60 m, group respawn at the last one after a wipe.
* Flow: the round manager reads `SG_MatchSetup` at BeginPlay (new fn `LoadSetup`): if a valid setup exists it fills
  the seats (Human false = AI bot) and starts the match with no lobby. With no setup it shows my lobby as before.
  After the match (`Final`, after 5 s or on confirm) `SaveResult` fills `SG_MatchResult` (Order by score, Species,
  Points, Human, Device) and opens `Frontend/Maps/L_Podium`. Tested: setup read, round played, podium opened.
  Note: a Valid setup left in the save slot also skips the lobby when pressing Play on L_GameplayTest; delete
  `Saved/SaveGames/MatchSetup.sav` to get my lobby back.
* **Change in B's file (needed): `World/BP_TrackBuilder`**. `DrawHand` crashed the build phase with "infinite loop
  detected" in IsFree/RoomAfter (the flood fill looks 2 pieces ahead for all hand pieces, over the engine's 1M loop
  limit with my round manager). I set the look-ahead in `DrawHand` from 2 to 1 and `FloodCap` from 200 to 80. B: if
  you rework this, keep each hand draw well under 1M loop iterations.
* Noted for A: the podium map logs "Failed to Create Player" errors (the race already created players 1-3);
  `Dinos/Materials/MI_Item_Box` warns about a missing Nanite usage flag.
* Not done: builder spotlight, race camera polish (task 3), pad test with a real controller (task 6).

### 2026-12-19: dynamic build camera (task 2 of the C prompt)
* Each build turn opens on the whole course (about 1 s), then the camera zooms on what the builder is doing: while
  choosing a card it frames the course end plus the ghost piece; while placing a hazard it follows the cursor cell
  tightly (about 45 m across) with smooth pan and zoom. When the turn passes it pulls back to the overview.
* AI builders are now readable to watch: they pick their card at the start of the turn, so its ghost shows while
  they "think" (1.8 to 2.5 s), and they walk the hazard cursor from the course end to their chosen cell (at most
  about 2 s) before dropping it, like a human would.
* Changed: BP_LeaderCamera.PlaceBuild (new Pad and MinH inputs), BP_RoundManager build tick (new vars AIGoal,
  AILane, AIStep). Autopilot round: 0 errors. Shots: img/C-buildcam-ghost.jpg, img/C-buildcam-cursor.jpg.
* Not done yet: the builder spotlight on the dino itself (the banner is in the builder's colour for now).

### 2026-12-19: HUD v2 (task 1 of the C prompt)
* Build phase: a banner at the top centre in the builder's colour: "P2 PLACE IT" / "P2 BUILDS" / "P4 BUILDS (AI)",
  a key hint for that player's own keys ("Left / Right choose   [Q] play it", "... [Q] drop it"; AI shows
  "Thinking...") and a rounded timer bar. Card hand at the bottom: bigger cards, transparent panel.
* Race: each player card has a coloured place badge (1ST, 2ND, OUT, FALL, GHOST, DONE), "P1 RAPTOR", the item (yellow)
  or "no item" plus AI, and a SHOVE ready line (green, or the cooldown in grey). Out players fade.
* Round box, score board and results screen rounded with an orange outline; bigger titles. Centre messages pop in
  (scale punch) when they change. Lobby: narrower seats so P4 fits, short key labels per seat, a join help line.
* Only `Gameplay/UI/WBP_GameUI` changed. Full autopilot match: 0 errors, 0 warnings.
  Shots (the backdrop is the local look test, not in the repo): img/C-hud2-lobby.jpg, img/C-hud2-build.jpg,
  img/C-hud2-race.jpg, img/C-hud2-scores.jpg.
* Next: task 2, the dynamic build camera.

### 2026-12-19: overnight plan, front-end contract, realistic look test (local)
* Overnight tasks and the three prompts: `docs/agents/overnight-2026-12-19.md` (A: dino readability, sizes,
  front-end flow in the new `Frontend/` folder, podium scene, UI style kit; B: track fixes, kerbs, arches,
  checkpoint gate art, lava and world, hazards FX; C: HUD redesign, dynamic build camera, race camera, checkpoints,
  flow, pad test, merge).
* Shared base, additive: `Data/SG_MatchSetup` (SaveGame, slot MatchSetup): Species, Human, Device, WinScore,
  Walls, RaceMap, Valid. Written by A's front-end, read by the round manager (C, next).
* Realistic look test on Moaz's PC only (Fab Megascans packs, not in the repo): `Gameplay/Look` re-skins the road,
  rails and lava at runtime and scatters lava cliffs, rocks and fires; map `L_RaceReal`. Nothing in the repo
  references it. Tested in autopilot matches: 84 scenery instances, 14 fires, 0 errors.
* Controller: IMC_Gamepad maps every action (steer, accelerate, brake, shove, item, confirm, start, pause, build
  cursor) and pads map to players 1-4; not yet tested with a physical pad (task 6 of the C prompt).

## Next session (where to continue)
Follow the C prompt in `docs/agents/overnight-2026-12-19.md`. Tasks 1, 2, 4 and 5 are done (HUD v2, build camera, gates, front-end flow); left: task 3 (race camera polish), 6 (real pad test). Local notes and DSL
sources: `D:/Unreal Engine/Projects/Dino_Overdrive/_dsl/CONTINUE.md`.

### 2026-12-19: A's HD dinos checked in a match, FX ring warning fixed
* Pulled A's realistic dinos (85b65f3). The HD meshes and skin materials load and animate in a full autopilot match
  (BP_DinoPawn DinoMesh = SK_raptor_HD with MID_MI_DinoSkin_Body/Accent).
* The pulse ring FX used the shared `gb_fx_ring`, which is a Nanite mesh, so the additive M_FXAdd fell back to the
  default material (warning in the log). Fix in my folder only: copy `Gameplay/Meshes/SM_FXRing` with Nanite off,
  used by BP_DinoPawn (Ring) and the RM pulses. Match after the fix: 0 errors, 0 warnings, 15 pickups, 8 checkpoints.

### 2026-12-19: pack camera and checkpoints (Moaz's request)
* Camera frames the whole pack, not just the leader: it aims at the middle between the leader and the last dino
  still in and zooms out as the pack spreads (x1.0 at 18 m, up to x1.75); the leader is still kept on screen. Tested:
  37 m spread, zoom 1.21, all 4 dinos on screen. Off-screen knockout still applies, only to dinos far behind.
* Checkpoints: `Gameplay/BP_Checkpoint` gates every 60 m of the course (rebuilt each round), orange, green when the
  first dino passes (CHECKPOINT! + sound). If every dino still in goes out at the same moment, they all come back
  side by side at the last checkpoint passed (or the start) with 3 s ghost and no shoves, and the race goes on.
  Tested with the `DebugWipe` hook (img/C-checkpoint-wipe.png); full 8-round match, 35 checkpoints, 0 errors.
* Player cards show the race position (was the score rank).

### 2026-12-18 night: merged with A and B locally, log errors fixed, camera and UI upgrade
* Merge switches set: `BP_RoundManager.TrackClass` = B's `World/BP_TrackBuilder`, `BP_DinoPawn.DinoVisualClass` =
  A's `Dinos/BPC_DinoVisual` (A's and B's folders copied into my project from the repo, not redelivered). The stub
  track actor is gone from `L_GameplayTest`; set TrackClass back to `Stubs/BP_TrackStub` to test without B.
* Full autopilot match on B's real course with A's dinos: 5 rounds, P2 wins 12-5, **0 errors, 0 warnings**.
* Fixed: UI read `MatchWinner` when there was none (266+ errors per match, it also stopped the HUD tick); a 5th
  local player was created past Unreal's limit of 4 (now players 1-3 for pads 1-3, keyboards K1-K4 on player 0);
  boost flame / drift sparks were always visible (the blink re-showed them); player cards of racers without a
  weapon never updated (Get Data Table Row "None" took the not-found path).
* Camera (port of the web's tuned leader camera): aims 6 m behind the leader, leans back up to 40 m in the first
  6 s and 18 m later when the pack stretches, forward bias keeps a runaway leader on screen, vertical FOV locked (45)
  so framing no longer depends on the window shape. Build view frames the whole course above the card panel for
  1.8 s each turn, then the end of the course. Countdown looks up the road. (img/C-merged-camera.png)
* UI: rounded panels, player cards share the bottom width with two lines (dino + place / weapon + shove), big
  countdown number, no banner behind the results panel, lobby seats fit. (img/C-merged-ui.png)

### 2026-12-18 evening: my whole part is done and tested in PIE
**How to see it:** open `Gameplay/Maps/L_GameplayTest` (GameMode override `BP_RoundManager`), Play. Lobby: join with
your shove key (Q, Right Shift, U, Numpad 7) or pad A, left/right picks a dino, Enter starts. F8 in the lobby =
autopilot (4 AI seats play a whole match by themselves), G walls, B world, T items, M mute, keys 1-4 hand every
racer a weapon (debug).

**Done and tested** (images in `img/`):
* Stubs for A and B's parts (`Gameplay/Stubs`): track with build phase and a real hazard cursor, hazards, dino visual.
* `BP_DinoPawn` (full web handling port), `BP_LeaderCamera`, `BP_CouchController` (K1-K4 + 4 pads).
* `BP_RoundManager`: lobby, build (cards, ghost, hazard cursor, AI builders), countdown, race, falls and respawn,
  off-screen out, scoring, scoreboard, final screen. Autopilot match to 10 runs by itself (C-race1, C-ui-final).
* Shove, 4 weapons from item boxes (Egg Bomb, Tail Swipe, Roar Wave, Speed Meteor; all seen hitting in PIE), 5 hazard
  effects (tar, boost pad, log, bumper, geyser), AI (racing line, lanes, shoves, item use).
* 4 local players: K1-K4 joined and drove in the same race through the real device path.
* UI `WBP_GameUI`: lobby, build cards, race HUD, scoreboard, final (C-ui-build, C-ui-race, C-ui-scores, C-ui-final).
* Effects: mesh pulses for egg blast, shockwave rings, lava splash, OUT burst, pickup pop, confetti; boost flame and
  drift sparks on the pawn; camera shake and FOV punch; slow motion on the match-winning round (C-race-fx).
* Sounds: 24 synthesized SoundWaves (`Gameplay/Audio`, port of the web recipes), one per event and phase.

**Not done:** Niagara versions of the effects (mesh pulses stand in), speed lines, engine loop sound, music; lobby
background is plain; UI is laid out for 1920x1080 (clips in a small square PIE window). Untested with real
gamepads (no pad here): pads use the same InAxis / InPress path as the keyboards, which is tested.

**For the merge:** swap `TrackClass` to B's `BP_TrackBuilder` and `DinoVisualClass` to A's `BPC_DinoVisual`
(class defaults on `BP_RoundManager` / `BP_DinoPawn`); no shared-base change was needed.

## Plan
- [x] 1a. `Gameplay/Stubs/BP_TrackStub` (BPI_Track on a grid course: start + random pieces + finish, quarter-arc
  corners, 8 samples per cell, GetTrackInfo, PointAtProgress, spawns, item spots, rails for SetWalls, lava floor,
  build phase DrawHand / ShowGhost / AddPiece / hazard cells / cursor / PlaceHazard, HazardsAt).
  Tested in PIE: 14 cells (start, long, sLeft, finish), 113 samples, 162.8 m, 6 item spots, tiles line up (capture).
- [x] 1b. `Gameplay/Stubs/BP_HazardStub` (BPI_Hazard GetHit from DT_Hazards: ellipse / circle / box, wall push,
  knock dir, timed phase; grey-box mesh per row). Compiles; hit test checked in task 8.
- [x] 1c. `Gameplay/Stubs/BPC_DinoVisual_Stub` (BPI_DinoVisual on the `DinoMesh` skeletal mesh: SetupDino loads
  `dino_<species>`, SetMotion idle/run with play rate, PlayAction one-shots, SetStatus stunned/hit/sink/knockout).
- [x] 2a. `Gameplay/BP_DinoPawn`: full `integrateRacer` port (steer, drift + tiers, forward/brake/reverse, drag,
  grip, boost hold, air + stunt boost, push, sink lava/geyser, hazards Wall/Knock/Slow/Launch/Boost, HitRacer,
  Shove, RespawnPoint, Respawn, walls mode), ring + name tag in seat colour, visual through BPI_DinoVisual.
- [x] 2b. `Gameplay/BP_CouchController`: K1-K4 slots + pads (Pad1-4 via CreatePlayer) fill `RM.Devices` through
  `InAxis` / `InPress` / `InMove`; system keys Enter/Space start, Esc/P pause, T items, M mute; lobby extras
  G walls, B world, F8 autopilot; debug keys 1-4 hand every racer a weapon.
- [x] 3. `Gameplay/BP_LeaderCamera` (follows the leader + road yaw, snap at countdown, build view, shake, FOV punch)
- [x] 4. Sink / respawn / ghost / off-screen out (grace 1.5 s until 15 s, then 0.6 s; checks from 4 s)
- [x] 5. `Gameplay/BP_RoundManager`: lobby (join, species, leave, start), build phase (rotating builders, hands from
  `Track.DrawHand`, ghost preview, card pick, hazard cursor move/lane/place, AI card weights, timeouts), countdown,
  race, finish, knock-out, scoring, scores, final. Tested: autopilot matches in PIE, the course grows each round.
- [x] 6. Shove (web numbers, mass ratio, AI shoves toward the edge or when blocked)
- [x] 7. Weapons + item boxes: `Weapons/BP_ItemBox` (bob, spin, respawn), odds by place (`RollItem`),
  `BP_Weapon_EggBomb` (ProjectileMovement, aim assist with lead, blast), `BP_Weapon_TailSwipe`, `BP_Weapon_RoarWave`
  (close spin / far push), `BP_Weapon_SpeedMeteor` (boost + ram); FX pulses (`FX/BP_FXPulse`), pop text
  (`FX/BP_PopText`). Weapons only from 6 s. Tested: swipe and meteor fire in PIE (img/C-weapons.png).
- [x] 8. Hazard effects from HazardsAt: tar slow, pad boost, log wall bounce, bumper knock, geyser launch (log shows all)
- [x] 9. 4 local players + AI (tested: K1-K4 joined, built and drove one race; AI fills empty seats)
- [x] 10. UI, effects, sounds, autopilot match (tested: see test results)

## Decisions to confirm
- Checkpoint respawn only when everyone still in is knocked out in the same moment; when one dino is left it still
  wins the round (the web rule). Gates every 60 m. Both are one-line changes in `CheckWipe` / `MakeCheckpoints`.
- AI lives in BP_RoundManager (`AIControls`, `AIWantsShove`, `AIWantsItem`) with per-racer AI fields on the pawn,
  not in a separate BP_AIController: one place to tune, no possession needed. Boost-pad seeking is left out.
- The camera is a plain follower (`Place(DT, Snap, LeadLoc, LeadVel, RoadYaw)`): the RoundManager feeds it.
- Small structs S_Controls, S_DeviceInput, S_Seat, S_Card live in `Gameplay/` (no shared-base change).
- UI layout targets 1920x1080 (fixed-width cards and score rows); in a small or square PIE window the side
  edges clip. Add a ScaleBox at merge if we ship windowed.
- Gameplay FX are mesh pulses (`FX/BP_FXPulse`: additive spheres, rings, cubes) and pawn components (Flame cone,
  Spark sphere) instead of Niagara systems: Niagara graphs cannot be authored reliably from scripts here. Same
  events, so a Niagara pass can replace `Pulse` calls later. Speed lines and an engine loop sound are left out.
- Match state and build mode are Names (`Lobby`, `Build`, ...) instead of enums.
- Stub course corners are the exact quarter arcs from the kit script; the stub hand only checks the web placement
  rule (no flood-fill lookahead): Adham's BP_TrackBuilder replaces it at merge.

## Requests for A/B/C
- B (Adham), fixed only in my local copy, please do the same in yours: M_Stone / M_Checker / M_Ghost need the
  usage flags Nanite and Instanced Static Meshes, and the 4 `track_cell_*` meshes should have Nanite off (24-96
  triangles; the translucent M_Ghost cannot render on Nanite meshes, the ghost showed the default material). The road
  is plain white and there is no lava floor yet: that is the look we most need for the demo.
- A (Youssef): `BPC_DinoVisual.uasset` was not in your HD commit, so in the repo its Meshes map still points at the
  low-poly `dino_<species>` meshes. I set it to `SK_<species>_HD` in my local copy only: please commit your
  BPC_DinoVisual. The HD dinos look very dark on the race track (mostly black from the race camera); a lighter
  `Natural` / EarthTint or more base brightness would help players tell them apart.
- A (Youssef): DinoMesh scale stays 1 in BP_DinoPawn as asked; your dinos, dust and FX work in a full match.
(none yet)

## Test results
- 2026-12-18 bug found and fixed: a pure getter bound before a variable change re-reads the new value (UseItem saw
  None). Rule for this project: copy to a local before changing the variable.
- 2026-12-18 autopilot match (L_GameplayTest, stub course): R1 P1=3 P4=1, R2 P1=6, R3 P1=9, R4 P4 wins, P1=10:
  `MATCH OVER, winner P1 after rounds: 4`. Capture: img/C-race1.png (4 dinos, rings, tags, shared camera).

- 2026-12-18 UI (WBP_GameUI) in PIE with K1 + K2 joined: lobby seats join / species / settings, build panel (cards,
  highlight, timer, builder colour), race HUD (round box, live board, player cards with item and shove state),
  scoreboard (animated bars, +points, out reasons). Screens: img/C-ui-build.png, img/C-ui-race.png, img/C-ui-scores.png.

- 2026-12-18 sounds: 24 synth SoundWaves in `Gameplay/Audio` (offline port of the web `sound.js` recipes, our own,
  no downloads), played by `RM.PlaySfx(Kind)` from every event / phase, M mutes. Checked with `au.DumpActiveSounds`
  in PIE: SFX_egg_throw, SFX_roar, SFX_fall active at the right moments.
- 2026-12-18 EggBomb and RoarWave seen in play (AI and debug keys): P3 egg hit P1 (`DINO EV: P1 Hit`).
- 2026-12-18 full autopilot match with UI: P3 reached 10 in 4 rounds, slow motion (time dilation 0.35) on the
  match-winning scores, back to 1.0 on the final screen, confetti + CHAMPION pop (img/C-ui-final.png).
- 2026-12-18 hazard cursor (gb_ui_cursor, builder colour, red when the cell is not allowed) and boost flame / drift
  sparks on the pawn (img/C-hazard-cursor.png, img/C-race-fx.png). No `Accessed None` in the whole session log.

- 2026-12-18 4 humans: K1-K4 joined with Confirm (the shove key), every build turn played, all four drove with
  their own Accel / Steer (`Device` K1-K4, `IsHuman` true); two steered into lava on purpose and went out.

## Notes
- WBP_GameUI is now `ui_build.py` + `ui_upgrade.py` (in-place pass that keeps the graph variables).
- DSL sources for every Blueprint are kept in `D:/Unreal Engine/Projects/Dino_Overdrive/_dsl/` (local).

## Sat 19 Dec, local realistic look for all three themes (not delivered)

- Used the newly installed Fab packs locally only. They are on C's PC and are not in the repo, and no delivered asset references them.
- Jungle: the floor is now the WaterPlane lake material (`M_LakeWater_01_Inst`), with Dolerite cliffs, dead trees and stumps as scenery. The lava fires are off there.
- Canyon: the floor is Megascans Rippled Sand with Dolerite cliffs and rocks, and no fires.
- Volcano is unchanged (lava).
- The local dresser (`Gameplay/Look/BP_WorldDresser`) picks floor and fires from the level name. New local maps: `Look/L_RaceReal_Jungle` and `Look/L_RaceReal_Canyon`.
- The dresser also starts the IDA Medium Intensity music cue locally and silences the team loop. Fantasy, UI and announcer packs are not wired yet.
- Verified: autopilot rounds on both maps, 0 errors.
- Delivered game still uses `M_RealWater` for jungle water and our own music loop. The packs' licences must be checked before they go into the team repo.

## Sat 19 Dec, wrap-up
- Generated final music and effects (`docs/agents/audio-final.py`), wired them, and added menu music.
- Front end: M map, R score, T AI count. Concept video map `L_Concept` (key C on the title).
- Removed every unreferenced asset (about 4 GB), built `Submission/` (3.4 GB). The packs are now part of the project, so the project is no longer pack-free.
