# Art prompt pack (AI generated textures, UI, models)

Goal: make Dino Racer stop looking like a prototype. Generate with any image tool (textures, UI) and any
image-to-3D / text-to-3D tool (Meshy, Tripo, Rodin, ...). Drop the files in the folders below, then tell Moaz's
agent: "art is in _art, wire it in".

Drop folder (local, per person): `D:/Unreal Engine/Projects/Dino_Overdrive/_art/`
`textures/`  `ui/`  `models/`   Keep the file names given here exactly.

## Style anchor (put this at the START of every prompt)
"Stylised-realistic party racing game art, volcanic prehistoric world, chunky readable shapes, rich PBR detail,
warm orange rim light, game-ready, clean, no text unless asked, no watermark."

Camera note: the game is seen from straight above at about 37 m, so details must be BOLD, high contrast shapes,
not fine noise.

## 1. Seamless textures (2048x2048 PNG, tileable, flat top-down, no baked shadows, no perspective)
Add to each: "seamless tileable texture, top-down orthographic, flat even lighting, no shadows, no perspective, no
borders, 2048x2048".
| File | Prompt (after the style anchor) |
|---|---|
| `road_volcano.png` | dark basalt asphalt road surface, fine cracks, subtle glowing orange hairline cracks, worn tyre-free surface |
| `road_jungle.png` | mossy ancient stone paving with embedded roots and small ferns in the gaps, damp, green and grey |
| `road_canyon.png` | sun-baked sandstone slab road, wind-eroded, red and tan layers, small pebbles and sand drifts |
| `kerb_stripes.png` | racing kerb, bold red and white diagonal stripes on chipped painted stone, 2048x512, tileable horizontally |
| `rail_rock.png` | rough dolerite rock face with lichen, vertical strata, tileable |
| `track_lines.png` | white painted start line and dashed centre line on worn road, transparent background, 2048x2048 |
Also ask for a **normal map** and **roughness** version of each road if the tool can (otherwise skip, I generate them).

## 2. Game logo and title (PNG with transparent background)
| File | Prompt |
|---|---|
| `logo_dino_racer.png` (2048x1024) | game logo "DINO RACER", chunky 3D metallic letters with molten orange glow and cracked stone texture, a roaring raptor head silhouette behind the letters, tire tracks, sparks, transparent background, centered |
| `title_bg.png` (2560x1440) | wide cinematic key art, four dinosaurs (raptor, triceratops, pteranodon, t-rex) racing on a floating volcanic track over lava, dramatic orange sky, no text, leave the middle top empty for a logo |
| `loading_bg.png` (2560x1440) | same world, empty cracked lava track with checkered start arch, dusk, no characters, no text |

## 3. UI icons (512x512 PNG, transparent background, one object, centered, thick outline, same style for all)
Add: "game UI icon, single object centered, thick dark outline, glossy, transparent background, 512x512".
| File | Prompt |
|---|---|
| `icon_item_swipe.png` | a dinosaur tail with spikes swinging in a motion arc |
| `icon_item_meteor.png` | flaming meteor rock with fire trail |
| `icon_item_egg.png` | a speckled dinosaur egg with a lit fuse, bomb style |
| `icon_item_roar.png` | open dinosaur mouth with sound-wave rings |
| `icon_item_none.png` | empty slot, faint dashed circle |
| `icon_hazard_tar.png` | bubbling tar pit |
| `icon_hazard_log.png` | fallen mossy log |
| `icon_hazard_stomper.png` | giant stone stomping foot |
| `icon_hazard_geyser.png` | erupting steam geyser |
| `icon_hazard_bumper.png` | round glowing bumper pad |
| `icon_hazard_bones.png` | pile of dinosaur bones |
| `icon_hazard_boost.png` | glowing speed-boost arrow pad |
| `icon_piece_straight.png`, `icon_piece_corner.png`, `icon_piece_snake.png` | top-down road piece diagram on a cracked-stone tile, bold arrows showing the direction |

## 4. UI frames and extras
| File | Prompt |
|---|---|
| `ui_panel.png` (1024x512) | game UI panel frame, dark charred stone with thin glowing orange border and rivets, semi-transparent dark centre, 9-slice friendly, empty inside |
| `ui_button.png` (512x160) | game UI button, rounded stone plate with orange glow edge, empty, no text |
| `ui_badge_1st.png`, `ui_badge_2nd.png`, `ui_badge_3rd.png`, `ui_badge_4th.png` (256x256) | place medal, gold / silver / bronze / dark iron, embossed number, transparent background |
| `ui_trophy.png` (512x512) | golden dinosaur trophy cup, transparent background |
| `ui_checker_banner.png` (2048x256) | checkered racing banner strip, tileable horizontally, transparent |

## 5. 3D models (image-to-3D or text-to-3D; export GLB with textures, 5k to 30k triangles, one object per file)
First generate the concept IMAGE (front 3/4 view, plain neutral grey background, single object), then convert to 3D.
Add to every prompt: "stylised-realistic game prop, front three-quarter view, single object, plain neutral grey
background, centered, soft studio light".
| File | Prompt |
|---|---|
| `egg_bomb.glb` | a speckled dinosaur egg turned into a bomb, cracked shell showing glowing orange core, small fuse, about 1 m |
| `meteor.glb` | small fiery meteor rock, molten cracks, still shape (flames are done as effects) |
| `item_box.glb` | floating mystery crate made of carved stone with a glowing question-mark rune and bronze corners |
| `checkpoint_gate.glb` | race checkpoint arch made of bone and bronze with a glowing banner, 12 m wide, hollow underneath |
| `start_gantry.glb` | race start gantry with five red lights and a checkered banner, stone and metal |
| `tyre_barrier.glb` | stack of three tyres with painted red and white stripes, trackside barrier |
| `barrier_block.glb` | concrete racing barrier block, red and white painted, weathered, 2 m long |
| `flag_pole.glb` | trackside flag pole with a tattered checkered flag |
| `tree_jungle.glb`, `rock_canyon.glb`, `crystal_volcano.glb` | one large themed set dressing prop each (palm / fern tree, red sandstone pillar, glowing obsidian crystal cluster) |
| `hazard_*.glb` | only if the current hazards (tar, log, stomper, geyser, bumper, bones, boost pad) look weak: one prompt each, same anchor |

Weapon effects (tail swipe arc, roar shockwave, meteor trail, egg explosion) stay Niagara particles: ask the image tool
for a **flipbook** instead if you want custom art: "8x8 sprite sheet, 64 frames, fire explosion, transparent
background, 2048x2048" (`fx_explosion.png`), same for `fx_shockwave.png` and `fx_dust.png`.

## What Moaz's agent does with them
Roads, kerbs and rails go into the track materials; icons into the item box, the HUD cards and the build cards; logo
and backgrounds into the lobby and title (Youssef's front end gets the same files); models replace the greybox
weapons, item box, gate and add trackside props to the three levels. Anything that comes from the Fab packs on
Moaz's PC stays local; AI-generated files can go in the repo (check the tool's licence allows it).
