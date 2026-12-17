// OWNER: A (dinos and animation). Writes our 7 models into public/assets/models/.
//
//   node src/dinos/modelgen/build.mjs            build all
//   node src/dinos/modelgen/build.mjs trex egg   build only names containing "trex" or "egg"
//
// Uses only three.js (already a dependency): the shapes come from species.js and props.js, the clips
// from clips.js, and three's own GLTFExporter writes the binary .glb. Run check.mjs afterwards.
// These are generated, original models. To use hand-made Blender models instead, just export
// files with the same names over these (same rules: metres, Y up, faces -Z, origin at the feet).
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { SPECIES, PTERA_WING_TIP } from './species.js';
import { makeClips } from './clips.js';
import { PROPS } from './props.js';

// Node has Blob but no FileReader; GLTFExporter only needs readAsArrayBuffer.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

const OUT = resolve(import.meta.dirname, '../../../public/assets/models');

// Uniform scale per species, chosen so every dino is about 2.6 to 3.0 m long and 1.6 to 2.1 m tall
// (the grey box was 1.6 x 2 x 2.6 m). check.mjs verifies the final sizes.
const SCALE = { raptor: 0.98, triceratops: 0.82, pteranodon: 1.1, trex: 0.8, stegosaurus: 0.86 };

async function exportGlb(name, scene, animations = []) {
  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(scene, { binary: true, animations, onlyVisible: true });
  mkdirSync(OUT, { recursive: true });
  const file = resolve(OUT, `${name}.glb`);
  writeFileSync(file, Buffer.from(glb));
  return glb.byteLength;
}

function size(object) {
  object.updateMatrixWorld(true);
  const b = new THREE.Box3();
  object.traverse((o) => {
    if (o.isMesh) {
      o.geometry.computeBoundingBox();
      b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
    }
  });
  const s = b.getSize(new THREE.Vector3());
  return `${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)} m, y ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)}`;
}

const filters = process.argv.slice(2);
const wanted = (name) => !filters.length || filters.some((f) => name.includes(f));

for (const [type, make] of Object.entries(SPECIES)) {
  const name = `dino_${type}`;
  if (!wanted(name)) continue;
  const def = make();
  const { group, triangles } = def.rig.build({ scale: SCALE[type], accentColor: def.accent });
  const clips = makeClips(def.rig, def, { wingTip: PTERA_WING_TIP });
  const bytes = await exportGlb(name, group, clips);
  console.log(`${name}.glb  ${(bytes / 1024).toFixed(0)} KB  ${triangles} tris  ${def.rig.bones.length} bones  ` +
    `clips: ${clips.map((c) => c.name).join(', ')}  size: ${size(group)}`);
}

for (const [name, make] of Object.entries(PROPS)) {
  if (!wanted(name)) continue;
  const { group, triangles } = make();
  const bytes = await exportGlb(name, group);
  console.log(`${name}.glb  ${(bytes / 1024).toFixed(0)} KB  ${triangles} tris  size: ${size(group)}`);
}
