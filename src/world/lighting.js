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
  sun.shadow.mapSize.set(1024, 1024); // 2048 cost about 7 fps on an Iris Xe laptop; 1024 over 120 m still reads well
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

  // Sky dome: a big inside-out sphere with a vertical gradient (horizon colour = fog colour, so the far floor melts
  // into it). Only the player's chase camera and the lobby really see it; the race camera looks down.
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uHorizon;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y * 2.2, 0.0, 1.0);
        gl_FragColor = vec4(mix(uHorizon, uTop, pow(h, 0.7)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 12), skyMat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);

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
      scene.background.set(t.skyHorizon);
      scene.fog.color.set(t.skyHorizon);
      skyMat.uniforms.uTop.value.set(t.skyTop);
      skyMat.uniforms.uHorizon.value.set(t.skyHorizon);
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
      sky.position.set(position.x, 0, position.z);
      sun.position.copy(position).add(offset);
      sun.target.position.copy(position);
      rim.position.copy(position).add(rimOffset);
      rim.target.position.copy(position);
    },
  };
  lighting.setTheme(theme);
  return lighting;
}
