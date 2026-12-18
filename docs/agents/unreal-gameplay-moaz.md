# Unreal guide, person C: Moaz (gameplay and weapons)

Read `docs/agents/unreal-rules.md` first (folders, contracts, git). This page is your part only. The spec for
every rule and number: `unreal-kit/blueprints/BP_DinoPawn.md`, `BP_CouchController.md`, `BP_LeaderCamera.md`,
`BP_RoundManager.md`, `BP_ItemBox_and_Weapons.md`, `BP_AIController.md`, `WBP_Widgets.md`, and the web code in
`src/gameplay/`. Where they differ from the interfaces, the interfaces win.

## First prompt for your Claude (in the Unreal editor)

> Read CLAUDE.md, STATUS.md, docs/agents/unreal-rules.md and docs/agents/unreal-gameplay-moaz.md in the dino-racer
> repo. I am person C (Moaz, gameplay and weapons). My own Unreal project is at <path>. Work only in
> /Game/DinoRacer/Gameplay (and the shared base, which I keep). Continue from the first unchecked task.

## You own

`/Game/DinoRacer/Gameplay/` and the **shared base** (`Data/`, `Input/`, `Interfaces/`, `Meshes/Greybox/`,
`Materials/`, `Maps/L_TestTrack`). Any base change: tell A and B in STATUS.md and the team chat, additive only.

## The two switches (merge points)

* `BP_RoundManager.TrackClass` (Actor class, must implement BPI_Track): `Gameplay/Stubs/BP_TrackStub` until merge,
  then `World/BP_TrackBuilder`. The round manager spawns it and talks to it only through BPI_Track.
* `BP_DinoPawn.DinoVisualClass` (Actor Component class, implements BPI_DinoVisual):
  `Gameplay/Stubs/BPC_DinoVisual_Stub` until merge, then `Dinos/BPC_DinoVisual`. The pawn adds it at BeginPlay
  and calls only the interface. The pawn owns `Visual` (Scene) > Skeletal Mesh tagged `DinoMesh`, the seat ring
  and the name tag.

## Tasks (in order, each playable)

1. [ ] Stubs: `BP_TrackStub` implements BPI_Track on a fixed course (the 22 cells of L_TestTrack: spline through
   the cell centres, OnTrack = within `OnTrackHalfWidth` of it, spawns, item spots; build functions can do the
   minimum). `BPC_DinoVisual_Stub` plays the imported clips directly (idle/run by speed, one-shots).
2. [ ] `BP_DinoPawn` handling (web `racer.js integrateRacer`) + `BP_CouchController` for keyboard 1: drive one dino
   on L_TestTrack with the web numbers from `DT_Handling` (top 3010 cm/s, steer 189 deg/s, grip 7/s, drift).
3. [ ] `BP_LeaderCamera`: shared top-down camera on the leader (`DT_Rules Cam*`: 37 m up, 20 m back, FOV 72.7
   horizontal).
4. [ ] Off track: sink 0.7 s, respawn 6 m back, stun, ghost; off screen: out (grace 1.5 s for the first 15 s, then
   0.6 s, check from 4 s).
5. [ ] `BP_RoundManager` (GameMode): lobby, build, countdown, race, scores (+3 / +1, first to 10), final.
6. [ ] Shove (range 700 cm, push 4200 cm/s x mass ratio, stun 0.3 s, cooldown 2.2 s).
7. [ ] Weapons, on by default, none before 6 s: `BP_ItemBox` (odds by place from `DT_Weapons`), Egg Bomb
   (projectile), Tail Swipe, Roar Wave, Speed Meteor (1.5 s boost); weapon hit = 0.7 s spin, speed x0.5.
8. [ ] Hazard effects from `BPI_Track.HazardsAt` (slow, boost, wall, knock, launch).
9. [ ] Up to 4 local players (keyboards K1 to K4 + pads), AI for empty seats.
10. [ ] HUD and menus (lobby, cards, scores, final), sounds.

## Full scope for an autonomous run (see unreal-autonomous.md)

Everything that belongs to "the game" is yours; finish all of it before stopping:
* **Mechanics:** every task above, with the web numbers (Data Tables), walls on/off rule (`BPI_Track.SetWalls`,
  bounce from `GetTrackInfo` Lateral), world picker (`SetTheme`), items on/off, pause, mute.
* **Weapons complete:** item box actor (spin, bob, pickup, respawn 3 s, uses A's `item_box` mesh), the HUD weapon
  chip, all 4 weapons with their own visuals and hits: Egg Bomb (real projectile arc, aim assist, explosion),
  Tail Swipe (side arc), Roar Wave (expanding ring, close = spin, far = push), Speed Meteor (meteor above the dino,
  1.5 s boost, rams); AI weapon use rules from `DT_Weapons AIRule`.
* **Gameplay effects (Niagara, `Gameplay/FX/`):** egg explosion, shockwave rings (roar, shove, bumper), boost flame,
  drift sparks, lava splash on a fall, OUT burst, item pickup pop, confetti on the winner, speed lines, camera
  shake and FOV punch, slow motion on the winning finish (web `effects.js`, `match.js`).
* **Sounds** (MetaSounds or simple synth, no downloads): engine/run loop, shove, each weapon, hit, splash, OUT,
  countdown beeps, win, UI clicks; music optional. Web reference: `sound.js`, `music.js`.
* **UI (UMG):** lobby (join with shove key or pad A, pick dino, options: walls, world, items), build cards and
  hazard placing, countdown, race HUD (positions, weapon chip, edge warning), scoreboard, final screen.
* **Self-test:** an autopilot match (4 AI seats) that plays rounds to 10 by itself and logs each round.

## Done when

A full match plays on the stubs with 4 seats (humans and AI), every rule and weapon matches the web game, 0
compile warnings. Then merge day (unreal-rules.md section 5).
