# 18 Dec: Unreal project set up (Moaz's laptop, Claude in the Unreal editor)

Project: `Dino_overdrive` (UE 5.9, Blueprint only, no Visual Studio). Steps 1 to 8 of `unreal-kit/README.md` are done
and checked inside Unreal. Everything lives under `/Game/DinoRacer`.

## What exists now
| What | Where | Notes |
|---|---|---|
| Folders | shared base `/Game/DinoRacer/{Data,Input,Interfaces,Meshes,Materials,Maps}`, owner folders `Gameplay/` (C), `Dinos/` (A), `World/` (B) | see docs/agents/unreal-rules.md |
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

## How the three of us work from here
Each person works in **their own copy** of this project, only in their own folders, through the shared Blueprint
Interfaces, and the parts are combined at the end. Everything about it (who owns which folder, the contracts,
setting up your copy, delivering through git, merge day, rules for Claude in the editor) is in
**`docs/agents/unreal-rules.md`**, and each person's tasks are in `docs/agents/unreal-<part>-<name>.md`.

Changed after this note was first written (same day): the kit's `Blueprints/`, `UI/`, `FX/` folders were replaced
by the owner folders `Gameplay/`, `Dinos/`, `World/`; the shared `Interfaces/` folder was added; all structs were
rebuilt with double-precision floats (the struct tool's "float" made single precision) and the tables refilled.

## Kit scripts patched to match (re-runnable on 5.9)
`import_assets.py` (FORWARD_FIX_YAW 90, InterchangeManager override pipeline, one folder per file, grey boxes in
`Meshes/Greybox`), `create_input.py` (writes `default_key_mappings` first), `setup_project.py` (gamepad setter).
`.gitattributes` puts `unreal/Dino_overdrive/**/*.uasset|umap|fbx|wav` in LFS; `.gitignore` skips Binaries,
Intermediate, Saved, DerivedDataCache, Content/Developers.
