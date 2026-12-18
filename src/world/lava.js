// OWNER: B (world and graphics). Custom lava ShaderMaterial: swirling molten lava with dark crust plates and
// glowing cracks (domain-warped fractal noise, no textures). Used for strips and for the big lava floor.
import * as THREE from 'three';

const vertexShader = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    // Gentle bubbling: lift the surface a little with moving waves.
    p.z += 0.08 * sin(uv.x * 20.0 + uTime * 2.0) * sin(uv.y * 6.0 + uTime);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform vec3 uHot;
  uniform vec3 uCool;
  uniform vec3 uCrust;
  uniform vec2 uScale;
  uniform float uGlow;
  uniform float uSeam; // 0..1: white-hot seams in the hottest spots (0 for quicksand, low for water)
  varying vec2 vUv;

  // Cheap hash and value noise (no texture needed).
  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
    return v;
  }
  // Ridged noise: bright thin lines where the noise crosses 0.5 (the glowing cracks between crust plates).
  float cracks(vec2 p) {
    float v = 0.0, a = 0.6;
    for (int i = 0; i < 3; i++) { v += a * pow(1.0 - abs(noise(p) * 2.0 - 1.0), 8.0); p *= 2.1; a *= 0.5; }
    return v;
  }

  // Voronoi: x = distance to the nearest cell centre, y = distance to the cell border (crack), z = cell id.
  vec3 voronoi(vec2 x, float t) {
    vec2 n = floor(x), f = fract(x);
    vec2 mg, mr;
    float md = 8.0;
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      o = 0.5 + 0.38 * sin(t * 0.35 + 6.2831 * o); // plates drift a little
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md) { md = d; mr = r; mg = g; }
    }
    float border = 8.0;
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec2 g = mg + vec2(float(i), float(j));
      vec2 o = hash2(n + g);
      o = 0.5 + 0.38 * sin(t * 0.35 + 6.2831 * o);
      vec2 r = g + o - f;
      if (dot(mr - r, mr - r) > 0.00001) border = min(border, dot(0.5 * (mr + r), normalize(r - mr)));
    }
    return vec3(sqrt(md), border, hash(n + mg));
  }

  void main() {
    vec2 uv = vUv * uScale;               // about one crust plate per 7 m
    uv.x -= uTime * uFlowSpeed;            // the whole crust creeps along slowly
    // Single noise lookups for the slow, low-frequency fields (warp, heat, grain): full fbm here cost about
    // 8 fps on an Iris Xe laptop for no visible difference (finishing pass, Fri 18).
    vec2 warp = vec2(noise(uv * 0.6 + uTime * 0.05), noise(uv * 0.6 + 4.7 - uTime * 0.04)) - 0.5;
    vec3 v = voronoi(uv + warp * 0.9, uTime);

    // Hot regions breathe slowly; there the cracks open wider and the crust glows from below.
    float heat = smoothstep(0.35, 0.8, noise(uv * 0.35 + vec2(uTime * 0.07, -uTime * 0.05)));
    float pulse = 0.85 + 0.15 * sin(uTime * 1.3 + v.z * 6.28);
    float width = mix(0.018, 0.075, heat);
    float crack = 1.0 - smoothstep(0.0, width, v.y);
    float core = 1.0 - smoothstep(0.0, width * 0.35, v.y);

    // Dark basalt crust with a faint warm rim near the cracks.
    float grain = noise(uv * 3.0 + v.z * 10.0);
    vec3 crust = uCrust * (0.7 + 0.6 * grain) * (0.8 + 0.4 * v.z);
    crust += uCool * smoothstep(0.18, 0.0, v.y) * (0.12 + 0.5 * heat);
    crust += uCool * heat * heat * 0.18 * (1.0 - smoothstep(0.0, 0.6, v.x));

    vec3 glow = mix(uCool * (0.9 + heat), uHot * (1.2 + 1.6 * heat), core) * pulse * uGlow;
    vec3 color = mix(crust, glow, crack);
    color += uHot * core * heat * heat * 1.2 * uGlow * uSeam; // white-hot seams in the hottest spots (these bloom)
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * width runs along `direction` (a flat unit vector), depth across it.
 * `scene` can be the scene or any group (course.js passes its own group so a rebuild removes the lava too).
 * y: height of the lava surface. scale: noise tiles along and across (bigger planes need more).
 * light: false skips the orange point light (each extra light makes every material slower, so the course
 * uses one light at most).
 * Returns { mesh, material, update(dt, time), contains(worldPos) }.
 */
export function createLava(scene, { width = 30, depth = 6, position = new THREE.Vector3(), direction = new THREE.Vector3(1, 0, 0), light: withLight = true, y = 0.12, scale = [8, 2], segments = [80, 10] } = {}) {
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uFlowSpeed: { value: 0.04 },
      uHot: { value: new THREE.Color(1.0, 0.62, 0.16) },
      uCool: { value: new THREE.Color(0.62, 0.07, 0.01) },
      uCrust: { value: new THREE.Color(0.05, 0.032, 0.03) },
      uGlow: { value: 1.0 },
      uSeam: { value: 1.0 },
      uScale: { value: new THREE.Vector2(...scale) },
    },
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth, ...segments), material);
  mesh.rotation.x = -Math.PI / 2; // lie flat
  mesh.name = 'lava';
  // The parent turns the strip so its length follows `direction`.
  const holder = new THREE.Group();
  holder.position.copy(position).setY(y); // default: just above the road
  holder.rotation.y = Math.atan2(-direction.z, direction.x);
  holder.add(mesh);
  scene.add(holder);
  holder.updateMatrixWorld(true);

  // Lava glows: a warm light above it.
  if (withLight) {
    const light = new THREE.PointLight(0xff6a00, 30, 30, 1.5);
    light.position.copy(position).setY(3);
    scene.add(light);
  }

  const inverse = new THREE.Matrix4();
  const local = new THREE.Vector3();
  return {
    mesh,
    material,
    update(dt, time) {
      material.uniforms.uTime.value = time;
    },
    /** True when a world position is over the lava strip (gameplay uses this). */
    contains(worldPos) {
      inverse.copy(mesh.matrixWorld).invert();
      local.copy(worldPos).applyMatrix4(inverse);
      return Math.abs(local.x) < width / 2 && Math.abs(local.y) < depth / 2;
    },
  };
}
