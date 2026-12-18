# Unreal guide, person B: Adham (track, world and graphics)

Read `docs/agents/unreal-rules.md` first (folders, contracts, git). This page is your part only. Your earlier plans
still hold as the spec: `docs/handoff/2026-12-17-world-to-unreal.md`, `docs/handoff/2026-12-17-bp-trackbuilder.md`,
`unreal-kit/blueprints/BP_TrackBuilder.md` and `BP_Hazard.md`. Where they differ from BPI_Track, BPI_Track wins.

## First prompt for your Claude (in the Unreal editor)

> Read CLAUDE.md, STATUS.md, docs/agents/unreal-rules.md and docs/agents/unreal-world-adham.md in the dino-racer
> repo, then docs/handoff/2026-12-17-bp-trackbuilder.md. I am person B (Adham, world). My own Unreal project is at
> <path>. Work only in /Game/DinoRacer/World and Meshes/Track. Start with task 1 and stop after each task so I can
> test it.

## You own

`/Game/DinoRacer/World/` (new work) and `Meshes/Track/` (your 4 imported cells: straight, turn left, turn right,
finish; 12 m cells, already facing +X). Your editor scripts in `unreal/Scripts/` (lava material, world art,
world data) are yours too: point them at `/Game/DinoRacer/World/...` paths before running them, and do not let
them create structs or Data Tables (the shared `Data/DT_Pieces`, `DT_Hazards`, `DT_Rules` already hold every
number; ask Moaz for a new field).

## What you deliver

1. **`World/BP_TrackBuilder`** (Actor) implementing **BPI_Track**: the grid course built at run time from
   `DT_Pieces` (placement rule, the hand always offers playable pieces like the web `isOpenAfter` fix), instanced
   meshes for cells, a spline or samples for progress, spawns, item box spots, the lava floor, and every BPI_Track
   function with exactly its inputs and outputs. Gameplay never reads your variables, only the interface.
2. **Hazards** `World/Hazards/BP_Hazard_Base` + 5 children (tar, boostpad, log, bumper, geyser), each implementing
   **BPI_Hazard**: `GetHit(Location)` fills `S_HazardHit` from its `DT_Hazards` row (shapes and timing in
   `BP_Hazard.md`), `OnRacerHit` plays its reaction. `BPI_Track.HazardsAt` asks every placed hazard. Gameplay
   applies the effect to the dino (slow, boost, wall bounce, knock, launch); you only report it.
3. **Looks:** `M_Lava` (your HLSL port), stone path material with the normal map, boost pad chevrons, geyser
   warning glow and eruption Niagara, embers, lighting and sky per theme (volcano, jungle, canyon, swamp via
   `SetTheme`), post-process (bloom, vignette). Keep 4 dinos at 60 fps on a laptop in mind.
4. **The race map** `World/Maps/L_Race`: lighting, sky, post-process volume, one BP_TrackBuilder. Gameplay spawns
   the dinos and camera; the map holds no gameplay actors.

## Tasks (in order, each testable)

1. `World/Maps/L_WorldTest` + `World/Stubs/BP_TrackTester`: a ball you move with WASD that prints
   `GetTrackInfo` (OnTrack, Progress, Lateral) and `HazardsAt` on screen, plus keys for the build phase
   (H DrawHand, 1/2 ShowGhost + AddPiece, P PlaceHazard on the next free cell). This is your test bench, it stands
   in for gameplay.
2. BP_TrackBuilder course: ResetCourse, AddPiece, spawns, GetTrackInfo, PointAtProgress, GetFinishProgress,
   GetItemBoxSpots, GetRacingLine. Check against the numbers in `bp-trackbuilder.md` section 9.
3. Build phase functions: DrawHand, ShowGhost, GetHazardCells, ShowHazardCursor, PlaceHazard, GetCellCount,
   GetCellCentre.
4. The five hazards with GetHit, then HazardsAt.
5. Materials, lava, Niagara, themes, L_Race.

## Full scope for an autonomous run (see unreal-autonomous.md)

Everything that belongs to "the world" is yours; finish all of it before stopping:
* **3D:** track cells (straight, corners, finish) with the stone material; start and finish gates; **guard rails**
  for `SetWalls(true)` (low wall, kerb-striped top in the theme colours, posts with glowing caps, end walls);
  **the 5 hazards as real models** (tar pool with a rim, boost pad with chevrons, fallen log, bumper post with a
  band, lava geyser vent): compose them from engine shapes and your materials if you cannot import better ones;
  item box stands are C's, item box models are A's. **Theme props** around the course (rocks, plants, bones,
  cacti, swamp trees) made from engine shapes, instanced, off the road.
* **Materials:** M_Lava (animated, glowing cracks, HDR for bloom), stone path with normal map, checker finish,
  boost pad scrolling chevrons, tar gloss with bubbles, geyser warning glow driven by the hazard phase, one material
  set per theme (volcano, jungle, canyon, swamp).
* **Effects (Niagara, `World/FX/`):** lava embers, geyser warning and eruption column, tar bubbles, bumper hit
  flash, boost pad shimmer, ambient theme particles (ash, fireflies, dust, swamp mist). Keep counts low.
* **Lighting and post:** per theme sky, sun, fog, sky light, post-process (bloom, vignette, colour grade) in
  `World/Maps/L_Race`, switched by `SetTheme`.
* **Hazard timing and hit shapes** exactly as `DT_Hazards` (GetHit), each hazard's own reaction in `OnRacerHit`.
* **Test bench** `World/Maps/L_WorldTest` with `BP_TrackTester` on autopilot along the centre line, reporting
  OnTrack, Progress and every hazard hit in the log.

## Done when

The tester can drive the whole course, every BPI_Track function returns the right values, all five hazards report
the right S_HazardHit, every theme looks finished from the race camera (about 37 m up, 20 m back, 45 degree vertical
FOV), 0 compile warnings. Deliver `World/` and `Meshes/Track/` (unreal-rules.md section 4) and write in STATUS.md:
"B: BP_TrackBuilder + hazards ready".

## Do not

Touch `Gameplay/`, `Dinos/` or the shared base. Apply hazard effects to dinos yourself. Add a pawn, camera or
GameMode to L_Race (gameplay brings those).
