# Dino Racer, Unreal Engine laptop: start here (for Claude Code on this machine)

You are the Claude Code session on the **Unreal Engine laptop** of a 3-person graphics course team. The game was
prototyped as a Three.js web game on another laptop; the team now moves it into **Unreal Engine 5**. Read this file,
then `PLAN.md`, `makeway-breakdown.md` (the gameplay spec with every number) and `web-CLAUDE.md` (how the web version is
organised). The source of truth for code and docs is the GitHub repo **Moaz2010/dino-racer** (private; Moaz, Youssef
`yousseff-maged`, Adham `Adham9A9`). Due: Sunday 20 December 2026.

## The team and who owns what
| Person | Role | Owns in Unreal |
|---|---|---|
| Moaz | Gameplay (C) | Pawn/movement, round loop (build, countdown, race, scores), shared leader camera, elimination, shove, weapons, AI, HUD/menus, input for up to 4 local players |
| Youssef | Dinos (A) | Dino skeletal meshes and animations (idle, run, hit, attack, win, shove, sink, ghost), species stats, weapon models |
| Adham | Track and world (B) | Grid track pieces, placement rules, hazards (tar, boost pad, log, bumper, lava geyser), lava floor world, lighting, materials/shaders, particles |

## How the two laptops (and the three people) talk to each other
1. **GitHub repo = the shared brain.** Everything durable goes there: code, docs, STATUS.md. Pull before you start, commit small, push often. Never edit another person's area without telling them.
2. **STATUS.md** in the repo: one section per person with Done / Next / Blocked. Read it at the start of every session, update it at the end. A "Blocked: needs Moaz" line is how you ask someone for something.
3. **docs/handoff/** in the repo: one dated note per hand-over between laptops (`YYYY-MM-DD-<from>-to-<to>.md`): what changed, what the other side must do, open questions. The web laptop's Claude reads these too.
4. **Unreal project in git:** use Git LFS for `*.uasset *.umap *.glb *.fbx *.png *.wav` (see .gitattributes below). Never commit `Binaries/ Intermediate/ Saved/ DerivedDataCache/`.
5. Moaz relays anything urgent between the two Claude sessions by chat; nothing else is needed.

## Plan for the move (do these in order, check each with Moaz)
1. **Check the machine:** Unreal version (5.4+ expected), free disk (an Unreal project needs 10 to 30 GB with shaders), and whether Visual Studio 2022 with "Game development with C++" is installed. With it: a C++ project (Claude writes C++ classes as text, which suits Claude best). Without it: a Blueprint project plus Unreal's editor Python scripting, and keep logic simple; say which in STATUS.md.
2. **Create the project** `DinoRacerUE` (Games > Blank or Vehicle template, C++ if possible), add it to the repo under `unreal/` with LFS, enable plugins: glTF Importer (Interchange), Enhanced Input, Chaos Vehicles only if using the vehicle template, Python Editor Script Plugin, Editor Scripting Utilities.
3. **Asset pipeline:** a Python editor script `unreal/Scripts/import_assets.py` that imports every `.glb` from the repo's `public/assets/models/` into `/Game/Dinos`, `/Game/Track`, `/Game/Weapons` with scale 1 unit = 1 m (Unreal uses cm: scale 100) and the dino facing +X (Unreal forward). Re-runnable.
4. **Port in this order (playable at each step):** top-down shared camera following the leader; one dino pawn with the arcade handling from the spec (steer 3.3 rad/s, forward/sideways split, grip 7/s; convert px with 1 cell = 12 m); the grid track built from pieces with the placement rule; off-track sink and respawn, off-screen elimination; round loop and scoring (+3 / +1, first to 10); shove; the 4 weapons (Egg Bomb, Tail Swipe, Roar Wave, Speed Meteor), on by default; hazards; local multiplayer up to 4 (keyboard slots and gamepads, see the spec); AI to fill empty slots; HUD, menus, sounds.
5. **Keep the web build alive** until the Unreal build is at least as playable; the web version is the fallback submission.
6. **For the course:** keep a list of graphics features shown in Unreal (materials and shaders, lighting and shadows, particles/Niagara, post-processing, skeletal animation, camera) for the report.

## Rules
- Our own game: take mechanics only from Make Way; never its code, files, names, levels, art, music or UI. Do not open or inspect Make Way's installed files.
- Secrets never go in the repo. No em dashes in shipped text.
- Before any big download (engine plugins, starter content, Marketplace packs), check disk space and ask Moaz: he is often on limited mobile data.
- Verify by playing in the editor (PIE) and say what you did and did not test.

## .gitattributes for the repo (Git LFS)
```
*.uasset filter=lfs diff=lfs merge=lfs -text
*.umap   filter=lfs diff=lfs merge=lfs -text
*.glb    filter=lfs diff=lfs merge=lfs -text
*.fbx    filter=lfs diff=lfs merge=lfs -text
*.png    filter=lfs diff=lfs merge=lfs -text
*.wav    filter=lfs diff=lfs merge=lfs -text
```

## First prompt to paste on this laptop
"Read CLAUDE.md, PLAN.md, makeway-breakdown.md and web-CLAUDE.md in this folder. I am Moaz (gameplay). Clone
Moaz2010/dino-racer if it is not here, read its STATUS.md and docs/handoff/, then do step 1 of 'Plan for the move' and
tell me what this machine has before installing or creating anything."
