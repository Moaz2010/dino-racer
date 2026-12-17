# Dino Racer

An original 3D kart-style racing game where dinosaurs race on one track and use weapons.
Three.js + Vite, physics for projectiles with cannon-es. Course graphics project; the full plan is in `docs/PLAN.md`.

**Team:** Youssef (A, dinos and animation), Adham (B, track, world and graphics), Moaz (C, gameplay).
Each person has a guide with a ready first prompt for Claude Code in `docs/agents/`.

## Run it

You need Node.js 20 or newer.

```bash
npm install      # first time only
npm run dev      # open the link it prints (http://localhost:5173)
npm run build    # production build into dist/ (must pass before you push)
```

Controls: **WASD or arrows** drive, **Space** uses your item, **R** puts you back on the road.
Open the **Tuning** panel (top right) to change speed, steering, camera, lava flow and sun live.
The fps counter is in the top-right corner. Target: 60 fps on a normal laptop.

## What is in the grey box

* A closed test track (`src/world/track.js`) with barrier posts, 8 checkpoint gates (the red one is the start).
* You (green T-Rex box) plus 3 AI boxes that follow the centre line.
* Laps (3) and live race position in the HUD.
* Item boxes (yellow) that give an **Egg Bomb**; Space throws it, a hit spins the racer.
* Shadows from the sun, and one custom `ShaderMaterial`: the lava strip (`src/world/lava.js`) that slows you down.
* `.glb` swap: drop a model in `public/assets/models/` with the right name and the box becomes the model.

## Folders (who owns what)

| Folder | Owner | What |
|---|---|---|
| `src/dinos/` | **A (Youssef)**: dinos and animation | racer visuals, weapon models, animations |
| `src/world/` | **B (Adham)**: world and graphics | track, sky, lights, shadows, shaders, particles, bloom, mini-map |
| `src/gameplay/` | **C (Moaz)**: gameplay | driving, camera, laps, AI, items, HUD, menus, sound |
| `src/core/` | shared | renderer, game loop, keyboard input, `.glb` loader, tuning panel |
| `src/main.js` | shared | wires the parts together; keep it short |
| `public/assets/models/` | A and B | `.glb` files |
| `public/assets/textures/` | B (and A) | textures, normal maps, `fx_*.png` sprites |
| `public/assets/audio/` | C | sounds and music |

## How to add a .glb model

1. Follow the asset rules below and export from Blender as **glTF Binary (.glb)**.
2. Check it in the glTF Viewer (gltf-viewer.donmccurdy.com): size, facing, animations.
3. Save it in `public/assets/models/` with the exact name, for example `dino_trex.glb`.
4. `npm run dev` picks it up and reloads; the grey box is replaced. No code change needed for the 4 dinos
   (names in `src/dinos/dino.js`: `dino_trex`, `dino_raptor`, `dino_triceratops`, `dino_stegosaurus`).
5. For a new kind of object, use `loadModelInto(group, 'my_file.glb', { placeholder })` from `src/core/assets.js`.
6. Add a line to `CREDITS.md` if you did not make it yourself.

Big model? Compress it: `npx @gltf-transform/cli optimize in.glb out.glb` (ask first if you are on limited data).

## Asset rules

* Format `.glb`, **1 unit = 1 metre**, **Y up**, the dino **faces -Z**, origin at the feet.
* Low-poly stylised: dinos about 3k to 8k triangles, track pieces about 20k total.
* One material per object (PBR: base colour, roughness, normal map), textures 1024 px.
* Animation names exactly: `idle`, `run`, `hit`, `attack`, `win`.
* File names: `dino_trex.glb`, `track_volcano.glb`, `weapon_egg.glb`, `fx_*.png`.
* Free licences only (CC0 best, CC-BY needs a credit). Every borrowed file gets a line in `CREDITS.md`.
* Original game: no characters, art, sounds or names copied from existing games.

## Deploy (Day 5)

`npm run build`, then deploy the `dist/` folder (Vercel: framework preset "Vite").
