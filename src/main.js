// SHARED. Wires the three parts together: world (B), then the race (C), which creates the dinos (A).
// Keep this file short; put real logic in your own folder.
import { createRenderer } from './core/renderer.js';
import { createLoop } from './core/loop.js';
import { createDebug } from './core/debug.js';
import { input } from './core/input.js';

import { createTrack } from './world/track.js';
import { createLighting } from './world/lighting.js';
import { createLava } from './world/lava.js';

import { createRace } from './gameplay/race.js';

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
const fB = gui.addFolder('World (B)');
fB.add(lava.material.uniforms.uFlowSpeed, 'value', 0, 2).name('lava flow');
fB.add(lighting.sun, 'intensity', 0, 6).name('sun');

// ---- Race (C). If B's track sets track.ready (a Promise for track_main.glb), wait for it first.
Promise.resolve(track.ready).then(() => {
  const race = createRace({ scene, camera, track, lava, gui });

  loop.add((dt, time) => {
    race.update(dt, time);
    lava.update(dt, time);
    lighting.follow(race.player.position);
    input.endFrame();
  });
  loop.start();

  // Handy in the browser console while developing: __game.race.player.speed, etc.
  if (import.meta.env.DEV) window.__game = { scene, race, track };
});
