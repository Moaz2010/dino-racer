# Guide for person C: Moaz (gameplay)

## Your goal
A party racer in rounds on one shared screen, following the prototype spec in
`docs/reference/makeway-breakdown.md`: build the course together (cards), race it with a shared leader camera,
fall off the screen and you are out, round winner +3, runner-up +1, first to 10. Local couch multiplayer up to 4,
AI dinos fill empty seats. Shove for everyone, the 4 weapons on by default.

## What you own
* `src/gameplay/` (all game rules), `public/assets/audio/`.
* Your section of `STATUS.md`. Shared files (`src/core/`, `src/main.js`, `index.html`) only for small, announced changes.

## Interfaces with the others
**Dinos (Youssef).** Each racer gets `createDino(type)` -> `{ root, setAnimation(name), update(dt) }`. Gameplay moves
`root`, never the model inside. Call `setAnimation` with `idle`, `run`, `hit`, `attack`, `win`. A species without a
`DINO_TYPES` entry yet (pteranodon) gets a placeholder box from `match.js`. Weapons show `weapon_egg.glb`,
`weapon_meteor.glb`, `item_box.glb` automatically when they exist.

**Course (Adham).** `src/world/course.js`: `createCourse(scene)`, `course.reset()`, `course.addPiece(id)`,
`drawHand(course)`, `course.onTrack(pos)`, `course.distanceToCentre(pos)`, `course.samples`, `course.cells`,
`course.spawns`, `course.itemBoxes`, `course.hazardsAt(pos)`. `courseData.js` turns it into gameplay data after
every change. Hazards are built with Adham's `createObstacle` (obstacles.js) in `build.js` until his
`placeHazard` lands. The v1 lap-race files are in `archive/gameplay-v1-laps/`.

## Where things are
| File | What |
|---|---|
| `match.js` | The match: lobby, build, countdown, race, scores, winner; owns racers, items, HUD, sound, leader camera |
| `rounds.js` | Round rules: finish, knock-outs, end of round, +3 / +1 scoring, first to 10 |
| `build.js`, `picks.js` | Build phase: turns, hands of 3 cards, ghost preview, hazard cursor, placed hazards; card texts |
| `courseData.js`, `path.js` | Course adapter (centre line, racing line, spawns, item spots, hazards), open path maths |
| `racer.js` | Handling from the spec (steer first, forward/sideways split, grip), shove, fall, respawn, ghost, bumps |
| `species.js` | Raptor, Triceratops, Pteranodon, T-Rex, Stegosaurus: speed, mass, twist; player colours |
| `controls.js` | 4 keyboard slots and gamepads |
| `ai.js` | AI driving, corner braking, hazard dodging, shoves, weapons |
| `items.js` | Item boxes and the 4 weapons |
| `camera.js` | Shared leader camera (near top-down, spec scale) and the old chase camera |
| `effects.js` | Boost flame and drift sparks per racer (Adham may replace with particles) |
| `hud.js`, `hud.css` | Lobby, build cards, race HUD, name tags, OUT pops, scoreboard, winner, pause |
| `sound.js` | Sound hooks: placeholder beeps until files exist in `public/assets/audio/` |

## Task list to Sunday
1. **Thu 17:** grey-box gameplay complete (done by Claude): driving, drift, jumps, race flow, AI, 4 weapons, HUD, menus.
2. **Fri 18:** play it a lot; tune the feel in the Tuning panel (speed, grip, drift, camera); write the numbers back
   into `tuning` in `racer.js`. When Adham's track lands, check laps, AI and respawn on it.
3. **Sat 19:** sounds (Kenney CC0 audio packs, names in `sound.js`); win screen polish; balance items and AI.
4. **Sun 20:** freeze. Write your report part (physics, camera, AI, game rules), record a 10 s clip. Deploy with
   `npm run build` and Vercel (preset Vite).

## How to test
* `npm run dev`. In the lobby press Q (Keyboard 1) or Right Shift (Keyboard 2) to join, left/right to pick a dino,
  T for weapons on/off, Enter to start (Enter alone seats Keyboard 1).
* Tuning panel > Gameplay (C) > `autopilot (test)` lets the AI play every seat, builds included: a whole match runs
  by itself.
* Console (F12) clean, fps near 60. `npm run build` passes.

## Done when
* A full match to 10 is fun and fair: build turns, short tense races, clear OUT pops, animated scores.
* AI dinos pick cards, place hazards, brake for corners, dodge hazards and shove at the right moments.
* All 4 weapons and every hazard have a clear reaction.

## First prompt (paste into Claude Code)
```
Read CLAUDE.md, docs/PLAN.md, docs/agents/gameplay-moaz.md and docs/reference/makeway-breakdown.md.
I am person C (Moaz, gameplay). Only edit src/gameplay/, public/assets/audio/ and my STATUS.md section.
Run npm run dev, then help me tune the feel step by step: I will play and tell you what feels wrong.
Small steps, npm run build before each commit.
```
