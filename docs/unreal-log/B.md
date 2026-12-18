# B Adham: Unreal log (track, world and graphics)

Own project: `C:/Users/adham/DinoWork/Dino_overdrive` (UE 5.9). Test map: `World/Maps/L_WorldTest`. Race map:
`World/Maps/L_Race`. Work only in `/Game/DinoRacer/World` and `/Game/DinoRacer/Meshes/Track`.

## Report (latest on top)
(in progress)

## Plan
Pass 1 (works, simple looks):
- [x] 1. `World/BP_TrackBuilder` course (BPI_Track): ResetCourse, AddPiece, spawns, GetTrackInfo, PointAtProgress,
  GetFinishProgress, GetItemBoxSpots, GetRacingLine, GetCellCount, GetCellCentre. (tested in PIE through editor
  Python on the live actor, the `bp-trackbuilder.md` section 9 track: 21 cells, cells 12/14/16/17/20 exactly as
  listed, length 23,904.8 cm (expected about 23,905), end (10800, -6600), spawns (0, -360/-120/120/360), all 15
  item spots exact, then left + left: 25 cells, finish at (7, -3), CanPlace = only right and sRight. Top view
  capture `img/B-1-course-top.png`: turn meshes join, checkered finish at the end.)
- [x] 2. `World/Stubs/BP_TrackTester` + `World/Maps/L_WorldTest`: autopilot ball along the centre line weaving
  +-3.8 m, calls GetTrackInfo (with the sample hint) and HazardsAt every frame, logs `[B]` lines, calls
  OnRacerHit on every hit, and at the finish plays a build turn itself (DrawHand, ShowGhost, AddPiece,
  ShowHazardCursor, PlaceHazard on a random free cell and lane). Keys too: G autopilot, H hand, 1/2 add piece,
  P place hazard, W walls, T theme. (tested: 4 laps of PIE, 0 off-track samples, 0 progress errors over 1 m,
  hands, ghosts, pieces and hazards placed, geyser Launch and tar Slow hits reported.)
- [x] 3. Build phase: DrawHand (hand only offers pieces that keep the track open: port of the web isOpenAfter with
  the flood fill and 2 pieces of lookahead; hazards fill the hand to 3 cards), ShowGhost (see-through real cell
  meshes in the builder's colour, red slabs on cells that break the rule), GetHazardCells, ShowHazardCursor (the
  hazard's real area at its lane + an arrow, red when not allowed), PlaceHazard. (tested by the bench above;
  DrawHand takes about 0.15 s in Blueprint, once per build turn.) Looks of ghost and cursor get polished in pass 2.
- [x] 4. Hazards: `World/Hazards/BP_Hazard_Base` + tar, boostpad, log, bumper, geyser (BPI_Hazard GetHit from
  DT_Hazards, OnRacerHit reactions), HazardsAt. (tested by the bench: tar Slow, geyser Launch only while erupting,
  bumper Knock with push, no runtime errors in the log.)
Overnight list (docs/agents/overnight-2026-12-19.md, B prompt):
- [x] N1. C's report: usage flags Instanced Static Meshes + Nanite on every World material (M_Stone, M_Checker,
  M_Ghost, M_Flat, M_Floor, M_Glow, M_Kerb, M_Boost, M_HazardFX, M_Lip, M_Chevron, M_Banner and the imported M_Stone
  / M_Checker copies in Meshes/Track), Nanite off on the 4 track_cell meshes. The cell meshes' own slots now point
  at World/Materials/MI_Stone_Volcano and M_Checker, so any course using them (C's stub too) shows the cobbles
  instead of the white import material. Stone texture with world-aligned UVs: done (pass 2, item 5).
- [x] N2. Track pieces that read as built (`img/B-6-track-dressing.png`), always on, BPI_Track unchanged:
  rock lips on both edges (lateral 540 to 616 cm, 14 cm above the road down into the lava, dark rock that glows
  in the theme colour where it meets the lava), closing lips behind the start and past the finish, 3 chevron
  boards on the outside lip of every corner (arrows along the driving direction), item box pads (dark disc with a
  glowing rim) under every GetItemBoxSpots spot, a start arch 3.6 m ahead of the grid (theme stripes banner) and
  a finish arch on the finish line (checkered banner). All of it no collision and no shadow on the road, themed
  in ApplyTheme. Seamless joins: the road texture fix (item 5).
- [x] N3. Checkpoint gate art: `World/Props/BP_CheckpointGate` (`img/B-7-checkpoint-gate.png`): basalt arch that
  fits the 12 m road (pillars outside the rock lips), glowing runes, caps, a strip under the beam and a line across
  the road, the index number twice on top of the beam (readable from the race camera). Idle: orange, slowly
  breathing. SetPassed(true): green + a green shell burst that grows and fades in 0.7 s. SetIndex(Int) sets the
  number. Tested in PIE (gate 1 passed, gate 2 idle). Request for C logged below.
- [x] N4. Lava and world (`img/B-8-themes.png`, rows: jungle, canyon, swamp, volcano):
  * Lava floor (M_Floor, our own port of the web lava.js): drifting crust plates, glowing cracks that widen in slow
    hot spots, white-hot seams, and now slow molten rivers winding through the crust (new `River` parameter per
    theme: volcano 0.8, jungle 0.6, canyon 0, swamp 0.35).
  * Rock walls under the road: the rock lips (N2) run from the road edge down into the lava on both sides.
  * `World/BP_WorldLook`: sun (shadows) + cool rim light, sky light tinted like the web hemisphere light, a sky
    dome (gradient + sun glow, per theme), height fog in the theme's sky colour starting at the web fog distance,
    8 backdrop mountains 580 to 750 m out (volcano: dark cones with glowing lava streaks and craters; jungle:
    green hills; canyon: mesas; swamp: low dark mounds), and one post-process component per theme (white balance,
    saturation, contrast, gain, bloom, vignette, fixed exposure). `ApplyTheme(Theme)`; it reads the track
    builder's theme at BeginPlay and BP_TrackBuilder's BPI_Track SetTheme now calls it too.
  * `World/Maps/L_Race`: one BP_WorldLook + one BP_TrackBuilder, nothing else (no pawn, camera or GameMode).
  * Embers: with the Niagara task (N5).
- [x] N5. Niagara (`World/FX`, `img/B-9-fx.png`): 10 lightweight (stateless) systems, our own settings on the
  engine's lightweight fountain template, one soft additive sprite material (M_FXSprite):
  NS_Embers (volcano), NS_Fireflies (jungle), NS_Dust (canyon), NS_Spores (swamp): ambient, 40 to 110
  particles/s over a 100 m box, two emitters placed at a quarter and three quarters of the course, picked by
  ApplyTheme; NS_GeyserWarn (sparks while Warning) and NS_GeyserErupt (lava fountain while Active), switched by
  the geyser's phase; NS_TarBubbles; NS_BoostShimmer; NS_BumperPop (burst on OnRacerHit); NS_GatePass (green
  burst when a gate turns green). Tested in PIE: all visible, 0 errors in the log.
- [ ] N6. Performance: 4 dinos on a 300 m course at about 60 fps.

Pass 2 (looks):
- [x] 5. Materials: M_Stone (world-space cobbles, theme tint, glowing foot), M_Checker, M_Floor (port of the web
  lava shader as a Custom HLSL node, 4 theme instances), M_Kerb, M_Glow, M_Flat, M_Ghost, M_Boost (scrolling
  chevrons), M_HazardFX (translucent glow), hazard instances. All compile, 0 errors. Road seam fix: the web stone
  texture has dark shading baked into its left and right edges (it was made for the road's mesh UVs), which made a
  dark band every tile in world space; the import is now the seamless centre block (256 px, TileCm 280) and the
  road is clean (`img/B-5-road-seamless.png`).
- [ ] 6. Real hazard models from engine shapes; start and finish gates; guard rails for SetWalls.
  Hazard models done (`img/B-4-hazards.png`): tar pit (crusty rim, glossy purple-black pool, 5 bubbles that swell
  and pop), boost pad (7 x 5 m plate, orange chevrons scrolling down the road), fallen log (two stacked trunks with
  cut ends and branches, filling the 6 x 3.8 m box), bumper (stone post with a glowing band, springy squash on
  OnRacerHit), geyser (rock vent whose pool heats from dark red to orange, pulsing warning disc and swelling bubble
  from WarnStart, lava column while Active). Gates and rail check still to do.
- [ ] 7. Theme props (volcano, jungle, canyon, swamp), instanced, off the road.
- [ ] 8. Niagara (`World/FX`): embers, geyser warning + eruption, tar bubbles, bumper flash, boost shimmer,
  ambient per theme.
- [ ] 9. Lighting and post per theme, `World/Maps/L_Race`, SetTheme.
Pass 3:
- [ ] 10. Performance check, captures of every theme from the race camera, final report.

## Decisions to confirm
- Order: built BP_TrackBuilder before the tester (the tester needs a course to talk to).
- Centre line = 8 straight samples per cell (no spline component), like the web PER_CELL and Moaz's stub. On-track =
  within OnTrackHalfWidth (528 cm) of the centre line, the web rule (no line trace), so the lava edge is exact.
- Progress near the inside edge of a corner can differ from arc length by up to 0.75 m (the fold of an 8-segment
  arc); lateral is exact. Fine for race order and the finish check.
- GetFinishProgress = the start of the finish cell (the web round ends when a racer reaches the finish cell; the
  whole cell is the checkered plate).
- Hazard hit shapes are DT_Hazards SizeAlong / SizeAcross as half sizes + AddRacerRadius (as Moaz's stub reads them).
  Push (Wall): box = shortest way out, circle = radial. Dir: Knock/Launch = away from the hazard, Boost = road forward.
- DrawHand flood fill cap 200 cells (web 260) to keep the Blueprint loop count low; behaviour is the same on the
  endless grid.

- Hazard looks follow the web hazards.js (same colours and animation timings); the geyser column is orange-red,
  never yellow (yellow is a player colour).

- The look uses a sky dome instead of SkyAtmosphere so each theme gets its exact web sky colour (volcano dark red
  dusk, canyon warm, jungle teal, swamp dark green); fog colour = sky colour, so far things melt into the sky.
- Exposure is fixed (histogram min = max = 0 EV) so the bright lava never pumps the exposure while racing.
- Niagara: the lightweight emitters are configured from data (spawn rate, shape, velocity, forces, colour, size),
  so they can be built and tuned by script without the Niagara graph editor; no particle collision, fixed bounds.
- Dressing pieces are visual only (NoCollision): racers stay governed by GetTrackInfo's OnTrackHalfWidth (528 cm),
  the lip starts at 540 cm so it never sits on the drivable part.

## Requests for A/B/C
- C (Moaz): `World/Props/BP_CheckpointGate` is ready for `MakeCheckpoints`: spawn it with the actor origin on the
  road centre at road height (Z 0) and yaw = road direction (X = driving direction), call `SetIndex(N)` after
  spawning and `SetPassed(true)` when the leader passes (`SetPassed(false)` resets it). Visual only: no collision,
  no overlap events, so your pass check stays as it is.

## Notes
- How Claude drives the editor here: the editor's built-in MCP server (it failed to start at launch because port
  8000 was busy; started with the console command `ModelContextProtocol.StartServer 8000`), Blueprint graphs
  written with the Blueprint DSL toolset, assets with editor Python.
