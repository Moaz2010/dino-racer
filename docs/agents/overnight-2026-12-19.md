# Overnight work, Sat 19 Dec 2026 (A, B and C agents in parallel)

Goal for the morning: the Unreal game feels like a finished party racer you can hand to someone. It needs a real
menu and character-select flow, a readable HUD, a camera that always shows what matters, and a track that looks
built rather than grey-boxed. Demo deadline: Sunday 20 Dec.

Each person pulls `main`, opens their own project, and pastes **their prompt** (below) to their Claude in the
Unreal editor. Every agent follows `docs/agents/unreal-rules.md` and `docs/agents/unreal-autonomous.md`
(work loop, own folders only, test yourself, checkpoint and push, log in `docs/unreal-log/<letter>.md`).

## What the game does today (all three parts merged on Moaz's PC)

* 4 players (keyboard K1-K4 or gamepads, AI fills empty seats), build phase (draw 3 cards: road piece or hazard,
  place it), race on the lava course, knockouts (lava, off screen), checkpoints every 60 m with a group respawn
  when everyone is out at once, points, first to 10 wins, podium screen.
* Pack camera: frames the leader and the last dino still in, zooms out up to x1.75. Build view: frames the whole
  course, then the end of the course.
* Youssef's HD armored dinos, Adham's track builder, lava floor and hazards.
* Moaz's PC only: a realistic look test (`Gameplay/Look`, map `L_RaceReal`) that re-skins the road, lava and rails
  with Fab Megascans and scatters lava cliffs, rocks and fires. **These Fab packs are not in the repo** and the
  agents must not download anything. Keep your own materials good on their own; on Moaz's PC the look test
  layers on top at runtime.

## How good party games handle these things (copy the patterns, not any game's content)

* **Flow:** title, press-to-join lobby (each pad or keyboard set presses A or its Confirm key to claim a seat),
  character select with each player's own cursor and a 3D preview, a short "ready" countdown. Then rounds with a
  quick intro banner, the round result tally (points fly to each card), the match winner on a podium, and
  Rematch / Change dinos / Quit. Everything works with a pad alone and with a keyboard alone. Back always goes
  back one step.
* **HUD:** large, few elements, high contrast, one font family. Player cards in the corners in the player colour
  show the dino portrait, place and item icon, not sentences. Button prompts show the right glyph for the device
  (pad face buttons or the key name). Animate changes (pop, slide, count up) rather than swapping text.
  Messages are short (3 words) and centred, and never cover the action for more than 1 s.
* **Camera:** never let a player be off screen without warning. Lead the motion (look ahead of the pack), ease
  every move (critically damped springs, no snaps except on purpose), and keep the horizon level. During the build
  phase, follow the active builder's cursor or ghost piece: frame the piece plus about 30 m of track around it,
  pan and zoom smoothly when the cursor moves, and cut to a whole-course overview when the turn passes to the
  next builder. A small "P2 is building" spotlight (cursor glow plus border in the player colour).
* **Checkpoints:** visible gates that light up when the leader passes, a short chime and banner, and a respawn
  that is fair and readable (dinos drop in one after another with a ghost shield, and the camera frames the gate
  first).
* **Track pieces:** clear edges (raised kerbs or rock lips that glow where they meet the lava), visible
  direction (chevrons on corners), a start arch and a finish arch, and pieces that join without seams.

## New shared contract (made by C, Sat 19 Dec): `Data/SG_MatchSetup` (SaveGame)

The front-end (A) writes it and the round manager (C) reads it at BeginPlay. Slot name `MatchSetup`, user index
0. Variables, index = player 0..3:
`Species` (Array of Name: raptor, triceratops, pteranodon, trex, stegosaurus), `Human` (Array of Boolean),
`Device` (Array of Name: K1..K4 or Pad1..Pad4), `WinScore` (Integer, default 10), `Walls` (Boolean),
`RaceMap` (Name, the map to open), `Valid` (Boolean: set true when written). When the slot is missing or
`Valid` is false, the round manager keeps today's behaviour (lobby inside the race map).

---

## Prompt for Youssef's agent (A)

```
Pull main. Read CLAUDE.md, docs/agents/unreal-rules.md, docs/agents/unreal-autonomous.md,
docs/agents/unreal-dinos-youssef.md and docs/agents/overnight-2026-12-19.md, then your log docs/unreal-log/A.md.
Work autonomously all night with the loop in unreal-autonomous.md (build, test it yourself, checkpoint: save,
deliver, commit and push, log). When something needs a decision, choose, log it and continue. Your folders:
Dinos/ and Meshes/Dinos/, Meshes/Items/, plus a NEW folder Frontend/ that you own from tonight.
Tasks, in order:
1. Dino readability in the race: the HD dinos read almost black from the race camera (37 m up). Brighten the
   skin (Natural / EarthTint / base brightness) so the 5 species and 4 player colours are easy to tell apart at
   that distance, keep the realistic skin up close. Test with captures from the race camera height.
2. Per-species display size in BPC_DinoVisual (T-Rex biggest, raptor small) within about +-20% of today's 1.7,
   without changing collision (C owns collision). Log the numbers.
3. Front-end flow in Frontend/ (UMG + a map Frontend/Maps/L_Frontend):
   title screen, press-to-join lobby for 4 seats (keyboard sets K1-K4 and pads, same keys as the race: Confirm =
   shove key, Back = item key or pad B), character select with one cursor per player and a 3D turntable of the
   chosen dino on your BP_DinoStand podiums, then a ready countdown. On start, write the SaveGame
   /Game/DinoRacer/Data/SG_MatchSetup (slot MatchSetup, user 0, Valid = true) and OpenLevel the race map
   (RaceMap, default L_GameplayTest). Pads and keyboard both work everywhere; Back goes back one step.
4. A results / podium scene the round manager can open after the match (Frontend/Maps/L_Podium): reads the
   final order from a SaveGame you define in Frontend/ (log its fields as a request for C), shows the top 3 on
   your podium with the win animation, buttons Rematch / Change dinos / Quit.
5. Style kit for the whole game in Frontend/UI/: one font family (our own or an engine font), colour tokens per
   player, rounded panel brushes, button prompt icons for pad and keyboard. Log it as a request for C so the HUD
   can use the same kit.
Never edit Gameplay/, World/, Data/, Input/ or Interfaces/. No downloads, no plugin changes, never close the
editor. Write the report at the top of docs/unreal-log/A.md when done.
```

## Prompt for Adham's agent (B)

```
Pull main. Read CLAUDE.md, docs/agents/unreal-rules.md, docs/agents/unreal-autonomous.md,
docs/agents/unreal-world-adham.md and docs/agents/overnight-2026-12-19.md, then your log docs/unreal-log/B.md
(read the "Requests for A/B/C" in docs/unreal-log/C.md too). Work autonomously all night with the loop in
unreal-autonomous.md (build, test it yourself, checkpoint: save, deliver, commit and push, log). When something
needs a decision, choose, log it and continue. Your folders: World/ and Meshes/Track/.
Tasks, in order:
1. Fix what C reported: usage flags Nanite + Instanced Static Meshes on M_Stone (all copies), M_Checker and
   M_Ghost; Nanite off on the 4 track_cell meshes (24-96 triangles). The road is plain white: give it the stone
   texture from public/assets/textures (T_Stone_BaseColor / Normal / Roughness) with world-aligned UVs.
2. Track pieces that read as built: raised rock kerbs along both edges that glow orange where they meet the lava,
   chevron arrows on corner pieces, seamless joins between cells, a start arch and a finish arch (your meshes or
   composed from engine shapes), item box pads. Keep BPI_Track unchanged.
3. Checkpoint gate art: C spawns a gate every 60 m (Gameplay/BP_Checkpoint, two posts and a bar). Make
   World/Props/BP_CheckpointGate (an arch that fits the 12 m road, an idle orange glow, a green "passed" state
   with a burst, functions SetPassed(Bool) and SetIndex(Int)) and log it as a request for C to switch to it.
4. Lava and world, our own materials only: an animated lava floor (dark crust, glowing cracks, slow molten
   flows; see src/world/lava.js and unreal/Shaders/M_Lava_Custom.hlsl), rock walls under the road, a volcano
   backdrop and dusk lighting with fog in your race map, ember particles (Niagara, low counts).
5. Hazards polish: Niagara for the geyser warning and eruption, tar bubbles, boost pad glow, bumper hit pop.
6. Performance: 4 dinos on a 300 m course at about 60 fps (instancing, Nanite only where it helps).
Never edit Gameplay/, Dinos/, Data/, Input/ or Interfaces/. No downloads, no plugin changes, never close the
editor. Write the report at the top of docs/unreal-log/B.md when done.
```

## Prompt for Moaz's agent (C), also used to continue in a new session

```
Pull main. Read CLAUDE.md, docs/agents/unreal-rules.md, docs/agents/unreal-autonomous.md,
docs/agents/unreal-gameplay-moaz.md and docs/agents/overnight-2026-12-19.md, then docs/unreal-log/C.md
(the "Next session" section says exactly where the last session stopped) and the local notes
D:/Unreal Engine/Projects/Dino_Overdrive/_dsl/CONTINUE.md (DSL sources and helper scripts for every Blueprint).
Work autonomously with the loop in unreal-autonomous.md. Your folders: Gameplay/ and the shared base (additive
only, logged). The Fab packs and Gameplay/Look stay on this PC only: never commit them.
Tasks, in order:
1. HUD redesign (WBP_GameUI): use the patterns in overnight-2026-12-19.md. Player cards with portrait, place,
   item icon and score, short animated banners, device-aware button prompts, a clean build-phase card hand.
   Take A's style kit from Frontend/UI when it lands.
2. Dynamic build camera: follow the active builder's ghost piece or hazard cursor, frame it plus about 30 m of
   track, smooth pan and zoom, overview cut when the turn passes, builder spotlight in the player colour.
3. Race camera polish: look ahead of the pack, eased zoom, edge warning on players near the screen edge.
4. Checkpoints: switch to B's World/Props/BP_CheckpointGate when it exists, fair staggered respawn with a
   camera beat on the gate, decide and log the respawn rule (group wipe only, as today).
5. Flow: read Data/SG_MatchSetup at BeginPlay (species, humans, devices, win score); round intro banner, points
   tally, open A's podium map at match end; pause menu (resume, restart, quit).
6. Controller test: every action on a pad (join, steer, accelerate, brake, shove, item, build cursor, confirm,
   pause), 4 pads at once if available; fix anything missing in Input/IMC_Gamepad (shared base, additive).
7. Merge A's and B's night work on this PC, full autopilot matches with 0 errors, deliver, report.
```
