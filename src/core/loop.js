// SHARED (core). The game loop: calls every update(dt, time) you register, then renders.
import * as THREE from 'three';

export function createLoop({ renderer, scene, camera, stats, render }) {
  const timer = new THREE.Timer();
  timer.connect(document); // pauses cleanly when the tab is hidden
  const updaters = [];

  function frame(timestamp) {
    stats?.begin();
    timer.update(timestamp);
    // Clamp dt so a slow frame does not teleport everything.
    const dt = Math.min(timer.getDelta(), 1 / 20);
    const time = timer.getElapsed();
    for (const fn of updaters) fn(dt, time);
    if (render) render(time);
    else renderer.render(scene, camera);
    stats?.end();
  }

  return {
    /** Register a function called every frame with (dt seconds, elapsed time). */
    add(fn) {
      updaters.push(fn);
    },
    start() {
      renderer.setAnimationLoop(frame);
    },
  };
}
