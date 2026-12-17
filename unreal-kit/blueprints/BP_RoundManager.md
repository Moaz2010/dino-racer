# BP_RoundManager (GameMode: lobby, build, countdown, race, elimination, scores)

Web source: `src/gameplay/match.js` (the whole flow), `src/gameplay/rounds.js` (race rules and points),
`src/gameplay/build.js` + `src/gameplay/picks.js` (build phase), `src/world/course.js drawHand`.

Parent class: **Game Mode Base**. Class defaults: Player Controller Class = BP_CouchController, Default Pawn Class =
None, HUD Class = None. World Settings of the map: GameMode Override = BP_RoundManager.

The flow (web `match.js` header): **Lobby -> (Build -> Countdown -> Race -> Scores) x N -> Final**.

---------------------------------------------------------------------------------------------------------------
## Part A. Variables and BeginPlay

| Name | Type | Note (web) |
|---|---|---|
| `State` | E_MatchState | `state` |
| `Paused` | Boolean | `paused` |
| `Round` | Integer | `round` |
| `Seats` | Array of S_Seat (4) | `seats`, default species raptor, triceratops, pteranodon, trex |
| `Racers` | Array of BP_DinoPawn | `racers` (seat order) |
| `Devices` | Map Name -> S_DeviceInput | filled by BP_CouchController |
| `ConnectedDevices` | Array of Name | K1..K4, Pad1..Pad4 |
| `ItemsOn` | Boolean | `settings.itemsOn` = R.ItemsOnByDefault |
| `Autopilot` | Boolean | `settings.autopilot` (test: AI drives humans too) |
| `Timer`, `RaceTime` | Float | |
| `LastCount` | Integer | countdown digit shown |
| `OutCount` | Integer | `rounds.js outCount` |
| `WinnerByFinish` | BP_DinoPawn ref | `rounds.js winnerByFinish` |
| `MatchWinner` | BP_DinoPawn ref | |
| `R` | S_Rules | DT_Rules row Default |
| `H` | S_Handling | DT_Handling row Default |
| `Track` | BP_TrackBuilder | |
| `Cam` | BP_LeaderCamera | |
| `Hazards` | Array of BP_Hazard_Base | placed hazards (`build.js state.hazards`) |
| `ItemBoxes` | Array of BP_ItemBox | |
| `HUD`, `Lobby`, `BuildUI`, `ScoresUI` | widget refs | WBP_HUD, WBP_Lobby, WBP_Build, WBP_Scoreboard |

BeginPlay:
1. Read R and H (`Get Data Table Row`). ItemsOn = R.ItemsOnByDefault.
2. Track = Get Actor Of Class BP_TrackBuilder; Cam = Get Actor Of Class BP_LeaderCamera (spawn them if missing).
3. Create the 4 gamepad local players (BP_CouchController.md section 5).
4. Create the 4 widgets (`Create Widget`, owning player = player 0), `Add to Viewport` all, hide all but Lobby.
5. `ToLobby`.

**Tick** (web `match.js update`): 1) if Paused: return (clear one-shot flags first). 2) Switch on State:
Lobby -> `LobbyInput`; Build -> `UpdateBuild(DT)`; Countdown or Race -> `UpdateRace(DT)`; Scores -> `UpdateScores(DT)`;
Final -> if Start pressed or any human's PressConfirm: `StartMatch`. 3) `TickHazards(DT)` (animate placed hazards,
web `build.tick`). 4) Update HUD (`HUD.Refresh`). 5) **Clear one-shot flags** of every device (web
`endControlsFrame`): for each key of Devices, set every Press* to false.

---------------------------------------------------------------------------------------------------------------
## Part B. Lobby (web `match.js lobbyInput`, `renderLobby`, `toggleItems`)

`ToLobby`: Paused = false, State = Lobby, show WBP_Lobby only, `Lobby.Render(Seats, ItemsOn)`.

`LobbyInput` (each frame), for each device D in ConnectedDevices:
1. `SeatIdx` = index of the seat whose Device == D (-1 if none).
2. If SeatIdx >= 0 (already joined):
   * PressRight / PressLeft: step +1 / -1 through DT_Species rows sorted by `LobbyOrder` (wrap around).
     Re-render.
   * PressItem: leave the seat (Device = None). Re-render.
   * D starts with "Pad" and PressStart: `StartMatch`.
3. Else if PressConfirm: first seat with Device None gets D. Re-render.
4. `OnStartPressed` (Enter/Space from player 0) -> `StartMatch`. `OnToggleItems` (T) -> ItemsOn = NOT ItemsOn,
   re-render.

---------------------------------------------------------------------------------------------------------------
## Part C. Match flow

**CreateRacers** (web `createRacers`):
1. Destroy old Racers. If no seat has a device: Seats[0].Device = K1 (nobody joined: Keyboard 1 plays).
2. For i 0..3: `Spawn Actor from Class` BP_DinoPawn at Track.SpawnLoc[i]; `InitRacer`(i, Seats[i].Species,
   IsHuman = Device != None, Device, R.SeatColors[i]); TagName = "P" + (i+1); Score = 0. The AI controller
   (auto possessed) gets Skill = R.AISkill[i], Lane = R.AILanes[i]. Add to Racers.

**StartMatch** (web `startMatch`): Paused = false, CreateRacers, Round = 1, MatchWinner = None, destroy all Hazards,
`Track.ResetCourse`, set item boxes on/off, `StartBuild`.

**PlaceOnGrid**: for each racer i: `ResetRacer`(Track.SpawnLoc[i], Track.SampleYaw[SamplesPerCell/2]).

**StartBuild** (web `startBuild`): State = Build, show WBP_Build, PlaceOnGrid, Cam.Mode = Build, compute
`TopScore`/`LowScore` (for AI card choice), `BuildStart(Round)` (Part E), HUD message "ROUND n: BUILD" 1.6 s.

**StartCountdown** (web `startCountdown`): hide WBP_Build, `RespawnItemBoxes` (spawn BP_ItemBox at Track.ItemSpots if
ItemsOn), PlaceOnGrid, `ResetRound`, every racer Offscreen = 0, State = Countdown, Timer = 3.999, LastCount = 4,
RaceTime = 0, Cam.Mode = Race, `Cam.Place(0, true)`.

**ResetRound** (web `rules.reset`): OutCount = 0, WinnerByFinish = None; each racer OutOrder 0, OutCause "",
RoundPoints 0, RoundResult "".

**EndRound** (web `endRound`): State = Scores; `Order` = `ScoreRound` (Part D). Best = max Score. If Best >=
R.TargetScore: MatchWinner = first racer in Order with Score == Best (a tie goes to the better finish this round,
because Order is sorted by this round). `ScoresUI.Render("Round n: <winner> wins the round", Order)`; Timer = 0.

**UpdateScores(DT)** (web `updateScores`): Timer += DT. Ready = Timer > R.ScoresMinTime. Hint text: MatchWinner ?
"<name> reaches 10!" : Ready ? "Next round in <ceil(ScoresAutoTime - Timer)> s (shove or Enter to go now)" : "".
Skip = Ready AND (Start pressed OR any human PressConfirm). If Timer > R.ScoresAutoTime OR Skip OR (Autopilot AND
Ready): if MatchWinner: State = Final, render the final screen (racers sorted by Score). Else Round += 1, StartBuild.

**Pause** (web `setPaused`): `OnPausePressed`: ignore in Lobby, Scores, Final; else Paused = NOT Paused, show/hide
the pause panel. (Optionally `Set Game Paused`, but then this Tick stops too: keep our own flag like the web.)

---------------------------------------------------------------------------------------------------------------
## Part D. The race (web `match.js updateRace` + `rounds.js`)

**UpdateRace(DT)**, in this exact order:
1. **Countdown:** if State == Countdown: Timer -= DT; N = Ceil(Timer); if N != LastCount AND N > 0: big message
   N (0.9 s) + beep. LastCount = N. If Timer <= 0: State = Race, RaceTime = 0, message "GO!".
2. `Racing` = State == Race; if Racing: RaceTime += DT. `Lead` = `Leader()`.
3. **For each racer Rc (seat order):**
   1. Controls = zero. If Racing AND NOT Rc.Out:
      * AI (NOT IsHuman OR Autopilot): Gap = Lead valid AND Lead != Rc ? (Lead.TrackIndex - Rc.TrackIndex) *
        (R.CellSize / R.SamplesPerCell) : 0. Controls = `Rc's BP_AIController.ComputeControls(DT, Game Time, Gap)`.
      * Human: D = Devices[Rc.Device]; Controls = (Throttle D.Throttle, Steer D.Steer, Drift D.Drift);
        Rc.SpeedScale = 1.
      * WantShove = AI ? `AI.WantsShove(Racers, DT, RaceTime)` : D.PressShove. If WantShove AND Rc.Sink <= 0:
        Rc.Shove(Racers).
      * WantItem = ItemsOn AND (AI ? `AI.WantsItem(Racers)` : D.PressItem): `UseItem(Rc)` (BP_ItemBox_and_Weapons.md).
   2. Rc.Controls = Controls. `Rc.StepRacer(DT)`.
   3. If Racing: `CheckFinish(Rc)` (below).
4. `SeparateRacers` (below). For each touching pair: `MeteorRam(A, B)` (weapons guide).
5. `UpdateItemBoxes(DT)` (weapons guide).
6. Cam updates itself in its Tick.
7. **Off screen = out:** if Racing AND RaceTime > R.OffscreenCheckAfter: for each Rc not Out, not Finished, Sink <= 0:
   Rc.Offscreen = Cam.IsOnScreen(Rc.Location) ? 0 : Rc.Offscreen + DT. If Rc.Offscreen > R.OffscreenGrace:
   `KnockOut(Rc, "off screen")`.
8. If Racing AND `IsOver()`: `EndRound`.

**OnSunk(Rc)** (called by the pawn when its sink ends; web `handleEvents 'sunk'`): P = Rc.RespawnPoint. If
Cam.IsOnScreen(P.Loc): Rc.Respawn(P) (+ sound). Else `KnockOut(Rc, "fell behind")`.

**OnFell(Rc, Cause)**: pop text at the racer ("BOOM!" for Geyser, "SIZZLE!" for Lava) in its colour, sound.

**CheckFinish(Rc)** (web `rules.update`): if Rc.Finished OR Out OR Sink > 0: return. If Rc.TrackIndex >=
Track.FinishIndex AND Abs(Track.Lateral(Rc.Location, Rc.TrackIndex)) <= H.OnTrackHalfWidth + 300:
Rc.Finished = true, Rc.FinishTime = RaceTime; if WinnerByFinish is None: WinnerByFinish = Rc. Message
"<name> FINISHED!".

**KnockOut(Rc, Cause)** (web `rules.knockOut` + `match.js knockOut`): if Rc.Out OR Rc.Finished: return. Rc.Out =
true, OutCount += 1, Rc.OutOrder = OutCount, Rc.OutCause = Cause, Rc.Sink = 0, `Set Actor Hidden In Game` true.
Pop "OUT!" in its colour; message "P2 OUT!" if human.

**Progress(Rc) -> Float** (web `rules.progress`): Finished ? 1e9 - FinishTime : TrackIndex + NextCheckpoint * 0.001.

**Leader() -> BP_DinoPawn** (web `rules.leader`): the racer with the highest Progress among those NOT Out
(finished racers count: the camera stays on them).

**Position(Rc) -> Integer** (web `rules.position`): Key = Out ? -1e6 + OutOrder : Progress. 1 + number of other
racers with a larger Key.

**IsOver() -> Boolean** (web `rules.isOver`): WinnerByFinish valid -> true. Alive = racers not Out. If Racers > 1
AND Alive <= 1 -> true. If Racers == 1 AND Alive == 0 -> true. Else RaceTime > R.RoundTimeLimit.

**ScoreRound() -> Array of BP_DinoPawn** (web `rules.score`):
1. Key(Rc) = Rc == WinnerByFinish ? 3e9 : NOT Rc.Out ? 2e9 + Progress(Rc) : Rc.OutOrder.
2. Sort Racers by Key, largest first (Blueprint has no sort node for objects: a simple bubble sort with two
   `For Loop`s and `Swap` on the array works fine for 4 items).
3. For index i: Pts = i == 0 ? R.WinPoints : i == 1 ? R.RunnerUpPoints : 0. RoundPoints = Pts, Score += Pts.
   RoundResult = i == 0 ? (Rc == WinnerByFinish ? "finished first" : Rc.Out ? "last one out" : "last one standing")
   : Rc.Out ? "out (" + OutCause + ")" : "still racing".
4. Solo (1 racer) and no finisher: take the points back (only finishing scores).

**SeparateRacers** (web `separateRacers`): for each pair (A, B), i < j, both `IsSolid`:
1. `D` = B.Loc - A.Loc (Z = 0), Dist = Length. Skip if Dist < 0.01 OR Dist >= 2 * H.CollisionRadius OR
   Abs(A.Z - B.Z) > 150.
2. N = D / Dist. ShareA = B.Mass / (A.Mass + B.Mass). Overlap = 2 * Radius - Dist.
   A.AddActorWorldOffset(-N * Overlap * ShareA); B.AddActorWorldOffset(N * Overlap * (1 - ShareA)).
3. Rel = Dot(B.Vel, N) - Dot(A.Vel, N). If Rel < 0: J = (-(1 + H.Restitution) * Rel) / (1/A.Mass + 1/B.Mass);
   A.Vel -= N * J / A.Mass; B.Vel += N * J / B.Mass.
4. Remember the pair (for the meteor ram and the bump sound).

**HazardsAt(Loc) -> Array of S_HazardHit** (web `courseData.js hazardsAt`): for each H in Hazards within 1500 cm:
Hit = H.GetHit(Loc); if Hit.Hit add it.

**OnHazard(Rc, Hit)**: count it, play hit/boost sounds for humans.

---------------------------------------------------------------------------------------------------------------
## Part E. Build phase (web `build.js`, `picks.js`, `course.js drawHand`)

Extra variables: `BuildOrder` (Array of BP_DinoPawn), `Turn` Integer, `Builder` BP_DinoPawn, `Hand` Array of
S_Card, `Highlight` Integer, `Mode` E_BuildMode, `BuildTimer` Float, `Think` Float, `CursorCell` Integer,
`CursorLane` Integer (0..2), `Repeat` Float, `TopScore`, `LowScore` Integer, `Cursor` (actor with `gb_ui_cursor`).

**BuildStart(Round)** (web `start`): First = (Round - 1) % 4. BuildOrder = Racers rotated so seat First goes first
(seats First..3 then 0..First-1). Turn = 0. `StartTurn`.

**StartTurn** (web `startTurn`): Builder = BuildOrder[Turn]. `DrawHand`. Highlight = 0. Mode = Cards. BuildTimer =
R.BuildTime. Think = Random Float in Range(0.8, 1.4). `Preview`.

**DrawHand** (web `course.js drawHand` + `picks.js`): Pool = DT_Pieces rows with InHand AND Track.CanPlace(row).
Take up to R.HandPieces random ones without repeats (`Random Integer in Range`, `Remove Index`). Cards = each as
(Kind Piece, Id, DisplayName, CardText, Danger) + one hazard: a random row of DT_Hazards as (Kind Hazard, Id,
DisplayName, CardText, Danger). If the track is boxed in, the hand can hold only the hazard.

**Preview** (web `preview`): card = Hand[Highlight]. If Mode == Cards AND card.Kind == Piece: Track.ShowGhost(card.Id,
Builder.SeatColor), else Track.HideGhost. Cursor visible only in Place mode.

**UpdateBuild(DT)** (web `build.update` + `match.js updateBuild`):
1. Human = Builder.IsHuman AND NOT Autopilot. D = Devices[Builder.Device] (only the active builder's input counts).
2. BuildTimer -= DT.
3. Mode == Cards:
   * Human: PressLeft -> Highlight = (Highlight + n - 1) % n; PressRight -> (Highlight + 1) % n; either -> Preview.
     PressConfirm OR BuildTimer <= 0 -> `PlayCard` (time out plays the highlighted card).
   * AI: Think -= DT; when <= 0: Highlight = `AIChooseCard`, Preview, PlayCard.
4. Mode == Place:
   * Human: Repeat -= DT. PressLeft/PressRight -> MoveCursor(-1/+1), Repeat = 0.35. Else if Abs(D.MoveX) > 0.5 AND
     Repeat <= 0: MoveCursor(Sign(MoveX)), Repeat = 0.12 (hold to keep moving). PressUp -> CursorLane = Max(0,
     Lane - 1); PressDown -> Min(2, Lane + 1). PressConfirm OR BuildTimer <= 0 -> `PlaceHazard`.
   * AI: Think -= DT; when <= 0 -> PlaceHazard.
   * Cursor actor location = Track sample in the middle of CursorCell (index CursorCell * SamplesPerCell +
     SamplesPerCell/2) + Right * LaneOffset(CursorLane), where LaneOffset = (-1, 0, +1)[lane] * R.HazardLaneOffset.
     Cursor colour green if Track.SafeCell(CursorCell) else red; bob the pin (Sin(time * 6.7) * 40 cm).
5. Mode == Done: `StartCountdown`.
6. Camera: Cam.BuildFocus = Mode == Place ? Cursor location : the end of the course (last sample).
7. `BuildUI.Render(Hand, Highlight, BuildTimer / R.BuildTime, Builder)`.

**PlayCard** (web `playCard`): card = Hand[Highlight]; Track.HideGhost. Piece: Track.AddPiece(card.Id) (log it),
`NextTurn`. Hazard: Spot = `RandomSafeCell`; if Spot < 0: NextTurn (no free cell). Else Mode = Place, BuildTimer =
R.PlaceTime, Think = Random(0.7, 1.2); CursorCell = human ? Max(SafeCells, Cells - 3) : Spot; CursorLane = human ?
1 : Random 0..2. Preview.

**RandomSafeCell** (web `randomValidCell`): 100 tries of ci = Floor(n * Random(0.3, 0.98)) (prefers the newer end),
return the first `Track.SafeCell(ci)`; then scan down from n-2 to SafeCells; else -1.

**MoveCursor(Step)** (web `moveCursor`): repeat up to n times: ci = Clamp(ci + Step, SafeCells, n - 2); stop when
SafeCell(ci) or ci is at either end.

**PlaceHazard** (web `placeHazard` + `addHazard`): ci = CursorCell, if not SafeCell -> RandomSafeCell. If ci >= 0:
spawn the hazard Blueprint for card.Id (tar -> BP_Hazard_Tar, boostpad -> BP_Hazard_BoostPad, log ->
BP_Hazard_Log, bumper -> BP_Hazard_Bumper, geyser -> BP_Hazard_Geyser) at the cell's middle sample + lane offset,
yaw = sample yaw; set its `PhaseOffset` = Random(0, Period); add to Hazards; Track.Cells[ci].Hazard = true (item
boxes skip it). Cursor hidden. NextTurn.

**NextTurn** (web `nextTurn`): Turn += 1. If Turn >= Length(BuildOrder): Mode = Done, Builder = None, HideGhost,
hide cursor. Else StartTurn.

**AIChooseCard -> Integer** (web `picks.js aiChooseCard`): Leading = Builder.Score == TopScore AND TopScore >
LowScore; Trailing = Builder.Score == LowScore AND TopScore > LowScore. Weight per card: 1 + (Leading ? Danger *
0.6 : 0) + (Trailing ? (3 - Danger) * 0.4 : 0) + (Kind == Hazard ? 0.4 : 0). Roll = Random(0, sum of weights);
walk the cards subtracting weights; return the index where Roll drops below 0.

## Test (the same checks we ran on the web build)
* Autopilot on, 4 AI seats: a full match reaches 10 in about 8 rounds, the course grows every round.
* Builders rotate: round 2 starts with seat 2, round 3 with seat 3.
* Leave a hazard cursor alone for 10 s: it drops by itself; a card hand left for 12 s plays the highlighted card.
* Two keyboard players join with Q and Right Shift, both drive with their own keys.
