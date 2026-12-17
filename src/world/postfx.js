// OWNER: B (world and graphics). Post-processing: bloom, so the lava, geysers and boost pads glow.
//
// How it works: the scene is drawn into an off-screen image in HDR (colours may go above 1.0). The bloom pass
// takes only the pixels brighter than `threshold`, blurs them at several sizes and adds the blur back on top.
// OutputPass then applies tone mapping (ACES, set in core/renderer.js) and sRGB, like a normal render.
// Our lava shader and the hazard glows output colours above 1.0 on purpose, so only they bloom.
//
// Use it without touching core/loop.js: give the loop `post.asRenderer` instead of the renderer.
//   const post = createPostFX(renderer, scene, camera);
//   const loop = createLoop({ renderer: post.asRenderer, scene, camera, stats });
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export function createPostFX(renderer, scene, camera, { strength = 0.75, radius = 0.45, threshold = 1.15, scale = 0.5 } = {}) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // Bloom at half resolution: it is a blur anyway, and this keeps it cheap on laptops.
  const size = () => new THREE.Vector2(window.innerWidth * scale, window.innerHeight * scale);
  const bloom = new UnrealBloomPass(size(), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  window.addEventListener('resize', () => {
    composer.setSize(window.innerWidth, window.innerHeight);
    bloom.resolution.copy(size());
  });

  const post = {
    composer,
    bloom,
    enabled: true,
    render() {
      if (post.enabled) composer.render();
      else renderer.render(scene, camera);
    },
    /** Stands in for the renderer in core/loop.js: same two calls, but render() goes through the bloom. */
    asRenderer: {
      setAnimationLoop: (fn) => renderer.setAnimationLoop(fn),
      render: () => post.render(),
    },
    /** Adds bloom sliders to a lil-gui folder. */
    addGui(folder) {
      folder.add(post, 'enabled').name('bloom');
      folder.add(bloom, 'strength', 0, 2).name('bloom strength');
      folder.add(bloom, 'radius', 0, 1).name('bloom radius');
      folder.add(bloom, 'threshold', 0, 3).name('bloom threshold');
    },
  };
  return post;
}
