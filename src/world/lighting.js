// OWNER: B (world and graphics). Sky colour, fog, sun with shadows.
// Later: Poly Haven HDRI skybox + environment map, bloom, particles.
import * as THREE from 'three';

export function createLighting(scene) {
  scene.background = new THREE.Color(0x87b5e0);
  scene.fog = new THREE.Fog(0x87b5e0, 120, 380);

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x4a5a30, 1.2);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // A small shadow box that follows the player keeps shadows sharp and cheap.
  const box = 45;
  Object.assign(sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 1, far: 200 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);

  const offset = new THREE.Vector3(40, 70, 25);
  return {
    sun,
    hemi,
    /** Keep the sun's shadow box centred on what the camera looks at. */
    follow(position) {
      sun.position.copy(position).add(offset);
      sun.target.position.copy(position);
    },
  };
}
