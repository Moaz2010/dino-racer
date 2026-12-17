# BP_ItemBox and the four weapons (Egg Bomb, Tail Swipe, Roar Wave, Speed Meteor)

Web source: `src/gameplay/items.js` (`createItems`, `useItem`, `blastAt`, `findTargetAhead`, `rollItem`, `ram`,
`update`), `src/gameplay/racer.js hitRacer()`. Numbers: **DT_Weapons** (one row per weapon) and DT_Rules
(`ItemBox*`). Weapons are **on by default**; T in the lobby turns them off (`ItemsOn`).

A weapon hit always goes through `BP_DinoPawn.HitRacer(Push, H.WeaponStun, true)`: 1 s spin, then 1.2 s blink, and
it is ignored while the victim spins, blinks, is a ghost, sinks or is out.

## 1. BP_ItemBox (Actor)

Components: Scene `Root`; Static Mesh `Box` (gb_item_box, later Youssef's `item_box`), No Collision; Rotating
Movement is NOT used (we bob it ourselves).
Variables: `Base` Vector (spawn location), `Cooldown` Float, `Index` Integer (for the bob phase).

**Tick (web `update`, the boxes part):**
1. Box relative yaw += 86 deg/s * DT (1.5 rad/s); roll = Sin(Time * 1.3 + Index) * 17 deg; location Z = Base.Z +
   Sin(Time * 2 + Index) * 20.
2. If Cooldown > 0: Cooldown -= DT; `Set Actor Hidden In Game`(Cooldown > 0); return.

**Pickup** (called by BP_RoundManager `UpdateItemBoxes` each race frame, so the order matches the web):
For each racer Rc not sinking and not out: if `Distance`(Rc, box) < R.ItemBoxPickupRadius: Cooldown =
R.ItemBoxRespawn, hide; if Rc.Item is None: Rc.Item = `RollItem(RM.Position(Rc))`, Rc.ItemHeld = 0, sound for humans.
Stop at the first racer. Then every racer that holds an item: ItemHeld += DT.

**RollItem(Place) -> Name** (web `rollItem`): weights = each DT_Weapons row's OddsFirst / OddsSecond / OddsThird /
OddsFourth for that place (catch-up: racers at the back get Roar Wave and Speed Meteor more often). Roll = Random
Float in Range(0, sum); subtract weights in row order (EggBomb, TailSwipe, RoarWave, SpeedMeteor); return the row
where it drops below 0.

The RoundManager spawns the boxes at `Track.ItemSpots` in StartCountdown (when ItemsOn) and destroys them when
the course changes (web `setSpots` / `reset`).

## 2. UseItem(Rc) on BP_RoundManager (web `useItem`)

1. If Rc.Item is None OR Rc.Stun > 0 OR Rc.Sink > 0 OR Rc.Out: return false.
2. W = Rc.Item; Rc.Item = None, Rc.ItemHeld = 0; play the `attack` animation.
3. Switch on Name W: spawn `BP_Weapon_<W>` at the racer with `Owner Racer` = Rc (Expose on Spawn). Return true.

## 3. BP_Weapon_EggBomb (Actor: a real projectile, our physics feature)

Components: **Sphere Collision** `Ball` (radius Row.ProjectileRadius 40, preset `BlockAllDynamic` but ignore
Pawns: Object Type WorldDynamic, Pawn = Ignore), Static Mesh `Egg` (gb_weapon_egg) child, **Projectile Movement**
(Should Bounce true, Bounciness 0.3, Friction 0.4, **Projectile Gravity Scale = Row.ProjectileGravity / 980 = 2.245**).
Track tiles need a simple collision (the imported meshes get one by default) so the egg can land.

**BeginPlay (web `useItem` eggBomb branch):**
1. Row = DT_Weapons EggBomb. Fwd = OwnerRacer.Forward.
2. Start = Owner location + Fwd * Row.SpawnAhead + (0, 0, Row.SpawnUp). Set Actor Location.
3. VZ = Row.ProjectileUpSpeed; G = Row.ProjectileGravity. Flight = (VZ + Sqrt(VZ^2 + 2 * G * Start.Z)) / G
   (seconds until it lands).
4. Dir = Fwd; V = Max(Owner.Speed, 0) + Row.ProjectileExtraSpeed.
5. **Aim assist** (web `findTargetAhead`): Target = the nearest rival (not sinking, not out) with 400 < distance <
   Row.AimRange and Dot(Normalize(To), Fwd) > Row.AimCone. If found: To = Target.Loc - Start (Z = 0) + Target.Forward
   * Max(0, Target.Speed) * Flight (lead the target); Dir = Normalize(To); V = Clamp(Length(To) / Flight,
   Row.AimMinSpeed, Row.AimMaxSpeed).
6. ProjectileMovement `Velocity` = Dir * V + (0, 0, VZ). `Set Life Span` none (we count Age).

**Tick:** Age += DT. Victim = first racer (not owner, not sinking, not out) with XY distance < Row.HitRadius and
(Egg.Z - Racer.Z) < 260. Explode if Victim OR (Landed AND Age > 0.2) OR Age > Row.Lifetime.
`Landed` = set true in **On Projectile Bounce** (or On Component Hit) when the hit normal Z > 0.7.

**Explode (web `blastAt`):** for each racer not out with Distance < Row.Range (400): Push = Normalize(Racer - Here,
Z 0) * Row.PushSpeed (600); `HitRacer(Push)`. Spawn `NS_EggBlast` (Niagara burst, radius 400, 0.4 s). Sound.
Destroy Actor.

## 4. BP_Weapon_TailSwipe (Actor, lives 0.35 s)

BeginPlay (web tailSwipe branch): Row = TailSwipe. For each rival not out: To = Rival - Owner (Z 0); if Length <
Row.Range (420) AND Abs(dZ) < 200: `HitRacer`(Normalize(To) * Row.PushSpeed (1000)). Visual: attach to the owner,
spawn `NS_TailSwipe` (a half ring sweeping once around the dino in 0.35 s); `Set Life Span` Row.Duration.

## 5. BP_Weapon_RoarWave (Actor, lives 0.5 s)

BeginPlay (web roarWave branch): Row = RoarWave. For each rival not sinking and not out: To = Rival - Owner (Z 0),
D = Length; if D < Row.Range (1400) AND D > 1: Strength = Row.PushSpeed * (1 - D / Row.Range); N = To / D.
* D < Row.CloseRange (600): `HitRacer`(N * Strength) (spin).
* Else if Rival.Invuln <= 0 AND Rival.Ghost <= 0: Rival.PushVel += N * Strength / Rival.Mass; Rival.Vel *=
  Row.SpeedKeep (0.6).
Visual: `NS_RoarWave`, an expanding ring to 14 m in 0.5 s. `Set Life Span` Row.Duration.

## 6. BP_Weapon_SpeedMeteor (Actor attached above the racer)

BeginPlay (web speedMeteor branch): Owner.GiveBoost(Row.Duration, Meteor) and force Owner.Boost = Row.Duration,
BoostKind = Meteor. `Attach Actor To Actor` (owner, keep relative), relative location (0, 0, 320). Static Mesh
gb_weapon_meteor with an emissive material + `NS_MeteorTrail`.
Tick: spin (X 344 deg/s, Z 229 deg/s). Destroy when Owner.BoostKind != Meteor OR Owner.Boost <= 0 OR Owner sinks
or is out.

**MeteorRam(A, B)** on BP_RoundManager (web `ram`, called for every bumping pair from SeparateRacers): for
(Attacker, Victim) in (A, B) and (B, A): if Attacker.BoostKind == Meteor AND Attacker.Boost > 0:
Victim.HitRacer(Normalize(Victim - Attacker, Z 0) * Row.PushSpeed (1000)).

## 7. Test
Turn on the RoundManager's debug key that gives every human a chosen item (Level Blueprint: 1..4 sets
`Racers[0].Item`). Egg Bomb lands on a dino 20 m ahead; Tail Swipe hits a dino beside you; Roar Wave spins close
dinos and pushes far ones; Speed Meteor boosts 2.2 s and spins anyone you ram.
