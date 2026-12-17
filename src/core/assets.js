// SHARED (core). Asset loader for .glb models.
//
// loadModelInto(holder, 'dino_trex.glb'): the holder already shows a grey box. If the .glb file exists
// in public/assets/models/, the box is swapped for the model. If not, the box simply stays,
// so the game always runs even before the art is ready.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import availableModels from 'virtual:model-list'; // file names in public/assets/models/ (see vite.config.js)

const loader = new GLTFLoader();

/** True if public/assets/models/<file> exists. */
export function modelExists(file) {
  return availableModels.includes(file);
}

/**
 * Swap the placeholder inside `holder` for public/assets/models/<file> when that file exists.
 * Returns { model, mixer, actions } or null when the file is missing.
 * Asset rules: 1 unit = 1 m, Y up, faces -Z, origin at the feet.
 */
export async function loadModelInto(holder, file, { placeholder } = {}) {
  if (!modelExists(file)) return null;
  const url = `/assets/models/${file}`;
  let gltf;
  try {
    gltf = await loader.loadAsync(url);
  } catch (err) {
    console.warn(`[assets] could not load ${url}, keeping the box`, err);
    return null;
  }
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  if (placeholder) placeholder.visible = false;
  holder.add(model);

  // Animations: names follow the asset rules (idle, run, hit, attack, win).
  let mixer = null;
  const actions = {};
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  }
  return { model, mixer, actions };
}
