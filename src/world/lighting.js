// OWNER: B (world and graphics). Volcano lighting: warm sun, lava bounce light from below, smoky haze.
// Shadows come from one sun whose shadow box follows the action (cheap and sharp).
import * as THREE from 'three';

export function createLighting(scene) {
  const haze = new THREE.Color(0x1a0c0a); // smoky volcanic dusk, far away the lava fades into it
  scene.background = haze;
  scene.fog = new THREE.Fog(haze, 140, 420);

  // Sky (top) cool violet, ground (bottom) lava orange: everything gets a warm underside like real lava light.
  const hemi = new THREE.HemisphereLight(0xb9a6ff, 0xff5a1a, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe2b8, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const box = 60;
  Object.assign(sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 1, far: 260 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  // A soft cool rim from the other side keeps dark dinos readable against the dark crust.
  const rim = new THREE.DirectionalLight(0x9fc4ff, 0.9);
  scene.add(rim);
  scene.add(rim.target);

  const offset = new THREE.Vector3(45, 90, 30);
  const rimOffset = new THREE.Vector3(-40, 50, -60);
  return {
    sun,
    hemi,
    rim,
    /** Keep the sun's shadow box centred on what the camera looks at. */
    follow(position) {
      sun.position.copy(position).add(offset);
      sun.target.position.copy(position);
      rim.position.copy(position).add(rimOffset);
      rim.target.position.copy(position);
    },
  };
}
