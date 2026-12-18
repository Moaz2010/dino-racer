# Dino Racer: notes for Claude and for the team

Read `docs/PLAN.md` first: it is the spec. Then read your own guide in `docs/agents/`.
This file is the short version plus the house rules.

## The game

An original 3D party racer with dinosaurs, played in **rounds** on **one shared top-down screen**: each round the
players build the track together (a hand of 3 cards: 2 track pieces + 1 hazard, added to the end of a grid
track over a lava floor), then race. The camera follows the leader; leave the track and you sink and respawn,
fall **off the screen** and you are **out** for the round. Scoring: round winner **+3**, runner-up **+1**,
**first to 10** wins the match. **Local couch multiplayer up to 4** (keyboard slots and gamepads, one colour per
player). Four species (Raptor, Triceratops, Pteranodon, T-Rex) differ in speed, mass and one twist; everyone has
a **shove**. The four weapons stay **on by default**: item boxes on the course, fired with each player's own
weapon button: **Egg Bomb** (thrown forward), **Tail Swipe** (side hit), **Roar Wave** (pushes nearby racers
back), **Speed Meteor** (boost). Three.js + Vite web game, due Sunday 20 December 2026; later the `.glb` art
moves to Unreal. Mechanics and our prototype numbers: `docs/reference/makeway-breakdown.md` (public-source notes
in `docs/reference/makeway-gameplay.md`).

## The team: "I am person A / B / C"

Each teammate starts a Claude Code session with the "first prompt" from their guide, which begins:
**"Read CLAUDE.md, docs/PLAN.md and docs/agents/<my guide>. I am person A"** (or B, or C).
Claude then works only inside that person's area:

| Person | Who | Guide | Owns (edit freely) |
|---|---|---|---|
| **A: Dinos and animation** | Youssef (`youssef-maged`) | `docs/agents/dinos-youssef.md` | `src/dinos/`, dino, weapon and item-box `.glb` files |
| **B: World and graphics** | Adham | `docs/agents/track-adham.md` | `src/world/`, track, sky, texture and fx files |
| **C: Gameplay** | Moaz | `docs/agents/gameplay-moaz.md` | `src/gameplay/`, audio files |

Shared files (`src/core/`, `src/main.js`, `index.html`, `vite.config.js`, `package.json`): small changes only,
and say so in the team chat first. **Never edit another person's folder without telling them.**
If you need something from another area, write it in STATUS.md under "blocked" or ask its owner.

## How the code fits together (the contracts)

* `src/main.js` creates the world (B), then the race (C), which creates the dinos (A).
* **Dino contract (A to C):** `createDino(type)` returns `{ root, setAnimation(name), update(dt) }`.
  Gameplay moves and turns `root` and calls `setAnimation('idle' | 'run' | 'hit' | 'attack' | 'win')`.
  Dropping `public/assets/models/dino_<type>.glb` in swaps the grey box for the model.
* **Track contract (B to C):** `createTrack(scene)` returns at least `{ samples, width }` (the grey-box centre
  line). When B loads `track_main.glb`, also set `track.model` (the glTF scene) and `track.ready` (a Promise).
  Gameplay then reads these **named empties** from it: `path_000...` (road centre, in driving order, required),
  `racingline_000...` (optional), `checkpoint_00...` (00 = start/finish line), `spawn_0...spawn_3` (grid,
  facing -Z of the empty = driving direction), `itembox_0...`, and a mesh named `collision` for ground height
  (ramps and jumps come from its shape). Missing pieces fall back to the grey-box data.
* `lava.contains(pos)` tells gameplay when a racer is on lava.
* `loadModelInto(group, 'file.glb', { placeholder })` (in `src/core/assets.js`) swaps a box for a model.
* Add live sliders in your own lil-gui folder (`gui.addFolder('World (B)')`).

## Unreal version (from Fri 18 Dec)

The Unreal Engine 5.9 project is in the repo: **`unreal/Dino_overdrive/`** (Blueprint only, Git LFS for
`.uasset`/`.umap`; run `git lfs install` once, then `git pull`). Everything lives under `/Game/DinoRacer`.
Read `docs/handoff/2026-12-18-unreal-setup-moaz.md` first: what exists, which folders each person owns, and how
to merge. Same three areas as above (A dinos, B world, C gameplay + weapons). Rules for Unreal:
* Never re-run the kit scripts in a second copy of the project: the structs and Data Tables must exist once, or
  Blueprints that use them break. Ask Moaz (C) to add a field or a row.
* `.uasset` files cannot be merged: edit only your own folders, say "I take BP_X" in the team chat first, pull before
  you open the editor, commit and push as soon as a step works.
* Tunable numbers come from the web code through `node unreal-kit/tools/make-data.mjs` into `unreal-kit/data/*.csv`,
  then `import_data_tables.py` refills the tables in place.
* Claude running inside the Unreal editor (its built-in assistant with editor tools) can create Blueprints, structs,
  Data Tables and run editor Python itself, so the node-by-node guides in `unreal-kit/blueprints/` are now specs,
  not click lists.

## Asset rules (everyone)

* `.glb` only, 1 unit = 1 metre, Y up, dinos face -Z, origin at the feet.
* Dinos about 3k to 8k triangles; track pieces about 20k total; textures 1024 px; one PBR material per object.
* Animation names exactly `idle`, `run`, `hit`, `attack`, `win`.
* File names: `dino_trex.glb`, `track_main.glb`, `weapon_egg.glb`, `item_box.glb`, `fx_*.png`.
* Free licences only; check the licence page; add every borrowed file to `CREDITS.md` (source, author, licence).

## Original IP

This is **our own game**. No copied characters, logos, names, art, music or sounds from existing games
(no kart racers' item designs, no famous dinosaur characters). Generic real dinosaurs (T-Rex, Raptor,
Triceratops, Stegosaurus) in our own style are fine. Borrowed assets must be free-licensed and credited.

**Make Way rule:** we study Make Way only from public sources (store page, trailers, gameplay videos,
reviews) for mechanics and game feel. Never decompile, extract or reverse-engineer its files or code, and never
copy its name, levels, track pieces' look, art, characters, music, sounds or UI look.

## Workflow

1. `git pull` before you start.
2. `npm run dev` and keep it open while you work (it reloads on save).
3. Ask Claude for **small, testable steps** ("add a chase camera that lags behind", "make the lava glow more").
4. Check it in the browser (fps stays near 60, no red errors in the console).
5. `npm run build` must pass, then **commit small** with a clear message (`B: lava normal map`) and push.
6. Update your section of `STATUS.md`: done, next, blocked.

## Rules for Claude in this repo

* Stay inside the current person's folder unless they say otherwise; for shared files, show the change first.
* No new npm packages without the team agreeing (limited data; keep the game light).
* Keep it simple and commented for students: plain JavaScript (ES modules), no frameworks.
* Do not commit `node_modules/`, `dist/` or `.env*`. Never commit secrets.
* No em dashes in docs or UI text.
