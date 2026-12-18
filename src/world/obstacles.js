// OWNER: B (world and graphics). Obstacles that stand on the road pieces (all our own designs).
//
// Every obstacle is built in its own local frame: origin on the road, local -Z = driving direction,
// local +X = right side of the road. course.js places and turns it onto the road.
//
// Each obstacle returns { object, update(dt, time), hit(local) }.
// `hit` gets a racer position in the obstacle's local frame and returns an EFFECT (or null).
// Gameplay (Moaz) applies the effect to the racer. Effects (directions are in local space here;
// course.js turns them into world space before gameplay sees them):
//   { type: 'knock',  dir, strength }  spin out and get pushed along dir (boulder, log, stomper)
//   { type: 'wall',   push }           solid: move the racer by `push` so it no longer overlaps (bones)
//   { type: 'slow',   maxSpeed }       cap the speed while inside (tar)
//   { type: 'lava',   maxSpeed }       same as slow, but it is lava (gameplay may add damage or a respawn)
//   { type: 'launch', upSpeed }        thrown into the air (geyser)
//   { type: 'boost',  speed }          set speed to at least this (boost pad)
// The 5 GRID hazards of the round-based game live in hazards.js and add these (plus slow and boost with a
// `factor` instead of a speed):
//   { type: 'bumper',   normal, push, force }   solid: move by push, then launch along normal at force m/s
//   { type: 'knockout' }                        out of the round (lava geyser while erupting)
// The obstacles in this file are the older themed ones; they can return later as unlockable hazards.
import * as THREE from 'three';
import { createLava } from './lava.js';

export const RACER_RADIUS = 1.2; // metres, used for all hit tests

// ---------- Shared geometries and materials (made once, reused by every copy of an obstacle)
let S = null;
function shared() {
  if (S) return S;
  const keep = (o) => ((o.userData.keep = true), o); // course.js must not dispose these on rebuild
  S = {
    stone: keep(new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.95, flatShading: true })),
    darkStone: keep(new THREE.MeshStandardMaterial({ color: 0x3d3633, roughness: 0.9, flatShading: true })),
    wood: keep(new THREE.MeshStandardMaterial({ color: 0x7a4f2a, roughness: 0.85, flatShading: true })),
    bone: keep(new THREE.MeshStandardMaterial({ color: 0xeee3c8, roughness: 0.6 })),
    rope: keep(new THREE.MeshStandardMaterial({ color: 0xc9b27a, roughness: 1 })),
    // Tar: a glossy purple-black pool with a brown sticky rim (the old pure black read as a hole in the road).
    tar: keep(new THREE.MeshStandardMaterial({ color: 0x2e1f3a, roughness: 0.18, metalness: 0.1, emissive: 0x120818 })),
    tarRim: keep(new THREE.MeshStandardMaterial({ color: 0x4a3226, roughness: 0.9 })),
    tarBubble: keep(new THREE.MeshStandardMaterial({ color: 0x6d5687, roughness: 0.2, transparent: true, opacity: 0.9 })),
    sphere: keep(new THREE.SphereGeometry(1, 14, 10)),
    warnRing: keep(new THREE.RingGeometry(0.86, 1, 40)),
    shadow: keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })),
    steam: keep(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 1, depthWrite: false })),
    ventGlow: keep(new THREE.MeshBasicMaterial({ color: 0xff7a1a })),
    // Bumper (stomper): a basalt frame with a yellow and black hazard beam and a magma-red foot, so it reads as a
    // machine from the high camera instead of a grey bar.
    bumperFoot: keep(new THREE.MeshStandardMaterial({ color: 0xc23b22, roughness: 0.55, emissive: 0x5a0c00, flatShading: true })),
    hazardBeam: keep(new THREE.MeshStandardMaterial({ map: hazardStripes(), roughness: 0.6 })),
    boulder: keep(new THREE.IcosahedronGeometry(1.8, 1)),
    box: keep(new THREE.BoxGeometry(1, 1, 1)),
    cyl: keep(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
    disc: keep(new THREE.CircleGeometry(1, 24)),
    rib: keep(new THREE.TorusGeometry(1.6, 0.18, 6, 14, Math.PI)),
    skull: keep(new THREE.DodecahedronGeometry(0.8, 0)),
  };
  S.boostMat = keep(makeBoostMaterial());
  return S;
}

/** Yellow and black diagonal stripes (canvas texture) for the bumper's beam. */
function hazardStripes() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#1c1512';
  g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#f2c230';
  for (let x = -32; x < 160; x += 32) {
    g.beginPath();
    g.moveTo(x, 32);
    g.lineTo(x + 16, 32);
    g.lineTo(x + 32, 0);
    g.lineTo(x + 16, 0);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(4, 1);
  t.userData.keep = true;
  return t;
}

function mesh(geo, mat, { shadow = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** Phase 0..1 of a repeating cycle. */
function phase(time, period, offset) {
  return (((time + offset) % period) + period) % period / period;
}

// ---------- The obstacle types

/** Rolling Boulder: a rock that rolls from one road edge to the other and back. */
function boulder({ halfWidth, period = 3.2, offset = 0 }) {
  const s = shared();
  const object = new THREE.Group();
  const rock = mesh(s.boulder, s.stone);
  rock.position.y = 1.8;
  object.add(rock);
  const range = halfWidth - 2;
  let x = 0;
  let vx = 0;
  return {
    object,
    update(dt, time) {
      const a = phase(time, period, offset) * Math.PI * 2;
      const nx = Math.sin(a) * range;
      vx = (nx - x) / Math.max(dt, 1e-4);
      x = nx;
      rock.position.x = x;
      rock.rotation.z = -x / 1.8; // roll without sliding
    },
    hit(p) {
      const dx = p.x - x;
      const dz = p.z;
      const r = 1.8 + RACER_RADIUS;
      if (dx * dx + dz * dz > r * r) return null;
      const dir = new THREE.Vector3(dx, 0, dz).normalize();
      if (dir.lengthSq() === 0) dir.set(Math.sign(vx) || 1, 0, 0);
      return { type: 'knock', dir, strength: 10 };
    },
  };
}

/** Swinging Log: a log on ropes that swings across the road under a wooden arch. */
function log({ halfWidth, period = 2.6, offset = 0 }) {
  const s = shared();
  const object = new THREE.Group();
  const pivotY = 8;
  const ropeLen = 6.5;
  const postX = halfWidth + 1.5;
  for (const sx of [-1, 1]) {
    const post = mesh(s.box, s.wood);
    post.scale.set(0.7, pivotY + 0.5, 0.7);
    post.position.set(sx * postX, (pivotY + 0.5) / 2, 0);
    object.add(post);
  }
  const beam = mesh(s.box, s.wood);
  beam.scale.set(postX * 2 + 0.7, 0.6, 0.7);
  beam.position.y = pivotY + 0.3;
  object.add(beam);

  const swing = new THREE.Group(); // turns around the pivot (local Z axis)
  swing.position.y = pivotY;
  object.add(swing);
  for (const sz of [-1.4, 1.4]) {
    const rope = mesh(s.cyl, s.rope);
    rope.scale.set(0.12, ropeLen, 0.12);
    rope.position.set(0, -ropeLen / 2, sz);
    swing.add(rope);
  }
  const trunk = mesh(s.cyl, s.wood);
  trunk.scale.set(1.4, 4, 1.4);
  trunk.rotation.x = Math.PI / 2; // lie along the road
  trunk.position.y = -ropeLen;
  swing.add(trunk);

  const amp = 1.0; // radians
  let lx = 0;
  let ly = pivotY - ropeLen;
  let dirX = 1;
  return {
    object,
    update(dt, time) {
      const a = amp * Math.sin(phase(time, period, offset) * Math.PI * 2);
      const prev = lx;
      swing.rotation.z = a;
      lx = -Math.sin(a) * ropeLen; // log centre in local space
      ly = pivotY - Math.cos(a) * ropeLen;
      dirX = Math.sign(lx - prev) || dirX;
    },
    hit(p) {
      if (ly > 2.6) return null; // swinging high: safe to drive under
      if (Math.abs(p.z) > 2 + RACER_RADIUS || Math.abs(p.x - lx) > 0.7 + RACER_RADIUS) return null;
      return { type: 'knock', dir: new THREE.Vector3(dirX, 0, 0), strength: 12 };
    },
  };
}

/** Stomper: a huge stone foot that rises and slams down. Its shadow grows as a warning. */
function stomper({ halfWidth, period = 2.4, offset = 0 }) {
  const s = shared();
  const object = new THREE.Group();
  const topY = 11;
  const postX = halfWidth + 1.5;
  for (const sx of [-1, 1]) {
    const post = mesh(s.box, s.darkStone);
    post.scale.set(1.2, topY + 1, 1.2);
    post.position.set(sx * postX, (topY + 1) / 2, 0);
    object.add(post);
  }
  const beam = mesh(s.box, s.hazardBeam);
  beam.scale.set(postX * 2 + 1.2, 1, 1.4);
  beam.position.y = topY + 0.5;
  object.add(beam);
  // The frame spans the whole road; only the foot (and its shadow) sits in a lane: see setLaneOffset.

  const foot = new THREE.Group();
  const sole = mesh(s.box, s.bumperFoot);
  sole.scale.set(3.6, 1.2, 3.2);
  sole.position.y = 0.6;
  foot.add(sole);
  for (const tx of [-1.2, 0, 1.2]) {
    const toe = mesh(s.box, s.bone); // three claws pointing at the drivers
    toe.scale.set(0.5, 0.5, 1.2);
    toe.position.set(tx, 0.25, -2.0);
    toe.rotation.x = -0.3;
    foot.add(toe);
  }
  const rod = mesh(s.cyl, s.darkStone);
  rod.scale.set(1.2, topY, 1.2);
  rod.position.y = 1.2 + topY / 2;
  foot.add(rod);
  object.add(foot);

  const shadow = new THREE.Mesh(s.disc, s.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.06;
  object.add(shadow);

  let h = 7;
  return {
    object,
    /** Move the foot sideways (metres, + = right); the frame stays centred on the road. */
    setLaneOffset(x) {
      foot.position.x = x;
      shadow.position.x = x;
    },
    update(dt, time) {
      const p = phase(time, period, offset);
      if (p < 0.55) h = 7; // waiting up high
      else if (p < 0.62) h = 7 * (1 - (p - 0.55) / 0.07) ** 2; // slam
      else if (p < 0.8) h = 0; // resting on the road
      else h = 7 * ((p - 0.8) / 0.2); // lift
      foot.position.y = h;
      const sc = 2.4 - h * 0.18;
      shadow.scale.set(sc, sc, sc);
    },
    hit(p) {
      if (h > 1.4) return null;
      const dx = p.x - foot.position.x;
      if (Math.abs(dx) > 1.8 + RACER_RADIUS || Math.abs(p.z) > 1.6 + RACER_RADIUS) return null;
      return { type: 'knock', dir: new THREE.Vector3(Math.sign(dx) || 1, 0, 0.3).normalize(), strength: 14 };
    },
  };
}

/** Steam Geyser: a vent in the road that glows, then blasts steam that throws racers up. */
function geyser({ period = 3, offset = 0 }) {
  const s = shared();
  const object = new THREE.Group();
  const rim = mesh(s.cyl, s.darkStone);
  rim.scale.set(3.6, 0.3, 3.6);
  rim.position.y = 0.15;
  object.add(rim);
  const glow = new THREE.Mesh(s.disc, s.ventGlow.clone()); // own copy: each vent pulses on its own
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.32;
  glow.scale.setScalar(1.3);
  object.add(glow);
  const column = new THREE.Mesh(s.cyl, s.steam);
  column.position.y = 0;
  column.visible = false;
  object.add(column);
  // Warning ring on the road: pulses faster and redder as the eruption gets close (the "warning bubble").
  const warnMat = new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const warnRing = new THREE.Mesh(s.warnRing, warnMat);
  warnRing.rotation.x = -Math.PI / 2;
  warnRing.position.y = 0.34;
  object.add(warnRing);

  let erupting = false;
  return {
    object,
    update(dt, time) {
      const p = phase(time, period, offset);
      erupting = p > 0.75;
      const warn = THREE.MathUtils.smoothstep(p, 0.45, 0.75);
      glow.material.color.setRGB(0.6 + warn * 2.4, 0.18 + warn * 0.9, 0.05); // over 1: blooms when hot
      warnMat.opacity = warn * (0.5 + 0.5 * Math.sin(time * (6 + warn * 18)));
      warnRing.scale.setScalar(2.2 + warn * 0.8);
      column.visible = erupting;
      if (erupting) {
        const k = Math.sin(((p - 0.75) / 0.25) * Math.PI); // grow then fade
        const height = 1 + k * 9;
        column.scale.set(2.4 + k, height, 2.4 + k);
        column.position.y = height / 2;
      }
    },
    hit(p) {
      if (!erupting) return null;
      const r = 1.8 + RACER_RADIUS * 0.5;
      if (p.x * p.x + p.z * p.z > r * r) return null;
      return { type: 'launch', upSpeed: 14 };
    },
  };
}

/** Tar Pit: a sticky purple-black pool with a brown rim and slow bubbles that swell and pop. Slows you down. */
function tar() {
  const s = shared();
  const object = new THREE.Group();
  const rim = new THREE.Mesh(s.disc, s.tarRim);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.04;
  rim.scale.set(3.8, 4.6, 1);
  rim.receiveShadow = true;
  object.add(rim);
  const pool = new THREE.Mesh(s.disc, s.tar);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.07;
  pool.scale.set(3.3, 4.1, 1);
  pool.receiveShadow = true;
  object.add(pool);
  const shine = new THREE.Mesh(s.disc, new THREE.MeshBasicMaterial({ color: 0x9c86c0, transparent: true, opacity: 0.18, depthWrite: false }));
  shine.rotation.x = -Math.PI / 2;
  shine.position.set(-0.9, 0.08, -1.2);
  shine.scale.set(1.2, 0.6, 1);
  object.add(shine);
  const bubbles = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(s.sphere, s.tarBubble);
    b.position.set(Math.cos(i * 2.4) * 1.9, 0.08, Math.sin(i * 2.4) * 2.4);
    b.scale.set(1, 0.6, 1);
    object.add(b);
    bubbles.push(b);
  }
  return {
    object,
    update(dt, time) {
      bubbles.forEach((b, i) => {
        const t = (time * 0.6 + i * 0.37) % 1; // grow, then pop
        const r = t < 0.85 ? 0.15 + t * 0.55 : 0;
        b.scale.set(r, r * 0.6, r);
      });
    },
    hit(p) {
      const ex = p.x / 3.4;
      const ez = p.z / 4.2;
      return ex * ex + ez * ez < 1 ? { type: 'slow', maxSpeed: 10 } : null;
    },
  };
}

/** Boost Pad: glowing chevrons that scroll forward (a small custom shader). */
function boostpad() {
  const s = shared();
  const object = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), s.boostMat);
  pad.rotation.x = -Math.PI / 2; // plane +Y becomes -Z: uv.v grows in the driving direction
  pad.position.y = 0.06;
  object.add(pad);
  return {
    object,
    update() {}, // the shader animates itself from the shared uTime uniform
    hit(p) {
      return Math.abs(p.x) < 2.5 && Math.abs(p.z) < 3.5 ? { type: 'boost', speed: 42 } : null;
    },
  };
}

/** Bone Wall: an old skeleton lying across one lane. Solid: drive around it. */
function bones() {
  const s = shared();
  const object = new THREE.Group();
  const hx = 1.9;
  const hz = 2.4;
  for (let i = 0; i < 4; i++) {
    const rib = mesh(s.rib, s.bone);
    rib.position.set(0, 0, -hz + 0.6 + i * 1.2);
    rib.scale.set(1 - i * 0.08, 1.2 - i * 0.1, 1);
    object.add(rib);
  }
  const spine = mesh(s.cyl, s.bone);
  spine.scale.set(0.35, hz * 2 + 0.6, 0.35);
  spine.rotation.x = Math.PI / 2;
  spine.position.y = 1.85;
  object.add(spine);
  const skull = mesh(s.skull, s.bone);
  skull.scale.set(1, 0.8, 1.4);
  skull.position.set(0, 1.2, -hz - 0.6);
  object.add(skull);
  return {
    object,
    update() {},
    hit(p) {
      const px = hx + RACER_RADIUS - Math.abs(p.x);
      const pz = hz + 0.6 + RACER_RADIUS - Math.abs(p.z);
      if (px <= 0 || pz <= 0) return null;
      const push = px < pz ? new THREE.Vector3(Math.sign(p.x) * px, 0, 0) : new THREE.Vector3(0, 0, Math.sign(p.z) * pz);
      return { type: 'wall', push };
    },
  };
}

/** Lava strip along part of the road. Uses the custom lava ShaderMaterial from lava.js. */
function lava({ halfWidth, length = 14 }, parent, worldPos, worldDir) {
  const object = new THREE.Group();
  const depth = halfWidth - 0.5;
  const strip = createLava(parent, { width: length, depth, position: worldPos, direction: worldDir, light: false });
  return {
    object,
    lava: strip,
    update(dt, time) {
      strip.update(dt, time);
    },
    hit(p) {
      return Math.abs(p.z) < length / 2 && Math.abs(p.x) < depth / 2 ? { type: 'lava', maxSpeed: 9 } : null;
    },
  };
}

const FACTORIES = { boulder, log, stomper, geyser, tar, boostpad, bones, lava };

/** Lanes that make sense for each type (some always span the whole road). */
const CENTRED = new Set(['boulder', 'log']);

/**
 * Build one obstacle and put it on the road.
 * frame = { pos, heading, side } of the road sample it stands on; opts from the piece's obstacle entry.
 * Returns { type, object, update(dt, time), hits(worldPos) -> effect or null, lava? }.
 */
export function createObstacle(parent, frame, opts, halfWidth) {
  const factory = FACTORIES[opts.type];
  if (!factory) {
    console.warn(`[obstacles] unknown type "${opts.type}"`);
    return null;
  }
  const lane = CENTRED.has(opts.type) ? 0 : (opts.lane ?? 0) * (halfWidth - 2.2);
  const pos = frame.pos.clone().addScaledVector(frame.side, opts.type === 'stomper' ? 0 : lane);
  const forward = new THREE.Vector3(-Math.sin(frame.heading), 0, -Math.cos(frame.heading));
  const o = factory({ ...opts, halfWidth }, parent, pos, forward);
  if (opts.type === 'stomper') o.setLaneOffset(lane);

  o.object.position.copy(pos);
  o.object.rotation.y = frame.heading;
  parent.add(o.object);
  o.object.updateMatrixWorld(true);

  const inverse = o.object.matrixWorld.clone().invert();
  const local = new THREE.Vector3();
  const quat = o.object.quaternion.clone();
  return {
    type: opts.type,
    object: o.object,
    lava: o.lava,
    position: pos,
    update: o.update,
    /** Effect for a racer at worldPos, with directions in world space, or null. */
    hits(worldPos) {
      local.copy(worldPos).applyMatrix4(inverse);
      const e = o.hit(local);
      if (!e) return null;
      if (e.dir) e.dir.applyQuaternion(quat);
      if (e.push) e.push.applyQuaternion(quat);
      e.obstacle = opts.type;
      return e;
    },
  };
}

/** Call once per frame (course.js does it) so every boost pad animates. */
export function updateSharedObstacles(time) {
  if (S) S.boostMat.uniforms.uTime.value = time;
}

function makeBoostMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        // Chevrons: lines of constant (v + |u - 0.5|) form arrows whose tip points forward (+v). (Was v - |u|: the
        // arrows pointed backwards, play-test Fri 18.)
        float c = fract((vUv.y + abs(vUv.x - 0.5) * 0.9) * 3.0 - uTime * 1.8);
        float arrow = smoothstep(0.0, 0.08, c) * (1.0 - smoothstep(0.35, 0.43, c));
        float edge = step(0.06, vUv.x) * step(vUv.x, 0.94) * step(0.04, vUv.y) * step(vUv.y, 0.96);
        vec3 base = vec3(0.05, 0.25, 0.35);
        vec3 col = mix(base, vec3(0.3, 1.0, 1.0), arrow);
        col = mix(vec3(1.0, 0.85, 0.2), col, edge); // yellow border
        gl_FragColor = vec4(col * 1.4, 0.92);
        #include <colorspace_fragment>
      }
    `,
  });
}
