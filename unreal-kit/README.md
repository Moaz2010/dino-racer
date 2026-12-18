# Dino Racer: Unreal conversion kit

> **Status 18 Dec:** steps 1 to 8 below are done and checked in Unreal 5.9. The project is in the repo at
> `unreal/Dino_overdrive/` (open `Dino_overdrive.uproject`). Do not run steps 3 to 8 again in another copy: pull
> the project instead. What was found and fixed on the first real run: `docs/handoff/2026-12-18-unreal-setup-moaz.md`.
> Next: step 9 (Blueprints), split by owner as in that note.

Everything the Unreal laptop needs to rebuild our web game (https://dino-racer-xi.vercel.app) in **Unreal Engine 5**
as a **Blueprint project** (no C++), travelling through this repo. Decision and background:
`docs/handoff/2026-12-17-decision-blueprint.md` and `docs/handoff/2026-12-17-web-to-unreal.md`.

```
unreal-kit/
  README.md                this guide
  GRAPHICS-CHECKLIST.md    graphics-course topics -> where each lives in Unreal
  data/                    DT_*.csv (Data Tables), structs.json, STRUCTS.md (the structs to create once)
  scripts/                 editor Python: setup_project, import_assets, import_data_tables, create_input, build_test_track
  blueprints/              one click-by-click build guide per Blueprint (start with blueprints/README.md)
  assets/                  grey-box .glb exports of the web game's 3D content (gb_*.glb)
  tools/                   make-data.mjs, export-greybox.mjs, check_kit.py (run on the web laptop or anywhere with Node/Python)
```

## The order (automated = a script does it; by hand = a person clicks)

| # | Step | How | Automated? |
|---|---|---|---|
| 1 | Pull the repo on the Unreal laptop (`git pull`), open (or create) the Blueprint project `DinoRacerUE` | by hand | no |
| 2 | Enable plugins: **Python Editor Script Plugin**, **Editor Scripting Utilities**, **Enhanced Input** (on by default in UE 5.1+), **glTF Importer** / Interchange (on by default in 5.x), **Niagara** (default). Restart | Edit > Plugins | no |
| 3 | `scripts/setup_project.py`: folders `/Game/DinoRacer/{Blueprints,Data,Input,Meshes,Materials,UI,Maps,FX}`, local multiplayer settings | Tools > Execute Python Script | yes |
| 4 | `scripts/import_assets.py`: imports `unreal-kit/assets/*.glb` into `/Game/DinoRacer/Meshes/...`. **Read the log:** it checks scale (1 m -> 100 cm) and facing (+X) with `gb_axis_check` and tells you the one setting to change if needed | script | yes |
| 5 | Create the 6 structs **S_Species, S_Handling, S_Hazard, S_Piece, S_Weapon, S_Rules** in `/Game/DinoRacer/Data` with the fields in `data/STRUCTS.md` (Blueprint > Structure; about 15 minutes, mostly S_Handling and S_Rules) | by hand | no (UE Python cannot add struct fields) |
| 6 | `scripts/import_data_tables.py`: creates and fills DT_Species, DT_Handling, DT_Hazards, DT_Pieces, DT_Weapons, DT_Rules. A missing struct stops with the exact field list | script | yes |
| 7 | `scripts/create_input.py`: 40 Input Actions + IMC_Keyboard1..4, IMC_Gamepad, IMC_System, keys exactly as the web game | script | yes |
| 8 | `scripts/build_test_track.py`: map `L_TestTrack` with a grey-box course from DT_Pieces (start + 6 random pieces + finish), lava plane, spawn points, item box spots, one of each hazard, a preview camera at the real game height | script | yes |
| 9 | Create the shared enums/structs (`blueprints/README.md`), then build the Blueprints in the order of that page: BP_TrackBuilder, BP_DinoPawn + BP_CouchController, BP_LeaderCamera, BP_RoundManager, BP_Hazard_*, BP_ItemBox + BP_Weapon_*, BP_AIController, widgets | by hand, guide per Blueprint | no (Claude on that laptop guides and checks screenshots) |
| 10 | Materials, Niagara, post-process, animation Blueprint: `GRAPHICS-CHECKLIST.md` | by hand | no |
| 11 | Real art: when Youssef's / Adham's `.glb` files land in `public/assets/models/`, set `SOURCE_DIR` in `import_assets.py` to that folder and run it again; swap the grey meshes in the Blueprints | script + by hand | partly |

All scripts are **re-runnable** and only touch `/Game/DinoRacer` (and the actors tagged `DinoTrack` in L_TestTrack).
Any API call the scripts are not sure about is marked `UNSURE` in a comment and has a fallback plus a log message.

## Units (web -> Unreal)

The web game works in **metres and seconds** (Three.js, Y up, forward = -Z). The spec doc used **pixels**
(10 px = 1 m). Unreal works in **centimetres and seconds** (Z up, forward = +X). The CSVs are already converted.

| Quantity | Web | Unreal | Example |
|---|---|---|---|
| distance | m | cm (x100) | 1 cell = 12 m = **1200 cm**; on-track half width 5.28 m = 528 cm; spec 70 px shove = 7 m = 700 cm |
| speed | m/s | cm/s (x100) | top speed 43 m/s = 4300 cm/s (about 155 km/h) |
| acceleration | m/s2 | cm/s2 (x100) | accel 95 -> 9500, gravity 30 -> 3000 |
| rates, times, multipliers, masses | 1/s, s | unchanged | grip 7/s, sink 0.7 s, boost x1.45, Triceratops mass 1.5 |
| angles | rad | degrees | turn rate 3.3 rad/s = 189.08 deg/s |
| heading | h (0 = -Z, + = left) | yaw = -h in degrees (0 = +X, + = right) | |
| position | (x, y, z) m | (X = -z, Y = x, Z = y) x 100 | |
| steer input | +1 = left | **+1 = right** (flipped once in the input) | |
| camera FOV | 55 deg vertical | 85.57 deg horizontal at 16:9 | |
| grid direction | 0 -Z, 1 -X, 2 +Z, 3 +X | 0 +X, 1 +Y, 2 -X, 3 -Y (`ue = (4 - web) % 4`) | left turn: `(d+3)%4` |

`.glb` files stay in metres (the repo's asset rule); Unreal's glTF importer converts them, and `import_assets.py`
verifies it.

## Where the numbers come from

`tools/make-data.mjs` imports the web code itself (`racer.js tuning`, `species.js`, `pieces.js`, `picks.js`,
`rounds.js`, `camera.js`, `build.js`, `ai.js`, `course.js`, `obstacles.js`) and writes the CSVs. Numbers the web
code keeps in private constants (`items.js`, `match.js`, the obstacle hit sizes) are copied into make-data.mjs with
the file they come from. **To retune:** change the web code (or make-data.mjs), run
`node unreal-kit/tools/make-data.mjs`, commit, pull on the Unreal laptop, run `import_data_tables.py` again
(existing tables are refilled in place; Blueprints keep their references). Hazard sizes use what the web game does
today; where the spec doc differs, the row's `Notes` column says so.

## Checks (run on any machine)

```
node unreal-kit/tools/make-data.mjs        # regenerate the CSVs from src/
node unreal-kit/tools/export-greybox.mjs   # regenerate assets/gb_*.glb from the web code (needs node_modules)
python unreal-kit/tools/check_kit.py       # CSV types vs structs, script syntax, 300 random courses, glb headers
```

What was **not** tested: the editor scripts have never run inside Unreal (no Unreal on the web laptop). They
were written against the UE 5 Python API, compile, and their grid logic is tested; the first run on the Unreal
laptop is the real test. Expect to fix a property name or two (look for `UNSURE` in the log/comments).

## Git on the Unreal laptop

Put the Unreal project in `unreal/DinoRacerUE/` in this repo, with Git LFS for `*.uasset *.umap *.glb *.fbx *.png
*.wav` and never commit `Binaries/ Intermediate/ Saved/ DerivedDataCache/` (full `.gitattributes` in
`docs/handoff/2026-12-17-web-to-unreal.md`). Pull before work, `git pull --rebase` before push, commit small.
Blueprints are binary: two people must never edit the same `.uasset` at once (say "I take BP_RoundManager" in the
team chat).

## First prompt for Claude on the Unreal laptop

> Read unreal-kit/README.md, unreal-kit/blueprints/README.md and STATUS.md in the dino-racer repo (git pull first).
> I am Moaz (gameplay). The project is a Blueprint project with the Python Editor Script Plugin and Editor
> Scripting Utilities enabled. Walk me through steps 3 to 8 of unreal-kit/README.md one at a time: tell me which
> script to run, then read the Output Log text I paste back and fix any UNSURE call that failed before we move on.
> Then guide me through blueprints/BP_TrackBuilder.md and BP_DinoPawn.md node by node, checking my screenshots,
> until I can drive one dino on L_TestTrack. Do not install anything or download Marketplace content without asking
> (limited data). Update STATUS.md and commit small when a step works.
