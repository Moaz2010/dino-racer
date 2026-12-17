// OWNER: A (dinos and animation). Development helper, only active with `npm run dev`.
//
// In the browser console (F12):
//   __dinos.report()   one row per dino: model loaded?, clips found and missing, size, state now
//   __dinos.assets()   which of A's 7 model files exist in public/assets/models/
//   __dinos.tuning     lean / pitch / run-speed numbers (change them live)
// The production build skips registerDino (import.meta.env.DEV is false there).
import * as THREE from 'three';
import { modelExists } from '../core/assets.js';

const dinos = [];
const A_FILES = [
  'dino_raptor.glb', 'dino_triceratops.glb', 'dino_pteranodon.glb', 'dino_trex.glb', 'dino_stegosaurus.glb',
  'weapon_egg.glb', 'weapon_meteor.glb', 'item_box.glb',
];

/** Rest-pose size of a loaded model in metres, from its meshes (model space, not world). */
function modelSize(model) {
  const box = new THREE.Box3();
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    box.union(o.geometry.boundingBox.clone().applyMatrix4(m));
  });
  return box;
}

function report() {
  const rows = dinos.map((d) => {
    const a = d.animator;
    const row = { type: d.type, file: d.file, loaded: !!d.model };
    if (d.model) {
      const box = modelSize(d.model);
      const s = box.getSize(new THREE.Vector3());
      let tris = 0;
      d.model.traverse((o) => {
        if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
      });
      Object.assign(row, {
        clips: a ? Object.keys(a.actions).join(' ') : '',
        missing: a ? a.missing.join(' ') || 'none' : '?',
        size: `${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)}`,
        minY: +box.min.y.toFixed(3),
        headZ: +((d.model.getObjectByName('head')?.getWorldPosition(new THREE.Vector3()).sub(d.root.position)
          .applyAxisAngle(new THREE.Vector3(0, 1, 0), -d.root.rotation.y).z) ?? NaN).toFixed(2),
        tris,
        state: a?.current,
        wanted: a?.wanted,
      });
    }
    return row;
  });
  console.table(rows);
  return rows;
}

function assets() {
  const rows = A_FILES.map((file) => ({ file, exists: modelExists(file) }));
  console.table(rows);
  return rows;
}

/** Called by createDino() in development only. `tuning` is dinoTuning from dino.js. */
export function registerDino(dino, tuning) {
  dinos.push(dino);
  if (typeof window !== 'undefined') window.__dinos ??= { list: dinos, report, assets, tuning };
}
