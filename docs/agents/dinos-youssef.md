# Guide for person A: Youssef (dinos and animation)

## Your goal
Make the racers come alive: 4 original low-poly dinosaurs that run, get hit, attack and celebrate, plus the
weapon and item-box models. Your work is what people see most, and "skeletal animation" is a graded feature.

## What you own
* `src/dinos/` (code that turns a `.glb` into a racer visual).
* In `public/assets/models/`: `dino_trex.glb`, `dino_raptor.glb`, `dino_triceratops.glb`, `dino_stegosaurus.glb`,
  `weapon_egg.glb`, `weapon_meteor.glb`, `item_box.glb` (and a kart or saddle if you add one).
* Your lines in `CREDITS.md` and your section of `STATUS.md`.

Do not edit `src/world/` (Adham) or `src/gameplay/` (Moaz) without asking.

## Interfaces with the others
**With gameplay (Moaz).** `createDino(type)` in `src/dinos/dino.js` returns `{ root, setAnimation(name), update(dt) }`.
* Gameplay moves and rotates `root`. Never move `root` yourself; animate the model inside it.
* Gameplay calls `setAnimation` with exactly: `idle` (standing), `run` (driving), `hit` (spun by a weapon),
  `attack` (using an item), `win` (finished in the top 3). Missing clips are simply skipped.
* The racer types are `trex`, `raptor`, `triceratops`, `stegosaurus`. If you swap one (for example a
  Pterodactyl-glider), change the name in `DINO_TYPES` and tell Moaz.
* Weapons: gameplay shows `weapon_egg.glb`, `weapon_meteor.glb` and `item_box.glb` automatically when they exist
  (it uses `loadModelInto` from `src/core/assets.js`). Egg about 0.8 m tall, item box about 1.4 m wide.

**With the world (Adham).** Nothing in code. Agree colours and style with him so dinos match the track
(low-poly, flat or lightly textured, same lighting). Shadows are on: make sure your meshes are closed.

## Asset rules
* `.glb` (glTF Binary), **1 unit = 1 metre**, **Y up**, dino **faces -Z**, origin at the feet (ground level).
* Size: a dino on its kart is about 2 to 3 m long and 2 m tall (the grey box is 1.6 x 2 x 2.6 m).
* 3k to 8k triangles per dino, one PBR material, textures 1024 px.
* Animation clip names exactly `idle`, `run`, `hit`, `attack`, `win` (rename clips in Blender's Action editor).
* Free licences only. Fastest: Quaternius animated dinosaur packs (CC0). Backup: Tripo or Meshy, then fix in Blender.
  Write every borrowed file in `CREDITS.md`. No famous dinosaur characters from films or games.

## Task list to Sunday
1. **Thu 17:** install Blender; download a CC0 dino pack; check its licence page; add it to `CREDITS.md`.
2. **Fri 18 morning:** first dino `dino_trex.glb`: scale, face -Z, origin at feet, rename clips. Drop it in
   `public/assets/models/` and see it replace the green box in `npm run dev`.
3. **Fri 18 evening:** the other 3 dinos, each a clearly different colour and silhouette.
4. **Sat 19:** `weapon_egg.glb`, `weapon_meteor.glb`, `item_box.glb`; polish `hit` and `win` clips; check each
   file in gltf-viewer.donmccurdy.com; compress big files with gltf-transform (ask first, it downloads).
5. **Sat 19 evening:** in `src/dinos/`, optional extras: a small lean when steering, dust colour per dino.
6. **Sun 20:** freeze. Write your report part (models, rigs, animation, sources), record a 10 s clip of the dinos.

## How to test
* `npm run dev`, open the page: your dino replaces its box (no code change needed).
* Drive (WASD): it plays `run`; stand still: `idle`; get hit by an Egg Bomb: `hit`; press Space with an item: `attack`.
* Browser console (F12) shows no red errors; the fps counter stays near 60 with all 4 dinos in.

## Done when
* All 4 dinos load in the game, face the right way, sit on the ground, play the 5 clips.
* Egg, meteor and item box models are in the game.
* Each file is under about 2 MB and listed in `CREDITS.md`. `npm run build` passes.

## First prompt (paste into Claude Code)
```
Read CLAUDE.md, docs/PLAN.md and docs/agents/dinos-youssef.md. I am person A (Youssef, dinos and animation).
Only edit src/dinos/, public/assets/models/ files for dinos, weapons and the item box, CREDITS.md and my STATUS.md
section. First, show me how the box-to-.glb swap works in src/dinos/dino.js and src/core/assets.js, then help me
get dino_trex.glb into the game: check scale (1 unit = 1 m), facing -Z, origin at the feet, and that the clips are
named idle, run, hit, attack, win. Small steps, run npm run build before each commit.
```
