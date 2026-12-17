// OWNER: B (world and graphics). Builds the race course from the pieces the players picked.
//
//   const course = createCourse(scene, ['straight', 'lava', 'jump']);   // start + picks + finish
//   course.rebuild([...oldPicks, ...newPicks]);                        // next round: the course grows
//
// The course is a point-to-point road (start line to finish line), not a loop: `course.closed` is false.
// It keeps the same fields gameplay already uses from the grey-box track (samples, width, nearest) and adds:
//   checkpoints  one gate at the end of every picked piece; the last one is the finish line
//   spawns       4 grid slots { pos, heading } (heading 0 = facing -Z, same as racer.heading)
//   itemBoxes    suggested item box spots (rows of 3 at the start of each picked piece)
//   hazardsAt(position)  list of obstacle effects for a racer there (see obstacles.js for the effect types)
//   heightAt(index)      { y, gap }: road height at a sample (ramps) and whether there is no road (jump gap)
//   lava.contains(pos)   true over any lava strip (same API as the old single lava strip)
//   markCheckpoint(i)    light up gate i (call when the player passes it)
import * as THREE from 'three';
import { getPiece, START_PIECE, FINISH_PIECE } from './pieces.js';
import { createObstacle, updateSharedObstacles } from './obstacles.js';

export const COURSE_WIDTH = 14; // metres
const STEP = 1.5; // metres between centre-line samples
const HALF = COURSE_WIDTH / 2;
const UP = new THREE.Vector3(0, 1, 0);

/** Colours per theme: road tint, ground, roadside posts. */
export const THEMES = {
  jungle: { road: 0x9a8f80, ground: 0x4f8a3c, post: 0xd9c9a3 },
  volcano: { road: 0x5a4d4a, ground: 0x3a302d, post: 0xff7a1a },
  canyon: { road: 0xc28a5c, ground: 0xb5703f, post: 0xf2e2c4 },
};

export function createCourse(scene, pickedIds = []) {
  const course = {
    group: new THREE.Group(),
    closed: false,
    width: COURSE_WIDTH,
    samples: [],
    pieces: [],
    checkpoints: [],
    spawns: [],
    itemBoxes: [],
    obstacles: [],
    length: 0,
    finishIndex: 0,
    gates: [],
    lava: { strips: [], contains: (p) => course.lava.strips.some((l) => l.contains(p)) },

    rebuild(ids) {
      clear(course);
      build(course, ids);
    },

    /** Nearest sample index. The course is open, so indices never wrap around. */
    nearest(position, hint = -1) {
      const n = course.samples.length;
      const from = hint < 0 ? 0 : Math.max(0, hint - 20);
      const to = hint < 0 ? n - 1 : Math.min(n - 1, hint + 20);
      let best = from;
      let bestD = Infinity;
      for (let i = from; i <= to; i++) {
        const s = course.samples[i].pos;
        const dx = s.x - position.x;
        const dz = s.z - position.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return { index: best, distance: Math.sqrt(bestD) };
    },

    heightAt(index) {
      const s = course.samples[THREE.MathUtils.clamp(index, 0, course.samples.length - 1)];
      return { y: s.pos.y, gap: s.gap };
    },

    /** Effects from every obstacle touching a racer at `position` (usually 0 or 1). */
    hazardsAt(position, out = []) {
      out.length = 0;
      for (const o of course.obstacles) {
        // Cheap distance check first; obstacles are at most about 10 m wide.
        if (o.position.distanceToSquared(position) > 15 * 15) continue;
        const e = o.hits(position);
        if (e) out.push(e);
      }
      return out;
    },

    markCheckpoint(i, on = true) {
      const g = course.gates[i];
      if (g) g.userData.banner.material.emissiveIntensity = on ? 1.2 : 0;
    },

    update(dt, time) {
      updateSharedObstacles(time);
      for (const o of course.obstacles) o.update(dt, time);
    },

    dispose() {
      clear(course);
      scene.remove(course.group);
    },
  };
  course.group.name = 'course';
  scene.add(course.group);
  build(course, pickedIds);
  return course;
}

// ---------------------------------------------------------------- building

function build(course, pickedIds) {
  const list = [START_PIECE, ...pickedIds.map(getPiece).filter(Boolean), FINISH_PIECE];
  walkCentreLine(course, list);
  const group = course.group;
  group.add(buildRoad(course.samples, course.pieces));
  group.add(buildGround(course.samples, course.pieces));
  group.add(buildPosts(course.samples, course.pieces));
  group.add(buildDecor(course.samples, course.pieces));
  buildChasms(course);
  placeObstacles(course);
  placeGates(course);
  placeSpawnsAndItems(course);
}

/** Turn the piece list into centre-line samples. Fills course.samples and course.pieces. */
function walkCentreLine(course, list) {
  const samples = (course.samples = []);
  course.pieces = [];
  const pos = new THREE.Vector3(0, 0, 0);
  let heading = 0; // radians; 0 = driving towards -Z, + = turned left
  let alternate = 1; // used to choose a turn direction when the road points straight ahead
  let gap = false;

  const push = () => {
    const tangent = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const side = new THREE.Vector3().crossVectors(tangent, UP).normalize(); // right
    samples.push({ pos: pos.clone(), tangent, side, heading, gap, piece: course.pieces.length - 1 });
  };

  list.forEach((piece, k) => {
    course.pieces.push({ id: piece.id, name: piece.name, theme: piece.theme, startIndex: Math.max(0, samples.length - 1), endIndex: 0, def: piece });
    if (k === 0) push();
    // Choose the direction of this piece's turns: always back towards the main direction (-Z),
    // so the road keeps moving forward and never crosses itself.
    let mirror;
    if (heading > 0.01) mirror = -1;
    else if (heading < -0.01) mirror = 1;
    else mirror = alternate = -alternate;

    for (const seg of piece.segments) {
      if (seg.turn) {
        const angle = THREE.MathUtils.degToRad(seg.turn) * mirror;
        const arc = Math.abs(angle) * seg.radius;
        const n = Math.max(1, Math.ceil(arc / STEP));
        for (let i = 0; i < n; i++) {
          heading += angle / n / 2; // midpoint rule keeps the arc accurate
          pos.x += -Math.sin(heading) * (arc / n);
          pos.z += -Math.cos(heading) * (arc / n);
          heading += angle / n / 2;
          gap = false;
          push();
        }
      } else {
        const n = Math.max(1, Math.ceil(seg.straight / STEP));
        const rise = seg.rise || 0;
        for (let i = 0; i < n; i++) {
          pos.x += -Math.sin(heading) * (seg.straight / n);
          pos.z += -Math.cos(heading) * (seg.straight / n);
          pos.y = seg.gap ? 0 : Math.max(0, pos.y + rise / n);
          gap = !!seg.gap;
          push();
          if (seg.gap) pos.y = 0; // land back on flat ground after a gap
        }
      }
    }
    course.pieces[k].endIndex = samples.length - 1;
  });

  course.length = 0;
  for (let i = 1; i < samples.length; i++) course.length += samples[i].pos.distanceTo(samples[i - 1].pos);
}

// ---------------------------------------------------------------- road and ground

let roadTexture = null;
/** A small canvas texture: asphalt speckles, white edge lines, dashed centre line. Made once. */
function getRoadTexture() {
  if (roadTexture) return roadTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#bdbdbd';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    const v = 150 + Math.random() * 90;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  g.fillStyle = '#ffffff';
  g.fillRect(8, 0, 8, 256); // edge lines
  g.fillRect(240, 0, 8, 256);
  g.fillRect(124, 0, 8, 120); // centre dash
  roadTexture = new THREE.CanvasTexture(c);
  roadTexture.wrapS = roadTexture.wrapT = THREE.RepeatWrapping;
  roadTexture.colorSpace = THREE.SRGBColorSpace;
  roadTexture.anisotropy = 4;
  roadTexture.userData.keep = true;
  return roadTexture;
}

/** One mesh for the whole road: top surface plus side skirts (so ramps look solid). Gaps are left open. */
function buildRoad(samples, pieces) {
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const color = new THREE.Color();
  let dist = 0;
  const quad = (a, b, c, d) => indices.push(a, b, c, b, d, c);
  const vert = (p, u, v) => {
    positions.push(p.x, p.y, p.z);
    uvs.push(u, v);
    colors.push(color.r, color.g, color.b);
    return positions.length / 3 - 1;
  };

  let prev = null; // vertex ids of the previous sample: [left top, right top, left bottom, right bottom]
  const l = new THREE.Vector3();
  const r = new THREE.Vector3();
  samples.forEach((s, i) => {
    if (i > 0) dist += s.pos.distanceTo(samples[i - 1].pos);
    color.set(THEMES[pieces[s.piece].theme].road);
    const y = s.pos.y + 0.02;
    l.copy(s.pos).addScaledVector(s.side, -HALF).setY(y);
    r.copy(s.pos).addScaledVector(s.side, HALF).setY(y);
    const v = dist / COURSE_WIDTH;
    const ids = [vert(l, 0, v), vert(r, 1, v), vert(l.clone().setY(-0.3), 0, v), vert(r.clone().setY(-0.3), 1, v)];
    const open = s.gap || (i > 0 && samples[i - 1].gap);
    if (prev && !open) {
      quad(prev[0], prev[1], ids[0], ids[1]); // top, faces up
      quad(prev[2], prev[0], ids[2], ids[0]); // left skirt
      quad(prev[1], prev[3], ids[1], ids[3]); // right skirt
    }
    // End caps where the road stops at a jump gap.
    if (prev && s.gap && !samples[i - 1].gap) quad(prev[0], prev[1], prev[2], prev[3]);
    if (prev && !s.gap && samples[i - 1].gap) quad(ids[1], ids[0], ids[3], ids[2]);
    prev = ids;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: getRoadTexture(), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const road = new THREE.Mesh(geo, mat);
  road.receiveShadow = true;
  road.castShadow = true;
  road.name = 'road';
  return road;
}

/**
 * Ground under the whole course, coloured per zone (jungle green, volcano ash, canyon sand).
 * A coarse grid; each vertex takes the colour of the nearest road piece.
 */
function buildGround(samples, pieces) {
  const box = new THREE.Box3();
  samples.forEach((s) => box.expandByPoint(s.pos));
  box.expandByScalar(160);
  const sizeX = box.max.x - box.min.x;
  const sizeZ = box.max.z - box.min.z;
  const cell = 10;
  const nx = Math.ceil(sizeX / cell);
  const nz = Math.ceil(sizeZ / cell);
  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, nx, nz);
  geo.rotateX(-Math.PI / 2);
  geo.translate((box.min.x + box.max.x) / 2, 0, (box.min.z + box.max.z) / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let best = 0;
    let bestD = Infinity;
    for (let k = 0; k < samples.length; k += 6) {
      const d = samples[k].pos.distanceToSquared(v);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    c.set(THEMES[pieces[samples[best].piece].theme].ground);
    // A little noise so the ground is not one flat colour.
    const n = 0.9 + 0.2 * Math.sin(v.x * 0.13) * Math.cos(v.z * 0.11);
    colors.set([c.r * n, c.g * n, c.b * n], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  ground.name = 'ground';
  return ground;
}

/** Edge posts: one InstancedMesh (one draw call), coloured per theme. None along a jump gap. */
function buildPosts(samples, pieces) {
  const every = 3;
  const spots = [];
  for (let i = 0; i < samples.length; i += every) {
    const s = samples[i];
    if (s.gap) continue;
    for (const sign of [-1, 1]) spots.push({ p: s.pos.clone().addScaledVector(s.side, sign * (HALF + 0.8)), theme: pieces[s.piece].theme });
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 1, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.7 }), spots.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  spots.forEach((s, i) => {
    m.makeTranslation(s.p.x, s.p.y + 0.5, s.p.z);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.set(THEMES[s.theme].post));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'posts';
  return mesh;
}

/** Roadside decoration per zone: jungle trees, volcano rocks, canyon pillars. Instanced, seeded random. */
function buildDecor(samples, pieces) {
  const group = new THREE.Group();
  group.name = 'decor';
  let seed = 1234;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const kinds = {
    trunk: { geo: new THREE.CylinderGeometry(0.35, 0.5, 4, 6), mat: new THREE.MeshStandardMaterial({ color: 0x6b4a2b, flatShading: true }), list: [] },
    leaves: { geo: new THREE.ConeGeometry(2.6, 6, 7), mat: new THREE.MeshStandardMaterial({ color: 0x2f7a35, flatShading: true }), list: [] },
    rock: { geo: new THREE.DodecahedronGeometry(1.6, 0), mat: new THREE.MeshStandardMaterial({ color: 0x2b2523, flatShading: true }), list: [] },
    pillar: { geo: new THREE.CylinderGeometry(2.2, 3, 1, 6), mat: new THREE.MeshStandardMaterial({ color: 0xa85a32, flatShading: true }), list: [] },
  };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const add = (kind, x, y, z, s, sy = s, rotY = 0) => {
    q.setFromEuler(e.set(0, rotY, 0));
    kinds[kind].list.push(m.compose(p.set(x, y, z), q, sc.set(s, sy, s)).clone());
  };

  for (let i = 0; i < samples.length; i += 4) {
    const s = samples[i];
    const theme = pieces[s.piece].theme;
    for (const sign of [-1, 1]) {
      if (rand() < 0.45) continue;
      const out = HALF + 5 + rand() * 30;
      const at = s.pos.clone().addScaledVector(s.side, sign * out).addScaledVector(s.tangent, (rand() - 0.5) * 4);
      at.y = 0;
      if (nearRoad(samples, at, HALF + 4)) continue;
      const size = 0.7 + rand() * 0.8;
      if (theme === 'jungle') {
        add('trunk', at.x, 2 * size, at.z, size);
        add('leaves', at.x, 4 * size + 3 * size, at.z, size, size, rand() * 6);
      } else if (theme === 'volcano') {
        add('rock', at.x, 0.8 * size, at.z, size * 1.2, size * 0.9, rand() * 6);
      } else {
        const h = 6 + rand() * 16;
        add('pillar', at.x, h / 2, at.z, size, h, rand() * 6);
      }
    }
  }
  for (const k of Object.values(kinds)) {
    if (!k.list.length) continue;
    const inst = new THREE.InstancedMesh(k.geo, k.mat, k.list.length);
    k.list.forEach((mm, i) => inst.setMatrixAt(i, mm));
    inst.castShadow = true;
    inst.receiveShadow = true;
    group.add(inst);
  }
  return group;
}

/** True if point p is closer than `dist` to the road centre line (checks every 3rd sample). */
function nearRoad(samples, p, dist) {
  const d2 = dist * dist;
  for (let k = 0; k < samples.length; k += 3) {
    const s = samples[k].pos;
    const dx = s.x - p.x;
    const dz = s.z - p.z;
    if (dx * dx + dz * dz < d2) return true;
  }
  return false;
}

/** A dark crack in the ground under every jump gap, with rock walls on both sides. */
function buildChasms(course) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x1a0f0a, roughness: 1 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: 1, flatShading: true });
  const s = course.samples;
  for (let i = 1; i < s.length; i++) {
    if (!s[i].gap || s[i - 1].gap) continue;
    let j = i;
    while (j < s.length && s[j].gap) j++;
    const a = s[i - 1].pos;
    const b = s[Math.min(j, s.length - 1)].pos;
    const mid = a.clone().add(b).multiplyScalar(0.5).setY(0.01);
    const len = a.distanceTo(b) - 1;
    const crack = new THREE.Mesh(new THREE.PlaneGeometry(COURSE_WIDTH + 60, len), mat);
    crack.rotation.x = -Math.PI / 2;
    crack.rotation.z = s[i].heading;
    crack.position.copy(mid);
    course.group.add(crack);
    for (const sign of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(COURSE_WIDTH + 60, 3, 1.2), wallMat);
      wall.position.copy(mid).addScaledVector(s[i].tangent, sign * (len / 2 + 0.6)).setY(-1.2);
      wall.rotation.y = s[i].heading;
      wall.receiveShadow = true;
      course.group.add(wall);
    }
  }
}

// ---------------------------------------------------------------- obstacles, gates, grid

function placeObstacles(course) {
  course.obstacles = [];
  course.lava.strips = [];
  for (const piece of course.pieces) {
    for (const opts of piece.def.obstacles || []) {
      const idx = Math.round(piece.startIndex + opts.at * (piece.endIndex - piece.startIndex));
      const s = course.samples[idx];
      const o = createObstacle(course.group, { pos: s.pos, heading: s.heading, side: s.side }, opts, HALF);
      if (!o) continue;
      course.obstacles.push(o);
      if (o.lava) course.lava.strips.push(o.lava);
    }
  }
}

let checkerTexture = null;
function getCheckerTexture() {
  if (checkerTexture) return checkerTexture;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const g = c.getContext('2d');
  for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) {
    g.fillStyle = (x + y) % 2 ? '#111' : '#fff';
    g.fillRect(x * 8, y * 8, 8, 8);
  }
  checkerTexture = new THREE.CanvasTexture(c);
  checkerTexture.colorSpace = THREE.SRGBColorSpace;
  checkerTexture.magFilter = THREE.NearestFilter;
  checkerTexture.userData.keep = true;
  return checkerTexture;
}

/**
 * A checkpoint gate at the end of every picked piece; the finish is the last one.
 * Also a start line (no gate) on the start piece.
 */
function placeGates(course) {
  course.checkpoints = [];
  course.gates = [];
  const picked = course.pieces.slice(1, -1);
  const ends = picked.length ? picked.map((p) => p.endIndex) : [course.pieces[0].endIndex];
  ends.forEach((index, i) => {
    const s = course.samples[index];
    const isFinish = i === ends.length - 1;
    course.checkpoints.push({ index, pos: s.pos, tangent: s.tangent, side: s.side, piece: i + 1, isFinish });
    const gate = makeGate(s, isFinish, i + 1);
    course.gates.push(gate);
    course.group.add(gate);
  });
  course.finishIndex = ends[ends.length - 1];

  // White start line across the road on the start piece.
  const startIdx = Math.round(18 / STEP);
  const s = course.samples[startIdx];
  course.startIndex = startIdx;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(COURSE_WIDTH, 1.5), new THREE.MeshStandardMaterial({ map: getCheckerTexture() }));
  line.rotation.x = -Math.PI / 2;
  line.rotation.z = s.heading;
  line.position.copy(s.pos).setY(0.05);
  course.group.add(line);
}

function makeGate(s, isFinish, number) {
  const gate = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: isFinish ? 0x222222 : 0x6b4a2b, roughness: 0.8, flatShading: true });
  const half = HALF + 1.2;
  for (const sign of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 7, 6), postMat);
    post.position.set(sign * half, 3.5, 0);
    post.castShadow = true;
    gate.add(post);
  }
  const bannerMat = isFinish
    ? new THREE.MeshStandardMaterial({ map: getCheckerTexture(), emissive: 0xffffff, emissiveMap: getCheckerTexture(), emissiveIntensity: 0 })
    : new THREE.MeshStandardMaterial({ map: numberTexture(number), emissive: 0xffc23a, emissiveIntensity: 0 });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.6, 1.6, 0.3), bannerMat);
  banner.position.y = 7;
  banner.castShadow = true;
  gate.add(banner);
  gate.userData.banner = banner;
  gate.position.copy(s.pos);
  gate.rotation.y = s.heading; // local X lines up with the road's side
  gate.name = isFinish ? 'finish_gate' : `checkpoint_${String(number).padStart(2, '0')}`;
  return gate;
}

/** Orange banner with the checkpoint number, drawn on a canvas. */
function numberTexture(n) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#e8892b';
  g.fillRect(0, 0, 256, 32);
  g.fillStyle = '#2a1a0a';
  g.font = 'bold 24px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`CHECKPOINT ${n}`, 128, 17);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function placeSpawnsAndItems(course) {
  // Grid: two rows of two, behind the start line, facing down the road.
  course.spawns = [];
  for (const [ahead, lane] of [[12, -3], [12, 3], [6, -3], [6, 3]]) {
    const s = course.samples[Math.round(ahead / STEP)];
    course.spawns.push({ pos: s.pos.clone().addScaledVector(s.side, lane), heading: s.heading, index: Math.round(ahead / STEP) });
  }
  // Item boxes: a row of 3 a few metres into each picked piece.
  course.itemBoxes = [];
  for (const piece of course.pieces.slice(1, -1)) {
    const s = course.samples[Math.min(piece.endIndex, piece.startIndex + 4)];
    for (const lane of [-4, 0, 4]) course.itemBoxes.push(s.pos.clone().addScaledVector(s.side, lane).setY(s.pos.y + 1.2));
  }
}

function clear(course) {
  const keep = (x) => x?.userData?.keep;
  course.group.traverse((o) => {
    if (o.geometry && !keep(o.geometry)) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      if (keep(m)) continue;
      if (m.map && !keep(m.map)) m.map.dispose();
      m.dispose();
    }
  });
  course.group.clear();
}
