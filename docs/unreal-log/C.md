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
- [ ] 2b. BP_CouchController (keyboard 1-4 + pads)
- [x] 3. `Gameplay/BP_LeaderCamera` (follows the leader + road yaw, snap at countdown, build view, shake, FOV punch)
- [x] 4. Sink / respawn / ghost / off-screen out (grace 1.5 s until 15 s, then 0.6 s; checks from 4 s)
- [~] 5. `Gameplay/BP_RoundManager`: countdown, race, finish, knock-out, scoring, scores, final done; AI done.
  Tested: autopilot match in PIE, 4 rounds, P1 reaches 10 (log below). Lobby + build phase next.
- [ ] 6. Shove
- [ ] 7. Weapons + item boxes
- [ ] 8. Hazard effects
- [ ] 9. 4 local players + AI
- [ ] 10. UI, effects, sounds, autopilot match

## Decisions to confirm
- AI lives in BP_RoundManager (`AIControls`, `AIWantsShove`, `AIWantsItem`) with per-racer AI fields on the pawn,
  not in a separate BP_AIController: one place to tune, no possession needed. Boost-pad seeking is left out.
- The camera is a plain follower (`Place(DT, Snap, LeadLoc, LeadVel, RoadYaw)`): the RoundManager feeds it.
- Small structs S_Controls, S_DeviceInput, S_Seat, S_Card live in `Gameplay/` (no shared-base change).
- Match state and build mode are Names (`Lobby`, `Build`, ...) instead of enums.
- Stub course corners are the exact quarter arcs from the kit script; the stub hand only checks the web placement
  rule (no flood-fill lookahead): Adham's BP_TrackBuilder replaces it at merge.

## Requests for A/B/C
(none yet)

## Test results
- 2026-12-18 autopilot match (L_GameplayTest, stub course): R1 P1=3 P4=1, R2 P1=6, R3 P1=9, R4 P4 wins, P1=10:
  `MATCH OVER, winner P1 after rounds: 4`. Capture: img/C-race1.png (4 dinos, rings, tags, shared camera).

## Notes
- DSL sources for every Blueprint are kept in `D:/Unreal Engine/Projects/Dino_Overdrive/_dsl/` (local).
