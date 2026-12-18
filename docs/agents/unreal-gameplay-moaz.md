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

## Done when

A full match plays on the stubs with 4 seats (humans and AI), every rule and weapon matches the web game, 0
compile warnings. Then merge day (unreal-rules.md section 5).
