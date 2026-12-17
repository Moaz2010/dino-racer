# Guide for person B: Adham (track, world and graphics)

## Your goal
Build the world the race happens in and show off the graphics features the grade looks for: a custom shader
(lava), lighting and shadows, textures with normal maps, a skybox, particles, bloom, good performance.
One track: jungle start, volcano pass with a lava river, canyon jump, finish.

## What you own
* `src/world/` (track, lighting, sky, lava shader, particles, post-processing, mini-map).
* In `public/assets/`: `models/track_main.glb` (and other `track_*.glb` pieces), `textures/`, `fx_*.png`.
* Your lines in `CREDITS.md` and your section of `STATUS.md`.

Do not edit `src/dinos/` (Youssef) or `src/gameplay/` (Moaz) without asking.

## Interfaces with the others
**With gameplay (Moaz).** `createTrack(scene)` in `src/world/track.js` returns the track object. Keep these:
* `samples` (centre line points with `pos`, `tangent`, `side`) and `width` (road width in metres). The grey box
  already has them; gameplay falls back to them if your `.glb` has no path empties.
* When you load `track_main.glb`, also set `track.model` (the glTF scene) and `track.ready` (a Promise that
  resolves when it is loaded). Gameplay waits for `track.ready`, then reads these **named empties** (Blender:
  Add > Empty > Plain Axes, name them exactly):

| Empty names | What gameplay does with them |
|---|---|
| `path_000`, `path_001`, ... | Road centre line in driving order, one every 3 to 5 m, forming a loop. **Required.** Used for laps, positions, track limits, respawn. Put the road width on `path_000` as a custom property `width` (metres). |
| `racingline_000`, ... | Optional ideal line for the AI (cuts corners). If missing, AI uses the centre line. |
| `checkpoint_00`, `checkpoint_01`, ... | Checkpoints in order; `checkpoint_00` is the start/finish line. About 8 per lap. Also respawn points. |
| `spawn_0` ... `spawn_3` | Starting grid; the empty's -Z axis points the driving direction. `spawn_0` is the player. |
| `itembox_0`, ... | Where item boxes float (rows of 3 or 4 across the road). |

* Ground height: include a simple mesh named **`collision`** (road surface, ramps, the canyon jump; no tiny
  details, under about 5k triangles; it can be hidden). Gameplay raycasts down on it, so ramps and jumps come
  from its shape. No `collision` mesh means flat ground (plus the grey-box ramp).
* Lava: keep `lava.contains(position)` working for every lava area (gameplay slows racers on lava).
* If you add boost pads or other hazards, give them names (`boostpad_0`) and tell Moaz.

**With dinos (Youssef).** Agree on the look (low-poly, colours) so dinos stand out from the track.

## Asset rules
* `.glb`, **1 unit = 1 metre**, **Y up**, track pieces about 20k triangles total, textures 1024 px,
  one PBR material per object (base colour, roughness, normal map).
* Free licences only: Kenney, Poly Pizza, Poly Haven, ambientCG (CC0 mostly). Every borrowed file in `CREDITS.md`.
* Original look: no copying another game's track layouts or art.

## Task list to Sunday
1. **Thu 17:** read `src/world/`; sketch the track (start, lava pass, canyon jump); collect CC0 textures and an HDRI.
2. **Fri 18:** model `track_main.glb` in Blender with the empties above and a `collision` mesh; load it in
   `track.js` (set `track.model`, `track.ready`). Grey-box until it works, then replace the road visually.
3. **Sat 19 morning:** skybox / HDRI environment, lighting and shadows tuned, textures with normal maps on the road.
4. **Sat 19 afternoon:** lava shader polish (glow, flow along the river, maybe a texture), particles (dust behind
   racers, sparks, explosion), bloom with `EffectComposer` (check fps).
5. **Sat 19 evening:** mini-map (cut it first if late). Graphics features list for the start screen (give Moaz the text).
6. **Sun 20:** freeze. Write your report part (shader code explained, lighting, textures, particles, performance),
   record a 10 s clip of the world.

## How to test
* `npm run dev`: drive a full lap; the AI follows your path; lap counter and positions work; respawn puts you
  back on the road; jumps fly; lava slows you.
* Open the Tuning panel and watch fps (top right): stays near 60 on a laptop.
* Browser console shows no red errors. `npm run build` passes.

## Done when
* `track_main.glb` is in the game with all empties, laps and AI work on it.
* Lava custom shader, shadows, skybox, normal-mapped textures, particles and bloom are visible and stay near 60 fps.
* `CREDITS.md` lists every borrowed file.

## First prompt (paste into Claude Code)
```
Read CLAUDE.md, docs/PLAN.md and docs/agents/track-adham.md. I am person B (Adham, world and graphics).
Only edit src/world/, my files in public/assets/ (track, textures, fx), CREDITS.md and my STATUS.md section.
First explain src/world/track.js, lighting.js and the lava ShaderMaterial in lava.js line by line, then help me
plan track_main.glb in Blender with the named empties (path_###, checkpoint_##, spawn_#, itembox_#) and a
collision mesh, and write the loader that sets track.model and track.ready. Small steps, npm run build before
each commit.
```
