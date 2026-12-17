# BP_AIController (AI dinos fill the same controls as a keyboard)

Web source: `src/gameplay/ai.js` (`createAIBrain`, `updateAIControls`, `bad`, `aiWantsShove`, `aiWantsItem`).
Numbers: DT_Rules `AI*` fields, DT_Hazards `AIAvoidRadius`, DT_Weapons `AIRule` (text).

Parent class: **AI Controller**. BP_DinoPawn has Auto Possess AI = Spawned, so every dino gets one; for humans
its output is ignored unless Autopilot is on. No Behavior Tree: one function per frame, called by
BP_RoundManager in seat order (so it runs at the same moment as the web code).

## 1. Variables
`Skill` Float, `Lane` Float (cm) (both set by the RoundManager from R.AISkill / R.AILanes), `Phase` Float
(Random 0..10 in BeginPlay), `RLIndex` Integer (-1), `Stuck` Float, `Reverse` Float, `ReverseSteer` Float,
`Out` S_Controls, `Me` (BP_DinoPawn: `Get Controlled Pawn` cast), `Track`, `RM`, `R` (S_Rules).

## 2. Bad(P Vector, I Integer) -> Boolean (web `bad`)
1. True if Abs(Track.Lateral(P, I)) > H.OnTrackHalfWidth - 160 (too close to the edge = the lava).
2. For each placed hazard Hz in RM.Hazards with Row.AIAvoidRadius > 0: true if XY distance (Hz, P) < AIAvoidRadius.
3. For each hit in RM.HazardsAt(P): true if Effect is Wall or Slow.
4. Else false.

## 3. ComputeControls(DT, Time, Gap) -> S_Controls (web `updateAIControls`)
1. RLIndex = nearest RacingLine index to Me (same NearestSample loop as the track, on `Track.RacingLine`, hint RLIndex).
2. **Backing out:** if Reverse > 0: Reverse -= DT; return (Throttle -1, Steer ReverseSteer, Drift false).
3. `Look` = 5 + Floor(Abs(Me.Speed) * 0.0028) samples (web: 0.28 per m/s).
4. `S` = RacingLine[RLIndex + Look] (clamped). `Wobble` = Sin(Time * 0.35 + Phase) * R.AIWobble.
   `Target` = S + RightOf(Track.SampleYaw[that index]) * (Lane + Wobble).
5. **Boost pad ahead:** for each placed boost pad: Ahead = pad sample index - Me.TrackIndex; if 3 < Ahead < 22:
   Target = pad location, Aimed = true, stop looking.
6. **Dodge:** if NOT Aimed: Mid = sample at Me.TrackIndex + Look/2. Base = Target. For Shift in (0, 300, -300, 550,
   -550): Target = Base + Side * Shift; Probe = Mid location + Side * Track.Lateral(Target, nearest(Target));
   break when NOT Bad(Target) AND NOT Bad(Probe).
7. **Stay inside:** Lat = Track.Lateral(Target, ci); Max = H.OnTrackHalfWidth - R.AIEdgeKeep; if Abs(Lat) > Max:
   Target += Side(ci) * (Sign(Lat) * Max - Lat).
8. **Steer:** Want = `Find Look at Rotation`(Me, Target).Yaw. Diff = `Normalize Axis`(Want - Me.YawDeg) in degrees;
   DiffRad = Diff * 0.01745. Steer = Clamp(DiffRad * 3, -1, 1)  (+ = right, matches our input sign).
9. **Throttle:** Edge = Abs(Track.Lateral(Me, Me.TrackIndex)) / H.OnTrackHalfWidth. Throttle = Abs(DiffRad) > 0.75 ?
   0.2 : (Edge > 0.8 AND Abs(DiffRad) > 0.3) ? 0.5 : 1.
10. **Corner braking:** TurnAhead = max over k = 2, 4, .. up to Reach = 8 + Floor(Max(0, Me.Speed) * 0.0045) of
    Abs(Normalize Axis(SampleYaw[i + k] - SampleYaw[i])) in radians. If TurnAhead > 0.25: CornerSpeed =
    Lerp(R.AICornerFast, R.AICornerSlow, Min(1, (TurnAhead - 0.25) / 1.1)), else no limit. If Me.Speed >
    CornerSpeed + 300: Throttle = -1; else if Me.Speed > CornerSpeed: Throttle = 0. Drift = false.
11. **Catch-up:** Band = Clamp(Gap * R.AICatchUpMax / R.AICatchUpFullGap, 0, R.AICatchUpMax); Me.SpeedScale =
    Skill * (1 + Band)  (up to +15% at 20 m behind, keeps the pack on the shared screen).
12. **Stuck:** if Abs(Me.Speed) < 200 AND Me.Stun <= 0 AND Me.Sink <= 0: Stuck += DT else Stuck = 0. If Stuck >
    R.AIStuckTime: Stuck = 0, Reverse = R.AIReverseTime, ReverseSteer = -Sign(Diff) (or -1).
13. Return (Throttle, Steer, false).

## 4. WantsShove(Racers, DT, RaceTime) -> Boolean (web `aiWantsShove`)
If Me.ShoveCooldown > 0 OR Me.Stun > 0 OR RaceTime < R.AIShoveDelay: false. Reach = H.ShoveRange *
Sp.ShoveReachMult. For each rival Rv (not out, not sinking, not ghost) with 1 < Dist <= Reach: To = Normalize;
Travel = H.ShoveForce * (Me.Mass / Rv.Mass) / H.Grip (how far the push slides); NewLat = Track.Lateral(Rv,
Rv.TrackIndex) + Dot(To, Side(Rv.TrackIndex)) * Travel. OffEdge = Abs(NewLat) > H.OnTrackHalfWidth. Blocking =
Dot(To, Me.Forward) > 0.8 AND Dist < 400. Return true if (OffEdge AND Random < 3 * DT) OR (Blocking AND Random <
1.5 * DT) (a small chance per second so it does not fire the instant anyone is in range).

## 5. WantsItem(Racers) -> Boolean (web `aiWantsItem`)
If Me.Item is None OR Me.Stun > 0 OR Me.Sink > 0: false. If Me.ItemHeld > R.AIItemHoardTime: true (no hoarding).
For each rival (not out, not sinking): To, Dist, Ahead = Dot(To, Me.Forward). Count Near (Dist < 1400).
EggBomb: Ahead > 500 AND Dist < 4000 AND Ahead / Dist > 0.93 -> true. TailSwipe: Dist < 380 -> true. RoarWave:
Dist < 700 -> true. After the loop: RoarWave AND Near >= 2 -> true; SpeedMeteor AND ItemHeld > 0.8 AND NOT
Me.Offroad -> true. Else false.

## 6. Test
Four AI seats with Autopilot on: they brake into corners (about 3000 cm/s on gentle bends, 1700 on sharp ones),
steer around tar and logs, drive over boost pads, and a match finishes on its own.
