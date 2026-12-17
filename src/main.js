// SHARED. Wires the three parts together: world (B), dinos (A), gameplay (C).
// Keep this file short; put real logic in your own folder.
import { createRenderer } from './core/renderer.js';
import { createLoop } from './core/loop.js';
import { createDebug } from './core/debug.js';
import { input } from './core/input.js';

import { createTrack } from './world/track.js';
import { createLighting } from './world/lighting.js';
import { createLava } from './world/lava.js';

import { createDino } from './dinos/dino.js';

import { createRacer, integrateRacer, separateRacers, tuning } from './gameplay/racer.js';
import { updatePlayer } from './gameplay/player.js';
import { createAIBrain, updateAI } from './gameplay/ai.js';
import { createLaps, TOTAL_LAPS } from './gameplay/laps.js';
import { createItems } from './gameplay/items.js';
import { createChaseCamera, cameraTuning } from './gameplay/camera.js';
import { createHud } from './gameplay/hud.js';

const { renderer, scene, camera } = createRenderer(document.getElementById('app'));
const { gui, stats } = createDebug();
const loop = createLoop({ renderer, scene, camera, stats });

// ---- World (B)
const track = createTrack(scene);
const lighting = createLighting(scene);
const lavaAt = track.samples[60];
const lava = createLava(scene, {
  width: 26,
  depth: 6.5,
  position: lavaAt.pos.clone().addScaledVector(lavaAt.side, -3.5), // left half of the road
  direction: lavaAt.tangent,
});

// ---- Racers: dinos (A) driven by gameplay (C)
const n = track.samples.length;
const grid = [
  { type: 'trex', at: n - 6, lane: 3, player: true },
  { type: 'raptor', at: n - 6, lane: -3 },
  { type: 'triceratops', at: n - 12, lane: 3 },
  { type: 'stegosaurus', at: n - 12, lane: -3 },
];
const racers = [];
const brains = new Map();
grid.forEach((g, i) => {
  const dino = createDino(g.type);
  scene.add(dino.root);
  const racer = createRacer({ name: g.type, dino, isPlayer: !!g.player });
  const s = track.samples[g.at];
  racer.position.copy(s.pos).addScaledVector(s.side, g.lane);
  racer.heading = Math.atan2(-s.tangent.x, -s.tangent.z);
  racer.trackIndex = g.at;
  racers.push(racer);
  if (!g.player) brains.set(racer, createAIBrain({ skill: 0.78 + i * 0.04, lane: g.lane * 0.8 }));
});
const player = racers[0];

const laps = createLaps(track, scene);
const items = createItems(scene, track);
const chase = createChaseCamera(camera, player);
const hud = createHud();
hud.show('GO!', 1.2);

// ---- Tuning panel (each person adds a folder)
const fC = gui.addFolder('Gameplay (C)');
fC.add(tuning, 'maxSpeed', 10, 60);
fC.add(tuning, 'accel', 5, 60);
fC.add(tuning, 'turnRate', 0.5, 5);
fC.add(cameraTuning, 'distance', 4, 20);
fC.add(cameraTuning, 'height', 1, 12);
const fB = gui.addFolder('World (B)');
fB.add(lava.material.uniforms.uFlowSpeed, 'value', 0, 2).name('lava flow');
fB.add(lighting.sun, 'intensity', 0, 6).name('sun');

// ---- Frame update
loop.add((dt, time) => {
  updatePlayer(player, dt, track);
  if (input.consume('Space')) items.useItem(player);

  for (const r of racers) {
    if (!r.isPlayer) {
      const brain = brains.get(r);
      updateAI(r, brain, dt, track);
      if (r.item && (brain.itemTimer += dt) > 2) {
        items.useItem(r);
        brain.itemTimer = 0;
      }
    }
    integrateRacer(r, dt, { track, lava });
    r.dino.update(dt);
    if (laps.update(r, time) && r.isPlayer) {
      hud.show(r.finished ? `FINISHED! Position ${laps.position(r, racers)}` : `Lap ${r.completedLaps + 1} / ${TOTAL_LAPS}`, r.finished ? 99 : 1.5);
    }
  }
  separateRacers(racers);
  items.update(dt, racers);
  lava.update(dt, time);

  chase.update(dt);
  lighting.follow(player.position);
  hud.update(dt, { racer: player, position: laps.position(player, racers), count: racers.length });
  input.endFrame();
});

loop.start();

// Handy in the browser console while developing: __game.player.speed, etc.
if (import.meta.env.DEV) window.__game = { scene, racers, player, track, laps };
