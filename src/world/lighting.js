// OWNER: B (world and graphics). Sky colour, fog, sun with shadows.
// Two presets: 'day' (grass track) and 'lava' (the round-based lava world). Bloom is in postfx.js.
import * as THREE from 'three';

/** Looks per world. 'day' = the old grass track; 'lava' = the stone path over the lava floor. */
const PRESETS = {
  day: { sky: 0x87b5e0, fog: [120, 380], hemiSky: 0xcfe8ff, hemiGround: 0x4a5a30, hemi: 1.2, sun: 0xfff1d6, sunPower: 2.6 },
  // Smoky dusk sky; the hemisphere light's ground colour is lava orange, so everything is lit warm from below.
  lava: { sky: 0x2a1410, fog: [90, 420], hemiSky: 0x8a6a5a, hemiGround: 0xff6a2a, hemi: 0.8, sun: 0xffd2aa, sunPower: 2.0 },
};

export function createLighting(scene, { preset = 'day' } = {}) {
  const P = PRESETS[preset] || PRESETS.day;
  scene.background = new THREE.Color(P.sky);
  scene.fog = new THREE.Fog(P.sky, ...P.fog);

  const hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, P.hemi);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(P.sun, P.sunPower);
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
