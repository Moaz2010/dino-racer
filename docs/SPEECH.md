# Discussion speech (10 minutes) and TA question prep

Speaker is Moaz for gameplay; split the graphics part between Youssef (dinos) and Adham (world). Practise it once with the game open.

## Opening (30 s)
"Our game is Dino Overdrive, a party racer for up to four players. The twist is that you build the track while you race on it. We ported our web game to Unreal Engine 5.9, using Blueprints only."

## Live demo script (3 min)
1. Title screen: logo, Esc exit, C concept video (show 5 seconds of the unfinished 3D concept).
2. Choose your dino: show the settings line. Press M (map), R (score), T (AI count), G (walls). Join and pick a dino.
3. Start: the fly-over along the track while the announcer counts 10 to 1 (the on-screen counter follows real time so it stays in sync), the camera settles on the start pose. Only in round 1. Music then keeps playing across rounds.
4. Build phase: the camera frames the course, you pick a road or hazard card.
5. Race: shove, item box, checkpoint, someone falls off, round points.
6. Scores, then podium with medals. Esc goes back to the menu.

## The best mechanics (2 min)
- **You build the track every round.** Road cards extend the course, hazard cards (tar, log, stomper, geyser, bumper, bones, boost pad) are placed by you. Every round is new and players can sabotage each other, so skill is both building and driving.
- **Last dino standing scoring, no laps.** Round winner 3 points, runner-up 1, first to the target wins. Comebacks are possible, and matches stay short.
- **Shove and items.** Shove costs nothing but has a cooldown. Item boxes give tail swipe (melee sweep), meteor (aimed hit), egg bomb (area blast) and roar (shock wave). Items let the player at the back hit the leader.
- **Falling off the screen means out.** The camera follows the leader, so the pack must keep up, which creates tension.
- **Checkpoints and group respawn.** If everybody is out together they restart from the last checkpoint, so nobody waits.
- **Bots fill empty seats.** They follow the racing line, pick cards, place hazards and use items, so one person can play alone.
- **Data driven balance.** Speeds, camera and scoring sit in data tables, so tuning needs no Blueprint changes.

## The UI (1 min)
All the UI art was generated from our own prompts. In the game you can see: the logo on the title screen, the medals (gold, silver, bronze, iron) on the in-race score board and the results list, and a weapon icon on each player card (egg bomb, tail swipe, meteor, roar). The other generated art (textures, characters, icons) is in `media/art prompt` but not all used; say so if asked. Screens are built in UMG: title, choose your dino, HUD (round box, score board, player cards with place badges, build banner, card hand), results and podium.

## Graphics techniques (2 min, say these words)
Lumen global illumination and reflections, Virtual Shadow Maps, emissive lava, PBR materials with normal maps and roughness, world-space tiling materials so road pieces join, Niagara particles, skeletal animation with an IK retargeter, procedural track built with Geometry Script, perspective camera with look-at and bounds-based framing, post process per theme.

## Teamwork (30 s)
Youssef did dinos, animation and the front end. Adham did the track builder, world and graphics. Moaz did gameplay, weapons, cameras and integration. Each had one folder and one log (`docs/unreal-log/`). Interfaces (BPI_Track, BPC_DinoVisual) let us work separately and merge.

## Honest points (be ready)
- Blueprints were authored through the editor's AI tools; we can still explain every node. Read the round manager state machine and the camera `Place` function before the exam.
- Gamepads were not tested on hardware. Concept video is a prototype we did not finish.
- A standalone .exe is made with `PACKAGE.bat` on a PC with Visual Studio (MSVC 14.5, Windows SDK). The engine builds a small game executable even for Blueprint projects. We found the ApexDestruction plugin made the project count as code based, so we removed it.
- Source: the Blueprint assets in `Content/DinoRacer`, plus readable text exports of the Blueprint logic in `docs/blueprint-text/`.

## Likely TA questions with short answers
- *How does the camera follow?* Target is the leader position plus a bit of velocity, behind it by the road heading; heading is smoothed with an exponential lag `1 - exp(-k dt)`; zoom grows with pack spread; position = target - forward * back distance + up * height; rotation = look-at to the target.
- *How is the course built?* The track builder keeps a list of racing-line points and pieces; `BPI_Track.AddPiece` appends a segment and `PlaceHazard` puts a hazard at a cell; the round manager caches the line for bots, checkpoints and camera.
- *How do scores work?* `ScoreRound` gives 3 to the winner, 1 to second; `EndRound` checks the target and either starts a new round or goes to the final scene.
- *How is the fly-over done?* Round 1 countdown lasts 10 s. While the timer is above 3 s, `IntroCam` moves the camera along the racing line points with smoothstep easing, and in the last seconds lerps position and rotation to the pose the race camera would have.
- *What is Lumen?* Real-time global illumination: light bounces are computed with screen/scene tracing, so emissive lava lights nearby surfaces.
- *Why world-space materials?* UVs come from world X/Y, so the texture is continuous across separately placed pieces.
- *What is a Niagara system?* GPU/CPU particle system made of emitters with spawn, update and render modules.
