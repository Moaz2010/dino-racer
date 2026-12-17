# src/dinos (A: Youssef): how to use the dinos

Everything here is an **addition**: today's gameplay code (`createDino(type)` and the five old animation names)
keeps working unchanged. The new calls below are optional; each one turns on a visual.

## The contract

```js
import { createDino, DINO_TYPES } from '../dinos/dino.js';
const dino = createDino('raptor', { color: '#e8413c', name: 'P1' });
scene.add(dino.root);
```

| Field / call | What it does |
|---|---|
| `root` | Yours: move, turn and hide it. Nothing in `src/dinos/` writes its transform. |
| `update(dt)` | Once per frame (skeleton, lean into turns, bump wobble, ghost pulse, OUT! pop). |
| `setAnimation(name)` | `idle`, `run`, `shove`, `attack`, `hit`, `stunned`, `sink`, `knockout`, `win`. Safe every frame: one-shots (shove, attack, hit, sink, knockout) are not cut off by a later `run` in the same frame. |
| `playAttack(weapon)` | `'egg'`, `'swipe'`, `'roar'`, `'meteor'` (gameplay ids `eggBomb`, `tailSwipe`, `roarWave`, `speedMeteor` also work): throw, tail swing, head-back roar, crouch-and-launch. |
| `stats` | `{ speed, mass, shoveReach, shoveStun }`: same numbers as `src/gameplay/species.js`. Read only; I never apply physics. |
| `twist` | `'fast'`, `'heavy'`, `'glide'`, `'longShove'` (+ `'longStun'` for the Stegosaurus). |
| `setColor(color)` | Player colour on the accent (saddle, crest, frill) and a ring with a front notch under the dino. |
| `setName(text)` | Big name tag in the player colour, always facing the camera, drawn above the dino on screen. |
| `setGhost(on)` | See-through and pulsing in the player colour (the 1 s after a respawn). `false` restores. |
| `bump(strength)` | Squash and stagger inside `root` (about 1 = a normal shove). Heavier dinos wobble less. |
| `setGlide(on)` | Pteranodon only (harmless on others): wings open and it lifts while on. |

Species keys: `raptor`, `triceratops`, `pteranodon`, `trex` (+ `stegosaurus`, kept while `species.js` lists it).
Unknown keys warn once and show the T-Rex. A missing `.glb` keeps the grey box; a missing clip falls back
(shove to attack, hit to stunned, sink to hit, knockout to sink, win to idle) and is reported once in the console.

## For Moaz (C): the calls to switch to, when you are ready

Nothing breaks if you skip these; each one is a small change in your files (I have not edited them).

1. `match.js` `makeDino(type, color)`: call `createDino(type, { color, name: 'P1' })` (the seat's label) and
   drop your own `RingGeometry` ring (mine has a front notch) and, if you like, the DOM name tags in `hud.js`.
   The `pteranodon` branch for the placeholder box is no longer needed (it is in `DINO_TYPES` now).
2. `racer.js` `shove()` (line ~423): `setAnimation('shove')` instead of `'attack'`; call `victim.dino.bump(force)`
   on whoever gets pushed.
3. `racer.js` line ~353: `'hit'` while `racer.spin`, `'stunned'` while `racer.stun > 0` without spin, and
   `'sink'` while `racer.sink > 0` (that branch returns early today, so set it in `fall()`).
4. `items.js` `useItem` (line ~131): `racer.dino.playAttack(item)` instead of `setAnimation('attack')`.
5. Ghost: `racer.dino.setGhost(racer.ghost > 0)` each frame, and stop toggling `root.visible` for the ghost
   (keep the blink for `invuln` if you want).
6. Pteranodon: `racer.dino.setGlide(true)` while it glides over tar or a geyser, `false` after.
7. `rounds.js` `knockOut`: `racer.dino.setAnimation('knockout')` first. The "OUT!" pop is added next to `root`, so
   it still shows if you hide `root` straight away; to see the clip, hide `root` about 1 s later.
8. Optional: read `dino.stats` / `dino.twist` instead of duplicating the numbers; `dino.dust` is a suggested dust
   colour per species.

## Tools

* `node src/dinos/modelgen/build.mjs` rebuilds the `.glb` files; `node src/dinos/modelgen/check.mjs` checks them.
* `node src/dinos/animator.test.mjs`: tests for the animation state machine.
* `npm run dev`, then `/src/dinos/preview.html` (options: `?players=1&view=top` for the 66 m race camera,
  `&clip=attack&weapon=roar`, `&ghost=1`, `&glide=1`). In the game, `__dinos.report()` in the console (dev only).
