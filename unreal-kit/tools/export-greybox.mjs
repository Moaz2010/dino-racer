// Dino Racer -> Unreal: exports the web game's grey-box 3D content as .glb files into unreal-kit/assets/.
//
//   node unreal-kit/tools/export-greybox.mjs
//
// What it writes (all prefixed gb_ so they never clash with the real art from Youssef and Adham):
//   gb_axis_check.glb        an arrow pointing FORWARD, 1 m wide and 4 m long: import it first to check scale and axes
//   gb_piece_straight.glb    one 12 m grid cell of stone path (top 10.56 m wide, rock sides down to the lava)
//   gb_piece_corner.glb      one cell turning LEFT (rounded quarter circle, the same arc as src/world/course.js)
//   gb_piece_finish.glb      a straight cell with a checkered top
//   gb_hazard_tar / boostpad / log / bones / bumper / stomper / geyser .glb
//                            Adham's obstacles from src/world/obstacles.js (built by the same factory code) plus a
//                            simple fallen log and bumper post for the two hazards that only have stand-ins
//   gb_item_box, gb_weapon_egg, gb_weapon_meteor .glb      the items from src/gameplay/items.js
//   gb_dino_trex / raptor / triceratops / stegosaurus / pteranodon .glb   the placeholder boxes (src/dinos/dino.js,
//                            src/gameplay/match.js makeDino)
//   gb_fx_ring.glb           the player colour ring drawn under each dino
//   gb_ui_cursor.glb         the hazard placement cursor (ring + pin) from src/gameplay/build.js
//
// Conventions (the repo's asset rules): 1 unit = 1 m, Y up, forward = -Z, origin at the feet / on the road surface.
// Unreal's glTF importer converts metres to centimetres and Y-up to Z-up by itself; scripts/import_assets.py
// checks the result with gb_axis_check.
//
// Each file is ONE mesh node (parts merged, one material slot per original material), so Unreal makes one
// Static Mesh per file whatever its "combine meshes" setting is.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createObstacle } from '../../src/world/obstacles.js';
import { CELL } from '../../src/world/pieces.js';
import { ON_TRACK } from '../../src/world/course.js';

// GLTFExporter writes .glb through the browser FileReader; Node has Blob but no FileReader.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onloadend?.();
    });
  }
};

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../assets');
mkdirSync(outDir, { recursive: true });

const HALF = ON_TRACK; // 5.28 m: the path is drawn exactly as wide as the on-track zone
const LAVA_Y = -0.9;

// ---------------------------------------------------------------- helpers
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

/**
 * Merge every visible mesh under `root` into ONE mesh (one geometry group per material), in root space.
 * Non-standard materials (the boost pad's ShaderMaterial) are swapped for a plain standard material.
 */
function mergeObject(root, name) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const byMat = new Map();
  root.traverseVisible((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.clone();
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    // A multi-material mesh (geometry groups) is split into one piece per material.
    const pieces = Array.isArray(o.material)
      ? g.groups.map((gr) => [o.material[gr.materialIndex], slice(g, gr.start, gr.count)])
      : [[o.material, g]];
    for (let [mat, part] of pieces) {
      if (!(mat.isMeshStandardMaterial || mat.isMeshBasicMaterial)) {
        mat = mat.userData.swap || (mat.userData.swap = std(0x2ad4e0, { emissive: 0x0f6f78, roughness: 0.4 }));
      }
      part.clearGroups();
      if (!byMat.has(mat)) byMat.set(mat, []);
      byMat.get(mat).push(part);
    }
  });
  const mats = [...byMat.keys()];
  const parts = mats.map((m) => mergeGeometries(byMat.get(m), false));
  const geo = mergeGeometries(parts, true);
  const mesh = new THREE.Mesh(geo, mats.length === 1 ? mats[0] : mats);
  mesh.name = name;
  return mesh;
}

/** Vertices start..start+count of a non-indexed geometry as a new geometry. */
function slice(g, start, count) {
  const out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) {
    out.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  }
  return out;
}

async function save(name, root) {
  const mesh = mergeObject(root, name);
  const scene = new THREE.Scene();
  scene.add(mesh);
  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(scene, { binary: true, onlyVisible: true });
  const file = resolve(outDir, `${name}.glb`);
  writeFileSync(file, Buffer.from(glb));
  const box = new THREE.Box3().setFromObject(mesh);
  const size = box.getSize(new THREE.Vector3());
  console.log(`${name}.glb`.padEnd(28), `${(glb.byteLength / 1024).toFixed(1)} KB`.padStart(9),
    ` size ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} m (x, y up, z)`);
}

/** Path band along centre points (like course.js buildPath): top at y = 0, rock sides flaring down past the lava. */
function pathBand(points, mat) {
  const pos = [];
  const idx = [];
  const side = new THREE.Vector3();
  points.forEach((p, i) => {
    const next = points[Math.min(i + 1, points.length - 1)];
    const prev = points[Math.max(i - 1, 0)];
    side.set(-(next.z - prev.z), 0, next.x - prev.x).normalize(); // right of the driving direction
    const l = p.clone().addScaledVector(side, -HALF);
    const r = p.clone().addScaledVector(side, HALF);
    const lb = p.clone().addScaledVector(side, -HALF - 0.8).setY(LAVA_Y - 0.6);
    const rb = p.clone().addScaledVector(side, HALF + 0.8).setY(LAVA_Y - 0.6);
    const base = pos.length / 3;
    pos.push(l.x, 0, l.z, r.x, 0, r.z, lb.x, lb.y, lb.z, rb.x, rb.y, rb.z);
    if (i > 0) {
      const q = base - 4;
      idx.push(q, q + 1, base, q + 1, base + 1, base); // top, facing up (same winding as course.js buildPath)
      idx.push(q + 2, q, base + 2, q, base, base + 2); // left side
      idx.push(q + 1, q + 3, base + 1, q + 3, base + 3, base + 1); // right side
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  return m;
}

const stone = std(0x8f8376, { roughness: 0.95 });
const h = CELL / 2;

// ---------------------------------------------------------------- the files
const jobs = [];

// Axis check: arrow along -Z (forward), 1 m wide shaft. Its bounds centre is clearly in front of the origin.
jobs.push(['gb_axis_check', () => {
  const g = new THREE.Group();
  const mat = std(0xff3030);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 3), mat);
  shaft.position.set(0, 0.1, -1.5);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1, 4), mat);
  tip.rotation.x = -Math.PI / 2; // cone tip points -Z
  tip.position.set(0, 0.1, -3.5);
  const up = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1, 0.2), std(0x30ff30)); // a green post = up
  up.position.set(0, 0.5, 0);
  g.add(shaft, tip, up);
  return g;
}]);

// Track pieces: origin at the cell centre, driving direction -Z (enters at +Z edge).
jobs.push(['gb_piece_straight', () => {
  const pts = [];
  for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(0, 0, h - (k / 8) * CELL));
  return new THREE.Group().add(pathBand(pts, stone));
}]);

jobs.push(['gb_piece_corner', () => {
  // Enters at (0, 0, +h) heading -Z, turns left, leaves at (-h, 0, 0) heading -X. Arc centre = corner (-h, +h).
  const pts = [];
  const k = new THREE.Vector3(-h, 0, h);
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2); // 0 -> 90 degrees
    pts.push(new THREE.Vector3(k.x + Math.cos(a) * h, 0, k.z - Math.sin(a) * h));
  }
  return new THREE.Group().add(pathBand(pts, stone));
}]);

jobs.push(['gb_piece_finish', () => {
  const pts = [];
  for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(0, 0, h - (k / 8) * CELL));
  const g = new THREE.Group().add(pathBand(pts, stone));
  const white = std(0xf4f1ea, { roughness: 0.7 });
  const black = std(0x151515, { roughness: 0.7 });
  const n = 8;
  const sx = (HALF * 2 - 0.6) / n;
  const sz = (CELL - 0.4) / n;
  const tile = new THREE.BoxGeometry(sx, 0.04, sz);
  for (let x = 0; x < n; x++) for (let z = 0; z < n; z++) {
    const t = new THREE.Mesh(tile, (x + z) % 2 ? black : white);
    t.position.set(-HALF + 0.3 + sx * (x + 0.5), 0.02, -h + 0.2 + sz * (z + 0.5));
    g.add(t);
  }
  return g;
}]);

// Adham's obstacles, built by his own factory (centre lane, facing -Z).
const frame = { pos: new THREE.Vector3(), heading: 0, side: new THREE.Vector3(1, 0, 0) };
function obstacle(type, time = 0) {
  const parent = new THREE.Group();
  const o = createObstacle(parent, frame, { type, lane: 0, period: 3, offset: 0 }, HALF);
  o.update(0.016, time);
  return parent;
}
jobs.push(['gb_hazard_tar', () => obstacle('tar', 0.4)]);
jobs.push(['gb_hazard_boostpad', () => obstacle('boostpad')]);
jobs.push(['gb_hazard_bones', () => obstacle('bones')]);
jobs.push(['gb_hazard_stomper', () => obstacle('stomper', 0)]); // foot up high (waiting)
jobs.push(['gb_hazard_geyser', () => obstacle('geyser', 0)]); // vent only (the steam column is a Niagara effect in UE)

// Fallen log (the real hazard; the web game still uses the bone pile): three trunks along the road, 3.8 x 6 m.
jobs.push(['gb_hazard_log', () => {
  const g = new THREE.Group();
  const wood = std(0x7a4f2a, { flatShading: true });
  const end = std(0xc9a46a, { flatShading: true });
  const trunk = new THREE.CylinderGeometry(0.62, 0.62, 6, 10);
  for (const [x, y] of [[-1.2, 0.62], [0, 0.62], [1.2, 0.62], [-0.6, 1.7], [0.6, 1.7]]) {
    const t = new THREE.Mesh(trunk, [wood, end, end]);
    t.rotation.x = Math.PI / 2;
    t.position.set(x, y, 0);
    g.add(t);
  }
  return g;
}]);

// Bumper post (spec bumper: 2.2 m radius): a squat stone mushroom with a bright band.
jobs.push(['gb_hazard_bumper', () => {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 1.0, 24), std(0x3d3633));
  base.position.y = 0.5;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.4, 24), std(0xff5a1f, { emissive: 0x7a1e00 }));
  band.position.y = 1.1;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(2.0, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0x8a7a68));
  cap.position.y = 1.3;
  g.add(base, band, cap);
  return g;
}]);

// Items (src/gameplay/items.js shapes).
jobs.push(['gb_item_box', () => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), std(0xffd23f, { emissive: 0x664400 }));
  m.position.y = 0.7;
  return new THREE.Group().add(m);
}]);
jobs.push(['gb_weapon_egg', () => {
  const geo = new THREE.SphereGeometry(0.4, 16, 12);
  geo.scale(1, 1.3, 1);
  return new THREE.Group().add(new THREE.Mesh(geo, std(0xf4ecd8, { roughness: 0.5 })));
}]);
jobs.push(['gb_weapon_meteor', () => new THREE.Group().add(
  new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), std(0x8a3b12, { emissive: 0xff5a00, emissiveIntensity: 0.8, flatShading: true })),
)]);

// Dino placeholders (src/dinos/dino.js createDino; pteranodon from match.js makeDino). Head = forward (-Z).
const DINOS = { trex: 0x3fa34d, raptor: 0x3b7dd8, triceratops: 0xd88a3b, stegosaurus: 0xa64fc9 };
for (const [type, color] of Object.entries(DINOS)) {
  jobs.push([`gb_dino_${type}`, () => {
    const mat = std(color, { roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 2.6), mat);
    body.position.y = 0.8;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1), mat);
    head.position.set(0, 1.6, -1.4);
    return new THREE.Group().add(body, head);
  }]);
}
jobs.push(['gb_dino_pteranodon', () => {
  const mat = std(0xb0b0b0, { roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 2.2), mat);
  body.position.y = 1.0;
  const wings = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 1.1), mat);
  wings.position.y = 1.3;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 1.4), mat);
  head.position.set(0, 1.5, -1.5);
  return new THREE.Group().add(body, wings, head);
}]);

// Player ring (match.js createRacers) and hazard cursor (build.js), white: tint them with the seat colour in UE.
jobs.push(['gb_fx_ring', () => {
  const m = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.0, 48), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.12;
  return new THREE.Group().add(m);
}]);
jobs.push(['gb_ui_cursor', () => {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.9, 40), mat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.15;
  const pin = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 12), mat);
  pin.rotation.x = Math.PI;
  pin.position.y = 3.5;
  return new THREE.Group().add(ring, pin);
}]);

for (const [name, make] of jobs) await save(name, make());
console.log(`\n${jobs.length} files in ${outDir}`);
