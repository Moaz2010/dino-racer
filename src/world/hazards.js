// OWNER: B (world and graphics). The 5 grid hazards a player can place on a cell during the build phase.
// Our own designs. All glow orange (players wear red, blue, yellow and green, so hazards never use those).
//
// Each hazard sits in one cell, on the centre line or shifted sideways by `lane` metres (+ = right), and is
// built in world space. createHazard returns:
//   { type, cell, pos, radius, phase, update(dt, time), hits(racerPos) -> effect or null, object }
//
// Effects (gameplay, Moaz, applies them; also listed at the top of obstacles.js):
//   tar       { type: 'slow',     factor: 0.45 }                    top speed x0.45 while inside
//   boostpad  { type: 'boost',    factor: 1.45, duration: 0.9 }     top speed x1.45 for 0.9 s
//   log       { type: 'wall',     normal, push }                    solid: move by `push`, bounce off `normal`
//   bumper    { type: 'knock',    dir, strength: 14, normal, push } thrown away along `dir` (racer.js: strength x 1.6 / sqrt(mass) m/s)
//   geyser    { type: 'launch' }                                    only while erupting (phase 'on'): knocked out
// (The names match Moaz's racer.js applyHazards, so course.hazardsAt can replace the old obstacles directly.)
// Every effect also carries `hazard` (this object) and `obstacle` (its type name, as the old obstacles did),
// so gameplay can read hazard.type and hazard.phase
// (for the Pteranodon gliding over tar and geysers, and for ghosts being immune to geysers).
//
// What each trap is (piece = tool and weapon), and the skilled line through it:
//   tar      a sticky puddle across most of the path; the outer 0.7 m on each side stays clean.
//   boostpad helps whoever hits it, but drops them fast into the next corner: brake or slide into lava.
//   log      lies across one side of the path; the other side leaves a 3 m gap.
//   bumper   a springy stone post in the middle; pass on either side, or use it to bounce rivals into lava.
//   geyser   erupts 0.8 s every 3 s after a glowing warning bubble; time it, or pass on the far side (2.7 m).
import * as THREE from 'three';

export const RACER_RADIUS = 1.2; // metres, for the solid hazards (log, bumper)
export const GEYSER = { period: 3, warn: 0.8, on: 0.8 }; // seconds: off, then warn, then on, repeat

/** Size of each hazard's area in metres, and the default sideways shift (alternates side by cell). */
export const HAZARDS = {
  tar: { radius: 4.6, lane: 0 },
  boostpad: { radius: 3.8, lane: 0 },
  log: { radius: 3, lane: 2 },
  bumper: { radius: 2.2, lane: 0 },
  geyser: { radius: 4, lane: 1.4 },
};

let M = null; // shared materials and geometries, made once
function shared() {
  if (M) return M;
  const keep = (o) => ((o.userData.keep = true), o);
  M = {
    // Glossy purple-brown, not black: from the high camera a black disc read as a hole in the world (play-test).
    tar: keep(new THREE.MeshStandardMaterial({ color: 0x4a2a52, emissive: 0x1c0824, roughness: 0.12, metalness: 0.2 })),
    tarRim: keep(new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.9, flatShading: true })),
    bark: keep(new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.95, flatShading: true })),
    rings: keep(new THREE.MeshStandardMaterial({ color: 0xc79a62, roughness: 0.8 })),
    rock: keep(new THREE.MeshStandardMaterial({ color: 0x2e2724, roughness: 0.9, flatShading: true })),
    stone: keep(new THREE.MeshStandardMaterial({ color: 0x8c8075, roughness: 0.7, flatShading: true })),
    glow: keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.75, 0.15) })), // above 1.0: blooms
    disc: keep(new THREE.CircleGeometry(1, 32)),
    boost: keep(makeBoostMaterial()),
  };
  return M;
}

/**
 * Build hazard `type` on a road sample `s` ({ pos, side, tangent, heading }) of cell `cell`.
 * lane: sideways shift in metres (defaults per type, alternating side by cell so tracks vary).
 */
export function createHazard(parent, type, s, cell, lane) {
  const def = HAZARDS[type];
  if (!def) return null;
  if (lane === undefined) lane = hazardLane(type, cell);
  const pos = s.pos.clone().addScaledVector(s.side, lane);
  const make = { tar, boostpad, log, bumper, geyser }[type];
  const h = make(pos, s, def, cell);
  h.type = type;
  h.cell = cell;
  h.pos = pos;
  h.position = pos; // same vector, under the name gameplay's AI list uses (courseData.js obstacles)
  h.lane = lane;
  h.radius = def.radius;
  h.phase ??= 'on'; // only the geyser changes phase
  h.object.name = `hazard_${type}_${cell}`;
  parent.add(h.object);
  return h;
}

/** Default sideways shift of a hazard type on a cell (alternates side by cell so tracks vary). */
export function hazardLane(type, cell) {
  return (HAZARDS[type]?.lane || 0) * (cell % 2 ? -1 : 1);
}

/** Horizontal distance helper. */
function flatDist(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// ---------------------------------------------------------------- the five hazards

/** Tar pit: a glossy black puddle with slow bubbles. Slows anyone whose centre is inside. */
function tar(pos, s, def) {
  const m = shared();
  const object = new THREE.Group();
  object.position.copy(pos);
  const pool = new THREE.Mesh(m.disc, m.tar);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.03;
  pool.scale.setScalar(def.radius);
  pool.receiveShadow = true;
  object.add(pool);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 0.22, 5, 36), m.tarRim); // a dry crusty edge
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.05;
  object.add(rim);
  const bubbles = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.tar);
    const a = i * 2.1;
    b.position.set(Math.cos(a) * (1 + (i % 3)), 0.03, Math.sin(a) * (1 + (i % 3)));
    object.add(b);
    bubbles.push(b);
  }
  return {
    object,
    update(dt, time) {
      bubbles.forEach((b, i) => {
        const k = (time * 0.6 + i * 0.37) % 1; // each bubble swells, then pops
        b.scale.setScalar(0.2 + k * 1.2);
        b.visible = k < 0.95;
      });
    },
    hits(p) {
      return flatDist(p, pos) < def.radius ? { type: 'slow', factor: 0.45 } : null;
    },
  };
}

/** Boost pad: a round pad with orange chevrons racing forward (custom shader). */
function boostpad(pos, s, def) {
  const m = shared();
  const object = new THREE.Group();
  object.position.copy(pos);
  object.rotation.y = s.heading; // chevrons point down the track
  const pad = new THREE.Mesh(m.disc, m.boost);
  pad.rotation.x = -Math.PI / 2; // uv.v grows in the driving direction
  pad.position.y = 0.04;
  pad.scale.setScalar(def.radius);
  object.add(pad);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 0.18, 6, 40), m.rock);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.05;
  object.add(rim);
  return {
    object,
    update() {}, // the shared shader animates from uTime (updateHazardShaders)
    hits(p) {
      return flatDist(p, pos) < def.radius ? { type: 'boost', factor: 1.45, duration: 0.9 } : null;
    },
  };
}

/** Fallen log: a thick trunk lying across one side of the path. Solid (a capsule), dinos bounce off. */
function log(pos, s, def, cell) {
  const m = shared();
  const object = new THREE.Group();
  object.position.copy(pos);
  const r = 0.8; // trunk radius
  const halfLen = def.radius - r; // the whole log reaches `radius` from its centre
  const tilt = (cell % 2 ? -1 : 1) * 0.35; // a little diagonal, so it looks fallen, not placed
  const axis = s.side.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), tilt);
  object.rotation.y = s.heading + tilt;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, halfLen * 2, 9), m.bark);
  trunk.rotation.z = Math.PI / 2; // lie along local X (across the road)
  trunk.position.y = r;
  trunk.castShadow = trunk.receiveShadow = true;
  object.add(trunk);
  for (const end of [-1, 1]) {
    const face = new THREE.Mesh(m.disc, m.rings); // cut ends show light wood
    face.scale.setScalar(r * (end > 0 ? 1.1 : 1) - 0.05);
    face.rotation.y = (end * Math.PI) / 2;
    face.position.set(end * (halfLen + 0.01), r, 0);
    object.add(face);
  }
  const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 1.4, 5), m.bark); // a broken branch
  stub.position.set(-halfLen * 0.3, r * 1.9, 0);
  stub.rotation.z = 0.5;
  stub.castShadow = true;
  object.add(stub);

  const a = pos.clone().addScaledVector(axis, -halfLen);
  const ab = axis.clone().multiplyScalar(halfLen * 2);
  const closest = new THREE.Vector3();
  return {
    object,
    update() {},
    hits(p) {
      // Closest point on the log's centre segment, then a circle test (a capsule).
      const t = THREE.MathUtils.clamp(((p.x - a.x) * ab.x + (p.z - a.z) * ab.z) / ab.lengthSq(), 0, 1);
      closest.copy(a).addScaledVector(ab, t);
      const d = flatDist(p, closest);
      const min = r + RACER_RADIUS;
      if (d >= min) return null;
      const normal = new THREE.Vector3(p.x - closest.x, 0, p.z - closest.z);
      if (normal.lengthSq() < 1e-6) normal.copy(s.tangent).negate(); // dead centre: push back
      normal.normalize();
      return { type: 'wall', normal, push: normal.clone().multiplyScalar(min - d) };
    },
  };
}

/** Bumper: a springy stone post with a glowing band. Launches dinos away and squashes when hit. */
function bumper(pos, s, def) {
  const m = shared();
  const object = new THREE.Group();
  object.position.copy(pos);
  const body = new THREE.Group(); // squashes on hit
  object.add(body);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(def.radius * 0.85, def.radius, 1.6, 12), m.stone);
  post.position.y = 0.8;
  post.castShadow = post.receiveShadow = true;
  body.add(post);
  const band = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.92, 0.16, 6, 28), m.glow);
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.1;
  body.add(band);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(def.radius * 0.85, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.stone);
  cap.scale.y = 0.4;
  cap.position.y = 1.6;
  cap.castShadow = true;
  body.add(cap);

  let squash = 0; // 1 right after a hit, back to 0 in 0.35 s
  return {
    object,
    update(dt) {
      squash = Math.max(0, squash - dt / 0.35);
      const wobble = Math.sin(squash * Math.PI * 3) * squash; // springy
      body.scale.set(1 + wobble * 0.25, 1 - wobble * 0.4, 1 + wobble * 0.25);
    },
    hits(p) {
      const d = flatDist(p, pos);
      const min = def.radius + RACER_RADIUS;
      if (d >= min) return null;
      squash = 1;
      const normal = new THREE.Vector3(p.x - pos.x, 0, p.z - pos.z);
      if (normal.lengthSq() < 1e-6) normal.copy(s.tangent).negate();
      normal.normalize();
      return { type: 'knock', dir: normal, strength: 14, normal, push: normal.clone().multiplyScalar(min - d) };
    },
  };
}

/**
 * Lava geyser: a rock vent. Cycle (GEYSER, 3 s): off, then a glowing bubble swells (warn, 0.8 s),
 * then a lava column erupts (on, 0.8 s) and knocks out anyone inside. Vents on different cells are out of step.
 */
function geyser(pos, s, def, cell) {
  const m = shared();
  const object = new THREE.Group();
  object.position.copy(pos);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 0.55, 0.45, 6, 18), m.rock);
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.15;
  rim.castShadow = rim.receiveShadow = true;
  object.add(rim);
  const pool = new THREE.Mesh(m.disc, new THREE.MeshBasicMaterial({ color: 0x5a1a05 })); // own colour: pulses
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.05;
  pool.scale.setScalar(def.radius * 0.55);
  object.add(pool);
  const ring = new THREE.Mesh(new THREE.RingGeometry(def.radius - 0.25, def.radius, 40), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0 }));
  ring.rotation.x = -Math.PI / 2; // shows the danger area during the warning
  ring.position.y = 0.06;
  object.add(ring);
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.8, 0.15), transparent: true, opacity: 0.8 }));
  object.add(bubble);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 1, 14, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.55, 0.1), transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  object.add(column);

  const offset = (cell * 0.77) % GEYSER.period;
  const h = {
    object,
    phase: 'off',
    /** Seconds until the next eruption starts (0 while erupting). Handy for AI and for the HUD. */
    nextIn: 0,
    update(dt, time) {
      const t = (time + offset) % GEYSER.period;
      const warnAt = GEYSER.period - GEYSER.on - GEYSER.warn;
      const onAt = GEYSER.period - GEYSER.on;
      h.phase = t >= onAt ? 'on' : t >= warnAt ? 'warn' : 'off';
      h.nextIn = h.phase === 'on' ? 0 : onAt - t;
      const w = h.phase === 'warn' ? (t - warnAt) / GEYSER.warn : 0;
      bubble.visible = h.phase === 'warn';
      bubble.scale.set(0.5 + w * 2.2, 0.3 + w * 1.6, 0.5 + w * 2.2);
      ring.material.opacity = h.phase === 'off' ? 0 : h.phase === 'warn' ? 0.25 + 0.5 * w : 0.9;
      const heat = h.phase === 'on' ? 1 : w; // dark red, heating to orange (never yellow: a player colour)
      pool.material.color.setRGB(0.35 + heat * 1.85, 0.1 + heat * 0.6, 0.02); // above 1.0 when hot: blooms
      column.visible = h.phase === 'on';
      if (column.visible) {
        const k = Math.sin(((t - onAt) / GEYSER.on) * Math.PI); // shoot up, then fall
        const height = 1 + k * 11;
        column.scale.set(def.radius * (0.6 + 0.4 * k), height, def.radius * (0.6 + 0.4 * k));
        column.position.y = height / 2;
      }
    },
    hits(p) {
      return h.phase === 'on' && flatDist(p, pos) < def.radius ? { type: 'launch' } : null;
    },
  };
  return h;
}

/** Call once per frame (course.update does it): animates every boost pad. */
export function updateHazardShaders(time) {
  if (M) M.boost.uniforms.uTime.value = time;
}

function makeBoostMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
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
        // Chevrons: lines of constant (v + |u - 0.5|) make arrows whose tip points forward (+v); they scroll forward
        // with time. (Was v - |u|: the tips pointed back up the track, play-test Fri 18.)
        float c = fract((vUv.y + abs(vUv.x - 0.5) * 0.9) * 3.0 - uTime * 2.2);
        float arrow = smoothstep(0.0, 0.06, c) * (1.0 - smoothstep(0.3, 0.36, c));
        vec3 base = vec3(0.16, 0.07, 0.03);                // dark scorched stone
        vec3 hot = vec3(1.0, 0.55, 0.12);                  // orange glow
        vec3 col = mix(base, hot * 1.6, arrow);
        col += hot * 0.25 * (1.0 - smoothstep(0.0, 0.5, length(vUv - 0.5))); // warm centre
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
