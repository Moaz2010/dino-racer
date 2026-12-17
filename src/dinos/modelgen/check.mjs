// OWNER: A (dinos and animation). Checks A's 8 model files against the asset rules.
//
//   node src/dinos/modelgen/check.mjs
//
// Works for ANY file with these names (generated or exported from Blender). For each file it loads
// the .glb with three's GLTFLoader (the same loader the game uses) and checks:
//   dinos: the 9 clips by exact name, a skinned mesh, size 2.2 to 3.2 m long and 1.3 to 2.3 m tall
//          (the Pteranodon's rest pose has its wings spread, so only its length is limited),
//          a body material plus at most one "accent" material (it takes the player colour),
//          feet on the ground (lowest point within 5 cm of y = 0), head toward -Z, under 8k triangles
//   props: no skinning or clips needed, origin at the centre, size close to what items.js expects
//   all:   under 2 MB, one material per mesh
// Exit code 1 if anything fails, so it can be used as a test.
import { readFileSync, statSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const DIR = resolve(import.meta.dirname, '../../../public/assets/models');
const CLIPS = ['idle', 'run', 'shove', 'attack', 'hit', 'stunned', 'sink', 'knockout', 'win'];
// The 4 race species, plus the optional Stegosaurus that src/gameplay/species.js still offers.
const DINOS = ['dino_raptor', 'dino_triceratops', 'dino_pteranodon', 'dino_trex', 'dino_stegosaurus'];
// Expected prop sizes in metres [x, y, z] (from src/gameplay/items.js placeholders) and tolerance.
const PROPS = {
  weapon_egg: { size: [0.8, 1.04, 0.8], tol: 0.15 },
  weapon_meteor: { size: [1.4, 1.4, 1.4], tol: 0.3 },
  item_box: { size: [1.4, 1.4, 1.4], tol: 0.1 },
};

const loader = new GLTFLoader();
const parse = (buffer) =>
  new Promise((ok, fail) => loader.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), '', ok, fail));

function bounds(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  let triangles = 0;
  let skinned = false;
  let materialsOk = true;
  const materials = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    if (o.isSkinnedMesh) skinned = true;
    if (Array.isArray(o.material)) materialsOk = false;
    else materials.add(o.material.name);
  });
  return { box, triangles, skinned, materialsOk, materials: [...materials] };
}

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
}

for (const name of [...DINOS, ...Object.keys(PROPS)]) {
  const file = resolve(DIR, `${name}.glb`);
  console.log(`${name}.glb`);
  if (!existsSync(file)) {
    check('file exists', false, 'missing (the game keeps the grey box)');
    continue;
  }
  const bytes = statSync(file).size;
  check('under 2 MB', bytes < 2 * 1024 * 1024, `${(bytes / 1024).toFixed(0)} KB`);
  let gltf;
  try {
    gltf = await parse(readFileSync(file));
  } catch (err) {
    check('loads with GLTFLoader', false, String(err?.message || err));
    continue;
  }
  check('loads with GLTFLoader', true);
  const { box, triangles, skinned, materialsOk, materials } = bounds(gltf.scene);
  const size = box.getSize(new THREE.Vector3());
  const sizeText = `${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} m`;
  check('one material per mesh', materialsOk);

  if (DINOS.includes(name)) {
    const names = gltf.animations.map((c) => c.name);
    const missing = CLIPS.filter((c) => !names.includes(c));
    check('9 clips with exact names', !missing.length, missing.length ? `missing ${missing.join(', ')} (has: ${names.join(', ')})` : names.join(', '));
    for (const clip of gltf.animations) {
      if (CLIPS.includes(clip.name)) check(`clip ${clip.name}`, clip.duration > 0 && clip.tracks.length > 0, `${clip.duration.toFixed(2)} s, ${clip.tracks.length} tracks`);
    }
    const extra = names.filter((c) => !CLIPS.includes(c));
    if (extra.length) console.log(`  info extra clips (optional): ${extra.join(', ')}`);
    check('skinned mesh (skeleton)', skinned);
    const others = materials.filter((m) => m !== 'accent');
    check('1 PBR material + at most 1 "accent"', others.length === 1 && materials.length <= 2, materials.join(', '));
    check('length 2.2 to 3.2 m (Z)', size.z >= 2.2 && size.z <= 3.2, sizeText);
    if (name !== 'dino_pteranodon') check('height 1.3 to 2.3 m (Y)', size.y >= 1.3 && size.y <= 2.3);
    else check('wingspan under 6 m (X)', size.x <= 6, sizeText);
    check('origin at the feet', Math.abs(box.min.y) < 0.05, `lowest point y = ${box.min.y.toFixed(3)}`);
    const head = gltf.scene.getObjectByName('head');
    const headZ = head ? head.getWorldPosition(new THREE.Vector3()).z : box.min.z; // no head bone: front of the box
    check('faces -Z (head in front)', head ? headZ < 0 : true, head ? `head bone z = ${headZ.toFixed(2)}` : 'no "head" bone, check by eye');
    check('3k-8k triangle budget (max)', triangles <= 8000, `${triangles} triangles`);
  } else {
    const { size: want, tol } = PROPS[name];
    const centre = box.getCenter(new THREE.Vector3());
    check('size', want.every((w, i) => Math.abs(size.getComponent(i) - w) <= tol), `${sizeText} (want about ${want.join(' x ')})`);
    check('origin at the centre', centre.length() < 0.12, `centre offset ${centre.length().toFixed(3)} m`);
    check('static (no clips needed)', true, `${gltf.animations.length} clips, ${triangles} triangles`);
  }
}

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
