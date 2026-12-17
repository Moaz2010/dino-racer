# Report part B: World and graphics

**Person B:** Adham. **Area:** the track, the lava world, hazards, lighting, shaders, particles, post-processing,
and the export of the world to Unreal Engine. **Code:** `src/world/` (about 1,900 lines of plain JavaScript,
Three.js 0.185). All world art is made by code, so every texture and model in this part is ours (nothing borrowed).

![The lava world from above](img/b1_course_wide.jpg)

**Clip (10 s):** `clip/b_lava_world.mp4`, a fly-over of the lava world: moving lava, embers, bloom, and the
boost pad, tar, an erupting geyser, the bumper and the log.

## 1. What I built

| Feature | File | In short |
|---|---|---|
| Grid track that players build | `course.js`, `pieces.js` | Pieces snap onto a 12 m grid; the game checks that a piece fits before it is placed |
| Five hazards | `hazards.js` | Tar, boost pad, log, bumper and geyser, each with its own effect on a racer |
| Build-phase helpers | `course.js` | A see-through "ghost" of the next piece (red if it does not fit) and a cursor for hazards |
| Lava custom shader | `lava.js` | Moving, glowing lava made with noise in a GLSL fragment shader |
| Normal-mapped stone path | `stoneTextures.js` | Colour, normal and roughness textures made in code from one height map |
| Lighting and shadows | `lighting.js` | Warm sun with a 2048 px shadow map, hemisphere light from the lava, fog |
| Particles | `embers.js` | 600 glowing embers that rise from the lava, moved on the GPU |
| Post-processing | `postfx.js` | Bloom: only the hottest parts (lava cracks, hazard glow) shine |
| Unreal export | `exportUnreal.js`, `unreal/` | Track pieces as `.glb`, textures as `.png`, data as `.json`, lava material for Unreal |

## 2. The track: a grid that players build together

Each round, players add track pieces to the end of the road. A piece is a short list of moves on a grid of
12 m cells: **F** (forward), **L** (turn left), **R** (turn right). For example, `straight` is `FF` and `left` is
`LF`. Turns are drawn as smooth quarter circles.

* **Placement rule:** a new cell may not overlap or touch any older cell except the one it joins. So the road
  never crosses itself, and the game never gives a player a card that cannot fit.
* **What gameplay asks the track:** `onTrack(pos)` (is the racer on stone or on lava), `progressAt(pos)` (how far
  along the course, used for race position and the camera), `heightAt(pos)`, `hazardsAt(pos)` and the spawn
  points and item boxes.
* **Tested:** 30 random tracks built until no piece fits (up to 591 cells). No overlaps, the road is one unbroken
  chain, `onTrack` is right on both sides of the edge, and progress never goes backwards.

![Ghost of the next piece during the build phase](img/b5_ghost.jpg)

## 3. Hazards

Every round each player also gets one hazard card. A hazard goes in the middle of a cell (never on the first
cells or the finish).

| Hazard | Effect on a racer |
|---|---|
| Tar | slows to 45 % speed |
| Boost pad | speeds up to 145 % for 0.9 s (animated chevron shader) |
| Log | solid: the racer slides along it |
| Bumper | bounces the racer away, and squashes when hit |
| Geyser | timed: off, warning (glows), then erupts and knocks the racer out |

Hazards glow **orange**, because the players are red, blue, yellow and green and must stay easy to see.

![Tar, boost pad, log, bumper, geyser, and the scene without bloom (bottom right)](img/b6_hazards.jpg)

## 4. Graphics features

### Custom shader: lava
The lava floor is a `ShaderMaterial` with my own vertex and fragment shader. In the fragment shader:

1. **fbm noise** (several layers of value noise added together) gives the lava its shape.
2. **Domain warping:** the noise position is moved by more noise, so the lava swirls instead of just sliding.
3. A `smoothstep` splits it into dark **crust** and bright **molten** lava; ridged noise draws thin glowing
   **cracks** in the crust.
4. A `sin` of time makes the molten parts **pulse**.
5. The colour goes **above 1.0** (HDR), so the bloom pass picks it up.

`flow` and `glow` are uniforms with live sliders.

![Lava close-up with embers](img/b2_lava_close.jpg)

### Textures and normal maps
The stone path uses three textures (512 px) that a script draws at load time. A height map of rounded bricks
in a running bond comes first. From it:
* the **normal map** comes from the slope of the height map (central differences),
* the **roughness map** is rougher in the gaps between bricks,
* the **colour map** has darker edges.

Left: normal map off. Right: normal map on (the bricks look raised and catch the light):

![Normal map off and on](img/b4_normal_off_on.jpg)

### Lighting and shadows
A warm directional "sun" casts shadows. Its 2048 px shadow box follows the camera, so shadows stay sharp but
cheap. A hemisphere light is orange from below (light from the lava) and the fog is dark red.

### Particles
600 embers are one `THREE.Points` object with a small shader. Each ember rises, sways and fades, all worked out
on the GPU from time, so the CPU does almost no work. They are drawn additively so they glow.

### Post-processing: bloom
`EffectComposer` + `UnrealBloomPass` + `OutputPass`. The bloom runs at half resolution (faster) with a threshold
of 1.15, so only the HDR lava and the hazard glow shine, not the stone or the dinos.

### Transformations and animation
The track pieces are placed by turning grid moves into positions and rotations (heading = direction x 90°).
Hazards animate in code: the bumper squashes, the geyser grows and shrinks, the boost pad chevrons scroll.

## 5. Performance

* The lava is one big plane, so it costs only one draw call.
* Each cell of the path is built once, when it is placed, not every frame.
* The embers move on the GPU; the bloom runs at half resolution.
* Rule kept: the path textures are 512 px, the exported cells are 24 to 96 triangles each.

**Not measured yet:** the real frame rate on a laptop with a graphics card (our test machine renders in software).

## 6. Moving to Unreal Engine

The plan is to move the game to Unreal later, using Blueprints only. What I made for that:

* `exportUnreal.js`: one click exports the four track cells (straight, left turn, right turn, finish) as `.glb`,
  the stone textures as `.png` (the normal map is flipped to Unreal's DirectX style) and all world numbers in
  centimetres (`unreal/Data/world_b.json`).
* The lava shader rewritten in HLSL for an Unreal **Custom node** (`unreal/Shaders/M_Lava_Custom.hlsl`) and a
  Python script that builds the material in the editor (`unreal/Scripts/b_create_lava_material.py`).
* A port plan: `docs/handoff/2026-12-17-world-to-unreal.md`.

The HLSL passed a standard HLSL compiler check. It has not been run in Unreal yet.

## 7. How I worked and tested

* A separate preview page (`world-preview.html`) to build tracks, place hazards and tune the look with sliders,
  without starting a race.
* Automatic browser tests (Playwright): random tracks, hazard rules and effects, the ghost colours, and a check
  that the exported files load back and fit together.
* Claude Code was used as a coding assistant. I planned the steps, checked each one in the browser and kept the
  commits small (`B: ...`).

## 8. Assets: ours or borrowed

| Asset | Ours or borrowed |
|---|---|
| Track geometry, hazards, lava, embers | ours (made in code) |
| Stone textures (colour, normal, roughness) | ours (made in code) |
| Exported `.glb` track cells and `.png` textures | ours (exported from the code above) |
| three.js, lil-gui, stats.js | borrowed code libraries, MIT licence (see `CREDITS.md`) |

## 9. Not done / limits

* There is no image skybox: the sky is a dark colour with fog, which suits the lava world.
* The mini-map from the first plan was cut.
* The lava look, bloom and embers are ready in `src/world/`; the main game has to switch them on in `main.js`
  (asked of Moaz, who owns that file).
