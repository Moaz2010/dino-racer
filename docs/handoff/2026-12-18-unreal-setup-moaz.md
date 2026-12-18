# 18 Dec: Unreal project set up (Moaz's laptop, Claude in the Unreal editor)

Project: `Dino_overdrive` (UE 5.9, Blueprint only, no Visual Studio). Steps 1 to 8 of `unreal-kit/README.md` are done
and checked inside Unreal. Everything lives under `/Game/DinoRacer`.

## What exists now
| What | Where | Notes |
|---|---|---|
| Folders | `/Game/DinoRacer/{Blueprints,Blueprints/Hazards,Blueprints/Weapons,Data,Input,Meshes,Materials,UI,Maps,FX}` | |
| Real art | `Meshes/Dinos/dino_*` (5 skeletal meshes, 13 clips each), `Meshes/Items/{item_box,weapon_egg,weapon_meteor}`, `Meshes/Track/track_cell_*` | from `public/assets/models` |
| Grey boxes | `Meshes/Greybox/<Kind>/gb_*` | from `unreal-kit/assets` |
| Structs | `Data/S_Species, S_Handling, S_Hazard, S_Piece, S_Weapon, S_Rules` | made by script, not by hand |
| Data Tables | `Data/DT_*` | regenerated from today's web code (see below) |
| Input | `Input/IA_*` (40), `IMC_Keyboard1..4`, `IMC_Gamepad`, `IMC_System` | keys as in the web game |
| Test map | `Maps/L_TestTrack` (editor + game default map) | 22 cells, lava floor, 4 spawns, 14 item boxes, 1 of each hazard |
| Settings | Use Splitscreen off, Skip Assigning Gamepad to Player 1 on | saved to DefaultEngine.ini |

## Fixes found on the first real run
* **Facing:** glTF import gives models facing -Y. Every .glb was imported with an Interchange
  `import_offset_rotation` yaw of **+90**, so all models face +X (checked: arrow, and every dino's head bone).
  Scale was already right (1 m = 100 cm). `import_assets.py` should use FORWARD_FIX_YAW = 90 and one folder per file.
* **Input:** in UE 5.9 `InputMappingContext.mappings` is deprecated; `create_input.py` wrote there. The mappings were
  moved to `default_key_mappings.mappings` (all 6 contexts checked).
* **Stale numbers:** the CSVs were from before the Fri 18 play-test. `make-data.mjs` was re-run, and its hand-copied
  constants were updated: OffscreenGrace 0.15 -> 0.6, WeaponVelocityKeep 0.3 -> 0.5, Speed Meteor 2.2 -> 1.5 s,
  AIShoveDelay 2.5 -> 6, OffscreenCheckAfter 1.5 -> 4. New S_Rules fields: OffscreenGraceEarly (1.5),
  OffscreenEarlyUntil (15), WeaponsFrom (6). From the code itself: top speed 3010 cm/s, accel 6650, brake 5320,
  weapon stun 0.7 s, new camera (37 m up, 20 m back, FOV 45 vertical / 72.7 horizontal), AI corners 2500 / 1300.
* `L_TestTrack`'s `LeaderCameraPreview` still uses the old 66 m camera height; BP_LeaderCamera will replace it.

## Getting the project (Youssef, Adham)
1. Install Unreal Engine **5.9** (same version, or the assets will not open) and Git LFS (`git lfs install` once).
2. `git pull` in the dino-racer repo, then open `unreal/Dino_overdrive/Dino_overdrive.uproject`. The first open
   compiles shaders for a few minutes. `L_TestTrack` opens by default.
3. If your Claude runs inside the Unreal editor (built-in assistant with editor tools), it can build Blueprints and
   materials itself: start it with "Read CLAUDE.md, STATUS.md and docs/handoff/2026-12-18-unreal-setup-moaz.md.
   I am person A (or B)". It should stay inside your folders below.

## Working as three, then merging
The shared base (structs, Data Tables, input, folder layout) is made **once, here**, and is now in the repo.
Blueprints that use a struct break if each person makes their own copy (different asset IDs). So never run the kit
scripts again in another copy of the project: pull it.

Who owns which folders (only edit your own; ask before touching another):
* **Moaz (gameplay + weapons):** `Blueprints/` (pawn, controllers, round manager, leader camera, AI),
  `Blueprints/Weapons/`, `Input/`, `UI/`, `Data/` (structs and tables: ask Moaz to add a field).
* **Youssef (dinos):** `Meshes/Dinos/`, animation Blueprints, `Meshes/Items/` models.
* **Adham (world):** `Blueprints/Hazards/`, `BP_TrackBuilder`, `Materials/`, `FX/`, `Meshes/Track/`, lighting.
`.uasset` files are binary and cannot be merged by git. Two ways to work, pick one as a team:
* **Same project through git (preferred):** pull before opening the editor, edit only your folders, commit and push
  as soon as a step works. If two people touched the same asset, keep one version (`git checkout --theirs` or
  `--ours`) and redo the other change.
* **Separate copies, merge at the end:** work in your own copy, then copy your folders into the shared project with
  Content Browser > right click > Migrate. Only your own folders, never `Data/` or `Input/`.

## Kit scripts patched to match (re-runnable on 5.9)
`import_assets.py` (FORWARD_FIX_YAW 90, InterchangeManager override pipeline, one folder per file, grey boxes in
`Meshes/Greybox`), `create_input.py` (writes `default_key_mappings` first), `setup_project.py` (gamepad setter).
`.gitattributes` puts `unreal/Dino_overdrive/**/*.uasset|umap|fbx|wav` in LFS; `.gitignore` skips Binaries,
Intermediate, Saved, DerivedDataCache, Content/Developers.
