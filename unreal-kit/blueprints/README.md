# Blueprint build guides

One guide per Blueprint. Each one is a numbered, click-by-click list that rebuilds our web game's logic in
Unreal, and every part names the JavaScript it comes from (file and function), so you can open the web code side
by side when something behaves differently.

## Build order (each step is playable or testable)

| # | Guide | What you can test after it |
|---|---|---|
| 0 | This page: shared enums and structs | nothing yet (types only) |
| 1 | [BP_TrackBuilder](BP_TrackBuilder.md) | the course appears at run time; cells, samples, progress |
| 2 | [BP_DinoPawn](BP_DinoPawn.md) (handling part) + [BP_CouchController](BP_CouchController.md) | drive one dino with WASD |
| 3 | [BP_LeaderCamera](BP_LeaderCamera.md) | the shared top-down camera follows you |
| 4 | [BP_RoundManager](BP_RoundManager.md) parts A to D | sink, respawn, off-screen out, rounds, scores, 4 players |
| 5 | [BP_RoundManager](BP_RoundManager.md) part E (build phase) | 3-card hands, ghost preview, hazard cursor |
| 6 | [BP_Hazard](BP_Hazard.md) (base + tar, boost, log, bumper, geyser) | hazards placed in the build phase work |
| 7 | [BP_ItemBox and BP_Weapon_*](BP_ItemBox_and_Weapons.md) | weapons |
| 8 | [BP_AIController](BP_AIController.md) | AI fills empty seats |
| 9 | [WBP widgets](WBP_Widgets.md) | lobby, build cards, HUD, scoreboard |

## How to read the guides

* **Node names** are written exactly as you type them in the right-click search box: `Get World Delta Seconds`,
  `Vector Length XY`, `FInterp To`, `Break S_Handling`.
* **Math Expression node:** for long formulas the guide gives a `Math Expression` (right click > "Add Math
  Expression", type the formula as its name, for example `vs * exp(-grip * dt)`). It makes one node with an
  input pin per variable. If it rejects a function name, build it from the node in brackets after it.
* **Units:** centimetres, seconds, degrees. Every number comes from the Data Tables (never type a tuning number
  into a graph). `H.` means a field of the `Handling` variable (a `S_Handling` row), `R.` a field of `Rules`
  (`S_Rules`), `Sp.` the dino's `S_Species` row.
* **Axes:** X forward, Y right, Z up. **Yaw + = turn right.** The web code uses heading + = turn left, and
  steer +1 = left; we flip both once, in the input (Steer +1 = right), so every formula below keeps its shape.
* **Who ticks:** only `BP_RoundManager` ticks the race. It calls each dino's `StepRacer` in seat order, then
  `SeparateRacers`, items, events and the camera, exactly like `match.js updateRace()`. Dinos do not use their own
  Event Tick for gameplay (only for visuals). This keeps the order identical to the web game.

## Shared types (create these first, in /Game/DinoRacer/Blueprints)

Right click > Blueprint > **Enumeration** / **Structure**. Names must match.

**E_MatchState** (Enumeration): `Lobby`, `Build`, `Countdown`, `Race`, `Scores`, `Final`
(web: `match.js` `state`).

**E_BuildMode** (Enumeration): `Idle`, `Cards`, `Place`, `Done` (web: `build.js` `state.mode`).

**S_Controls** (Structure): `Throttle` Float (-1..1), `Steer` Float (-1..1, + = right), `Drift` Boolean
(web: `racer.js` `controls`).

**S_DeviceInput** (Structure), one per input device, filled by BP_CouchController (web: `controls.js`):
`Steer` Float, `Throttle` Float, `Drift` Boolean, `MoveX` Float, `MoveY` Float, and one-shot flags (true for one
frame) `PressLeft`, `PressRight`, `PressUp`, `PressDown`, `PressConfirm`, `PressShove`, `PressItem`, `PressStart`
(all Boolean).

**S_Seat** (Structure): `Device` Name (`None` = AI, else `K1`..`K4` or `Pad1`..`Pad4`), `Species` Name
(row of DT_Species) (web: `match.js` `seats`).

**S_Cell** (Structure): `GX` Integer, `GY` Integer, `Entry` Integer, `Dir` Integer, `Move` String (`F`, `L`,
`R`), `Finish` Boolean, `Hazard` Boolean, `StartDistance` Float, `Length` Float (web: `course.js` `cells`).

**S_Card** (Structure): `Kind` Name (`Piece` or `Hazard`), `Id` Name, `DisplayName` String, `Text` String,
`Danger` Integer (web: `picks.js` `cardForPiece` / `cardForHazard`).

**S_HazardHit** (Structure): `Hit` Boolean, `Effect` Name, `Push` Vector, `Dir` Vector, `Hazard` (Object
reference, Actor) (web: the effect objects returned by `obstacles.js` `hits()`).

## Project settings to check once

* Maps & Modes: Default GameMode = `BP_RoundManager`, Editor/Game Default Map = `L_TestTrack` (or your real map).
* Maps & Modes > Local Multiplayer: **Use Splitscreen = off**, **Skip Assigning Gamepad to Player 1 = on**
  (so Keyboard players live on player 0 and pad N on player N+1). `setup_project.py` tries to set these.
* BP_RoundManager class defaults: Player Controller Class = `BP_CouchController`, Default Pawn Class = **None**,
  HUD Class = None (we use widgets).
* Editor Preferences > Level Editor > Play: Esc stops Play In Editor, so test pause with **P**.
