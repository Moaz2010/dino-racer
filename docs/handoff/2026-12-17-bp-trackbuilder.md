# BP_TrackBuilder, step by step (Unreal port step 3)

**Owner:** B (Adham). **For:** whoever builds B's Blueprints in the Unreal project. **Mirrors:** `src/world/course.js`
(same function names, so the web and Unreal versions can be compared line by line).
**Before this:** steps 1 and 2 of the port plan (`docs/handoff/2026-12-17-world-to-unreal.md`): the three Data
Tables and the four `SM_Cell_*` meshes must exist. **Not tested in Unreal yet:** written on the web laptop. The
test track in section 9 comes from the real web code, so compare your numbers with it. The steps in sections 2 to 5
were also run as a small Python copy of the graphs on the web laptop: they give exactly the numbers in section 9.

How to read the node chains: `A > B` means "the output of A goes into B". Node names are the ones you type in the
Blueprint right-click search box.

## 0. The rules in one picture

* The world is a grid of 1200 x 1200 cm cells. A cell is a grid point `(GX, GY)`; its centre is
  `(GX x 1200, GY x 1200, 0)`.
* Every cell is entered from one side and left from another. A direction is a number 0 to 3:

| Dir | Drives towards | Step (GX, GY) | Mesh yaw |
|---|---|---|---|
| 0 | +X | (+1, 0) | 0 |
| 1 | -Y (left of the start) | (0, -1) | -90 |
| 2 | -X | (-1, 0) | 180 |
| 3 | +Y (right of the start) | (0, +1) | 90 |

* A move is a letter: `F` keeps the direction, `L` turns left (Dir + 1), `R` turns right (Dir + 3), always mod 4.
* A piece is a string of moves (`left` = `LF`). One cell per letter. A **finish cell** (`F`) always sits after the
  last piece and moves on when a piece is added.
* **Placement rule:** a new cell may not be on a used cell, and may not touch (share an edge with) a used cell,
  except the cell it comes from. The current finish cell does not count as used (it is about to move).

## 1. Make the Blueprint

1. Content Browser > `/Game/World/Blueprints` > right click > Blueprint Class > **Actor** > name `BP_TrackBuilder`.
2. Make the struct **S_Cell** (right click > Blueprint > Structure) in `/Game/World/Data`:

| Member | Type | Meaning |
|---|---|---|
| GX | Integer | grid X |
| GY | Integer | grid Y |
| Entry | Integer | direction it is entered with (0 to 3) |
| Exit | Integer | direction it is left with |
| Move | String | F, L or R |
| bFinish | Boolean | the finish cell |
| HazardType | Name | None, or a DT_Hazards row (step 6 of the port plan) |
| HazardLane | Float | cm, + = right |
| Start | Float | spline distance where the cell begins (cm), set by Rebuild |

3. **Components** (Add button, top left), all under DefaultSceneRoot:

| Component | Type | Settings |
|---|---|---|
| ISM_Straight | Instanced Static Mesh | Static Mesh `SM_Cell_Straight` |
| ISM_TurnLeft | Instanced Static Mesh | `SM_Cell_TurnLeft` |
| ISM_TurnRight | Instanced Static Mesh | `SM_Cell_TurnRight` |
| ISM_Finish | Instanced Static Mesh | `SM_Cell_Finish` |
| Spline | Spline | (filled by Rebuild) |
| LavaFloor | Static Mesh | `/Engine/BasicShapes/Plane`, material `MI_Lava`, Location Z = -90, Collision: No Collision |

   On the four ISM components: Collision Presets > Custom, Object Type WorldStatic, **Track** channel = Block.

4. **Variables** (My Blueprint panel > + Variable):

| Variable | Type | Default |
|---|---|---|
| Cells | S_Cell, **Array** | empty |
| Taken | IntPoint, **Set** | empty (if your engine will not make a Set of IntPoint, use a Set of String with keys like `"3,-1"`) |
| Placed | S_Placed, **Array** (make S_Placed: PieceId Name, FirstCell Integer, Count Integer) | empty |
| World | S_World | (filled in BeginPlay) |
| MeshYawOffset | Float | 0 (90 only if the import script said the straight cell runs along Y) |
| CellSamples | Integer | 8 (spline points per cell, the same as the web PER_CELL) |

## 2. Small helper functions (make these first)

Make each one with My Blueprint > Functions > +. Tick **Pure** where it says so (pure = no white exec pins).

**StepOf (Pure).** Input `Dir` (Integer). Output `Step` (IntPoint).
`Select` node on Dir (Integer index, 4 options): (1,0), (0,-1), (-1,0), (0,1) > Make IntPoint > Return.

**Turn (Pure).** Inputs `Dir` (Integer), `Move` (String). Output `NewDir` (Integer).
Add = 1 if Move is "L", 3 if "R", else 0: two `Equal (String)` nodes, each driving a `Select Int` (pick 1 or 0,
pick 3 or 0), added together. NewDir = `(Dir + Add) % 4` (an `Add` node, then a `%` node).

**DirYaw (Pure).** Input `Dir`. Output `Yaw` (Float). `Select Float` on Dir: 0, -90, 180, 90.

**CellCentre (Pure).** Input `Cell` (S_Cell). Output Vector `(GX x 1200, GY x 1200, 0)` (Break S_Cell >
two `Multiply` by World.Cell > Make Vector, Z = World.PathTopZ).

**NextCell (Pure).** Inputs `Prev` (S_Cell), `HasPrev` (Boolean), `Move` (String). Output `Cell` (S_Cell).
* Entry = HasPrev ? Prev.Exit : 0
* GX, GY = HasPrev ? Prev + StepOf(Prev.Exit) : (0, 0)
* Exit = Turn(Entry, Move)
* Move = Move, bFinish = false, HazardType = None
(The web version: `nextCell()` in `course.js`.)

**KeyOf (Pure).** Input `Cell`. Output IntPoint (GX, GY). (Or the String `"GX,GY"` if you use a String set.)

## 3. PlanCells: does a piece fit? (the placement rule)

Function **PlanCells**. Input `PieceId` (Name). Outputs `NewCells` (S_Cell array), `Ok` (Boolean).
This is the longest graph (about 25 nodes). Web version: `planCells()`.

1. `Get Data Table Row` (DT_Pieces, Row Name = PieceId). Not found > return Ok = false.
2. Local variable `Used` (Set of IntPoint) = keys of all Cells **except the last one** (the finish cell):
   `For Each Loop` over Cells with `Index < Length(Cells) - 1` > `Add` KeyOf(cell) to Used.
3. Local `Prev` = Cells[Length - 2] (the last real cell). Local `Moves` = row.Moves + `"F"` (`Append`).
4. Local `Ok` = true. `For Each Character` over Moves (Get Character Array from the string, then For Each):
   * `C` = NextCell(Prev, true, character)
   * Bad if `Used Contains KeyOf(C)`
   * Bad if any of the 4 neighbours `KeyOf(C) + StepOf(d)` for d = 0..3 is in Used **and is not KeyOf(Prev)**
     (a For Loop 0 to 3 with a Branch inside)
   * If bad > Ok = false (keep looping: the ghost in step 7 wants every cell)
   * `Add` KeyOf(C) to Used, `Add` C to NewCells, Prev = C
5. Set the last NewCells item's bFinish = true (`Set Array Elem` with a changed copy). Return NewCells, Ok.

**CanPlace (Pure-ish, not Pure because of the loop).** Input PieceId > PlanCells > return Ok.

## 4. Adding pieces

**AppendRaw** (no check, only for the start piece). Input PieceId.
`Add` to Placed (PieceId, FirstCell = Length(Cells), Count = Length(Moves)); for each letter `Add` NextCell(last
cell, HasPrev = Length(Cells) > 0, letter) to Cells; then add one more NextCell(last, true, "F") with bFinish = true.

**AddPiece**. Input PieceId. Output Boolean.
1. PlanCells(PieceId). Not Ok > return false.
2. `Remove Index` Length(Cells) - 1 (the old finish cell).
3. `Add` to Placed: PieceId, FirstCell = Length(Cells), Count = Length(NewCells) - 1.
4. `Append` NewCells to Cells. Call **Rebuild**. Return true.

**ResetTrack** (call it from BeginPlay). Clear Cells and Placed. AppendRaw("start"). Then `For Loop` 1 to
World.StartRandomPieces: make a list of the DT_Pieces rows with InHand = true whose CanPlace is true, pick one with
`Random Integer in Range`, then do steps 1 to 4 of AddPiece without Rebuild. Finally Rebuild once.

**DrawHand**. Output `Pieces` (Name array, up to 2), `Hazard` (Name).
Pool = in-hand rows that CanPlace; take 2 at random without repeats (`Random Integer`, `Remove Index`); Hazard = a
random row name of DT_Hazards. Fewer than 2 pieces is allowed (the track is boxed in: gameplay skips to the hazard).

**BeginPlay:** `Get Data Table Row` (DT_World, "Default") > Set World > ResetTrack.

## 5. Rebuild: meshes, spline, start and item spots

Function **Rebuild**. Web version: `rebuild()`. Order:

1. `Clear Instances` on the four ISM components. `Clear Spline Points` on Spline. Empty Taken.
2. **Meshes.** For Each Cells (with index):
   * Transform: Location = CellCentre(cell), Rotation = (0, 0, DirYaw(Entry) + MeshYawOffset), Scale 1.
   * Which ISM: bFinish > ISM_Finish; else Move "L" > ISM_TurnLeft; "R" > ISM_TurnRight; else ISM_Straight.
   * `Add Instance` (World Space ticked). `Add` KeyOf(cell) to Taken.
3. **Spline points.** For Each Cells (with index i): for k = (i == 0 ? 0 : 1) to CellSamples:
   `PointInCell(cell, k / CellSamples)` (divide as Floats) > `Add Spline Point` (Coordinate Space World,
   Update Spline **off**) > `Set Spline Point Type` (the new point's index, **Linear**). 8 straight bits per turn
   are close enough to the circle (1.5 cm shorter per turn). After the loop: `Update Spline`.
   Then each cell's **Start**: cell i begins at spline point `i x CellSamples`, so
   Start = `Get Distance Along Spline at Spline Point` (i x CellSamples). Write it back with `Set Array Elem`.
   Keep BP_TrackBuilder at location 0, 0, 0 with no rotation (the points are in world space).
4. **PointInCell (Pure)**. Inputs Cell, T (0 to 1). Output Vector. Web version: `pointInCell()`.
   * A = CellCentre - StepOf(Entry) x 600 (middle of the entry edge), B = CellCentre + StepOf(Exit) x 600.
   * Straight (Entry == Exit): `Lerp (Vector)` A to B by T.
   * Turn: K = A + StepOf(Exit) x 600 (the shared corner = circle centre, radius 600).
     A0 = `Atan2 (Degrees)` (A.Y - K.Y, A.X - K.X); Sweep = `Normalize Axis`(Atan2(B.Y - K.Y, B.X - K.X) - A0)
     (comes out +90 or -90). Angle = A0 + Sweep x T. Point = K + (`Cos (Degrees)` Angle, `Sin (Degrees)` Angle, 0)
     x 600.
5. **Spawn slots** (for Moaz's race start): middle of cell 0 = `Get Location at Distance Along Spline` (600);
   right = `Get Right Vector at Distance Along Spline` (600); slots = middle + right x (-360, -120, 120, 360),
   facing `Get Rotation at Distance Along Spline` (600). Save as a Transform array `Spawns`.
6. **Item box spots:** For Each Placed > row = DT_Pieces[PieceId]; if row.ItemCell >= 0: cell index
   `CI = FirstCell + ItemCell`; skip if CI < World.NoHazardCells, the cell is the finish, or it has a hazard.
   D = Cells[CI].Start + (cell length / 2). Point = location at D, Right = right vector at D. Lanes =
   World.ItemLanes3 if ItemCount is 3, ItemLanes2 if 2, else {0}. Each spot = Point + Right x lane + (0, 0,
   World.ItemBoxZ). Save as a Vector array `ItemSpots` (Moaz spawns the boxes there).
7. **Hazards:** for each cell with a HazardType: spawn `BP_Hazard_<Type>` at the middle of the cell + Right x lane
   (step 6 of the port plan; leave an empty function `SpawnHazards` for now and call it here).
8. **Lava floor:** find the smallest and largest GX and GY in Cells. LavaFloor location = middle of that box x
   1200, Z = World.LavaZ; scale X and Y = (size in cells + 10) x 12 (the engine plane is 100 cm, so scale 12 =
   one cell). M_Lava uses world position, so stretching the plane does not stretch the lava.

## 6. OnTrack and ProgressAt (port step 4, small enough to do now)

**OnTrack (Pure).** Input Location. `Line Trace By Channel` (Track) from Location + (0, 0, 200) to
(Location.X, Location.Y, **-20**). Return Hit. (Not lower than -20: the rock sides flare out under the edge.)

**ProgressAt (Pure).** Input Location. `Find Input Key Closest to World Location` > `Get Distance Along Spline at
Spline Input Key` > return it (cm from the start line). **CellAt**: the last cell whose Start <= that distance.

## 7. PlaceHazard and CanPlaceHazard (ready for step 6)

**CanPlaceHazard.** Inputs Type, CellIndex. True if CellIndex >= World.NoHazardCells, the cell is not the finish
and has no HazardType.
**PlaceHazard.** If CanPlaceHazard: lane = row.DefaultLane x (LaneAlternates and CellIndex is odd ? -1 : 1);
set the cell's HazardType and HazardLane (`Set Array Elem`), then Rebuild.

## 8. What to show (debug)

Add a `Draw Debug` toggle: in Rebuild, if on, `Draw Debug Box` around every cell (green, 1200 x 1200) and
`Draw Debug Sphere` at every ItemSpots point. Makes mistakes in the grid easy to see.

## 9. Test track (numbers from the web code)

Make a test function **RunTest** (Call In Editor ticked, so it is a button in the Details panel):
`Cells` empty > AppendRaw("start") > AddPiece straight, straight, left, left, sRight, right. Then compare:

| Check | Expected |
|---|---|
| Number of cells | 21 (8 start + 6 pieces x 2 + 1 finish) |
| Cell 12 | GX 12, GY 0, Entry 0, Exit 1, Move L |
| Cell 14 | GX 12, GY -2, Entry 1, Exit 2, Move L |
| Cell 16 | GX 10, GY -2, Entry 2, Exit 1, Move R |
| Cell 17 | GX 10, GY -3, Entry 1, Exit 2, Move L |
| Cell 20 (finish) | GX 9, GY -5, Entry 1, Exit 1, bFinish |
| Spline length | about 23,905 cm (web, true circles: 23,912 cm) |
| End of the track (exit edge of cell 20) | (10800, -6600) |
| Spawns | (0, -360), (0, -120), (0, 120), (0, 360) |
| Item spots (X, Y; Z = 120), 15 of them | cell 5: (6000, -320), (6000, 0), (6000, 320); cell 9: (10800, -320 / 0 / 320); cell 11: (13200, -320 / 0 / 320); cell 13: (14180, -1200), (14620, -1200); cell 15: (13200, -2180), (13200, -2620); cell 19: (10580, -4800), (11020, -4800) |

Then AddPiece left, left (both fit; 25 cells, the finish at GX 7, GY -3). Now **CanPlace** must say:

| straight | long | left | right | sLeft | sRight |
|---|---|---|---|---|---|
| false | false | false | **true** | false | **true** |

(`straight` would run into cell 7 of the start; that is the placement rule working.)
