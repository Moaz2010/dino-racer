# Decision 17 Dec: Unreal project is Blueprint (no C++ for now)

Moaz chose a **Blueprint** project `DinoRacerUE` (Blank, no starter content): Visual Studio is not installed and the
download (6 to 10 GB) waits for Wi-Fi. C++ can be added later to the same project (Tools > New C++ Class) once
Visual Studio 2022 with "Game development with C++" is installed.

What this means for Claude on the Unreal laptop:
- Claude cannot read or edit Blueprint graphs (binary .uasset). It works through **Unreal's editor Python**
  (Python Editor Script Plugin + Editor Scripting Utilities): create folders, import .glb assets, create Blueprint
  assets and data assets, set default values (speeds, masses, timings from the spec), place actors, build the grid
  track from pieces, set up Enhanced Input mappings for the 4 keyboard slots and gamepads.
- Graph logic (movement, round loop, camera, shove, weapons) is built by the person in the editor, with Claude
  giving exact, numbered node-by-node steps and checking screenshots. Keep logic in a few Blueprints: BP_DinoPawn,
  BP_RoundManager (GameMode), BP_LeaderCamera, BP_TrackBuilder, BP_Hazard_*, BP_Weapon_*, WBP_HUD.
- Put every tunable number in one Data Asset or Data Table (DT_Species, DT_Hazards, DA_Handling) so Claude can set
  them by Python and the team never hunts through graphs.
- Optional later: an Unreal MCP server lets Claude add Blueprint nodes directly. It must pass our A/B adoption gate
  (the ab-tester agent) before anyone installs it.
