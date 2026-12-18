// OWNER: C (gameplay). Game-feel effects: one pooled particle system for the whole match, plus per-racer
// emitters (running dust, boost trail, drift sparks).
//
//   const fx = createFx(scene);              once
//   fx.dust(pos, color, count)               soft puffs (feet, landings, shoves)
//   fx.sparks(pos, color, count, speed)      bright additive sparks that bloom (hits, pickups, drift)
//   fx.splash(pos)                           lava splash: embers up + dark smoke (a dino falls in)
//   fx.burst(pos, color)                     the big "OUT!" burst
//   fx.confetti(pos, colors, count)          finish line party
//   fx.shockwave(pos, color, radius, life)   a flat ring that races outwards (shove, roar, blast)
//   fx.ambient(dt, centre, isLava)           rising embers over the lava around the camera
//   fx.update(dt, camera, viewportHeight)    every frame
//   createRacerFx(racer, fx)                 per racer; .update(dt, time) every frame
//
// All particles live in two THREE.Points (one additive, one normal blend) with a small custom shader, so a full
// four-dino pile-up costs two draw calls.
import * as THREE from 'three';
import { tuning } from './racer.js';

const MAX = 1400;

const vertexShader = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(1.0, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const fragmentShader = /* glsl */ `
  uniform float uHard;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = mix(smoothstep(0.5, 0.0, d), 1.0 - smoothstep(0.42, 0.5, d), uHard);
    if (a * vAlpha < 0.01) discard;
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

function makeSystem(scene, additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  const size = new Float32Array(MAX);
  const alpha = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { uScale: { value: 600 }, uHard: { value: additive ? 0 : 0.35 } },
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = additive ? 5 : 4;
  scene.add(points);
  // Particle state (CPU side)
  const P = Array.from({ length: MAX }, () => ({
    life: 0, age: 1, vx: 0, vy: 0, vz: 0, drag: 0, grav: 0, size0: 1, size1: 1, r: 1, g: 1, b: 1, a0: 1, ground: false,
  }));
  let cursor = 0;
  let live = 0; // highest slot in use, so an idle system costs almost nothing
  return {
    mat,
    emit(x, y, z, vx, vy, vz, { life = 0.6, drag = 2, grav = 0, size = 1, sizeEnd = size, color, alpha = 1, ground = false } = {}) {
      const i = cursor;
      cursor = (cursor + 1) % MAX;
      live = Math.max(live, i + 1);
      const p = P[i];
      Object.assign(p, { life, age: 0, vx, vy, vz, drag, grav, size0: size, size1: sizeEnd, r: color.r, g: color.g, b: color.b, a0: alpha, ground });
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    },
    update(dt) {
      for (let i = 0; i < live; i++) {
        const p = P[i];
        if (p.age >= p.life) {
          alpha[i] = 0;
          continue;
        }
        p.age += dt;
        const t = Math.min(1, p.age / p.life);
        const k = Math.exp(-p.drag * dt);
        p.vx *= k;
        p.vz *= k;
        p.vy = p.vy * k - p.grav * dt;
        pos[i * 3] += p.vx * dt;
        pos[i * 3 + 1] += p.vy * dt;
        pos[i * 3 + 2] += p.vz * dt;
        if (p.ground && pos[i * 3 + 1] < 0.1) {
          pos[i * 3 + 1] = 0.1;
          p.vy = Math.abs(p.vy) * 0.3;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
        col[i * 3] = p.r;
        col[i * 3 + 1] = p.g;
        col[i * 3 + 2] = p.b;
        size[i] = p.size0 + (p.size1 - p.size0) * t;
        alpha[i] = p.a0 * (t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9);
      }
      geo.setDrawRange(0, live);
      for (const name of ['position', 'aColor', 'aSize', 'aAlpha']) geo.attributes[name].needsUpdate = true;
    },
  };
}

const C = new THREE.Color();
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;
const tmpP = new THREE.Vector3();

export function createFx(scene) {
  const glow = makeSystem(scene, true);
  const soft = makeSystem(scene, false);

  // Shockwave rings (pooled meshes)
  const ringGeo = new THREE.RingGeometry(0.82, 1, 48);
  const rings = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    m.renderOrder = 6;
    scene.add(m);
    rings.push({ mesh: m, age: 0, life: 0, r0: 1, r1: 1 });
  }
  let ringCursor = 0;
  let emberClock = 0;
  // Theme look for the floor particles (world/themes.js): embers, river spray, sand puffs, tar bubbles.
  let look = { ambient: { color: [2.6, 1.0, 0.2], rate: 26, rise: 1.6, size: 0.35, glow: true }, splash: { color: [3.2, 1.2, 0.25], smoke: [0.12, 0.08, 0.08], ring: 0xff7a20 } };

  const fx = {
    /** Use a theme's particle colours (world/themes.js). */
    setTheme(theme) {
      look = theme;
    },
    dust(pos, color = 0xd9c4a0, count = 6, spread = 1.2) {
      C.set(color);
      for (let i = 0; i < count; i++) {
        soft.emit(pos.x + rnd(spread * 0.5), pos.y + 0.3, pos.z + rnd(spread * 0.5), rnd(spread * 2), 1 + Math.random() * 1.5, rnd(spread * 2), {
          life: 0.5 + Math.random() * 0.4, drag: 3, grav: 1, size: 1.2, sizeEnd: 3.2, color: C, alpha: 0.55,
        });
      }
    },
    sparks(pos, color = 0xffd060, count = 14, speed = 10) {
      C.set(color).multiplyScalar(2.2); // over 1: the bloom picks them up
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.4 + Math.random() * 0.8);
        glow.emit(pos.x, pos.y + 1, pos.z, Math.cos(a) * s, 2 + Math.random() * speed * 0.6, Math.sin(a) * s, {
          life: 0.35 + Math.random() * 0.35, drag: 2.5, grav: 18, size: 0.7, sizeEnd: 0.15, color: C, ground: true,
        });
      }
    },
    splash(pos) {
      C.setRGB(...look.splash.color);
      for (let i = 0; i < 26; i++) {
        glow.emit(pos.x + rnd(0.8), 0, pos.z + rnd(0.8), rnd(5), 6 + Math.random() * 9, rnd(5), {
          life: 0.6 + Math.random() * 0.5, drag: 1, grav: 22, size: 0.9, sizeEnd: 0.3, color: C,
        });
      }
      C.setRGB(...look.splash.smoke);
      for (let i = 0; i < 10; i++) {
        soft.emit(pos.x + rnd(1), 0.5, pos.z + rnd(1), rnd(1.5), 3 + Math.random() * 2, rnd(1.5), {
          life: 1 + Math.random() * 0.6, drag: 1.5, grav: -0.5, size: 2, sizeEnd: 6, color: C, alpha: 0.6,
        });
      }
      fx.shockwave(pos, look.splash.ring, 5, 0.45);
    },
    burst(pos, color) {
      C.set(color).multiplyScalar(2.6);
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 6 + Math.random() * 14;
        glow.emit(pos.x, pos.y + 1.2, pos.z, Math.cos(a) * s, 4 + Math.random() * 10, Math.sin(a) * s, {
          life: 0.6 + Math.random() * 0.6, drag: 2, grav: 16, size: 1.1, sizeEnd: 0.2, color: C, ground: true,
        });
      }
      C.setRGB(3, 3, 3);
      for (let i = 0; i < 12; i++) {
        glow.emit(pos.x, pos.y + 1.2, pos.z, rnd(3), 2 + Math.random() * 4, rnd(3), { life: 0.3, drag: 4, size: 3, sizeEnd: 0.5, color: C });
      }
      fx.shockwave(pos, color, 9, 0.5);
      fx.shockwave(pos, 0xffffff, 6, 0.3);
    },
    confetti(pos, colors, count = 90, size = 0.9) {
      for (let i = 0; i < count; i++) {
        C.set(colors[i % colors.length]);
        const a = Math.random() * Math.PI * 2;
        const s = 3 + Math.random() * 9;
        soft.emit(pos.x + rnd(3), pos.y + 1, pos.z + rnd(3), Math.cos(a) * s, 10 + Math.random() * 12, Math.sin(a) * s, {
          life: 1.6 + Math.random() * 1.2, drag: 1.6, grav: 9, size, sizeEnd: size * 0.8, color: C, alpha: 1, ground: true,
        });
      }
    },
    shockwave(pos, color, radius = 6, life = 0.4) {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.mesh.material.color.set(color).multiplyScalar(1.8);
      r.mesh.position.set(pos.x, (pos.y || 0) + 0.25, pos.z);
      r.mesh.visible = true;
      r.age = 0;
      r.life = life;
      r.r0 = radius * 0.15;
      r.r1 = radius;
    },
    /** Boost flame / drift trail particle behind a racer (called by the racer emitters). */
    trail(pos, color, size = 0.9, up = 0.5) {
      C.set(color).multiplyScalar(2);
      glow.emit(pos.x + rnd(0.2), pos.y, pos.z + rnd(0.2), rnd(0.6), up, rnd(0.6), { life: 0.32, drag: 3, size, sizeEnd: 0.1, color: C });
    },
    /** Embers rising from the lava around `centre` (isLava(pos) says where the lava is). */
    ambient(dt, centre, isLava) {
      const a = look.ambient;
      emberClock += dt * a.rate;
      while (emberClock > 1) {
        emberClock--;
        tmpP.set(centre.x + rnd(46), 0, centre.z + rnd(46));
        if (!isLava(tmpP)) continue;
        C.setRGB(a.color[0], a.color[1] * (0.85 + Math.random() * 0.3), a.color[2]);
        const sys = a.glow ? glow : soft;
        sys.emit(tmpP.x, -0.6, tmpP.z, rnd(0.4), a.rise * (0.75 + Math.random() * 1.25), rnd(0.4), {
          life: 1.4 + Math.random() * 1.2, drag: 0.3, grav: -0.4, size: a.size, sizeEnd: a.size * 0.15, color: C, alpha: a.glow ? 1 : 0.45,
        });
      }
    },
    update(dt, camera, viewportHeight) {
      const scale = viewportHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
      glow.mat.uniforms.uScale.value = scale;
      soft.mat.uniforms.uScale.value = scale;
      glow.update(dt);
      soft.update(dt);
      for (const r of rings) {
        if (!r.mesh.visible) continue;
        r.age += dt;
        const t = r.age / r.life;
        if (t >= 1) {
          r.mesh.visible = false;
          continue;
        }
        const e = 1 - (1 - t) ** 3;
        r.mesh.scale.setScalar(r.r0 + (r.r1 - r.r0) * e);
        r.mesh.material.opacity = 1 - t;
      }
    },
  };
  return fx;
}

const BOOST_COLORS = { drift: 0x4fb3ff, pad: 0x5cf2ff, stunt: 0xffe14a, meteor: 0xff6a1a };
const back = new THREE.Vector3();
const foot = new THREE.Vector3();

/** Per racer: dust from the feet while running, a flame trail while boosting, sparks while drifting. */
export function createRacerFx(racer, fx) {
  let dustClock = 0;
  let trailClock = 0;
  const dustColor = racer.dino.dust ?? 0xd9c4a0;
  return {
    update(dt) {
      if (!fx || racer.out || racer.sink > 0 || !racer.dino.root.visible) return;
      const speed = Math.abs(racer.speed);
      racer.forward(back).multiplyScalar(-1);
      foot.copy(racer.position).addScaledVector(back, 1.2);
      // Running dust, more the faster you go.
      dustClock += dt * (speed > 4 && racer.grounded ? 3 + speed * 0.3 : 0);
      while (dustClock > 1) {
        dustClock--;
        fx.dust(foot, dustColor, 1, 1);
      }
      const boosting = racer.boost > 0;
      const d = racer.drift;
      const drifting = d.active && d.charge >= tuning.driftTier1 * 0.5;
      trailClock += dt * (boosting ? 60 : drifting ? 30 : 0);
      while (trailClock > 1) {
        trailClock--;
        foot.copy(racer.position).addScaledVector(back, 1.4 + Math.random() * 0.6).setY(racer.position.y + 0.9);
        if (boosting) fx.trail(foot, BOOST_COLORS[racer.boostKind] || 0xff8a1a, 1.4, 0.3);
        else fx.trail(foot.setY(racer.position.y + 0.2), d.charge >= tuning.driftTier2 ? 0xff8a1a : 0x4fb3ff, 0.7, 2);
      }
    },
  };
}
