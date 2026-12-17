// OWNER: A (dinos and animation). Weapon and item-box models: static meshes, no bones, no clips.
//
// Sizes and pivots come from how gameplay uses them (src/gameplay/items.js):
//   weapon_egg.glb    about 0.8 m wide, 1.04 m tall, origin at the CENTRE (it follows a physics
//                     sphere of radius 0.4 and copies its rotation)
//   weapon_meteor.glb about 1.4 m across, origin at the centre (spun 3.2 m above the racer)
//   item_box.glb      1.4 m cube, origin at the centre (placed at y = 1.2, spun and bobbed by gameplay)
// Each model is one mesh with one material; colours are vertex colours.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seeded } from './rig.js';

/** Give every face of a non-indexed geometry a colour chosen by `pick(faceIndex, faceCentre)`. */
function paintFaces(g, pick) {
  const n = g.attributes.position.count;
  const pos = g.attributes.position;
  const colors = new Float32Array(n * 3);
  const c = new THREE.Color();
  const centre = new THREE.Vector3();
  for (let f = 0; f < n / 3; f++) {
    centre.set(0, 0, 0);
    for (let k = 0; k < 3; k++) centre.add(new THREE.Vector3().fromBufferAttribute(pos, f * 3 + k));
    centre.divideScalar(3);
    c.setHex(pick(f, centre));
    for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (f * 3 + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function meshOf(name, geometry, materialOptions) {
  geometry.deleteAttribute('uv');
  geometry.normalizeNormals(); // glTF wants unit-length normals
  const material = new THREE.MeshStandardMaterial({ name: `${name}_mat`, vertexColors: true, ...materialOptions });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `${name}_mesh`;
  const group = new THREE.Group();
  group.name = name;
  group.add(mesh);
  return { group, triangles: geometry.attributes.position.count / 3 };
}

// ---------------------------------------------------------------- Egg Bomb: cream egg with brown speckles
export function egg() {
  const rand = seeded(7);
  // Egg outline (radius, height): wider at the bottom, pointier at the top. Height 1.04 m, width 0.8 m.
  const profile = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI; // 0 = bottom, PI = top
    const y = -Math.cos(a) * 0.52;
    const r = Math.sin(a) * 0.4 * (1 - 0.18 * (y / 0.52)); // narrower toward the top
    profile.push(new THREE.Vector2(Math.max(r, 0.0001), y));
  }
  const smooth = new THREE.LatheGeometry(profile, 18); // indexed: smooth normals
  const g = smooth.toNonIndexed(); // per-face colours, normals stay smooth
  paintFaces(g, () => (rand() < 0.16 ? 0x8a6a48 : rand() < 0.5 ? 0xf4ecd8 : 0xeadfc4));
  return meshOf('weapon_egg', g, { roughness: 0.55, metalness: 0 });
}

// ---------------------------------------------------------------- Speed Meteor: lumpy rock with glowing cracks
export function meteor() {
  const rand = seeded(11);
  const g = new THREE.IcosahedronGeometry(0.62, 1); // already non-indexed
  // Push each corner in or out; corners shared by several faces must move the same way.
  const offsets = new Map();
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!offsets.has(key)) offsets.set(key, 0.82 + rand() * 0.36);
    v.multiplyScalar(offsets.get(key));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingBox();
  const centre = g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-centre.x, -centre.y, -centre.z); // bumps moved the middle: put the origin back at the centre
  g.computeVertexNormals(); // flat: one normal per face
  paintFaces(g, () => {
    const r = rand();
    return r < 0.12 ? 0xffb020 : r < 0.3 ? 0xff5a10 : r < 0.65 ? 0x4a3328 : 0x2e211b;
  });
  return meshOf('weapon_meteor', g, { roughness: 0.9, metalness: 0, emissive: 0xff4a00, emissiveIntensity: 0.35, flatShading: true });
}

// ---------------------------------------------------------------- Item box: amber crate with a footprint on each side
export function itemBox() {
  const parts = [];
  const body = new RoundedBoxGeometry(1.4, 1.4, 1.4, 2, 0.14); // already non-indexed
  parts.push(paintFaces(body, () => 0xf4b63a));

  // Our own icon: a three-toed dinosaur footprint, raised slightly off every face.
  const print = new THREE.Shape();
  print.absellipse(0, -0.12, 0.17, 0.15, 0, Math.PI * 2);
  const toe = (x, y, rot) => {
    const s = new THREE.Shape();
    s.absellipse(0, 0, 0.06, 0.15, 0, Math.PI * 2, false, 0);
    const g = new THREE.ShapeGeometry(s, 6);
    g.rotateZ(rot);
    g.translate(x, y, 0);
    return g;
  };
  const icon = mergeGeometries([
    new THREE.ShapeGeometry(print, 8),
    toe(-0.17, 0.14, 0.45),
    toe(0, 0.2, 0),
    toe(0.17, 0.14, -0.45),
  ]);
  const faces = [
    [0, 0, 0], [0, Math.PI / 2, 0], [0, Math.PI, 0], [0, -Math.PI / 2, 0], [-Math.PI / 2, 0, 0], [Math.PI / 2, 0, 0],
  ];
  for (const rot of faces) {
    const g = icon.clone();
    g.translate(0, 0, 0.705); // just outside the front face, then turned onto each side
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    const ni = g.toNonIndexed();
    ni.deleteAttribute('uv');
    ni.computeVertexNormals();
    parts.push(paintFaces(ni, () => 0x7a3d12));
  }
  for (const p of parts) p.deleteAttribute('uv');
  const merged = mergeGeometries(parts.map((p) => {
    // keep only the attributes every part has
    for (const k of Object.keys(p.attributes)) if (!['position', 'normal', 'color'].includes(k)) p.deleteAttribute(k);
    return p;
  }));
  return meshOf('item_box', merged, { roughness: 0.45, metalness: 0, emissive: 0x5a3500, emissiveIntensity: 0.4 });
}

export const PROPS = { weapon_egg: egg, weapon_meteor: meteor, item_box: itemBox };
