// OWNER: A (dinos and animation). Model viewer for the dinos, the weapons and the item box.
// Open http://localhost:5173/src/dinos/preview.html while `npm run dev` runs.
// It uses the same createDino() as the game, so what you see here is what the race shows.
// URL options for screenshots: ?clip=run&t=0.3 (play `clip`, then stop the clock at t seconds),
// &focus=raptor (frame one dino), &view=side (camera from its left side instead of front-left),
// &view=top (the race camera: 66 m up, fov 55, to check silhouettes), &players=1 (colours, rings, names),
// &weapon=egg (with clip=attack: playAttack), &ghost=1, &glide=1.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import GUI from 'lil-gui';
import { createDino, DINO_TYPES, dinoTuning } from './dino.js';
import { ANIMATIONS, ATTACK_VARIANTS } from './animator.js';
import { loadModelInto } from '../core/assets.js';

const params = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; // same look as the game (src/core/renderer.js)
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc9e8);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
camera.position.set(-9, 4.5, -9);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1, 0);
controls.update();

scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a5a3a, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(-6, 10, -4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x7a9a5a }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(40, 40, 0x335533, 0x557755); // 1 m squares: check the sizes
grid.position.y = 0.002;
scene.add(grid);

// The dinos in a row, all facing -Z (toward the camera's left side). With players=1 each gets a player
// colour and name, as gameplay would pass them (src/gameplay/species.js SLOT_COLORS).
const SLOT_COLORS = ['#e8413c', '#3c8ee8', '#f2c230', '#3cc46a', '#e8e8e8'];
const withPlayers = params.get('players') === '1';
const types = Object.keys(DINO_TYPES);
const gap = params.get('view') === 'top' ? 6 : 3.4;
const dinos = types.map((type, i) => {
  const d = withPlayers ? createDino(type, { color: SLOT_COLORS[i], name: `P${i + 1}` }) : createDino(type);
  d.root.position.set((i - (types.length - 1) / 2) * gap, 0, 0);
  scene.add(d.root);
  return d;
});

// Weapons and the item box, loaded exactly the way src/gameplay/items.js loads them.
for (const [file, x, y] of [['weapon_egg.glb', -2.5, 0.52], ['weapon_meteor.glb', 0, 0.7], ['item_box.glb', 2.5, 1.2]]) {
  const holder = new THREE.Group();
  holder.position.set(x, y, 4);
  scene.add(holder);
  loadModelInto(holder, file);
}

// Optional close-up on one dino.
const focus = dinos.find((d) => d.type === params.get('focus'));
if (focus) {
  const at = focus.root.position;
  controls.target.set(at.x, 1, at.z);
  const side = params.get('view') === 'side';
  for (const o of scene.children) if (o.isGroup && o !== focus.root) o.visible = false; // hide the others
  camera.position.set(at.x - (side ? 5.5 : 3.8), 2, at.z + (side ? 0 : -3.8));
  controls.update();
}

// The race camera, straight down from 66 m like src/gameplay/camera.js (leaderCameraTuning), to check
// that the silhouettes and colours read at play size.
if (params.get('view') === 'top') {
  camera.fov = 55;
  camera.updateProjectionMatrix();
  camera.position.set(0, 66, 14);
  controls.target.set(0, 0, 0);
  controls.update();
  ground.scale.setScalar(3);
}

const state = {
  clip: params.get('clip') || 'idle',
  weapon: params.get('weapon') || 'egg',
  ghost: params.get('ghost') === '1',
  glide: params.get('glide') === '1',
  paused: false,
};
const setAll = () =>
  dinos.forEach((d) => (state.clip === 'attack' && params.has('weapon') ? d.playAttack(state.weapon) : d.setAnimation(state.clip)));
const gui = new GUI({ title: 'Dinos (A)' });
gui.add(state, 'clip', ANIMATIONS).name('animation').onChange(setAll);
gui.add({ replay: () => { dinos.forEach((d) => d.setAnimation('idle')); setTimeout(setAll, 300); } }, 'replay')
  .name('replay one-shot');
gui.add(state, 'weapon', ATTACK_VARIANTS).name('weapon');
gui.add({ fire: () => dinos.forEach((d) => d.playAttack(state.weapon)) }, 'fire').name('playAttack(weapon)');
gui.add({ bump: () => dinos.forEach((d) => d.bump(1)) }, 'bump').name('bump(1)');
gui.add(state, 'ghost').onChange((on) => dinos.forEach((d) => d.setGhost(on)));
gui.add(state, 'glide').name('glide (Pteranodon)').onChange((on) => dinos.forEach((d) => d.twist === 'glide' && d.setGlide(on)));
gui.add(state, 'paused');
gui.add(dinoTuning, 'runScaleMax', 1, 3);
if (state.ghost) dinos.forEach((d) => d.setGhost(true));
if (state.glide) dinos.forEach((d) => d.twist === 'glide' && d.setGlide(true));

const info = document.getElementById('info');
const timer = new THREE.Timer();
let elapsed = 0;
const stopAt = params.has('t') ? Number(params.get('t')) : null;

Promise.all(dinos.map((d) => d.ready)).then(() => {
  setAll();
  if (stopAt !== null) {
    // Step the clock to exactly t seconds after the switch, for repeatable screenshots.
    for (let s = 0; s < stopAt; s += 1 / 60) dinos.forEach((d) => d.update(1 / 60));
    state.paused = true;
    document.body.dataset.ready = 'yes';
  }
});

renderer.setAnimationLoop((ts) => {
  timer.update(ts);
  const dt = state.paused ? 0 : Math.min(timer.getDelta(), 1 / 20);
  elapsed += dt;
  for (const d of dinos) d.update(dt);
  info.textContent = dinos
    .map((d) => `${d.type.padEnd(12)} ${d.model ? 'model' : 'box  '}  now: ${d.animator?.currentClip ?? '-'}` +
      `  missing: ${d.animator ? d.animator.missing.join(', ') || 'none' : '-'}`)
    .join('\n');
  renderer.render(scene, camera);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
