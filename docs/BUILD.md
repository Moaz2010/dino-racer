# Building and sending the game

The build is a Windows 64-bit Development package (the file `Dino_overdrive.exe` inside `WindowsNoEditor` or
`Windows`). It is made from the project with Unreal's Automation Tool:

```
"<UE_5.9>\Engine\Build\BatchFiles\RunUAT.bat" BuildCookRun -project="<path>\Dino_overdrive.uproject" ^
  -noP4 -platform=Win64 -clientconfig=Development -cook ^
  -map="/Game/DinoRacer/Frontend/Maps/L_Frontend+/Game/DinoRacer/Frontend/Maps/L_Podium+/Game/DinoRacer/Gameplay/Maps/L_Race_Volcano+/Game/DinoRacer/Gameplay/Maps/L_Race_Jungle+/Game/DinoRacer/Gameplay/Maps/L_Race_Canyon" ^
  -build -stage -pak -archive -archivedirectory="<output folder>" -unattended
```
Start map is `L_Frontend` (set in `DefaultEngine.ini`, `GameDefaultMap`). Zip the output folder to send it.
Needs a PC with a DirectX 12 GPU; one to four keyboard sets or gamepads.
The maps are listed in `DefaultGame.ini` (`MapsToCook`), plus `L_Concept` for the concept video. The final project uses Fab and Megascans content directly (lava, rocks, Stone Pine Forest trees, WaterPlane water, announcer and UI sounds), so it was cleaned: every asset nothing refers to was removed.
Never ship `Config` files with a `SecurityToken=` line (local editor settings).

## Known issue when packaging (fixed: MultiUserClient is now disabled in the .uproject)
The project is treated as code based because the editor-only `MultiUserClient` plugin is enabled, so UAT first compiles
the editor target. Close the Unreal editor first (compiling needs several GB of free RAM), or disable that plugin in
the .uproject (Edit > Plugins > search "Multi-User"). Alternative: in the editor use Platforms > Windows > Package Project.

## Submission folder (made, not built)
`Submission/` next to the project holds a clean copy (about 3.4 GB, no Saved, Intermediate, DerivedDataCache or Binaries,
no `SecurityToken`), the guide, this file and a `Concept/` folder with the unfinished concept video and images.
Rebuild it any time with `_dsl/make_submission.py` (run with Python). Close the editor first if you also want the leftover
locked files in the working project removed (the script already leaves them out of the copy).
The video needs the **WmfMedia** plugin (already enabled in the .uproject; restart the editor once to load it).
