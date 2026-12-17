# BP_TrackBuilder (the grid course, built at run time)

Web source: `src/world/course.js` (`createCourse`, `nextCell`, `plan`, `cellGeometry`, `pointInCell`, `rebuild`,
`drawHand`), `src/world/pieces.js`, `src/gameplay/courseData.js` (`racingLinePoints`), `src/gameplay/path.js`.
`scripts/build_test_track.py` is the same logic in Python (handy to compare).

Parent class: **Actor**. Place one in the level at (0, 0, 0). Folder: `/Game/DinoRacer/Blueprints`.

## 1. Components

1. Add **Scene** component `Root`.
2. Add **Instanced Static Mesh** `StraightTiles` (mesh `gb_piece_straight`, later Adham's straight tile).
3. Add **Instanced Static Mesh** `CornerTiles` (mesh `gb_piece_corner`).
4. Add **Static Mesh** `FinishTile` (mesh `gb_piece_finish`).
5. Add **Static Mesh** `LavaFloor` (engine `Plane`), location Z = `-R.LavaDepth` (-90), material `M_Lava`
   (see GRAPHICS-CHECKLIST.md). Collision: No Collision on all four (we never use physics for the track).
6. Add **Instanced Static Mesh** `GhostTiles` (same straight mesh, material `M_Ghost`: translucent, a `Color`
   vector parameter) for the build preview.

## 2. Variables

| Name | Type | Default / note |
|---|---|---|
| `Cells` | Array of S_Cell | |
| `Placed` | Array of Name | piece id per placed piece (start first) |
| `PlacedFirstCell` | Array of Integer | first cell index of each placed piece |
| `CellLookup` | Map Int Point -> Integer | grid (GX, GY) -> cell index |
| `SampleLoc` | Array of Vector | centre line points, driving order |
| `SampleYaw` | Array of Float | degrees |
| `SampleTotal` | Array of Float | cm from the start |
| `RacingLine` | Array of Vector | AI line |
| `ItemSpots` | Array of Vector | |
| `SpawnLoc` | Array of Vector | 4 start spots |
| `TotalLength` | Float | cm |
| `Rules` | S_Rules | read in BeginPlay |
| `Pieces` | Data Table ref | DT_Pieces |
| `DX` | Array of Integer | `1, 0, -1, 0` |
| `DY` | Array of Integer | `0, 1, 0, -1` |

**Direction rule** (web `course.js` `DX/DZ` and `turn()`): d = 0 +X, 1 +Y (right), 2 -X, 3 -Y. Left turn: `(d+3) % 4`,
right turn: `(d+1) % 4`. (Web dir w converts as `(4 - w) % 4`.)

## 3. BeginPlay

1. `Get Data Table Row` (DT_Rules, row `Default`) -> set `Rules`.
2. Call `ResetCourse` (below).

## 4. Functions (one function each, in this order)

### NextCell (pure) (web `nextCell`)
Inputs: `Prev` S_Cell, `HasPrev` Boolean, `Move` String. Output: S_Cell.
1. `Entry` = HasPrev ? Prev.Dir : 0 (`Select Integer`).
2. `GX` = HasPrev ? Prev.GX + DX[Prev.Dir] : 0; `GY` likewise with DY.
3. `Dir` = Move == "L" ? (Entry+3)%4 : Move == "R" ? (Entry+1)%4 : Entry (two `Select Integer` nodes; `%` node).
4. `Make S_Cell` (Finish false, Hazard false) -> return.

### PlanPiece (web `plan`)
Input: `Moves` String. Outputs: `Fits` Boolean, `NewCells` Array of S_Cell.
1. Local `Taken` = Set of Int Point. For each cell in `Cells` **except the last** (the finish moves): add (GX, GY).
2. Local `Prev` = Cells[Length-2]. Local `All` = Moves + "F" (`Append`: the finish cell must fit too).
3. `For Each` character of All (`Get Character Array From String`):
   1. `C` = NextCell(Prev, true, char).
   2. If `Taken` contains (C.GX, C.GY): return Fits = false.
   3. `For Loop` d 0..3: `N` = (C.GX + DX[d], C.GY + DY[d]). If Taken contains N **and** N != (Prev.GX, Prev.GY):
      return Fits = false. (The placement rule: touch nothing except the cell you extend from.)
   4. Add C to Taken, add C to NewCells, Prev = C.
4. Set the last NewCells element's Finish = true (`Set Array Elem` with a modified copy). Return Fits = true.

### CanPlace (pure wrapper) -> `PlanPiece(Get Data Table Row(Pieces, Id).Moves).Fits`.

### AddPiece (web `addPiece`)
Input `Id` Name. Output Boolean.
1. Row = Get Data Table Row (DT_Pieces, Id). `PlanPiece(Row.Moves)`; if not Fits return false.
2. `Remove Index` last of `Cells` (old finish). Add Id to `Placed`, `Length(Cells)` to `PlacedFirstCell`.
3. `Append` NewCells to Cells. Call `Rebuild`. Return true.

### ResetCourse (web `reset`)
1. Clear `Cells`, `Placed`, `PlacedFirstCell`.
2. Start piece: Row `start`; for each char: add `NextCell(last, has-last, char)`. Add a finish cell
   (`NextCell(last, true, "F")` with Finish = true). Placed = [start], PlacedFirstCell = [0].
3. `For Loop` 1..R.StartRandomPieces: collect hand-able rows (`Get Data Table Row Names` on DT_Pieces, keep
   `InHand` and `CanPlace`), pick one with `Random Integer in Range`, `AddPiece` (without the Rebuild until the end
   is fine, but calling it each time is simpler).
4. `Rebuild`.

### CellPoint (pure) (web `cellGeometry` + `pointInCell`)
Inputs: `C` S_Cell, `T` Float (0..1). Outputs: `Loc` Vector, `Yaw` Float.
1. `H` = R.CellSize / 2. `Centre` = (C.GX * CellSize, C.GY * CellSize, 0).
2. `A` (entry edge middle) = Centre - (DX[C.Entry], DY[C.Entry], 0) * H.
   `B` (exit edge middle) = Centre + (DX[C.Dir], DY[C.Dir], 0) * H.
3. Branch on `C.Entry == C.Dir`:
   * True (straight): Loc = `Lerp (Vector)`(A, B, T), Yaw = C.Entry * 90.
   * False (corner): `K` (arc centre, the shared corner) = A + (DX[C.Dir], DY[C.Dir], 0) * H.
     `A0` = `Atan2 (Degrees)`(A.Y - K.Y, A.X - K.X). `Sweep` = `Atan2 (Degrees)`(B.Y - K.Y, B.X - K.X) - A0, wrapped
     to -180..180 (`Normalize Axis`). `Ang` = A0 + Sweep * T. Loc = K + (cos Ang, sin Ang, 0) * H
     (`Cos (Degrees)`, `Sin (Degrees)`). Yaw = C.Entry * 90 + (C.Move == "R" ? 90 : -90) * T.

### Rebuild (web `rebuild`)
1. Clear `CellLookup`, `SampleLoc`, `SampleYaw`, `SampleTotal`, `ItemSpots`; `Clear Instances` on the tile ISMs.
2. `Total` = 0. For each cell i:
   1. Add (GX, GY) -> i to CellLookup. Cell length: straight = CellSize, corner = `PI/2 * H` (`Math Expression`
      `1.5707963 * h`). Store StartDistance = Total, Length.
   2. If i == 0 add the sample at T = 0. Then `For Loop` k 1..R.SamplesPerCell: `CellPoint(cell, k / SamplesPerCell)`;
      add Loc, Yaw, and `Total + k / SamplesPerCell * Length` to the three arrays.
   3. Total += Length.
   4. Tiles: straight and not finish: `Add Instance` to StraightTiles, transform (Centre, yaw Entry*90).
      Corner: `Add Instance` to CornerTiles, yaw = Entry*90 if Move == "L", else Entry*90 - 90 (the mesh turns left;
      a right turn is the same arc turned -90). Finish: move FinishTile to Centre, yaw Entry*90.
3. `TotalLength` = Total.
4. **Spawns** (web: `spawns`): sample index `SamplesPerCell / 2` (middle of cell 0). For each lane in R.SpawnLanes:
   SpawnLoc = SampleLoc[idx] + RightOf(SampleYaw[idx]) * lane. `RightOf(yaw)` = `Get Right Vector` of
   `Make Rotator` (0, yaw, 0).
5. **Item spots** (web: `itemBoxes`): for each placed piece p: Row = DT_Pieces[p]; if Row.ItemCell >= 0:
   ci = PlacedFirstCell[p] + ItemCell; skip if ci < R.SafeCells, or Cells[ci].Finish, or Cells[ci].Hazard.
   s = ci * SamplesPerCell + SamplesPerCell / 2. Lanes: count 3 -> (-Spacing3, 0, +Spacing3), 2 -> (-Spacing2,
   +Spacing2), 1 -> (0). Add SampleLoc[s] + RightOf(SampleYaw[s]) * lane + (0, 0, R.ItemBoxHeight).
6. **Racing line** (web `courseData.js racingLinePoints`): for each sample i:
   `Ahead` = forward vector of SampleYaw[min(i+5, last)]; `Turn` = Dot(Ahead, RightOf(SampleYaw[i]))
   (> 0 = the road turns right). `Shift[i]` = Clamp(Turn * 1000, -Max, Max) with Max = OnTrackHalfWidth - 220.
   Smooth twice: Shift[i] = average of Shift[i-5 .. i+5] (indices clamped). RacingLine[i] = SampleLoc[i] +
   RightOf(SampleYaw[i]) * Shift[i].
7. Lava floor: scale it to cover all cells plus 120 m (web `buildLavaFloor`).
8. Call the event dispatcher `OnCourseChanged` (add it: My Blueprint > Event Dispatchers) so item boxes and the
   AI refresh.

### Queries used by the dinos (web `path.js` and `course.js`)

**NearestSample** (pure): inputs `Loc` Vector, `Hint` Integer. From = Hint < 0 ? 0 : max(0, Hint-24),
To = Hint < 0 ? last : min(last, Hint+24). Loop, keep the index with the smallest `Distance 2D (Vector)` (or
`Vector Length XY` of the difference). Return it. (The hint stops a dino jumping ahead across a bend.)

**DistanceToCentre** (pure): inputs `Loc`, `Hint`. Loop i from max(0, Hint-24) to min(last-1, Hint+24):
`Find Closest Point on Segment`(Loc with Z=0, SampleLoc[i], SampleLoc[i+1]) and keep the smallest XY distance.
(The web code tests the exact arcs of the 3x3 nearby cells; with samples 1.5 m apart the segment version is within
3 cm, so it is the same rule.)

**Lateral** (pure, web `path.lateral`): `Dot(Loc - SampleLoc[i], RightOf(SampleYaw[i]))` (+ = right of the road).

**OnTrack** (pure): DistanceToCentre <= `Handling.OnTrackHalfWidth` (528 cm, read DT_Handling in BeginPlay).

**FinishIndex** (pure, web `courseData.js finishIndex`): `min(last, (Length(Cells)-1) * SamplesPerCell + 2)`.

**SafeCell** (pure, web `build.js validCell`): ci >= R.SafeCells and not Cells[ci].Finish and not Cells[ci].Hazard.

## 5. Ghost preview (web `build.js ghostPoints / showGhost`)

**ShowGhost(Id Name, Color LinearColor)**: `Clear Instances` on GhostTiles; if Id is None return. `PlanPiece`
(Row.Moves); for each new cell add a GhostTiles instance at its centre (straight mesh for straight cells; for a
corner use a second ISM `GhostCorners` with the corner mesh and the same yaw rule as Rebuild). Set the ghost
material's `Color` parameter (`Create Dynamic Material Instance` once in BeginPlay, `Set Vector Parameter Value`).
**HideGhost**: Clear Instances on both.

## 6. Test

Play: the start course (8 straight cells + 2 random pieces + finish) appears. In the Level Blueprint, press 1 to
call `AddPiece` with `left`: the finish moves to the new end and corners connect. Print `TotalLength` (the web
start course is about 120 to 140 m).
