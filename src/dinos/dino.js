// OWNER: A (dinos and animation). A racer's visual: a grey box now, a real .glb later.
//
// To add your dino: export public/assets/models/dino_trex.glb (1 m = 1 unit, Y up, faces -Z,
// origin at the feet, clips named idle / run / hit / attack / win). Nothing else to change:
// createDino('trex', ...) finds the file and swaps the box for it.
import * as THREE from 'three';
import { loadModelInto } from '../core/assets.js';

export const DINO_TYPES = {
  trex: { color: 0x3fa34d, file: 'dino_trex.glb' },
  raptor: { color: 0x3b7dd8, file: 'dino_raptor.glb' },
  triceratops: { color: 0xd88a3b, file: 'dino_triceratops.glb' },
  stegosaurus: { color: 0xa64fc9, file: 'dino_stegosaurus.glb' },
};

/**
 * Returns { root, setAnimation(name), update(dt) }.
 * root is the object gameplay moves and rotates; the dino faces -Z inside it.
 */
export function createDino(type) {
  const def = DINO_TYPES[type];
  const root = new THREE.Group();
  root.name = `dino_${type}`;

  // Placeholder: body box + a head box at the front (-Z) so you can see which way it faces.
  const placeholder = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 2.6), mat);
  body.position.y = 0.8;
  const head = new THREE.Mesh(new THREE.BoxGeometry(1, 0.8, 1), mat);
  head.position.set(0, 1.6, -1.4);
  for (const m of [body, head]) {
    m.castShadow = true;
    m.receiveShadow = true;
    placeholder.add(m);
  }
  root.add(placeholder);

  let anim = null;
  let current = null;
  loadModelInto(root, def.file, { placeholder }).then((result) => {
    anim = result;
    if (anim?.mixer) setAnimation(current || 'idle');
  });

  function setAnimation(name) {
    current = name;
    if (!anim?.mixer) return;
    const next = anim.actions[name];
    if (!next || next.isRunning()) return;
    for (const a of Object.values(anim.actions)) a.fadeOut(0.2);
    next.reset().fadeIn(0.2).play();
  }

  return {
    root,
    setAnimation,
    update(dt) {
      anim?.mixer?.update(dt);
    },
  };
}
