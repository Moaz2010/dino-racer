// SHARED. Wires the three parts together: world (B), then the match (C), which creates the dinos (A).
// Keep this file short; put real logic in your own folder.
import { createRenderer } from './core/renderer.js';
import { createLoop } from './core/loop.js';
import { createDebug } from './core/debug.js';
import { input } from './core/input.js';

import { createCourse } from './world/course.js';
import { createLighting } from './world/lighting.js';

import { createMatch } from './gameplay/match.js';

const { renderer, scene, camera } = createRenderer(document.getElementById('app'));
const { gui, stats } = createDebug();
const loop = createLoop({ renderer, scene, camera, stats });

// ---- World (B): the grid course over a lava floor. Gameplay grows it every round (course.addPiece).
const lighting = createLighting(scene);
const course = createCourse(scene);
const fB = gui.addFolder('World (B)');
fB.add(lighting.sun, 'intensity', 0, 6).name('sun');

// ---- Match (C): lobby, build, race, scores.
const match = createMatch({ scene, camera, course, gui });

loop.add((dt, time) => {
  match.update(dt, time);
  course.update(dt, time);
  lighting.follow(match.focus);
  input.endFrame();
});
loop.start();

// Handy in the browser console while developing: __game.match.racers[0].speed, etc.
if (import.meta.env.DEV) window.__game = { scene, match, course, camera };
