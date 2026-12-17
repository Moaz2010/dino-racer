# Dino Racer: notes for Claude and for the team

Read `PLAN.md` first: it is the spec. This file is the short version plus the house rules.

## The game

An original 3D kart-style racer: you plus 3 AI dinosaurs, one track, 3 laps (jungle start, volcano pass with a
lava river, canyon jump, finish). Item boxes give one weapon at a time: **Egg Bomb** (thrown forward),
**Tail Swipe** (side hit), **Roar Wave** (pushes nearby racers back), **Speed Meteor** (boost). Win screen with
positions and lap times. Three.js + Vite web game, due Sunday; later the `.glb` art moves to Unreal.

## "I am person A / B / C"

Each teammate starts a Claude Code session with: **"Read CLAUDE.md and PLAN.md. I am person A"** (or B, or C).
Claude then works only inside that person's area:

| Person | Owns (edit freely) | Delivers |
|---|---|---|
| **A: Dinos and animation** | `src/dinos/`, dino and weapon `.glb` files | 4 dinos with `idle run hit attack win`, egg and meteor models, item box |
| **B: World and graphics** | `src/world/`, track/sky/texture files | track + collision, skybox, lighting and shadows, lava/water shader, particles, bloom, mini-map |
| **C: Gameplay** | `src/gameplay/`, audio files | driving and camera, laps, AI, items and the 4 weapons, hit reactions, HUD, menus, sound |

Shared files (`src/core/`, `src/main.js`, `index.html`, `vite.config.js`, `package.json`): small changes only,
and say so in the team chat first. **Never edit another person's folder without telling them.**
If you need something from another area, add a function to your own folder and ask its owner to call it, or
write it in STATUS.md under "blocked".

## How the code fits together

* `src/main.js` creates the world (B), the dinos (A) and the gameplay (C), then runs one loop.
* Gameplay moves `dino.root` (a Group) and calls `dino.setAnimation('run' | 'idle' | 'hit' | ...)`.
* Gameplay reads the track through `track.samples` (centre line points) and `track.nearest(pos)`.
  If B replaces the road with a `.glb`, keep that API (the centre line can stay a curve).
* `lava.contains(pos)` tells gameplay when a racer is on lava.
* `loadModelInto(group, 'file.glb', { placeholder })` swaps a grey box for a model when the file exists.
* Add live sliders in your own lil-gui folder (`gui.addFolder('World (B)')`).

## Asset rules (everyone)

* `.glb` only, 1 unit = 1 metre, Y up, dinos face -Z, origin at the feet.
* Dinos about 3k to 8k triangles; track pieces about 20k total; textures 1024 px; one PBR material per object.
* Animation names exactly `idle`, `run`, `hit`, `attack`, `win`.
* File names: `dino_trex.glb`, `track_volcano.glb`, `weapon_egg.glb`, `fx_*.png`.
* Free licences only; check the licence page; add every borrowed file to `CREDITS.md` (source, author, licence).

## Original IP

This is **our own game**. No copied characters, logos, names, art, music or sounds from existing games
(no kart racers' item designs, no famous dinosaur characters). Generic real dinosaurs (T-Rex, Raptor,
Triceratops, Stegosaurus) in our own style are fine. Borrowed assets must be free-licensed and credited.

## Workflow

1. `git pull` before you start.
2. `npm run dev` and keep it open while you work (it reloads on save).
3. Ask Claude for **small, testable steps** ("add a chase camera that lags behind", "make the lava glow more").
4. Check it in the browser (fps stays near 60, no red errors in the console).
5. `npm run build` must pass, then **commit small** with a clear message (`B: lava normal map`) and push.
6. Update your section of `STATUS.md`: done, next, blocked.

## Rules for Claude in this repo

* Stay inside the current person's folder unless they say otherwise; for shared files, show the change first.
* No new npm packages without the team agreeing (limited data; keep the game light).
* Keep it simple and commented for students: plain JavaScript (ES modules), no frameworks.
* Do not commit `node_modules/`, `dist/` or `.env*`. Never commit secrets.
* No em dashes in docs or UI text.
