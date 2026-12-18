# C Moaz: Unreal log (gameplay and weapons)

Own project: `D:/Unreal Engine/Projects/Dino_Overdrive/Dino_overdrive`. Test map: `Gameplay/Maps/L_GameplayTest`.

## Report (latest on top)
(in progress)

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
- [ ] 9. 4 local players + AI
- [ ] 10. UI, effects, sounds, autopilot match

## Decisions to confirm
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

## Notes
- DSL sources for every Blueprint are kept in `D:/Unreal Engine/Projects/Dino_Overdrive/_dsl/` (local).
