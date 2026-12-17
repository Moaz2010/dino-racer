# Port plan: B's track and world (web to Unreal Blueprint)

From: Adham (B, world) with Claude on the web laptop. For: whoever runs `DinoRacerUE`, and Moaz.
Reads with: `2026-12-17-web-to-unreal.md` and `2026-12-17-decision-blueprint.md` (Blueprint project, Claude works
through editor Python, every tunable number in a Data Table or Data Asset).

**The reference is the web code**, all tested on `main`: `src/world/pieces.js` (pieces), `course.js` (grid,
placement rule, onTrack, progress, ghost, cursor), `hazards.js` (5 hazards), `lava.js` (lava shader),
`stoneTextures.js` (path textures), `embers.js`, `postfx.js`, `lighting.js`. Open `/world-preview.html` to see how
anything should look or behave.

## 1. Units and axes (get this right once)

| | Web (Three.js) | Unreal |
|---|---|---|
| Length | 1 unit = 1 m | 1 uu = 1 cm (x100) |
| Up | +Y | +Z |
| Driving direction at the start | -Z | +X |
| Right | +X | +Y |
| Position | (x, y, z) | (X, Y, Z) = (-z, x, y) x 100 |
| Heading | radians, 0 = -Z, + = left | Yaw degrees = -heading in degrees (+ = right) |
| Grid cell (cx, cz) | centre (cx, 0, cz) x 12 m | centre (-cz x 1200, cx x 1200, 0) |
| Grid dir 0 / 1 / 2 / 3 | -Z / -X / +Z / +X | Yaw 0 / -90 / 180 / 90 |

Left stays left and right stays right after the conversion; the lane offsets below keep their signs (+ = right).

## 2. The numbers (three Data Tables, filled by Python)

**DT_World** (one row, `Default`; a Data Table instead of a Data Asset, so Python can fill it): Cell 1200, PathHalfWidth 528 (44% of a cell; on-track limit = drawn path edge), PathTopZ 0,
LavaZ -90, RacerRadius 120, NoHazardCells 2 (first cells), StartStraightCells 8, StartRandomPieces 2.

**DT_Pieces** (row = piece id; `Moves` is a string of F, L, R; one cell per letter; a finish cell `F` is always
appended after the last piece):

| Id | Name | Moves | Item rows (cell index: boxes across) |
|---|---|---|---|
| straight | Stone Run | FF | 1: 3 |
| long | Long Causeway | FFF | 1: 3 |
| left | Left Hook | LF | 1: 2 |
| right | Right Hook | RF | 1: 2 |
| sLeft | Snake Left | LR | none |
| sRight | Snake Right | RL | none |
| start | Start (not in hands) | FFFFFFFF | 5: 3 |

Item box lanes: 3 across = -320, 0, 320; 2 across = -220, 220 (cm, + = right), at the middle of the cell, Z 120.
Never on the first 2 cells, the finish cell, or a hazard cell.

**DT_Hazards:**

| Type | Area radius | Default lane | Effect | Values |
|---|---|---|---|---|
| tar | 460 | 0 | slow | top speed x0.45 while inside |
| boostpad | 380 | 0 | boost | top speed x1.45 for 0.9 s |
| log | 300 (capsule: radius 80, half length 220, tilted 20 degrees) | 200 | wall | solid, bounce |
| bumper | 220 | 0 | knock | thrown away (Moaz: strength 1400 x 1.6 / sqrt(mass) cm/s), squash 0.35 s |
| geyser | 400 | 140 | launch | only while On; cycle 3 s = Off 1.4, Warn 0.8, On 0.8; offset = cell x 0.77 s |

Default lanes alternate side by cell: `lane x (cell is odd ? -1 : 1)`. With these lanes every solid hazard and the
geyser leave a free line (tested on 20 random tracks on the web).

### Row structs (make these by hand, then run the script)

Python cannot add members to a Blueprint struct, so make these three in `/Game/World/Data` (right click >
Blueprint > Structure). Names must match exactly (they are the JSON keys). Float = "Float" (or "Real" in UE 5.1+).

| S_World | Type | | S_PieceRow | Type | | S_HazardRow | Type |
|---|---|---|---|---|---|---|---|
| Cell | Float | | DisplayName | String | | Effect | String |
| PathHalfWidth | Float | | Moves | String | | Radius | Float |
| PathTopZ | Float | | InHand | Boolean | | DefaultLane | Float |
| LavaZ | Float | | ItemCell | Integer (-1 = none) | | LaneAlternates | Boolean |
| RacerRadius | Float | | ItemCount | Integer | | Factor | Float |
| NoHazardCells | Integer | | | | | Duration | Float |
| StartStraightCells | Integer | | | | | Force | Float |
| StartRandomPieces | Integer | | | | | CapsuleRadius | Float |
| ItemLanes2 | Float array | | | | | CapsuleHalfLength | Float |
| ItemLanes3 | Float array | | | | | TiltDegrees | Float |
| ItemBoxZ | Float | | | | | SquashTime | Float |
| | | | | | | Period | Float |
| | | | | | | Warn | Float |
| | | | | | | On | Float |
| | | | | | | OffsetPerCell | Float |

The row name is the piece id (`straight`, `left`, ...) or the hazard type (`tar`, ...). Then Tools > Execute Python
Script > `unreal/Scripts/b_create_world_data.py`. Expected: DT_World 1 row, DT_Pieces 7, DT_Hazards 5. If a table
stays empty, the Output Log names the member it could not match. **No-script way:** drag a `DT_*.json` file into
the Content Browser and pick its row struct.

`S_Cell` (the track builder's own cell struct in section 3) is not a table row; make it when building
BP_TrackBuilder.

## 3. Blueprints (small graphs; most logic is built-in nodes)

**BP_TrackBuilder** (one actor in the level). Variables: `Cells` (array of struct `S_Cell`: GridX, GridY, EntryDir,
ExitDir, Move, bFinish, HazardType), `Taken` (Set of IntPoint), `Placed` (array of piece id + first cell).
Components: one Instanced Static Mesh per cell mesh (Straight, TurnLeft, TurnRight, Finish), a **Spline** for the
centre line, a Box for the lava floor.

Functions (port from `course.js`, same names so the two versions stay comparable):
1. `NextCell(Prev, Move)`: position = Prev + step of Prev.ExitDir; Exit = Entry turned by the move (L = +1, R = +3,
   mod 4). Step per dir: 0 (+1, 0), 1 (0, -1), 2 (-1, 0), 3 (0, +1) in Unreal grid X, Y.
2. `CanPlace(PieceId)`: walk the moves plus one finish `F`; each new cell fails if it is in `Taken`, or if any of
   its 4 neighbours is in `Taken` and is not the cell it extends from. The current finish cell is left out of
   `Taken` (it moves). About 20 nodes; the web version is `planCells()` in `course.js`.
3. `AddPiece(PieceId)`: if CanPlace, remove the finish cell, append the piece cells and a new finish cell, call
   `Rebuild`.
4. `Rebuild`: clear instances and spline points; for each cell add one mesh instance (location from section 1,
   yaw from EntryDir) and its spline points (straight: entry and exit; turn: entry, arc middle, exit, with the
   arc of radius 600 around the shared corner); place hazards and item box spots.
5. `DrawHand()`: 2 random pieces that pass CanPlace + 1 random hazard type (fewer pieces if boxed in).
6. `PlaceHazard(Type, CellIndex)` / `CanPlaceHazard`: cell >= 2, not finish, no hazard yet.

**On track: a line trace, not maths.** Give the cell meshes "Use Complex Collision As Simple" and put them on a
custom trace channel `Track`. `OnTrack(Location)` = Line Trace By Channel straight down from Location + 200 Z to
**Z = -20** (not lower: the rock sides flare outwards below the path top, and a longer trace would hit them just
outside the edge). Hit = on track, within the 528 cm edge. Off = into the lava (Moaz's sink and respawn).

**Progress: the spline, no hint needed.** `ProgressAt(Location)` = Find Input Key Closest To World Location, then
Get Distance Along Spline At Spline Input Key. The web version searches near a hint so a dino cannot cut across
a bend; in Unreal the placement rule already prevents that. Measured on 25 random tracks filled until stuck: parts
of the track 3 or more cells apart in the chain are never closer than 16.5 m (centre line to centre line), and a
plain closest-point search gave the right progress for all 76,975 test points on the path. Segment = the cell the
distance falls in (keep an array of each cell's start distance).

**Update:** Moaz's kit (`unreal-kit/blueprints/BP_Hazard.md`, on main) already designs this as `GetHit` returning
`S_HazardHit` (pure maths, no overlap events). Use his design; the paragraph below was the first idea.

**BP_Hazard_Base** + children `BP_Hazard_Tar`, `_BoostPad`, `_Log`, `_Bumper`, `_Geyser`. Each reads its row from
DT_Hazards. Use **overlap events** (Sphere or Capsule component, radius from the table) instead of checking every
frame. On overlap, call `ApplyHazard(Effect)` through a Blueprint Interface `BPI_HazardTarget`, which Moaz's
`BP_DinoPawn` implements (he decides what slow, boost, wall, knock and launch do; the effect struct carries
Type, Factor, Duration, Force, Normal and the hazard actor). The geyser keeps `Phase` (Off, Warn, On) on a timer,
public, so the Pteranodon and ghost rules can read it.

**Ghost and cursor:** ghost = the same cell meshes as a separate ISM with `M_Ghost` (translucent, colour
parameter: pale stone if it fits, red if not); cursor = a ring mesh plus a bobbing arrow, orange or red.

## 4. Art from the web version (exported, in the repo)

Made by `src/world/exportUnreal.js` from the web path generator, so the shape matches exactly. Re-export any time:
`/world-preview.html` > "Export for Unreal" (downloads the files; put them back at the paths below).

| File | What |
|---|---|
| `public/assets/models/track_cell_straight.glb` | one 12 x 12 m cell centred on the origin, entered from +Z, driven towards -Z; 10.56 m path, rock sides down to 1.5 m below; material slot `M_Stone` |
| `public/assets/models/track_cell_turn_left.glb` | same, rounded left turn (radius 6 m around the corner), exits towards -X |
| `public/assets/models/track_cell_turn_right.glb` | same, right turn, exits towards +X |
| `public/assets/models/track_cell_finish.glb` | straight cell + checkered plate (`M_Stone`, `M_Checker`) |
| `public/assets/textures/T_Stone_BaseColor.png` | 512 px, sRGB |
| `public/assets/textures/T_Stone_Normal_DX.png` | 512 px normal map, **already DirectX style** (green flipped): import as a normal map, no flip needed |
| `public/assets/textures/T_Stone_Roughness.png` | 512 px, import with sRGB off |
| `public/assets/textures/T_Checker.png` | finish plate |
| `unreal/Data/world_b.json` | every number, easy to read (cm) |
| `unreal/Data/DT_World.json`, `DT_Pieces.json`, `DT_Hazards.json` | the same numbers as Data Table rows, for `b_create_world_data.py` |

**Import script:** Tools > Execute Python Script > `unreal/Scripts/b_import_world_art.py`. It imports the four
cells (`SM_Cell_Straight`, `_TurnLeft`, `_TurnRight`, `_Finish`, one mesh each; the finish has two material slots)
and the four textures, builds `M_Stone` and `M_Checker`, sets complex-as-simple collision, and prints a size and
direction check. If it says the straight cell runs along Y, give BP_TrackBuilder a variable `MeshYawOffset` = 90
and add it to every instance yaw. The custom trace channel `Track` is made by hand (Project Settings > Collision >
New Trace Channel, default Ignore) and set to Block on the cell meshes.

The `.glb` files carry no images (a few KB each); build `M_Stone` from the PNGs. Each cell's texture runs once along
it (v = 0 to 1), so cells tile without seams in any order (checked by tiling the exported files in the web
preview). After import, check that a straight cell runs along Unreal +X; if it runs along Y, rotate the import
by 90 degrees once in the import settings. Hazard meshes (log, bumper, geyser rim, tar puddle) are not exported
yet: rebuild them as simple shapes or ask for an export.

## 5. Materials and effects (the graded graphics, in Unreal form)

| Web | Unreal |
|---|---|
| Lava ShaderMaterial (`lava.js`) | `M_Lava`: **ready**, see 5b. Custom node with `unreal/Shaders/M_Lava_Custom.hlsl` (the web shader ported line by line), built by `unreal/Scripts/b_create_lava_material.py`. |
| Boost pad chevrons | `M_BoostPad`: Custom node or Panner on a chevron texture, emissive orange. |
| Bloom (`postfx.js`) | Built in: Post Process Volume (unbound), Bloom intensity about 0.7; emissive above 1 blooms by itself. |
| Embers (`embers.js`) | Niagara `NS_Embers`: GPU sprites, spawn in a box around the camera, rise 3 to 8 s, colour from white-orange to red, additive. |
| Lava lighting preset | Directional light warm (FFD2AA), Sky Light, Exponential Height Fog dark red-brown; the lava's emissive lights the path from below if Lumen is on. |
| Normal-mapped path | `M_Stone` with the three PNGs (one material per object, as our asset rules say). |

### 5b. M_Lava, step by step

**Automatic (preferred):** in the Unreal Editor, Tools > Execute Python Script, pick
`unreal/Scripts/b_create_lava_material.py`. It creates `/Game/World/Materials/M_Lava` (Unlit, everything in Emissive
Color), the instance `MI_Lava`, and a 400 x 400 m test plane `LavaFloor_Test` at Z = -90 in the open level. Run it
again after editing the `.hlsl` file.

**By hand (if the script cannot run):** new Material `M_Lava`, Shading Model Unlit. Add a Custom node: Output Type
CMOT Float 3, Code = the whole `.hlsl` file, inputs named exactly `UV, Time, FlowSpeed, HotColor, CoolColor, Glow`.
Wire: Absolute World Position > Component Mask (R, G) > Divide (B = 3000) > UV; Time > Time; Scalar Parameters
FlowSpeed (0.35) and Glow (1.0); Vector Parameters HotColor (1.0, 0.102, 0.005) and CoolColor (0.023, 0.004, 0.002)
through their **RGB** pins; Custom > Emissive Color.

**Look settings (Post Process Volume, Infinite Extent on):** Exposure Metering Mode Manual, Exposure Compensation
about 0 to 1 (auto exposure darkens the screen when it sees bright lava, so fix it), Bloom Intensity about 0.7.
`Glow` above 1 makes the cracks bloom more.

**Checked on the web laptop:** the HLSL compiles as standard HLSL (glslang, with the helper struct at file scope);
the colours and numbers match `lava.js`. **Not checked:** Unreal's own shader compiler and the Python script (no
Unreal here). Look at the material editor's Stats panel for errors after the first run.

**Fallback without code** (if the Custom node will not compile): two Noise nodes (Function Gradient, Levels 4,
Scale 0.0003 and 0.001) on Absolute World Position, the first panned by Time x 20 in X; Lerp between HotColor x 1.5
and CoolColor using a SmoothStep (Min 0.33, Max 0.47) of the first noise; add HotColor x 1.8 times
(1 - abs(second noise x 2 - 1)) ^ 8 for the cracks; multiply by Glow; to Emissive Color. Plainer, but the same idea.

**Performance:** the track changes during play, so lights stay Movable (no baking). Lumen makes the lava light the
path but costs fps on laptops: test Lumen on versus Global Illumination None plus a weak orange fill light, keep
whichever holds about 60 fps.

## 6. Order (playable at every step) and who does what

| # | Step | Claude (editor Python or web export) | Person in the editor |
|---|---|---|---|
| 1 | Data: DT_World, DT_Pieces, DT_Hazards | done: `b_create_world_data.py` + row JSON (section 2) | makes the 3 row structs, runs the script, checks the rows |
| 2 | Art: cell meshes, stone textures, M_Stone | done: `b_import_world_art.py` (section 4) | runs it, reads the size check in the Output Log, checks the left turn by eye |
| 3 | BP_TrackBuilder: start track, AddPiece, CanPlace, Rebuild, spline | done: `2026-12-17-bp-trackbuilder.md` (with a test track from the web code) | builds the graph, runs the test |
| 4 | OnTrack trace and ProgressAt spline | done: in the same file, section 6 | builds, tests with a dino |
| 5 | M_Lava (Custom node HLSL) and lava floor | done: `.hlsl` + Python script (5b) | runs the script, checks the look and the Stats panel |
| 6 | Hazards with BPI_HazardTarget (agree the effect struct with Moaz first) | steps, sets table values | builds the 5 children |
| 7 | Ghost, cursor, item box spots | steps | builds |
| 8 | NS_Embers, post process, lighting, M_BoostPad | steps | builds, checks fps |

If time runs short before Sunday: steps 1 to 5 are the must-have (a buildable grid track over lava), then the
hazards; ghost, cursor and embers can stay web-only. The web build stays the fallback submission.

## 7. Questions for the team

1. Who builds B's Blueprints: Adham on the Unreal laptop, or Moaz with Adham's steps? (Is Unreal installed on
   Adham's laptop?)
2. ~~Moaz: is the `ApplyHazard` interface fine?~~ Answered by his kit: use `GetHit` / `S_HazardHit` (BP_Hazard.md).
3. Lumen on or off (decide after the fps test in step 8)?
