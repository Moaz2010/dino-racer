# Dino Racer: team plan (graphics project, due Sunday)

**What we build:** an original 3D kart-style racing game where dinosaurs race on one track and use weapons.
Submitted as a Three.js web game (link + code + report). Every 3D asset is a `.glb` (glTF) file, so the same art
imports into Unreal Engine later without rework. Only the game code would be rewritten for Unreal.

## The game in one screen
* 4 racers: you + 3 AI dinos (T-Rex, Raptor, Triceratops, Pterodactyl-glider or Stegosaurus).
* 1 track, 3 laps: jungle start, volcano pass with a lava river, canyon jump, finish.
* Item boxes on the track give a weapon: **Egg Bomb** (thrown forward), **Tail Swipe** (side hit), **Roar Wave**
  (pushes nearby racers back), **Speed Meteor** (boost). One item held at a time.
* Win screen with positions and lap times.

## Tech (same for all 3)
* Three.js + Vite, physics with `cannon-es` (or `@dimforge/rapier3d-compat`), audio with Three's AudioListener.
* One git repo: `src/` (code), `public/assets/models/*.glb`, `public/assets/textures/`, `public/assets/audio/`.
* Blender for models (free, about 300 MB). Claude can also write Blender Python scripts that generate low-poly models.
* Unreal Engine: install it in the background now; we only use it after submission, to import the `.glb` files.

## Asset rules (so everything fits together and later moves to Unreal)
* Format `.glb`, 1 unit = 1 metre, Y up, the dino faces -Z, origin at the feet.
* Low-poly stylised: dinos about 3k to 8k triangles, track pieces about 20k total.
* One material per object (PBR: base colour, roughness, normal map), textures 1024 px.
* Animation names exactly: `idle`, `run`, `hit`, `attack`, `win`.
* File names: `dino_trex.glb`, `track_volcano.glb`, `weapon_egg.glb`, `fx_*.png`.

## Who does what
| Person | Owns | Delivers |
|---|---|---|
| **A: Dinos and animation** | the racers and weapons as objects | 4 dino `.glb` with the 5 animations, weapon models (egg, meteor), item box, a kart or saddle if used |
| **B: World and graphics** | the track and everything that shows off graphics | track model with collision mesh, skybox, lighting and shadows, lava/water **custom shader**, particles (dust, sparks, explosions), post-processing (bloom), mini-map |
| **C: Gameplay** | how it plays | driving physics and camera, laps and checkpoints, AI racers that follow a path, item boxes and the 4 weapons, hit reactions, HUD (position, lap, item), menus, sound |

Everyone: write the part of the report about their own work, and record one short clip of it.

## Timeline (work backwards from Sunday)
1. **Day 1 (today):** repo + Vite skeleton (C), a grey-box track with boxes as dinos you can drive (C + B), asset rules agreed, Blender installed, Unreal download started.
2. **Day 2:** first real dino + track in game (A, B); driving feels good, laps work (C).
3. **Day 3:** all 4 dinos animated (A); lava shader, lighting, particles (B); weapons and AI racers (C).
4. **Day 4:** polish: sound, menus, win screen, performance (60 fps on a normal laptop), bug fixing all together.
5. **Day 5 (before Sunday):** freeze features; report, screenshots, 1-minute gameplay video, deploy the link (Vercel), submit.
If time runs short, cut in this order: 4th dino, mini-map, post-processing. Never cut: driving, laps, one weapon, one shader.

## What the graphics grade will likely look for (show each one clearly)
Custom shader (lava/water), lighting and shadows, textures and normal maps, transformations and animation
(skeletal), camera control, particles, skybox, and good performance. Put a short "graphics features" list on the
start screen and in the report.

## Where the assets and animations come from (fastest first)
Rule: free licences only (CC0 is best; CC-BY needs a credits line), keep a `CREDITS.md` with source and licence for
every file. Check each licence page before use. The report should say which assets are ours and which are borrowed.

| Need | Fastest route | Backup |
|---|---|---|
| Animated dinos | **Quaternius** free low-poly animated dinosaur packs (CC0, come rigged with run/idle/attack style clips: rename clips to our 5 names) | **Tripo** (AI image or text to 3D, has auto-rigging; already on our saved-tools list) or **Meshy**: generate, then fix in Blender |
| Track pieces, props | **Kenney** asset kits (CC0, racing and nature kits), **Poly Pizza** (low-poly, mostly CC0/CC-BY) | Blender: Claude writes Python scripts that model rocks, palms, ramps |
| Textures, normal maps | **Poly Haven** and **ambientCG** (CC0, PBR with normal maps) | |
| Sky | **Poly Haven HDRIs** (CC0) for skybox and lighting | |
| Weapons and FX | Model the egg and meteor in Blender (simple); particle sprites from **Kenney Particle Pack** (CC0) | |
| Sound | **Kenney** audio packs (CC0), **Freesound** (check each licence), **Pixabay** sound effects | |
| Extra animation | Blender NLA/actions; Mixamo is for human-shaped rigs only, so not for dinos | |

From our saved-tools list: Tripo (AI 3D), the scenario-labs Blender plugin (AI textures and assets inside Blender),
and gaussian-splat-lite for Three.js (an optional "wow" background, not needed).

## Tools
* **Blender** (modelling, rigging, export to .glb), **Three.js editor** (threejs.org/editor) to check each .glb before it goes in the game, **glTF Viewer** (gltf-viewer.donmccurdy.com) to check animations, **gltf-transform** to compress models (Draco/meshopt) so the game loads fast.
* **Vite** dev server, **lil-gui** for live tuning (speed, lighting), **stats.js** for fps.
* **Unreal Engine** later: Interchange glTF importer, Chaos Vehicle plugin.

## How each person uses Claude
* Start Claude Code in the shared repo, give it this file first: "Read CLAUDE.md, docs/PLAN.md and your guide in docs/agents/. I am person A/B/C."
* Ask for small, testable steps: "add a chase camera that lags behind the dino", "write a lava ShaderMaterial with
  scrolling noise", "write a Blender Python script for a low-poly T-Rex with these animations".
* Pull before you start, commit small, never edit another person's folder without telling them.
* Keep a `STATUS.md` line per person: done, next, blocked.

## After submission (Unreal)
Import the `.glb` files with Unreal's glTF importer (Interchange), rebuild driving with the Chaos Vehicle plugin and
weapons in Blueprints. The art carries over; the code does not.

**Still needed from you:** the course rubric (required features, report format, deadline time), and whether you
want me to set up the repo skeleton now.
