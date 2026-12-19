# Dino Overdrive: source package

## What is in it
- `Dino_overdrive/`: the Unreal Engine 5.9 project (Blueprint only): `Dino_overdrive.uproject`, `Config/`, `Content/DinoRacer/` (all our Blueprints, maps, materials, UI, audio), `Content/Movies/` (concept videos), `PACKAGE.bat`.
- `docs/`: report, speech, project guide, build guide, work logs of each member (`unreal-log/`).
- `docs/blueprint-text/`: readable text exports of the Blueprint logic (`.src` and `.dsl` files) and the Python scripts we used. Example: `rm_core.src` is the round manager (state machine, countdown, camera hand-off), `camera2.dsl` the race and build camera, `frontdir.dsl` the front end.
- `media/`: the unfinished concept videos and the AI generated art and music we received.

## What is NOT in it (licence and size): download from Fab and put in `Content/`
Quixel Megascans (`Content/Megascans`, `Content/Fab/Megascans`, `MSPresets`), Stone Pine Forest (`Content/StonePineForest`), lava / VFX packs (`M5VFXVOL2`, `Fab/...`), Water plugin content (`WaterPlane`), announcer sounds (`ParagonMaleAnnouncer`), Interface and Item Sounds, music packs (`IDA_Music_Pack`, `FantasyOrchestral`). Without them the three race maps open with missing meshes (grey or empty scenery); gameplay, menus and UI still work.
The full project with these packs is on the team PC (about 6 GB).

## Run
Open `Dino_overdrive.uproject` with Unreal Engine 5.9, open `Content/DinoRacer/Frontend/Maps/L_Frontend`, press Play.
Package: close the editor, run `PACKAGE.bat` (needs Visual Studio 2022 17.14+ with C++ game development, MSVC v14.5 and the Windows 11 SDK).
