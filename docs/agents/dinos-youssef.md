# Guide for person A: Youssef (dinos and animation)

## Your goal
Make the racers come alive. Dino Racer now plays in **rounds on one shared top-down screen** with up to 4 players
on one couch (read `docs/reference/makeway-breakdown.md`, sections 6 to 8): leave the track and you sink into
lava, fall off the screen and you are out. The dinos are what make our game different: each **species plays
differently** (speed, mass, one twist), everyone has a **shove**, and the **four weapons stay on** (item boxes
on the course, fired with each player's own weapon button). "Skeletal animation" is a graded feature.

## What you own
* `src/dinos/` (species data, the `.glb` loader per dino, player colour, name tag, state visuals).
* In `public/assets/models/`: `dino_raptor.glb`, `dino_triceratops.glb`, `dino_pteranodon.glb`, `dino_trex.glb`,
  `weapon_egg.glb`, `weapon_meteor.glb`, `item_box.glb`.
* Your lines in `CREDITS.md` and your section of `STATUS.md`.

Do not edit `src/world/` (Adham) or `src/gameplay/` (Moaz) without asking.

## The four species (starting values from the design, tune in play)

| Species | Speed | Mass | Twist (gameplay rule) | Your animation for it |
|---|---|---|---|---|
| **Raptor** | x1.12 | 0.8 | Fastest, easiest to shove | quick, leaning run; big stagger when shoved |
| **Triceratops** | x0.92 | 1.5 | Shoves hardest, hardest to move | horns-down shove, barely flinches |
| **Pteranodon** | x1.0 | 0.9 | Glides over tar and geysers | wings open and lift while over tar or a geyser |
| **T-Rex** | x1.0 | 1.2 | Shove reaches 95 instead of 70 (about 9.5 m vs 7 m) | long tail-swing or head-butt shove |

The Pteranodon replaces the Stegosaurus: rename the `DINO_TYPES` key and file and tell Moaz.

## Tasks you can start now (in this order)
1. **Species data.** In `src/dinos/dino.js` put the table in `DINO_TYPES`:
   `stats: { speed, mass, shoveReach }`, `twist: 'fast' | 'heavy' | 'glide' | 'longShove'`, `file`.
   Gameplay reads `dino.stats` and `dino.twist`; you never apply physics yourself.
2. **Player colours.** `createDino(type, { color })` with the player's colour (**red, blue, yellow, green**). Tint
   an accent on the model (a saddle, stripe or crest material) and add a coloured ring under the dino so each
   player finds themselves instantly. The colour must read from a high top-down camera.
3. **Big name tags.** `dino.setName('P1')`: a large sprite or CSS2D label above the dino in the player's colour,
   always facing the camera, readable from across a couch.
4. **Readable silhouettes from above.** Raptor long and thin, Triceratops wide with a frill, Pteranodon with
   folded wings that open, T-Rex big head and tail. Check at the shared camera height with all four on screen.
5. **First model in game.** `dino_trex.glb`: scale, faces -Z, origin at the feet, clips renamed. Drop it in and see
   it replace the box. Then the other three.
6. **Clips and states.** `setAnimation(name)` with: `idle`, `run`, `shove` (the action button, per-species style),
   `attack` (firing a weapon), `hit` (struck by a weapon), `stunned` (0.3 to 0.4 s wobble after a shove or a
   respawn), `sink` (0.7 s sinking into lava), `knockout` (out of the round), `win`. Missing clips are skipped, so
   the game never breaks.
7. **Weapon models and attack animations.** The four weapons stay on by default: **Egg Bomb** (thrown forward),
   **Tail Swipe** (side hit), **Roar Wave** (push around you), **Speed Meteor** (boost). Make `weapon_egg.glb`
   (about 0.8 m), `weapon_meteor.glb` and `item_box.glb` (about 1.4 m, readable from above, sits on Adham's item box
   spots). `dino.playAttack(weapon)` picks the right motion: throw for the egg, tail swing for the swipe, head-back
   roar for the wave, crouch-and-launch for the meteor (it can reuse `attack` with a variation if time is short).
8. **Ghost state.** `dino.setGhost(true)` for the 1 s after a respawn: semi-transparent and blinking in the player
   colour. `setGhost(false)` restores it.
9. **Knockout and win moments.** A clear "OUT!" pop over the dino on knockout (with the `knockout` clip), and a
   `win` loop that looks good on the scoreboard (round winner plays `win`, the rest `idle`).
10. **Shove feel.** `dino.bump(strength)` plays a short squash or stagger on the model inside `root`; heavier dinos
    wobble less. Optional: a small dust ring when shoving.
11. **Later:** the meteor model is reused in the extinction round; lean into turns, dust colour per species.

## The createDino contract (A to C)
`createDino(type, { color, name })` in `src/dinos/dino.js` returns:
```
{ root, update(dt), setAnimation(name), playAttack(weapon), stats: { speed, mass, shoveReach }, twist,
  setColor(color), setName(text), setGhost(on), bump(strength) }
```
* Gameplay moves and rotates `root`. Never move `root` yourself; animate the model inside it.
* Animation names exactly: `idle`, `run`, `shove`, `attack`, `hit`, `stunned`, `sink`, `knockout`, `win`.
* `playAttack(weapon)` takes `'egg' | 'swipe' | 'roar' | 'meteor'`.
* Gameplay shows `weapon_egg.glb`, `weapon_meteor.glb` and `item_box.glb` automatically when they exist (via
  `loadModelInto` in `src/core/assets.js`).
* Everything new is an addition, so today's gameplay code keeps working.
* Types: `raptor`, `triceratops`, `pteranodon`, `trex`. Tell Moaz before renaming anything.

**With the world (Adham).** The world is a stone path over lava. Avoid red, orange and grey-brown as body colours
so dinos never blend into the lava or the path; the player colour goes on the accent and ring.

## Asset rules
* `.glb` (glTF Binary), **1 unit = 1 metre**, **Y up**, dino **faces -Z**, origin at the feet.
* About 2 to 3 m long and 2 m tall (a track cell is 12 m wide); the Pteranodon's open wings may be wider.
* 3k to 8k triangles per dino, one PBR material plus one accent material for the player colour, textures
  1024 px, each file under about 2 MB.
* Clip names exactly as above (rename in Blender's Action editor).
* Free licences only. Fastest: Quaternius animated dinosaur packs (CC0). Backup: Tripo or Meshy, then fix in
  Blender. Every borrowed file in `CREDITS.md`. No famous dinosaur characters from films or games, and nothing
  from Make Way's vehicles or art.

## How to test
* `npm run dev`: your dino replaces its box with no code change.
* Drive: `run`; stand still: `idle`; action button: `shove`; weapon button with an item: the right attack; hit by
  an egg: `hit`; fall off the path: `sink`, then ghost blink; go off screen: `knockout` and "OUT!".
* Four players on screen at the shared camera height: can you tell who is who in one second?
* No red console errors (F12); fps near 60 with all 4 dinos; `npm run build` passes.

## Done when
* All 4 species load, face the right way, sit on the ground and play their clips.
* Egg, meteor and item box models are in the game; each weapon has its attack motion.
* Player colour, name tag, ghost state and bump work; Moaz reads `stats` and `twist`.
* Each dino reads clearly from above. `CREDITS.md` is complete.

## First prompt (paste into Claude Code)
```
Read CLAUDE.md, docs/PLAN.md, docs/reference/makeway-breakdown.md (sections 6 to 8) and
docs/agents/dinos-youssef.md. I am person A (Youssef, dinos and animation). Only edit src/dinos/,
public/assets/models/ files for dinos, weapons and the item box, CREDITS.md and my STATUS.md section. Start with
tasks 1 to 3 of my guide: the species table in DINO_TYPES (Raptor x1.12 mass 0.8, Triceratops x0.92 mass 1.5,
Pteranodon x1.0 mass 0.9 glides, T-Rex x1.0 mass 1.2 long shove) with stats and twist on the object,
createDino(type, { color, name }) with a player-colour accent and ring (red, blue, yellow, green) and a big name
tag. Then help me get dino_trex.glb in (1 unit = 1 m, faces -Z, origin at the feet, clips idle, run, shove,
attack, hit, stunned, sink, knockout, win) and plan the egg, meteor and item box models. Small steps,
npm run build before each commit.
```
