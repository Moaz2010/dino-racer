// OWNER: B (world and graphics). The light rig: a hemisphere light (sky colour from above, floor bounce from below),
// one warm sun with shadows whose shadow box follows the action (cheap and sharp), and a cool rim light from the
// other side that keeps dark dinos readable. Every lit material uses these three (diffuse + specular in
// MeshStandardMaterial / MeshPhongMaterial).
// setTheme(id) recolours everything per environment (themes.js; finishing pass, Fri 18). Default: volcano.
import * as THREE from 'three';
import { getTheme } from './themes.js';

export function createLighting(scene, { theme = 'volcano' } = {}) {
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0x000000, 140, 420);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const box = 60;
  Object.assign(sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 1, far: 260 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  // A soft rim from the other side keeps dark dinos readable against a dark floor.
  const rim = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(rim);
  scene.add(rim.target);

  const offset = new THREE.Vector3(45, 90, 30);
  const rimOffset = new THREE.Vector3(-40, 50, -60);
  const lighting = {
    sun,
    hemi,
    rim,
    theme: null,
    /** Recolour sky, fog and lights for a theme (see themes.js). */
    setTheme(id) {
      const t = getTheme(id);
      lighting.theme = t;
      scene.background.set(t.sky);
      scene.fog.color.set(t.sky);
      [scene.fog.near, scene.fog.far] = t.fog;
      hemi.color.set(t.hemi.sky);
      hemi.groundColor.set(t.hemi.ground);
      hemi.intensity = t.hemi.intensity;
      sun.color.set(t.sun.color);
      sun.intensity = t.sun.intensity;
      rim.color.set(t.rim.color);
      rim.intensity = t.rim.intensity;
    },
    /** Keep the sun's shadow box centred on what the camera looks at. */
    follow(position) {
      sun.position.copy(position).add(offset);
      sun.target.position.copy(position);
      rim.position.copy(position).add(rimOffset);
      rim.target.position.copy(position);
    },
  };
  lighting.setTheme(theme);
  return lighting;
}
