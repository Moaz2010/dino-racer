# BP_Hazard_Base and the five hazards (tar, boost pad, log, bumper, geyser)

Web source: `src/world/obstacles.js` (each factory's `hit()` and `update()`, `createObstacle` for the local frame),
`src/gameplay/racer.js applyHazards()` (what each effect does to a dino), `src/gameplay/picks.js HAZARDS` (cards).
Numbers: **DT_Hazards** (one row per hazard). Owner in the team: Adham (look and timing), Moaz (effects).

Design: every hazard is the same Blueprint logic with a different Data Table row. The base class answers one
question, "does this hazard touch a dino at location L, and how?", by returning an `S_HazardHit`. The dino applies
the effect (BP_DinoPawn.md section 7). Hits are pure math in the hazard's local frame, like the web game, so no
collision setup is needed.

## 1. BP_Hazard_Base (parent class Actor, folder Blueprints/Hazards)

Components: **Scene** `Root`; **Static Mesh** `Mesh` (No Collision); **Niagara** `FX` (optional, auto activate off);
**Point Light** `Glow` (optional, for the geyser warning and the boost pad).

Variables: `RowName` Name (Instance Editable, Expose on Spawn), `Row` S_Hazard, `Racer Radius` Float (from
DT_Handling HazardRadius, 120), `PhaseOffset` Float (Expose on Spawn), `Phase` Float, `Active` Boolean,
`Warn` Float (0..1).

**BeginPlay:** `Get Data Table Row` DT_Hazards (RowName) -> Row. Active = Row.Period <= 0.

**Tick (web `update(dt, time)`):**
1. If Row.Period <= 0: Active = true, return.
2. Phase = `Fraction`((`Get Game Time in Seconds` + PhaseOffset) / Row.Period)  (web `phase()`).
3. Active = Phase >= Row.ActiveStart AND Phase <= Row.ActiveEnd.
4. Warn = `Smooth Step`(Row.WarnStart, Row.ActiveStart, Phase) (web geyser glow).
5. Call the event `OnPhase(Phase, Active, Warn)` (children animate; the base does nothing).

**GetHit(WorldLoc Vector) -> S_HazardHit (web `hits(worldPos)` + each `hit(local)`)**:
1. If NOT Active: return Hit false.
2. `Local` = `Inverse Transform Location`(Get Actor Transform, WorldLoc). Local.X = along the road (forward),
   Local.Y = across (right). (Web local frame: -Z forward, +X right; same thing.)
3. `A` = Row.SizeAlong + Row.AddRacerRadius, `C` = Row.SizeAcross + Row.AddRacerRadius.
4. Switch on Name Row.Shape:
   * **Ellipse** (tar): inside if (Local.X / A)^2 + (Local.Y / C)^2 < 1.
   * **Circle** (bumper, geyser): inside if Local.X^2 + Local.Y^2 < A^2.
   * **Box** (boost pad, log): inside if Abs(Local.X) < A AND Abs(Local.Y) < C.
5. Not inside: return Hit false.
6. Fill the S_HazardHit: Hit = true, Effect = Row.Effect, Hazard = self, and
   * **Wall** (web `bones().hit`): PX = C - Abs(Local.Y) (overlap across), PZ = A - Abs(Local.X) (overlap along).
     Push (local) = PX < PZ ? (0, Sign(Local.Y) * PX, 0) : (Sign(Local.X) * PZ, 0, 0). Convert to world with
     `Transform Direction` (actor transform).
   * **Knock** (bumper): Dir = Normalize(WorldLoc - Actor Location, Z = 0) (thrown straight away from the post).
   * others: no vector.
7. Return.

## 2. The five children (right click BP_Hazard_Base > Create Child Blueprint Class)

Each child only sets `RowName`, the mesh and its own looks. Spawned by BP_RoundManager `PlaceHazard`.

| Child | RowName | Mesh (grey box) | Effect in the dino (racer.js applyHazards) | Looks (OnPhase) |
|---|---|---|---|---|
| BP_Hazard_Tar | tar | gb_hazard_tar | top speed x0.45 while inside; Pteranodon glides over; ghosts pass | bubbles: material with panning noise, or scale 4 small discs with Sin(time) |
| BP_Hazard_BoostPad | boostpad | gb_hazard_boostpad | boost (top x1.45, held at 95%) for 0.9 s; ghosts pass | `M_BoostPad`: scrolling chevrons (port of the web ShaderMaterial, see GRAPHICS-CHECKLIST.md) |
| BP_Hazard_Log | log | gb_hazard_log | solid: pushed out, bounce 1.6 x speed into it; ghosts DO hit it | none |
| BP_Hazard_Bumper | bumper | gb_hazard_bumper | weapon-style hit: push Strength x 1.6 / sqrt(mass) = 1400 x 1.6 / sqrt(m) cm/s away, stun 0.5 s, spin | flash the band material when it hits (OnHit event) |
| BP_Hazard_Geyser | geyser | gb_hazard_geyser | while erupting (last 25% of a 3 s cycle): knocked out into a fall, tossed up 1200 cm/s; Pteranodon and ghosts immune | warning: vent glow colour = Lerp(dark red, orange, Warn), `Glow` intensity x Warn; eruption: activate the Niagara steam column (`NS_GeyserBurst`) when Active turns true |

To copy the web stomper instead of a fixed bumper, set the bumper row's Period 2.4, ActiveStart 0.589,
ActiveEnd 0.84 (the row's Notes say the same) and animate a foot in OnPhase.

## 3. Test
Place one of each by hand on L_TestTrack (set RowName) and drive through: tar slows to about 1935 cm/s, the pad
boosts, the log bounces you back, the bumper spins you away, the geyser tosses you when it erupts. Do the same with
a Pteranodon (tar and geyser do nothing) and right after a respawn (only the log still hits).
