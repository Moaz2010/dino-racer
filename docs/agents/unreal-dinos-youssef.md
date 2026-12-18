# Unreal guide, person A: Youssef (dinos and animation)

Read `docs/agents/unreal-rules.md` first (folders, contracts, git). This page is your part only.

## First prompt for your Claude (in the Unreal editor)

> Read CLAUDE.md, STATUS.md, docs/agents/unreal-rules.md and docs/agents/unreal-dinos-youssef.md in the dino-racer
> repo. I am person A (Youssef, dinos). My own Unreal project is at <path>. Work only in /Game/DinoRacer/Dinos,
> Meshes/Dinos and Meshes/Items. Start with task 1 and stop after each task so I can test it.

## You own

`/Game/DinoRacer/Dinos/` (new work), `Meshes/Dinos/` and `Meshes/Items/` (the imported models). Already imported,
facing +X, feet at the origin, about 3 m long: `Meshes/Dinos/dino_<raptor|triceratops|pteranodon|trex|stegosaurus>/`
each with a Skeletal Mesh, Skeleton, Physics Asset, 2 materials (`accent` takes the player colour) and 13 clips:
`idle, run, shove, attack, attack_egg, attack_swipe, attack_roar, attack_meteor, hit, stunned, sink, knockout, win`
(+ `glide` planned for the Pteranodon). Items: `item_box`, `weapon_egg`, `weapon_meteor`.

## What you deliver: `Dinos/BPC_DinoVisual`

An **Actor Component** Blueprint that implements **BPI_DinoVisual**. Gameplay adds it to every dino pawn and only
ever calls the interface. It must work with no other code from you.

* `SetupDino(Species, PlayerColor, PlayerName)`: find the owner's Skeletal Mesh component with the tag `DinoMesh`
  (`Get Components by Tag`), set its mesh and Anim Class for that species, make a dynamic material instance of
  the accent material and set its colour to PlayerColor. Species ids are the rows of `Data/DT_Species`.
* `SetMotion(Speed, Steer, Grounded, Drifting, Boosting)`: feed the animation (idle below about 100 cm/s, run
  above, play rate scaled with speed; lean into Steer; a drift pose; a boost pose). Called every frame.
* `PlayAction(Action)`: one-shot montage or slot clip for `shove | attack_egg | attack_swipe | attack_roar |
  attack_meteor | hit | win | knockout`. Unknown names are ignored.
* `SetStatus(Status)`: lasting states `Normal | Stunned | Spin | Sinking | Out | Glide` (Spin = the weapon-hit
  spin pose; gameplay rotates the Visual scene itself, you only pose it).
* `SetGhost(Ghost)`: see-through blink (web ghost opacity 0.65) and back.
* `Bump(Strength)`: small squash and stretch.

## Tasks (in order, each testable)

1. `Dinos/Maps/L_DinoShowroom` + `Dinos/Stubs/BP_DinoTestPawn`: a pawn with a Scene `Visual` > Skeletal Mesh
   (tag `DinoMesh`) and your component. Keys: 1 to 5 pick a species, Up/Down change Speed, number row / letters fire
   each action, G ghost, B bump. This is your test bench, it stands in for gameplay.
2. One Animation Blueprint per skeleton (or a template), `Dinos/Anim/ABP_<species>`: locomotion state machine
   (idle, run), a slot for one-shot actions, states for stunned, sinking, out, glide.
3. `BPC_DinoVisual` with the six interface functions above, tested on all five species in the showroom.
4. Looks: accent colour per player (red, blue, yellow, green from `DT_Rules SeatColors`), ghost material, a little
   dust or footstep Niagara when running (keep it cheap: 4 dinos on screen, laptop GPUs).
5. Weapon and item models: check `weapon_egg`, `weapon_meteor`, `item_box` look right at the race camera height
   (about 37 m up); improve them if you like and re-import into the same path.
6. Optional: Pteranodon `glide` clip; a win pose for the final podium.

## Full scope for an autonomous run (see unreal-autonomous.md)

Everything that belongs to "the dinos" is yours; finish all of it before stopping:
* **3D:** all 5 dinos in game with their accent colour; better `weapon_egg`, `weapon_meteor`, `item_box` if the
  imported ones read badly from 37 m (you may compose them from engine shapes in a Blueprint, or improve the mesh
  and re-import into the same path). A matching **dino stand** for the final podium is welcome (`Dinos/Props/`).
* **Animation:** every action and status in BPI_DinoVisual blends cleanly (no pops), run speed matches movement
  (no foot sliding at 3010 cm/s top speed), lean on steer, drift pose, boost pose, glide for the Pteranodon.
* **Effects on the dino itself** (Niagara or materials in `Dinos/FX/`): running dust, ghost blink, stun stars or
  swirl above the head, hit flash, sinking bubbles, knockout pop, win sparkle. Gameplay effects in the world
  (explosions, shockwaves, boost flame, drift sparks, lava splash, confetti) are C's, not yours.
* **Showroom** `Dinos/Maps/L_DinoShowroom` cycling every species, action and status by itself (your test bench).

## Done when

Every species shows every action and status correctly in the showroom, from the top-down race camera height too,
with 0 compile warnings. Then deliver `Dinos/`, `Meshes/Dinos/`, `Meshes/Items/` (unreal-rules.md section 4) and
write in STATUS.md: "A: BPC_DinoVisual ready".

## Do not

Touch `Gameplay/`, `World/` or the shared base. Move or rename imported meshes (gameplay references them). Put
gameplay rules in the component (speed, stun times and hits are decided by gameplay; you only show them).
