// OWNER: B (world and graphics). Added in the finishing pass (Fri 18, Claude for Moaz).
// Scenery around the course, one set per theme (themes.js): basalt spires and cinder cones (volcano), trees,
// ferns and lily pads (jungle), sandstone hoodoos and cacti (canyon), dead trees and glowing mushrooms (swamp).
//
// Everything is built from primitives (our own low-poly art, nothing downloaded) and drawn with InstancedMesh:
// one draw call per prop part, however many props there are. Spots come from a hash of the world grid, so a prop
// never jumps when the course grows; tall props keep at least one cell away from the road (they must never hide a
// dino from the high race camera), small ones may sit right next to it.
import * as THREE from 'three';

const STEP = 7; // metres between candidate spots
const MARGIN = 80; // how far past the course props reach
const keep = (o) => ((o.userData.keep = true), o);

// ---- shared materials (flat-shaded, lit by the scene's lights)
const mats = {};
function mat(key, opts) {
  if (!mats[key]) mats[key] = keep(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.85, ...opts }));
  return mats[key];
}
function glowMat(key, color) {
  if (!mats[key]) mats[key] = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(...color) })); // > 1: blooms
  return mats[key];
}

const geos = {};
function geo(key, make) {
  if (!geos[key]) geos[key] = keep(make());
  return geos[key];
}

const M4 = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const V = new THREE.Vector3();
const S = new THREE.Vector3();
/** One part of a prop: a geometry and material placed inside the prop's own space. */
function part(g, m, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = {}, shadow = true) {
  const matrix = new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
  return { g, m, matrix, shadow };
}

/** Prop kinds per theme: { parts, tall, weight, scale: [min, max], y } (y = base height, the floor is at -0.9). */
function kinds(theme) {
  const FLOOR = -0.9;
  if (theme === 'jungle') {
    const bark = mat('jbark', { color: 0x5a3a24 });
    const leaf = mat('jleaf', { color: 0x2f7a32 });
    const leaf2 = mat('jleaf2', { color: 0x4f9a2a });
    const pad = mat('jpad', { color: 0x3f8a3a, roughness: 0.4 });
    const rock = mat('jrock', { color: 0x5c6a58 });
    return [
      { tall: true, weight: 3, scale: [0.8, 1.25], y: FLOOR, parts: [
        part(geo('trunk', () => new THREE.CylinderGeometry(0.35, 0.55, 7, 6)), bark, { y: 3.5 }),
        part(geo('crown', () => new THREE.IcosahedronGeometry(3.1, 0)), leaf, { y: 8, sy: 0.7 }),
        part(geo('crown2', () => new THREE.IcosahedronGeometry(2.1, 0)), leaf2, { x: 1.2, y: 9.4, z: -0.6, sy: 0.75 }),
      ] },
      { tall: true, weight: 2, scale: [0.85, 1.2], y: FLOOR, parts: [
        part(geo('palm', () => new THREE.CylinderGeometry(0.25, 0.4, 8, 6)), bark, { y: 4, rz: 0.12 }),
        ...[0, 1, 2, 3, 4].map((k) => part(geo('frond', () => new THREE.ConeGeometry(0.9, 4.6, 4)), leaf2, { x: 0.95 + Math.cos(k * 1.26) * 1.6, y: 8, z: Math.sin(k * 1.26) * 1.6, rz: Math.cos(k * 1.26) * 1.25, rx: -Math.sin(k * 1.26) * 1.25, ry: k * 1.26, sz: 0.25 })),
      ] },
      { tall: false, weight: 3, scale: [0.7, 1.3], y: FLOOR, parts: [
        part(geo('bush', () => new THREE.IcosahedronGeometry(1.3, 0)), leaf2, { y: 0.8, sy: 0.75 }),
        part(geo('bush2', () => new THREE.IcosahedronGeometry(0.9, 0)), leaf, { x: 1, y: 0.6, z: 0.5, sy: 0.8 }),
      ] },
      { tall: false, weight: 4, scale: [0.6, 1.4], y: FLOOR + 0.04, parts: [
        part(geo('pad', () => new THREE.CylinderGeometry(1.1, 1.1, 0.08, 10, 1, false, 0.4, Math.PI * 1.8)), pad, {}, false),
      ] },
      { tall: false, weight: 1, scale: [0.6, 1.4], y: FLOOR, parts: [part(geo('rock', () => new THREE.DodecahedronGeometry(1.3, 0)), rock, { y: 0.4, sy: 0.7 })] },
    ];
  }
  if (theme === 'canyon') {
    const red = mat('cred', { color: 0xb0532e });
    const orange = mat('corange', { color: 0xd4834a });
    const pale = mat('cpale', { color: 0xe8b98a });
    const cactus = mat('ccactus', { color: 0x557a3c });
    return [
      { tall: true, weight: 3, scale: [0.6, 1.05], y: FLOOR, parts: [
        part(geo('hoodoo1', () => new THREE.CylinderGeometry(3, 3.8, 4.5, 7)), red, { y: 2.25 }),
        part(geo('hoodoo2', () => new THREE.CylinderGeometry(2.4, 2.9, 3.5, 7)), orange, { y: 6.2, ry: 0.4 }),
        part(geo('hoodoo3', () => new THREE.CylinderGeometry(3.2, 2.5, 1.2, 7)), pale, { y: 8.5, ry: 0.2 }),
      ] },
      { tall: true, weight: 2, scale: [0.8, 1.2], y: FLOOR, parts: [
        part(geo('cactus', () => new THREE.CylinderGeometry(0.45, 0.55, 5, 7)), cactus, { y: 2.5 }),
        part(geo('arm', () => new THREE.CylinderGeometry(0.3, 0.35, 2.2, 6)), cactus, { x: 0.9, y: 3.2, rz: -0.25 }),
        part(geo('arm', () => new THREE.CylinderGeometry(0.3, 0.35, 2.2, 6)), cactus, { x: -0.85, y: 2.4, rz: 0.3 }),
      ] },
      { tall: false, weight: 3, scale: [0.5, 1.5], y: FLOOR, parts: [part(geo('rock', () => new THREE.DodecahedronGeometry(1.3, 0)), pale, { y: 0.3, sy: 0.6 })] },
      { tall: false, weight: 2, scale: [0.5, 1.2], y: FLOOR, parts: [part(geo('slab', () => new THREE.BoxGeometry(2.4, 0.8, 1.6)), red, { y: 0.2, ry: 0.5, rz: 0.15 })] },
    ];
  }
  if (theme === 'swamp') {
    const dead = mat('sdead', { color: 0x3d3430 });
    const stem = mat('sstem', { color: 0xd8d0c0 });
    const cap = mat('scap', { color: 0x5a2a6a, emissive: 0x7a2aa0, emissiveIntensity: 0.9, roughness: 0.5 }); // violet glowing caps
    const reed = mat('sreed', { color: 0x5a6a2a });
    return [
      { tall: true, weight: 3, scale: [0.8, 1.3], y: FLOOR, parts: [
        part(geo('deadtrunk', () => new THREE.CylinderGeometry(0.25, 0.6, 8, 5)), dead, { y: 4, rz: 0.08 }),
        part(geo('branch', () => new THREE.CylinderGeometry(0.1, 0.22, 3.2, 4)), dead, { x: 1.1, y: 6, rz: -0.9 }),
        part(geo('branch', () => new THREE.CylinderGeometry(0.1, 0.22, 3.2, 4)), dead, { x: -1, y: 5, rz: 1.0, ry: 0.6 }),
        part(geo('branch', () => new THREE.CylinderGeometry(0.1, 0.22, 3.2, 4)), dead, { z: 1, y: 7, rx: 0.9 }),
      ] },
      { tall: false, weight: 3, scale: [0.6, 1.5], y: FLOOR, parts: [
        part(geo('mstem', () => new THREE.CylinderGeometry(0.15, 0.22, 1.1, 6)), stem, { y: 0.55 }),
        part(geo('mcap', () => new THREE.SphereGeometry(0.7, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), cap, { y: 1.05, sy: 0.6 }, false),
        part(geo('mstem', () => new THREE.CylinderGeometry(0.15, 0.22, 1.1, 6)), stem, { x: 0.9, y: 0.35, sy: 0.6 }),
        part(geo('mcap', () => new THREE.SphereGeometry(0.7, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), cap, { x: 0.9, y: 0.7, sx: 0.6, sy: 0.4, sz: 0.6 }, false),
      ] },
      { tall: false, weight: 4, scale: [0.7, 1.3], y: FLOOR, parts: [0, 1, 2, 3, 4].map((k) => part(geo('reed', () => new THREE.ConeGeometry(0.12, 2.6, 4)), reed, { x: Math.cos(k * 2.4) * 0.6, y: 1.2, z: Math.sin(k * 2.4) * 0.6, rz: Math.cos(k) * 0.2 })) },
      { tall: false, weight: 1, scale: [0.7, 1.2], y: FLOOR, parts: [part(geo('stump', () => new THREE.CylinderGeometry(0.7, 0.9, 1.2, 7)), dead, { y: 0.4 })] },
    ];
  }
  // volcano
  const basalt = mat('vbasalt', { color: 0x2a201c });
  const ash = mat('vash', { color: 0x3c302a });
  const fire = glowMat('vfire', [3, 1.1, 0.25]);
  return [
    { tall: true, weight: 3, scale: [0.7, 1.3], y: FLOOR, parts: [
      part(geo('spire', () => new THREE.ConeGeometry(1.6, 9, 5)), basalt, { y: 4.5 }),
      part(geo('spire2', () => new THREE.ConeGeometry(1, 5, 5)), ash, { x: 1.4, y: 2.5, z: 0.6, rz: -0.2 }),
    ] },
    { tall: true, weight: 1, scale: [0.8, 1.2], y: FLOOR, parts: [
      part(geo('cone', () => new THREE.CylinderGeometry(2.2, 6.5, 4, 8)), ash, { y: 2 }),
      part(geo('crater', () => new THREE.CircleGeometry(1.9, 8)), fire, { y: 4.02, rx: -Math.PI / 2 }, false),
    ] },
    { tall: false, weight: 4, scale: [0.5, 1.4], y: FLOOR, parts: [part(geo('rock', () => new THREE.DodecahedronGeometry(1.3, 0)), basalt, { y: 0.3, sy: 0.65 })] },
  ];
}

/** A stable pseudo-random number for a grid spot and a channel (same course spot = same prop every rebuild). */
function hash(ix, iz, k) {
  const s = Math.sin(ix * 127.1 + iz * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Build the props for `theme` around the course. distanceToCentre(pos) = metres to the road's centre line
 * (Infinity when no road cell is near). Returns a Group (add it to the course group; rebuilt with the course).
 */
export function buildProps(theme, samples, distanceToCentre, half) {
  const group = new THREE.Group();
  group.name = `props_${theme}`;
  const list = kinds(theme);
  const total = list.reduce((a, k) => a + k.weight, 0);
  const box = new THREE.Box3();
  for (const s of samples) box.expandByPoint(s.pos);
  box.expandByScalar(MARGIN);
  const spots = list.map(() => []);
  const p = new THREE.Vector3();
  for (let ix = Math.floor(box.min.x / STEP); ix <= box.max.x / STEP; ix++) {
    for (let iz = Math.floor(box.min.z / STEP); iz <= box.max.z / STEP; iz++) {
      if (hash(ix, iz, 0) > 0.34) continue; // density
      p.set((ix + hash(ix, iz, 1) * 0.8) * STEP, 0, (iz + hash(ix, iz, 2) * 0.8) * STEP);
      let roll = hash(ix, iz, 3) * total;
      let k = 0;
      while (roll > list[k].weight && k < list.length - 1) roll -= list[k++].weight;
      const kind = list[k];
      const d = distanceToCentre(p);
      if (kind.tall ? d < half + 14 : d < half + 1.6) continue; // tall props stay well clear of the road
      const sc = kind.scale[0] + hash(ix, iz, 4) * (kind.scale[1] - kind.scale[0]);
      spots[k].push({ x: p.x, z: p.z, y: kind.y, rot: hash(ix, iz, 5) * Math.PI * 2, sc });
    }
  }
  const inst = new THREE.Matrix4();
  list.forEach((kind, k) => {
    const n = spots[k].length;
    if (!n) return;
    for (const pt of kind.parts) {
      const mesh = new THREE.InstancedMesh(pt.g, pt.m, n);
      spots[k].forEach((s, i) => {
        inst.compose(V.set(s.x, s.y, s.z), Q.setFromEuler(E.set(0, s.rot, 0)), S.setScalar(s.sc));
        mesh.setMatrixAt(i, M4.multiplyMatrices(inst, pt.matrix));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = false; // scenery: no shadow pass (it cost fps on laptop GPUs); it still receives shadows
      mesh.receiveShadow = pt.shadow;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  });
  return group;
}
