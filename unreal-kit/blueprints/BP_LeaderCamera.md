# BP_LeaderCamera (one shared top-down camera on the leader)

Web source: `src/gameplay/camera.js` (`createLeaderCamera`, `leaderCameraTuning`), `src/gameplay/match.js`
(`leaderFocus`, `onScreen`, `updateBuild` camera lines).

Parent class: **Actor**. Place one in the level (or the RoundManager spawns it).

## 1. Components
1. **Scene** `Root`. 2. **Camera** `Cam`: Field Of View = `R.CamFOVHorizontal` (85.57 = the web's 55 degrees
   vertical at 16:9), Constrain Aspect Ratio off. 3. Optional **Post Process** settings live on the camera
   (bloom for the lava, see GRAPHICS-CHECKLIST.md).

## 2. Variables
`R` (S_Rules), `RM` (BP_RoundManager ref), `Track` (BP_TrackBuilder ref), `CamYaw` Float, `Target` Vector,
`Mode` Name (`Race` or `Build`), `BuildFocus` Vector.

## 3. BeginPlay
Read DT_Rules row Default into `R`. Cache RM (`Get Game Mode` cast) and Track (`Get Actor Of Class`).

## 4. Function `Place(DT Float, Snap Boolean)` (web `createLeaderCamera place()`)
1. `Lead` = `RM.Leader()` (furthest racer not out, see BP_RoundManager). If invalid: return.
2. `RoadYaw` = Track.SampleYaw[ Min(last, Lead.TrackIndex + R.CamHeadingAhead) ].
3. `Diff` = `Normalize Axis`(RoadYaw - CamYaw). CamYaw = Snap ? RoadYaw : CamYaw + Diff * (1 - Exp(-R.CamTurnLag * DT)).
4. `Want` = Lead.Location + Lead.Vel * R.CamLead (look slightly ahead of its motion).
5. Target = Snap ? Want : `Lerp (Vector)`(Target, Want, 1 - Exp(-R.CamFollow * DT)).
6. `F` = (Cos(CamYaw), Sin(CamYaw), 0) (`Cos (Degrees)`, `Sin (Degrees)`).
7. Camera location = Target - F * R.CamBack + (0, 0, R.CamHeight).
8. Camera rotation = `Find Look at Rotation`(camera location, Target). (Because the camera sits 6 m behind along
   the road, this gives yaw = CamYaw and pitch about -84.8: screen up = down the road, as in the web game.)
9. `Set Actor Location And Rotation`.

## 5. Build view (web `match.js updateBuild`)
Function `PlaceBuild(DT)`: Want = BuildFocus + R.BuildCamOffset; location = Lerp(current, Want, 1 - Exp(-R.BuildCamLerp * DT));
rotation = Find Look at Rotation(location, BuildFocus).

## 6. Tick
`Mode == Build` -> PlaceBuild(DT), else Place(DT, false). Call `Place(0, true)` (snap) from the RoundManager when the
countdown starts (web `leaderCam.snap()`).

## 7. On screen test (web `match.js onScreen`, used for elimination and respawn)
Function on BP_RoundManager or here, `IsOnScreen(Loc) -> Boolean`:
1. `PC` = Get Player Controller 0. `Get Viewport Size`.
2. `Project World to Screen`(PC, Loc + (0, 0, 100)) -> ScreenPos, Success. If not Success: return false.
3. Margin in pixels: project Loc + Cam right vector * R.OnScreenRadius as well; Margin = distance between the two
   screen points (the radius 1.6 m as seen on screen).
4. Return ScreenPos.X >= -Margin AND ScreenPos.X <= SizeX + Margin AND ScreenPos.Y >= -Margin AND ScreenPos.Y <= SizeY + Margin.
(The web code tests a 1.6 m sphere against the camera frustum; this is the same test in screen space.)

## 8. Test
Drive away from three AI dinos: they fall off the screen edge and are knocked out 0.15 s later. At 1280 x 720 one
cell (1200 cm) should look about 120 px tall, as in the spec.
