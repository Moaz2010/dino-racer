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
- [ ] 1c. `Gameplay/Stubs/BPC_DinoVisual_Stub`
- [ ] 2. BP_DinoPawn handling + BP_CouchController (keyboard 1)
- [ ] 3. BP_LeaderCamera
- [ ] 4. Sink / respawn / ghost / off-screen out
- [ ] 5. BP_RoundManager: lobby, build, countdown, race, scores, final
- [ ] 6. Shove
- [ ] 7. Weapons + item boxes
- [ ] 8. Hazard effects
- [ ] 9. 4 local players + AI
- [ ] 10. UI, effects, sounds, autopilot match

## Decisions to confirm
- Stub course corners are the exact quarter arcs from the kit script; the stub hand only checks the web placement
  rule (no flood-fill lookahead): Adham's BP_TrackBuilder replaces it at merge.

## Requests for A/B/C
(none yet)

## Notes
- DSL sources for every Blueprint are kept in `D:/Unreal Engine/Projects/Dino_Overdrive/_dsl/` (local).
