# Guide for person C: Moaz (gameplay)

## Your goal
Make it play like a real kart racer: driving that feels good, a fair and exciting race against 3 AI dinos,
the 4 weapons, the HUD and menus, and sound. The feel takes ideas from Make Way
(`docs/reference/makeway-gameplay.md`): floaty arcade handling, easy drifts, bumps, jumps, checkpoint respawns.

## What you own
* `src/gameplay/` (all game rules), `public/assets/audio/`.
* Your section of `STATUS.md`. Shared files (`src/core/`, `src/main.js`, `index.html`) only for small, announced changes.

## Interfaces with the others
**Dinos (Youssef).** Each racer gets `createDino(type)` -> `{ root, setAnimation(name), update(dt) }`. Gameplay moves
`root`, never the model inside. Call `setAnimation` with `idle`, `run`, `hit`, `attack`, `win`. Weapons show
`weapon_egg.glb`, `weapon_meteor.glb`, `item_box.glb` automatically when they exist.

**Track (Adham).** `src/gameplay/trackData.js` turns the track into gameplay data: centre path, racing line,
checkpoints, spawn grid, item box spots, ground height. It reads the named empties from `track.model`
(`path_###`, `racingline_###`, `checkpoint_##`, `spawn_#`, `itembox_#`, mesh `collision`) when Adham's
`track_main.glb` is loaded, else it uses the grey-box data. Lava: `lava.contains(pos)`.

## Where things are
| File | What |
|---|---|
| `race.js` | The race: menu, countdown, racing, pause, results; owns racers, laps, items, HUD, sound |
| `trackData.js`, `path.js` | Track adapter (named empties or grey box), path maths |
| `racer.js` | Shared arcade physics: acceleration curve, drift and boost, jumps, off-track, respawn, hit reactions |
| `player.js` / `ai.js` | Turn keyboard / AI decisions into the same controls |
| `laps.js` | Checkpoints in order, laps, lap times, positions |
| `items.js` | Item boxes and the 4 weapons |
| `camera.js` | Chase camera with speed FOV |
| `effects.js` | Boost flame and drift sparks per racer (Adham may replace with particles) |
| `hud.js`, `hud.css` | HUD, start menu, pause, results |
| `sound.js` | Sound hooks: placeholder beeps until files exist in `public/assets/audio/` |

## Task list to Sunday
1. **Thu 17:** grey-box gameplay complete (done by Claude): driving, drift, jumps, race flow, AI, 4 weapons, HUD, menus.
2. **Fri 18:** play it a lot; tune the feel in the Tuning panel (speed, grip, drift, camera); write the numbers back
   into `tuning` in `racer.js`. When Adham's track lands, check laps, AI and respawn on it.
3. **Sat 19:** sounds (Kenney CC0 audio packs, names in `sound.js`); win screen polish; balance items and AI.
4. **Sun 20:** freeze. Write your report part (physics, camera, AI, game rules), record a 10 s clip. Deploy with
   `npm run build` and Vercel (preset Vite).

## How to test
* `npm run dev`, press Enter or click Play. Drive (WASD), drift (Shift), use items (Space), pause (Esc).
* Tuning panel > Gameplay (C) > `autopilot (test)` lets the AI drive your dino: handy to test a whole race.
* Finish a 3-lap race against the AI and check the results screen.
* Console (F12) clean, fps near 60. `npm run build` passes.

## Done when
* A full race is fun and fair: countdown, 3 laps, positions, items, results with lap times.
* AI racers finish the race, use items, do not get stuck on walls.
* All 4 weapons work and every hit has a clear reaction.

## First prompt (paste into Claude Code)
```
Read CLAUDE.md, docs/PLAN.md, docs/agents/gameplay-moaz.md and docs/reference/makeway-gameplay.md.
I am person C (Moaz, gameplay). Only edit src/gameplay/, public/assets/audio/ and my STATUS.md section.
Run npm run dev, then help me tune the driving feel step by step: I will drive and tell you what feels wrong.
Small steps, npm run build before each commit.
```
