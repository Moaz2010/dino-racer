# BP_DinoPawn (one racer: arcade handling, sink, respawn, ghost, shove, weapon hits)

Web source: `src/gameplay/racer.js` (`createRacer`, `resetRacer`, `integrateRacer`, `applyHazards`, `hitRacer`,
`fall`, `respawnPoint`, `respawn`, `giveBoost`, `shove`, `separateRacers`, `solid`), `src/gameplay/species.js`,
`src/gameplay/effects.js`. Player and AI use the **same** physics; only who fills in the controls differs.

Parent class: **Pawn**. No CharacterMovement, no physics: we move the actor ourselves, like the web game.

## 1. Components

1. Root: **Sphere Collision** `Body`, radius = 110 (H.CollisionRadius), Collision Preset `OverlapAllDynamic`
   (we only use it for overlap tests; nothing blocks).
2. Child of Body: **Scene** `Visual` (we spin and tilt this, never the root).
3. Child of Visual: **Skeletal Mesh** `Dino` (Youssef's mesh; until then a **Static Mesh** `GreyBox` with
   `gb_dino_<species>`). Location Z = 0 (origin at the feet), yaw 0 (the head points +X).
4. Child of Body: **Static Mesh** `Ring`: `gb_fx_ring`, material `M_SeatRing` (unlit, vector param `Color`).
5. Child of Body: **Widget** `NameTag`: Space = Screen, Widget Class `WBP_NameTag`, location Z = 450.
6. Child of Visual: **Niagara** `BoostFlame` (auto activate off), location (-210, 0, 70); **Niagara**
   `DriftSparks` (auto activate off), location (-130, 0, 15).
7. Class Defaults: Auto Possess AI = **Spawned**, AI Controller Class = `BP_AIController`. Tick: Start with Tick
   Enabled = true (visuals only).

## 2. Variables (web: the object returned by `createRacer`)

| Name | Type | Default | Web field |
|---|---|---|---|
| `H` | S_Handling | from DT_Handling row Default in BeginPlay | `tuning` |
| `Sp` | S_Species | set by `InitRacer` | `species` |
| `Track` | BP_TrackBuilder ref | `Get Actor Of Class` in BeginPlay | `data` |
| `Seat` | Integer | | seat index 0..3 |
| `SeatColor` | Linear Color | | `color` |
| `IsHuman` | Boolean | | `isHuman` |
| `Device` | Name | None | `device` |
| `TagName` | String | `P1`.. | `tagName` |
| `YawDeg` | Float | | `heading` (sign flipped, degrees) |
| `Vel` | Vector | 0 | `vel` (horizontal, cm/s) |
| `Speed` | Float | | `speed` (forward part) |
| `SpeedScale` | Float | 1 | `speedScale` (AI skill and catch-up) |
| `Vz` | Float | 0 | `vy` |
| `Grounded` | Boolean | true | `grounded` |
| `Airtime` | Float | | `airtime` |
| `DriftActive` | Boolean | | `drift.active` |
| `DriftDir` | Float | | `drift.dir` |
| `DriftCharge` | Float | | `drift.charge` |
| `DriftYawDeg` | Float | | `driftYaw` (visual) |
| `Boost` | Float | | `boost` (seconds left) |
| `BoostKind` | Name | None | `boostKind` (Pad, Drift, Stunt, Meteor) |
| `PushVel` | Vector | 0 | `push` (impulses added next step) |
| `Stun` | Float | | `stun` |
| `Spin` | Boolean | | `spin` |
| `Invuln` | Float | | `invuln` |
| `Ghost` | Float | | `ghost` |
| `Sink` | Float | | `sink` |
| `SinkCause` | Name | None | `sinkCause` (Lava, Geyser) |
| `Out` | Boolean | | `out` |
| `Offroad` | Boolean | | `offroad` |
| `InTar` | Boolean | | `inTar` |
| `TrackIndex` | Integer | | `trackIndex` |
| `NextCheckpoint` | Integer | | `nextCheckpoint` |
| `Finished` | Boolean | | `finished` |
| `FinishTime` | Float | | `finishTime` |
| `Item` | Name | None | `item` (EggBomb, TailSwipe, RoarWave, SpeedMeteor) |
| `ItemHeld` | Float | | `itemHeld` |
| `ShoveCooldown` | Float | | `shoveCooldown` |
| `TouchedHazards` | Array of Actor | | `hazardTypes` (first-touch events) |
| `Offscreen` | Float | | `offscreen` (match.js) |
| `Score` | Integer | | `score` |
| `RoundPoints` | Integer | | `round.points` |
| `OutOrder` | Integer | | `round.outOrder` |
| `OutCause` | String | | `round.outCause` |
| `RoundResult` | String | | `round.result` |
| `Controls` | S_Controls | | `controls` (written by the RoundManager each frame) |

Helper (pure) functions, make them first:
* `Forward` -> `Get Forward Vector`(Make Rotator(0, YawDeg, 0)). `Right` -> `Get Right Vector`(same).
* `IsSolid` (web `solid`) -> NOT Out AND Sink <= 0 AND Ghost <= 0.
* `Mass` -> Sp.Mass.

## 3. InitRacer (web `match.js createRacers`)

Inputs: Seat, SpeciesRow (Name), IsHuman, Device, Color. 1) `Get Data Table Row` DT_Species -> `Sp`. 2) Set the
grey box / skeletal mesh for that species. 3) `Create Dynamic Material Instance` on Ring, `Set Vector Parameter
Value` Color. 4) NameTag widget: `Get User Widget Object` -> cast WBP_NameTag -> `SetTag(TagName, Color)`.

## 4. ResetRacer (web `resetRacer`)

Input: SpawnLoc Vector, SpawnYaw Float. `Set Actor Location`(SpawnLoc, Z = 0), YawDeg = SpawnYaw, TrackIndex =
`Track.NearestSample(loc, -1)`, then set to zero/false: Vel, PushVel, Speed, Vz, Airtime, DriftActive,
DriftCharge, DriftYawDeg, Boost, BoostKind None, Stun, Spin, Invuln, Ghost, Sink, SinkCause, Out, Finished,
FinishTime, NextCheckpoint, Item None, ItemHeld, ShoveCooldown, Offscreen; Grounded = true; clear TouchedHazards;
`Set Actor Hidden In Game` false; Visual relative rotation (0, YawDeg, 0) in world terms (set the actor rotation
to yaw 0 once and only rotate `Visual`); PlayAnim `idle`.

## 5. StepRacer (web `integrateRacer`): the core, called by BP_RoundManager every frame

Inputs: `DT` Float. Uses `Controls`. Build it as one function with a `Sequence` node; the letters are the
Sequence outputs. Return early with a `Return Node` where the text says "stop".

**A. Out / sinking** (web lines "Falling or sinking")
1. Branch `Out` -> true: stop.
2. Branch `Sink > 0`:
   * Sink -= DT.
   * If SinkCause == Geyser: Vz -= H.Gravity * DT; AddActorWorldOffset (0, 0, Vz * DT); Visual yaw +=
     H.GeyserSpinDeg * DT.
   * Else (lava): AddActorWorldOffset((Vel * 0.3 * DT) with Z = -H.SinkSpeed * DT).
   * If Sink <= 0: call `RoundManager.OnSunk(self)` (it decides respawn or out). Stop.

**B. Timers**
1. If Stun > 0: Stun -= DT; if Stun <= 0 AND Spin: Spin = false, Invuln = H.WeaponInvuln.
   Else if Invuln > 0: Invuln -= DT.
2. Ghost -= DT if > 0; ShoveCooldown -= DT if > 0.
3. If Boost > 0: Boost -= DT; if Boost <= 0: BoostKind = None.
4. Blink: Protected = Invuln > 0 OR Ghost > 0. `Set Visibility` on Visual (propagate to children) =
   NOT Protected OR `Floor((Invuln + Ghost) * 12) % 2 == 0`.
5. Local `C` (S_Controls) = (Stun > 0 OR Finished) ? zero controls : Controls.

**C. Where are we** (web `trackIndex`, `offroad`)
1. TrackIndex = Track.NearestSample(Actor Location, TrackIndex).
2. Offroad = Track.DistanceToCentre(loc, TrackIndex) > H.OnTrackHalfWidth + H.EdgeMargin.

**D. Hazards** (web `applyHazards`): call `ApplyHazards` (section 7). If Sink > 0 after it: stop.

**E. 1. Steer first**
1. `VF` = Dot(Vel, Forward).
2. Drift start: if NOT DriftActive AND C.Drift AND Grounded AND Abs(C.Steer) > 0.2 AND VF > H.DriftMinSpeed:
   DriftActive = true, DriftDir = Sign(C.Steer), DriftCharge = 0.
3. Drift end: if DriftActive AND (NOT C.Drift OR VF < H.DriftMinSpeed * 0.7 OR Stun > 0):
   if Stun <= 0 AND DriftCharge >= H.DriftTier1: `GiveBoost`(DriftCharge >= H.DriftTier2 ? H.DriftBoost2 :
   H.DriftBoost1, Drift). DriftActive = false.
4. If DriftActive AND Grounded: DriftCharge += DT.
5. `LowSpeed` = Min(1, Abs(VF) / H.FullSteerSpeed).
6. `Turn` (deg/s) = C.Steer * H.TurnRateDeg * LowSpeed * (VF >= 0 ? 1 : -1)  (reversing flips steering).
   If DriftActive: Turn = (DriftDir * 0.6 + C.Steer * 0.6) * H.TurnRateDeg * H.DriftTurnMult.
   If NOT Grounded: Turn *= H.AirControl.
7. YawDeg += Turn * DT.
8. DriftYawDeg = `FInterp To`(DriftYawDeg, DriftActive ? DriftDir * 22.9 : 0, DT, 8)  (0.4 rad = 22.9 deg).

**F. 2. Split the velocity with the NEW facing**
1. `Fwd` = Forward, `Rt` = Right (recompute after step E7).
2. VF = Dot(Vel, Fwd); `VS` = Dot(Vel, Rt).

**G. 3. Forward**
1. `Top` = H.MaxSpeed * SpeedScale * Sp.SpeedMult; if Boost > 0: Top *= H.BoostFactor; if InTar: Top *= H.TarFactor.
2. Only if Grounded:
   1. `Drag` = H.DragOff.
   2. If C.Throttle > 0: if VF < Top: VF = Min(Top, VF + H.Accel * C.Throttle * DT). Drag = H.DragOn.
      (Throttle never pushes past top speed.)
   3. Else if C.Throttle < 0: if VF > 0: VF = Max(0, VF - H.Brake * (-C.Throttle) * DT); else VF =
      Max(-H.ReverseMax, VF - H.Accel * H.ReverseAccelMult * DT). Drag = H.DragOn.
   4. If VF < Top * 0.98 OR C.Throttle <= 0: VF -= VF * Drag * DT  (at top speed on throttle we hold it).
   5. If VF > Top: VF = `FInterp To`(VF, Top, DT, InTar ? 6 : 3)  (pushed past it: ease back).
   6. If Boost > 0 AND Stun <= 0: VF = Max(VF, Top * H.BoostHoldFraction).
   7. **4. Sideways grip**: VS = VS * Exp(-(DriftActive ? H.DriftGrip : H.Grip) * DT)
      (`Math Expression` `vs * exp(-g * dt)`).

**H. 5. Recombine and move**
1. Vel = Fwd * VF + Rt * VS + PushVel. PushVel = 0.
2. Speed = Dot(Vel, Fwd).
3. If Finished: Vel *= 1 - Min(1, H.FinishedDamp * DT).
4. `AddActorWorldOffset`(Vel * DT) (Sweep off).

**I. Vertical** (the track is flat at Z = 0; only hops and geyser tosses leave it)
1. If Grounded: set location Z = 0.
2. Else: Vz -= H.Gravity * DT; Z += Vz * DT; Airtime += DT. If Z <= 0 AND Vz <= 0: Z = 0, Grounded = true;
   if Airtime > H.StuntAirtime AND Stun <= 0: GiveBoost(H.StuntBoost, Stunt). Vz = 0, Airtime = 0.

**J. Falling** (web: "off the path = into the lava floor")
If Grounded AND Offroad AND Ghost <= 0: `Fall`(Lava). If Sink > 0: stop.

**K. Visuals**
1. If Spin: Visual relative yaw += H.SpinDeg * DT. Else: Visual world rotation yaw = YawDeg + DriftYawDeg.
2. Animation: Finished -> `win`; Spin -> `hit`; Abs(Speed) > 100 -> `run`; else `idle`. With Youssef's skeletal
   mesh: an Animation Blueprint `ABP_Dino` with a state machine reading `Speed`, `Spin`, `Finished` from this pawn
   (Try Get Pawn Owner, cast). Until then do nothing.
3. BoostFlame active while Boost > 0 (Niagara `Activate` / `Deactivate`, colour user param by BoostKind:
   Drift #4fb3ff, Pad #5cf2ff, Stunt #ffe14a, Meteor #ff4a1a: web `effects.js BOOST_COLORS`).
4. DriftSparks active while DriftActive AND DriftCharge >= H.DriftTier1 * 0.5; colour orange when
   DriftCharge >= DriftTier2, blue when >= DriftTier1, grey before (web `effects.js`).

## 6. Small functions

**GiveBoost(Seconds, Kind)** (web `giveBoost`): if Boost < Seconds: Boost = Seconds, BoostKind = Kind.

**Fall(Cause Name)** (web `fall`): if Sink > 0 OR Out: return. Sink = Rules.SinkTime (read DT_Rules too, or pass
0.7 from the RoundManager), SinkCause = Cause, DriftActive = false, Boost = 0, Spin = false. If Cause == Geyser:
Vz = H.GeyserToss. Call `RoundManager.OnFell(self, Cause)` (sound and the "SIZZLE!"/"BOOM!" pop).

**HitRacer(PushVelocity Vector, StunTime Float, DoSpin Boolean) -> Boolean** (web `hitRacer`, used by weapons and
the bumper): if Spin OR Invuln > 0 OR Ghost > 0 OR Sink > 0 OR Out: return false. Stun = Max(Stun, StunTime),
Spin = DoSpin, Vel *= H.WeaponVelocityKeep, Boost = 0, DriftActive = false, PushVel += PushVelocity. If Grounded
AND DoSpin: Grounded = false, Vz = H.WeaponHop. Return true. Default StunTime = H.WeaponStun.

**Respawn(Loc, Yaw, Index)** (web `respawn`): set location (Z 0), YawDeg = Yaw, TrackIndex = Index, Vel = 0,
PushVel = 0, Speed = 0, Vz = 0, Grounded = true, Airtime = 0, Sink = 0, SinkCause = None, Spin = false,
Stun = Rules.RespawnStun, Ghost = Rules.GhostTime + Rules.RespawnStun, show the actor.

**RespawnPoint -> Loc, Yaw, Index** (web `respawnPoint`): Spacing = Track.TotalLength / (samples - 1).
I = Max(SpawnIndex (= SamplesPerCell/2), Round(TrackIndex - Rules.RespawnBack / Spacing)). For each lane in
Rules.RespawnLanes (0, 300, -300, 500, -500): P = SampleLoc[I] + RightOf(SampleYaw[I]) * lane; take the first P
that is `Track.OnTrack` and has no hazard hit (`RoundManager.HazardsAt(P)` is empty). Yaw = SampleYaw[I].

**Shove(Racers) -> Array of BP_DinoPawn** (web `shove`): if ShoveCooldown > 0 OR Stun > 0 OR (NOT IsSolid AND
Ghost <= 0): return (none). ShoveCooldown = H.ShoveCooldown; PlayAnim attack. `Reach` = H.ShoveRange *
Sp.ShoveReachMult. For each R in Racers (not self, R.IsSolid):
1. `To` = R.Location - my Location, Z = 0. `Dist` = Vector Length.
2. Skip if Dist > Reach + H.CollisionRadius OR Abs(R.Z - my Z) > H.ShoveMaxHeightDiff.
3. If Dist < 1: To = Forward. Normalize To.
4. R.PushVel += To * H.ShoveForce * (my Mass / R.Mass). R.Stun = Max(R.Stun, H.ShoveStun * Sp.ShoveStunMult).
   R.DriftActive = false. Add R to the result.

## 7. ApplyHazards (web `applyHazards`)

1. InTar = false. If (my Z - 0) > H.HighAboveGround: clear TouchedHazards and return (flying over everything).
2. `Hits` = `RoundManager.HazardsAt(Actor Location)` (array of S_HazardHit, one per hazard touching me;
   see BP_Hazard.md `GetHit`). Local `Seen` = empty array.
3. For each Hit E:
   1. `First` = NOT TouchedHazards contains E.Hazard. Add E.Hazard to Seen. `Report` = First.
   2. Switch on Name E.Effect:
      * **Wall** (log): AddActorWorldOffset(E.Push). N = Normalize(E.Push with Z 0). Into = Dot(Vel, N).
        If Into < 0: Vel += N * (-Hazard.ForceMult * Into) (bounce 1.6 x the speed into it).
        (Walls come FIRST and are not skipped by ghosts: a ghost still bumps logs.)
      * Any other effect while Ghost > 0: Report = false, do nothing (ghosts pass through).
      * **Knock** (bumper): Report = `HitRacer`(Normalize(E.Dir, Z 0) * (Hazard.Strength * Hazard.ForceMult /
        Sqrt(Sp.Mass)), Hazard.Stun, true).
      * **Slow** (tar): if NOT Sp.CanGlide: InTar = true, else Report = false.
      * **Launch** (geyser, only returned while erupting): if Sp.CanGlide: Report = false, else `Fall`(Geyser).
      * **Boost** (pad): GiveBoost(Hazard.Duration, Pad).
   3. If Report: `RoundManager.OnHazard(self, E)` (stats and sounds).
4. TouchedHazards = Seen.

## 8. Test checklist (compare with the web game side by side)

* Full throttle from rest reaches about 4300 cm/s (Raptor 4816) in about 1 s and holds it.
* Letting go: speed decays at 1.6/s; holding steer at low speed turns slowly, at speed 189 deg/s.
* Drive off the edge: you sink 0.7 s, reappear 6 m back, blink for 1.4 s.
* Two dinos bump: the lighter one moves more (see BP_RoundManager `SeparateRacers`).
