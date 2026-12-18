// SHARED (core). Renderer, scene, camera and the post-processing chain. Change only after telling the team.
//
// Post-processing (graded feature): the scene renders into an HDR buffer, then
//   UnrealBloomPass  everything brighter than the threshold glows (lava cracks, boost pads, rings, sparks)
//   OutputPass       vignette, a red danger glow on the screen edges (post.danger), flashes, then ACES + sRGB
// Add ?nopost to the URL to compare without it.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Grade, vignette, danger glow and flash, done inside the OutputPass (one full-screen pass less than a
// separate ShaderPass: this matters on laptop GPUs).
const GRADE_UNIFORMS = `
  uniform float uVignette, uDanger, uFlash, uTime, uSpeed;
  uniform vec3 uDangerColor, uFlashColor;
`;
const GRADE_CODE = `
  {
    vec2 d = vUv - 0.5;
    float vig = smoothstep(0.35, 0.95, length(d * vec2(1.0, 1.15)));
    gl_FragColor.rgb *= 1.0 - vig * uVignette;
    float edge = max(smoothstep(0.8, 1.0, 1.0 - vUv.y), max(smoothstep(0.9, 1.0, vUv.x), smoothstep(0.9, 1.0, 1.0 - vUv.x)) * 0.6);
    float pulse = 0.75 + 0.25 * sin(uTime * 14.0);
    gl_FragColor.rgb += uDangerColor * edge * uDanger * pulse * 1.6;
    gl_FragColor.rgb += uFlashColor * uFlash * (0.12 + 0.9 * vig); // a flash that mostly lights the edges
    // Speed lines while a player boosts: thin streaks racing out from the centre near the screen edges.
    if (uSpeed > 0.01) {
      float ang = atan(d.y, d.x);
      float lane = floor(ang * 38.0);
      float rnd = fract(sin(lane * 91.7) * 43758.5453);
      float r = length(d * vec2(1.6, 1.0));
      float run = fract(r * 1.6 - uTime * (2.2 + rnd * 2.0) + rnd * 9.0);
      float streak = smoothstep(0.32, 0.75, r) * step(0.72, rnd) * smoothstep(0.0, 0.05, run) * (1.0 - smoothstep(0.1, 0.4, run));
      gl_FragColor.rgb += vec3(1.0, 0.92, 0.8) * streak * uSpeed * 0.35;
    }
  }
`;

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); // cap for laptop fps (Iris Xe class GPUs)
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 900);

  const usePost = !new URLSearchParams(location.search).has('nopost');
  let composer = null;
  const post = { danger: 0, flash: 0, speed: 0, flashColor: new THREE.Color(1, 1, 1), bloom: null };
  if (usePost) {
    // 2x MSAA on the HDR scene buffer: the post chain would otherwise lose the canvas antialiasing.
    // (4x cost about 15 fps on an Iris Xe laptop; the adaptive quality below drops it to 0 if needed.)
    const target = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: 2 });
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.6, 0.5, 1.35);
    // Bloom at half resolution: it is a blur anyway, and it keeps laptops near 60 fps.
    const bloomSetSize = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => bloomSetSize(Math.round(w / 2), Math.round(h / 2));
    composer.addPass(bloom);
    post.bloom = bloom;
    post.composer = composer;
    const output = new OutputPass();
    const m = output.material;
    Object.assign(m.uniforms, {
      uVignette: { value: 0.34 },
      uDanger: { value: 0 }, // 0..1: red glow along the bottom and side edges (someone is about to drop out)
      uDangerColor: { value: new THREE.Color(1.0, 0.12, 0.05) },
      uFlash: { value: 0 }, // 0..1: a flash (GO!, finish, OUT!)
      uFlashColor: { value: post.flashColor },
      uTime: { value: 0 },
      uSpeed: { value: 0 }, // 0..1: speed lines (post.speed)
    });
    m.fragmentShader = m.fragmentShader
      .replace('varying vec2 vUv;', 'varying vec2 vUv;' + GRADE_UNIFORMS)
      .replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv );' + GRADE_CODE);
    m.needsUpdate = true;
    composer.addPass(output);
    post.grade = output;
  }

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer?.setSize(window.innerWidth, window.innerHeight);
  });

  // Adaptive quality: if a laptop cannot hold about 55 fps, step down one rung at a time: no MSAA, then 80%
  // resolution, then no bloom, then shadows every other frame. Checked over 2 s windows; never steps back up
  // (no flicker between levels). Measured on an Iris Xe laptop (Fri 18): MSAA, bloom, shadows and the floor
  // shader each cost 6 to 15 fps.
  const quality = { level: 0, bad: 0, last: 0, frames: 0, time: 0, start: performance.now() };
  function adapt() {
    const now = performance.now();
    if (now - quality.start < 4000) return; // skip the first seconds (shaders compile, models load)
    if (quality.last && now - quality.last < 250) {
      quality.time += now - quality.last;
      quality.frames++;
    }
    quality.last = now;
    if (quality.time < 2000) return;
    const ms = quality.time / quality.frames;
    quality.time = 0;
    quality.frames = 0;
    if (ms < 18.2 || document.hidden) {
      quality.bad = 0;
      return;
    }
    // Only after two slow windows in a row (4 s): a scene change or a shader compile is not a slow laptop.
    if (++quality.bad < 2 || quality.level >= 4) return;
    quality.bad = 0;
    quality.level++;
    if (quality.level === 1) composer.renderTarget1.samples = composer.renderTarget2.samples = 0;
    if (quality.level === 2) composer.setPixelRatio(renderer.getPixelRatio() * 0.8);
    if (quality.level === 3) post.bloom.enabled = false;
    if (quality.level === 4) {
      post.halfRateShadows = true;
      renderer.shadowMap.autoUpdate = false;
    }
    console.info(`[renderer] ${ms.toFixed(1)} ms per frame: quality level ${quality.level}`);
  }
  post.quality = quality;

  /** Render one frame (through the post chain when it is on). */
  function render(time = 0) {
    if (post.halfRateShadows) renderer.shadowMap.needsUpdate = (post.frame = (post.frame || 0) + 1) % 2 === 0;
    if (composer) {
      adapt();
      const u = post.grade.material.uniforms;
      u.uDanger.value = post.danger;
      u.uFlash.value = post.flash;
      u.uTime.value = time;
      u.uSpeed.value = post.speed;
      composer.render();
    } else renderer.render(scene, camera);
  }

  return { renderer, scene, camera, render, post };
}
