// OWNER: B (world and graphics). Embers: glowing sparks that rise from the lava, fade and start again.
//
// All the motion happens on the GPU (a custom Points shader), so 600 embers cost almost nothing on the CPU:
// each ember only stores 4 random numbers. Its position is worked out every frame from those numbers and the time.
// The embers live in a box around `center` (set it to what the camera looks at) and wrap around its edges,
// so they always fill the view however long the track gets.
import * as THREE from 'three';

export function createEmbers(scene, { count = 600, box = 110, height = 16, floorY = -0.9, size = 0.5 } = {}) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); // unused, required
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); // never culled: positions come from the shader

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector3() },
      uBox: { value: box },
      uHeight: { value: height },
      uFloorY: { value: floorY },
      uSize: { value: size },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending, // overlapping embers add up and glow
    vertexShader: /* glsl */ `
      uniform float uTime, uBox, uHeight, uFloorY, uSize, uPixelRatio;
      uniform vec3 uCenter;
      attribute vec4 aSeed;   // x, z: place in the box; z also: speed; w: start time and wobble
      varying float vAlpha;
      varying float vHeat;
      void main() {
        // Fixed spot in the world, wrapped into a box that follows the camera target.
        vec2 home = aSeed.xy * uBox;
        vec2 p = uCenter.xz + mod(home - uCenter.xz, uBox) - uBox * 0.5;
        float speed = 0.12 + aSeed.z * 0.18;                 // lifetimes of about 3 to 8 seconds
        float life = fract(uTime * speed + aSeed.w);        // 0 = just born at the lava, 1 = gone
        p.x += sin(uTime * 1.3 + aSeed.w * 40.0) * 0.8 * life; // drift in the hot air
        p.y += cos(uTime * 1.1 + aSeed.x * 40.0) * 0.8 * life;
        vec3 world = vec3(p.x, uFloorY + life * uHeight * (0.5 + aSeed.z), p.y);
        vec4 mv = viewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPixelRatio * (1.0 - life * 0.6) * (300.0 / -mv.z);
        vAlpha = smoothstep(0.0, 0.08, life) * (1.0 - life);  // fade in fast, fade out slowly
        vHeat = 1.0 - life;                                   // cools from white-orange to deep red
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vHeat;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;          // soft round dot, no texture
        vec3 hot = mix(vec3(1.4, 0.25, 0.05), vec3(3.0, 1.4, 0.4), vHeat); // above 1.0: blooms
        gl_FragColor = vec4(hot, a);                          // additive blending multiplies by alpha
      }
    `,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.name = 'embers';
  scene.add(points);

  return {
    points,
    material,
    /** center: what the camera looks at (or the leader). */
    update(dt, time, center) {
      material.uniforms.uTime.value = time;
      if (center) material.uniforms.uCenter.value.copy(center);
    },
    addGui(folder) {
      folder.add(points, 'visible').name('embers');
      folder.add(material.uniforms.uSize, 'value', 0.1, 1.5).name('ember size');
    },
  };
}
