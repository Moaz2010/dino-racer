# Make Way mechanics breakdown and our prototype design

Summary of Moaz's breakdown doc (17 Dec 2026). It complements `makeway-gameplay.md` (public sources).
Sections 1 to 5 describe **how Make Way plays**; sections 6 to 8 are **our own prototype design** for Dino Racer
with starting numbers; then the mapping table, open questions and the no-copying rule. This is a summary, not a
copy: read section 11 before you build anything from it.

## 1. The round loop (Make Way)

A match is a loop of short rounds: **pick, place, race, score**, then a win check.

1. **Pick:** every player gets a small random hand of track pieces and takes one. The piece pool grows as more
   pieces unlock.
2. **Place:** in a top-down build view, the player moves the piece and drops it. Placement snaps to a grid.
3. **Race:** new pieces attach to the **end of the existing course**, so the course is one continuous route that
   grows every round. Everyone races the whole thing.
4. **Score:** points, then an animated scoreboard (also a breather before building again).
5. **Win check:** first to the target score wins; otherwise loop.

The track **carries over** and gets harder every round, because everyone adds something. A piece is both a **tool
and a weapon**: you place what you can handle and your rivals cannot. Piece kinds: straights, corners, ramps and
jumps, and **active pieces** with their own motion (bumper-style pushers, roundabout-style circling movers).
Hazards come as **presets**, some **blinking** on and off on a timer.

## 2. Shared camera and elimination

* One screen for everyone; the camera follows the **leader**.
* Fall off the screen edge, off the track or into a hazard and you are **out for the round**. Falling behind is
  the main way to lose, not laps.
* Checkpoints along the track measure progress, so the game always knows who leads.
* The round ends when one player is left. Rounds last seconds, mistakes are instantly visible, and the leader is
  never safe because the next piece is someone's trap.

## 3. Scoring (Make Way)

Last alive scores; checkpoint progress also scores, so a late knockout still earns something; first to a
configurable target wins. Because the track gets harder each round, leaders face rising risk: natural catch-up
without hidden speed boosts.

## 4. Handling knobs

Arcade handling, not a simulation: fast turning, forgiving grip, a boost. No values were taken from the game; we
tune our own (our starting numbers are in section 6).

| Mechanic | What it does | Our knobs |
|---|---|---|
| Throttle and steering | Instant response, tight turns | Turn rate, top speed, acceleration curve |
| Drift and spin-out | Slides in corners | Sideways grip, recovery time |
| Boost | Short burst from pads | Strength, duration |
| Ramps and air | Jumps over gaps | Air control, landing penalty |
| Contact | Bumping knocks rivals off line | Push force, **mass per dino** |

## 5. Modes and content (notes only)

A standard mode, a "chaos" mode (more traps, fewer barriers), a custom mode with per-match settings, a
mission-based solo career, several themed environments and many cosmetic vehicles sharing one handling model.
For us: one standard mode for Sunday; chaos toggle and missions are post-submission ideas.

## 6. Our prototype: core systems (starting values, tune in play)

One **top-down** screen with a **lava floor**: the track is a stone path over lava. Leaving it or falling
off-screen costs you the round. The doc gives numbers in pixels for a 2D prototype; in our 3D build use
**1 cell = 12 m** (so 10 px = 1 m) unless the team picks another scale.

**Track**
* A chain of **grid cells** (120 px, about 12 m), drawn as a thick path through the cell centres with **rounded
  corners**.
* On track = within **44% of a cell** (53 px, about 5.3 m) of the centre line. Further out = falls into lava.
* Progress = current segment + distance along it. Only search segments near the dino's last one, so it cannot
  skip ahead across a bend.
* Match start: **8 straight cells + 2 random pieces**, last cell = **checkered finish**.
* Pieces are **turn sequences**: Straight (2 cells), Long straight (3), Left turn, Right turn, S-bend left,
  S-bend right.
* **Placement rule:** a new cell may not overlap or touch any existing cell except the one it extends from
  (stops tracks running side by side).

**Hazards** (one per cell, never on the first 2 cells or the finish)

| Hazard | Effect | Size |
|---|---|---|
| Tar pit | Top speed x0.45 while inside | 46 px radius (about 4.6 m) |
| Boost pad | Top speed x1.45 for 0.9 s | 38 px (3.8 m) |
| Fallen log | Solid; dinos bounce off | 30 px (3 m) |
| Bumper | Solid; launches dinos away with extra force | 22 px (2.2 m) |
| Lava geyser | Erupts 0.8 s every 3 s, warning bubble first; knocks out anyone on it | 40 px (4 m) |

**Handling** (arcade with drift, per frame): steer first (3.3 rad/s, less at low speed); split velocity into
forward and sideways; forward: accel 950 px/s2, brake 760, top speed 430 px/s, drag 0.4/s on throttle and 1.6/s
off; sideways decays at grip 7/s (lower = more drift); recombine and move. Dino-to-dino hits are circle
collisions weighted by mass.

**Species**

| Dino | Speed | Mass | Twist |
|---|---|---|---|
| Raptor | x1.12 | 0.8 | Fastest, easiest to shove |
| Triceratops | x0.92 | 1.5 | Shoves hardest, hardest to move |
| Pteranodon | x1.0 | 0.9 | Glides over tar and geysers |
| T-Rex | x1.0 | 1.2 | Shove reaches 95 px instead of 70 |

**Shove** (action button): pushes every rival in range with force 420 x (your mass / their mass), stuns them
0.3 s, cooldown 2.2 s.

**Falling and respawn:** leaving the track = sink for 0.7 s, respawn half a cell back on the centre line facing
forward, stunned 0.4 s, **ghost** for 1 s (no collisions, immune to geysers). If that respawn point is already
off-screen, the dino is **out**.

## 7. Our prototype: round flow and scoring

1. **Lobby:** 1 to 4 players join and pick a dino; Enter, Space or a pad's Start begins.
2. **Build:** players take turns; the first builder rotates each round. Hand of **3 cards: 2 track pieces that fit
   + 1 hazard**, **12 s** to choose. Track pieces show a **ghost preview** at the track end; a hazard opens a
   cursor that moves along the track to place it. Time out = the highlighted card is played.
3. **Countdown:** dinos side by side on the start cell; 3, 2, 1, go.
4. **Race:** camera follows the leader, slightly ahead of its motion. Fully off-screen = out. Round ends when one
   dino is left, someone crosses the finish, or everyone is out.
5. **Scores:** winner **+3**, runner-up (last knocked out, or second furthest) **+1**. **First to 10** wins.

Solo testing: the round ends on finishing or being knocked out; finishing scores +3.

## 8. Local couch multiplayer (up to 4, one screen)

| Slot | Move | Action / confirm | Notes |
|---|---|---|---|
| Keyboard 1 | W A S D | Q | left side |
| Keyboard 2 | Arrow keys | Right Shift | right side |
| Keyboard 3 | I J K L | U | middle |
| Keyboard 4 | Numpad 8 4 5 6 | Numpad 7 | full-size keyboards only |
| Gamepad | Left stick or D-pad; A or RT accelerate; B or LT brake | X or RB shove; A confirms | any number, browser Gamepad API |

* **Joining:** in the lobby, a slot's action key (or a pad's A) adds a player on that device; left/right cycle
  the dino. One player per device.
* **Colours:** each player keeps one colour everywhere (**red, blue, yellow, green**): dino, name tag, scoreboard,
  build cards.
* Laptop keyboards drop some 3+ key combinations: test WASD + arrows together early; gamepads for players 3 and 4.
* Build turns: only the active builder's input counts; the bottom panel shows their colour, 3 cards, 12 s bar.
* Fairness: first builder rotates; dinos start in a row across the track.
* Couch polish: **big name tags**, a clear "OUT!" pop, a short scoreboard pause, Escape to pause.

## 9. Make Way mechanic -> our Dino Racer version -> owner

| Make Way mechanic | Our Dino Racer version | Owner |
|---|---|---|
| Random hand, pick one | Hand of 3 cards (2 fitting track pieces + 1 hazard), 12 s, auto-play on timeout | B (pool, hand), C (build UI, turns) |
| Piece pool that unlocks | Six turn-sequence pieces first; extra pieces and hazards unlock in later rounds | B |
| Grid placement, attach to end | Cells chained on a grid with rounded corners; no overlap or touching except the parent cell | B |
| Top-down build view | Ghost preview at the track end; hazard cursor along the track | B (ghost, cursor visuals), C (input) |
| Active pieces | Bumper (launches), later our own movers (stampede lane, circling tail-sweep pillar) | B |
| Blinking hazard presets | Lava geyser: 0.8 s every 3 s with warning bubble; more timed presets later | B (visual, timing), C (knockout rule) |
| Shared leader camera | Top-down camera on the leader, slightly ahead | C |
| Off-screen elimination | Fully off-screen = out; off-track = sink, respawn half a cell back, ghost 1 s | C (rules), A (sink, respawn, ghost, OUT) |
| Last alive + progress, first to target | Winner +3, runner-up +1, first to 10 | C |
| Animated scoreboard | Score bars in player colours with each dino's `win` or `idle` | C (UI), A (poses) |
| Arcade handling, boost | Starting values in section 6; boost pad x1.45 | C (physics), B (pad) |
| Contact and bumping | Shove button, force scaled by mass ratio, stun 0.3 s | C (physics), A (shove animation, stats) |
| Weapons and traps on cars | Our own four weapons stay ON by default (Egg Bomb, Tail Swipe, Roar Wave, Speed Meteor): item boxes on the course, own weapon button, alongside the shove | B (item box spots), A (weapon models, attack animations), C (items, button) |
| Cosmetic vehicles | Four species with real differences (speed, mass, twist) | A |
| Themed environments | Lava floor world first; later our own jungle, volcano, canyon, tar swamp | B |
| Track grows harder | Later "extinction" meteor round where the track crumbles from behind | B (crumble), C (round rule) |

## 10. Open questions

1. Scale: is 1 cell = 12 m right for our 3D dinos (about 2 to 3 m long) and camera height?
2. Does B's existing 3D course (`course.js`, metres, 9 themed pieces) become the cell grid, or does the grid
   course replace it? The 9 pieces could return later as unlockable pieces.
3. Do we keep AI racers for solo play, or is solo just a test mode?
4. Weapon button per keyboard slot (the design lists only move and action): C picks the keys and the pad button.
5. How long can the course grow before fps drops (cap, or drop the oldest cells from the start)?
6. Is the meteor round the last round of every match, or triggered when someone nears 10 points?

## 11. No copying (the rule)

We take **mechanics only**: the build-then-race loop, shared-screen elimination, round scoring. We never copy
Make Way's **code, names, art, levels, track-piece looks, characters, music, sounds or UI**. All piece names,
hazards, environments and dinos are our own. Do not decompile, extract or browse the game's files; work only
from playing it, public sources and this summary. The rest of the rule is in `CLAUDE.md` ("Make Way rule").
