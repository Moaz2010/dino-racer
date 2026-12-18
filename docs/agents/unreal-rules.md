# Unreal: rules for every agent (A, B and C)

Read this before your own Unreal guide (`unreal-dinos-youssef.md`, `unreal-world-adham.md`,
`unreal-gameplay-moaz.md`). When you work without the person watching, also read `unreal-autonomous.md`. This
page explains how three people build three separate Unreal projects that snap together at the end.

## The plan in one paragraph

Everyone starts from the same **base project** in the repo, `unreal/Dino_overdrive/` (UE **5.9**, Blueprint only).
Each person copies it to their own folder, works **only inside their own Content folders**, and talks to the other
two parts **only through the Blueprint Interfaces in `/Game/DinoRacer/Interfaces`**. Until the real parts exist,
each project uses small stand-ins (stubs) for the other two. On merge day the three owner folders are dropped
into one project and two class settings are switched from the stubs to the real Blueprints.

## 1. Who owns what (Content Browser folders under /Game/DinoRacer)

| Folder | Owner | Others may |
|---|---|---|
| `Gameplay/` (pawn, controllers, round manager, camera, AI, weapons, item boxes, HUD, sounds) | C Moaz | read only |
| `Dinos/` (BPC_DinoVisual, animation Blueprints, dino materials, dino FX) | A Youssef | read only |
| `Meshes/Dinos/`, `Meshes/Items/` (imported dino, egg, meteor, item box models) | A Youssef | read only |
| `Frontend/` (title, join lobby, character select, podium scene, UI style kit; from 19 Dec) | A Youssef | read only |
| `World/` (BP_TrackBuilder, hazards, lava and stone materials, Niagara, lighting, race map) | B Adham | read only |
| `Meshes/Track/` (imported track cells) | B Adham | read only |
| **Shared base:** `Data/`, `Input/`, `Interfaces/`, `Meshes/Greybox/`, `Materials/`, `Maps/L_TestTrack` | C Moaz keeps it | read only, never edit |

* Never create, edit, move or rename anything outside your folders. Not even "just a quick fix": ask the owner.
* Your Blueprints may reference only: your own folders, the shared base, and `/Engine`. Never another person's
  folder (that breaks when the folders are combined). Talk to other parts through the interfaces.
* Put your test maps and stubs inside your own folder (`<Yours>/Stubs/`, `<Yours>/Maps/`).

## 2. The contracts (frozen; shared base, made 18 Dec)

All in `/Game/DinoRacer/Interfaces`. Open them in the editor to see every input and output with its tooltip.

* **BPI_DinoVisual** (A implements on `Dinos/BPC_DinoVisual`, C calls): `SetupDino(Species, PlayerColor,
  PlayerName)`, `SetMotion(Speed, Steer, Grounded, Drifting, Boosting)` every frame, `PlayAction(Action)` with
  `shove | attack_egg | attack_swipe | attack_roar | attack_meteor | hit | win | knockout`, `SetStatus(Status)` with
  `Normal | Stunned | Spin | Sinking | Out | Glide`, `SetGhost(Ghost)`, `Bump(Strength 0..1)`.
* **BPI_Track** (B implements on `World/BP_TrackBuilder`, C calls): course queries `ResetCourse`,
  `GetSpawnTransforms`, `GetTrackInfo(Location, HintSample) -> OnTrack, Progress, SampleIndex, CentreLocation,
  RoadDirection, Lateral`, `PointAtProgress`, `GetFinishProgress`, `GetRacingLine`, `GetItemBoxSpots`,
  `HazardsAt(Location) -> Array of S_HazardHit`; build phase `DrawHand`, `ShowGhost`, `AddPiece`, `GetHazardCells`,
  `ShowHazardCursor`, `PlaceHazard`, `GetCellCount`, `GetCellCentre`; looks `SetTheme`, `SetWalls`.
* **BPI_Hazard** (B implements on every hazard actor): `GetHit(Location) -> S_HazardHit`, `OnRacerHit(Racer)`.
* **S_HazardHit**: `Hit, Effect (Slow|Boost|Wall|Knock|Launch), HazardRow, Push, Dir, SpeedMult, Duration,
  Strength, ForceMult, Stun, Hazard`.
* The pawn (C) owns the dino's **Skeletal Mesh component**, tagged `DinoMesh`, under a Scene component `Visual`
  that gameplay turns and spins. `BPC_DinoVisual` (A) finds it by that tag and only sets mesh, animation and
  materials on it. The seat ring and name tag belong to the pawn (C).
* **Units:** centimetres, seconds, degrees. X forward, Y right, Z up. Every tuning number comes from the Data
  Tables (`Data/DT_*`), never typed into a graph.

Changing a contract: only by agreement of all three, done by Moaz in the base, additive if at all possible (add a
function, never rename or remove one). Then everyone copies the new `Interfaces/` folder (section 4).

## 3. Setting up your own project (once)

1. Install Unreal Engine **5.9** (same version, or the assets will not open) and Git LFS (`git lfs install`).
2. `git pull` in the dino-racer repo.
3. Copy the whole folder `unreal/Dino_overdrive/` to your own place **outside the repo**, for example
   `D:/DinoWork/Dino_overdrive/`. Do not rename the `.uproject`.
4. Open your copy's `Dino_overdrive.uproject`. The first open compiles shaders for a few minutes.
5. Do not run the `unreal-kit/scripts` again: the base is already built, and new structs would get new IDs.

## 4. Sharing progress through git

Your project stays outside the repo. The repo's `unreal/Dino_overdrive/` is the **combined project**: it always
holds the shared base plus the latest copy of each person's folders.

* **Deliver your part** (when a step works, at least once a day): close the editor (or save all), then copy your
  folders into the repo and commit only them. Windows PowerShell, for example for B:
  ```
  robocopy "D:\DinoWork\Dino_overdrive\Content\DinoRacer\World" "<repo>\unreal\Dino_overdrive\Content\DinoRacer\World" /MIR
  robocopy "D:\DinoWork\Dino_overdrive\Content\DinoRacer\Meshes\Track" "<repo>\unreal\Dino_overdrive\Content\DinoRacer\Meshes\Track" /MIR
  git pull --rebase; git add unreal/Dino_overdrive/Content/DinoRacer/World unreal/Dino_overdrive/Content/DinoRacer/Meshes/Track
  git commit -m "B: <what works now>"; git push
  ```
  `/MIR` makes the target an exact copy of **your** folder only; never point it at a folder you do not own.
* **Get base updates** (when STATUS.md says the base changed): `git pull`, close your editor, copy `Data/`,
  `Input/`, `Interfaces/` (whatever changed) from the repo into your project the other way round, reopen.
* **See the others' work:** open the repo's `unreal/Dino_overdrive/Dino_overdrive.uproject` (read only for you).
* Commit messages start with your letter (`A:`, `B:`, `C:`). Update your section of `STATUS.md` with every push:
  Done, Next, Blocked.

## 5. Merge day (C does it in the combined project, with A and B checking)

1. Every owner delivers their folders one last time (section 4).
2. In `Gameplay/`: set `BP_RoundManager > TrackClass` to `World/BP_TrackBuilder` and `BP_DinoPawn >
   DinoVisualClass` to `Dinos/BPC_DinoVisual` (the two switches; until then they point at the stubs).
3. Set the game map to B's race map (`World/Maps/L_Race`), GameMode `Gameplay/BP_RoundManager`.
4. Play a full match; fix what breaks in the owner's folder; delete the `Stubs/` folders last.

## 6. Rules for Claude inside the Unreal editor

* Build Blueprints with the editor's Blueprint tools (you can create Blueprints, interfaces, structs, Data Tables,
  materials and run editor Python). The node-by-node guides in `unreal-kit/blueprints/` are the **spec** (web code
  references and formulas); where they disagree with section 2 here, section 2 wins.
* One small, testable step at a time; compile with **0 errors and 0 warnings**, save, then test in Play In Editor
  and say what you did and did not test. Keep graphs readable: functions over spaghetti, comment boxes, arranged.
* Use **Float (double precision)** for every float (the UE 5 Blueprint default). Single-precision floats force
  conversion nodes everywhere.
* Importing a `.glb`: use the Interchange override pipeline with an import yaw of **+90** (see
  `unreal-kit/scripts/import_assets.py`), one folder per file, so models face +X like everything else. Re-import
  into the same path to keep references.
* Do not enable plugins, add Fab/Marketplace content or download anything large without asking (limited data).
  Starter content and engine content (`/Engine`) are fine.
* Link every asset you mention so the person can click it. Never close the editor unless asked.
* House rules from `CLAUDE.md` still apply: our own IP (no copied names, art or sounds), credit borrowed free
  assets in `CREDITS.md`, no em dashes in docs or UI text, never commit secrets.
