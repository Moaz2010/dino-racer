// OWNER: B (world and graphics). Sample custom ShaderMaterial: a scrolling lava strip.
// This is the starting point for the graded "custom shader". Ideas to grow it:
// vertex waves, a lava texture or normal map, emissive bloom (post-processing), a water variant.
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
  uniform vec2 uScale;
  varying vec2 vUv;

  // Cheap value noise (no texture needed).
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv * uScale;               // how many noise tiles across the plane
    uv.x -= uTime * uFlowSpeed;            // flow along the strip
    float n = fbm(uv + fbm(uv + uTime * 0.2));
    float glow = smoothstep(0.35, 0.75, n);
    vec3 color = mix(uCool, uHot, glow);
    color += pow(glow, 6.0) * vec3(1.0, 0.9, 0.4); // bright cracks
    gl_FragColor = vec4(color, 1.0);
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
      uFlowSpeed: { value: 0.35 },
      uHot: { value: new THREE.Color(0xffa020) },
      uCool: { value: new THREE.Color(0x3a0500) },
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
