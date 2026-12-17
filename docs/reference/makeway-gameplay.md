# Make Way: gameplay reference (what we adopt and how)

Make Way (Ice BEAM / Secret Mode, December 2023) is a top-down party racer for up to 6 players where the players
build the track between rounds. Moaz wants Dino Racer's gameplay to feel like it.

**Rules for this file:** written only from public sources (the Steam store page and published reviews listed at
the end). We did not and will not decompile, extract or reverse-engineer the game. We borrow **ideas about
mechanics and feel**, never its name, levels, track-piece designs, art, characters, music, sounds or UI look.
Dino Racer stays original: our dinosaurs, our track, our art.

## What Make Way does (from public sources)

| Area | What the sources say |
|---|---|
| Driving feel | "Floaty, arcade-like" handling; drifting is easy; easy to smash into walls. Compared to Micro Machines and Mashed. |
| Camera | Top-down, close to the action. Reviewers disliked that it snaps on tight corners and that leaders cannot see ahead. |
| Race flow | Pick a track piece, place it, race the whole course, repeat until someone reaches the target score (3,000 points). |
| Checkpoints | Placed often; each one is a respawn point. Fall off and you return at a checkpoint but lose that checkpoint's points. |
| Scoring | Points for passing checkpoints, knocking out opponents and stunts; dying costs points. Ties go to sudden death with no walls. |
| Hazards | Loops, corkscrews, seesaws, drawbridges, train crossings, fans, gaps, ramps, boost pads, mines that toss cars into the air. |
| Weapons | Goo or slime cannons, Tesla coils, giant mallets, roof-mounted guns, rockets, mines. |
| Contact | You can bump other cars off the course. |
| Modes and rules | Race (no weapons), Classic (weapons and traps), Chaos (no safety barriers, many traps). Barriers and traps can be toggled. |
| Opponents | Friends locally or online, or bots. |
| Criticism | Jerky camera, inconsistent respawn timing, chaos that feels unfair, items not interesting enough early on. |

## What Dino Racer adopts, and how we adapt it

| Make Way idea | Dino Racer version |
|---|---|
| Floaty arcade handling, easy drifts | Arcade kart physics: snappy acceleration curve, light grip, **drift with Shift** that charges a mini boost (blue, then orange) released when you let go. |
| Ramps, gaps, stunts | **Ramps and jumps** with airtime; a clean landing after a big jump gives a small "stunt" boost. |
| Bumping rivals off the course | Strong racer-to-racer bumps; open edges and the lava river mean a bump can cost a rival time. |
| Checkpoints as respawn points | Checkpoint gates in order; fall off the map or leave the course too far and you **respawn at your last checkpoint** after a short pause (a time cost, not points). |
| Points for checkpoints and knockouts | Not for Sunday: we keep classic **3 laps** with positions and lap times (PLAN.md). A points mode is a stretch goal. |
| Weapons that toss and push cars | Our own four: **Egg Bomb** (arcing throw, explodes and spins rivals), **Tail Swipe** (side hit), **Roar Wave** (radial push), **Speed Meteor** (boost). |
| Boost pads, hazards | Lava strip that slows you; boost pads are a stretch goal for B's track. |
| Safety barriers toggle | Grey-box barrier posts with gaps; the real track can leave edges open at the canyon. |
| Bots | 3 AI dinos with mild rubber-banding so races stay close, and they use items too. |
| Building the track between rounds | Not adopted (too big for Sunday). Possible after submission. |

## Lessons from the criticism (what we do better)

* **Camera:** a smooth third-person chase camera that never snaps, looks ahead along the road and widens its
  field of view with speed, so the player always sees what is coming.
* **Respawn:** always at the racer's own last checkpoint, after a fixed short delay, with a brief invulnerable
  blink, so it feels fair.
* **Items:** catch-up weighting: racers at the back get stronger items (Speed Meteor, Roar Wave), the leader gets
  more Egg Bombs and Tail Swipes. All four items are available from the first race.
* **Chaos:** hit reactions are short (about 1 s spin) and followed by invulnerability, so nobody gets chain-stunned.

## Sources (public only)

* Steam store page: https://store.steampowered.com/app/1445790/
* GameSpew review: https://www.gamespew.com/2023/12/make-way-review/
* Xbox Tavern review: https://www.xboxtavern.com/make-way-review/
* Little Bits of Gaming review: https://littlebitsofgaming.com/2023/12/19/game-review-make-way/
* Pure Nintendo review: https://purenintendo.com/review-make-way-nintendo-switch/
* Metacritic summary: https://www.metacritic.com/game/make-way/
