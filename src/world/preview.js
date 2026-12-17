// OWNER: B (world and graphics). Dev-only preview page: open http://localhost:5173/world-preview.html
// It shows the round-by-round course without the gameplay code: you pick a piece, the 3 AI racers pick at
// random, and the course is rebuilt longer. "Drive test ball" sends a ball down the road and shows which
// obstacle effects it gets (the same data gameplay will read from course.hazardsAt).
// Not part of the game build (vite only builds index.html).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRenderer } from '../core/renderer.js';
import { createLoop } from '../core/loop.js';
import { createDebug } from '../core/debug.js';
import { createLighting } from './lighting.js';
import { createCourse } from './course.js';
import { PIECES, randomPieceIds } from './pieces.js';

const { renderer, scene, camera } = createRenderer(document.getElementById('app'));
const { gui, stats } = createDebug();
const loop = createLoop({ renderer, scene, camera, stats });
const lighting = createLighting(scene);
lighting.sun.shadow.camera.far = 300;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// ---- Rounds: each round every racer adds one piece to the end of the course.
const RACERS = ['You', 'Raptor', 'Triceratops', 'Stegosaurus'];
let picks = []; // all piece ids so far, in course order
let round = 1;
const course = createCourse(scene, picks);
lookAtCourse();

function playRound(yourPiece) {
  picks.push(yourPiece, ...randomPieceIds(RACERS.length - 1));
  round++;
  course.rebuild(picks);
  lookAtCourse();
  refreshPanel();
}

function lookAtCourse() {
  const end = course.samples[course.samples.length - 1].pos;
  const mid = course.samples[Math.floor(course.samples.length / 2)].pos;
  controls.target.copy(mid);
  const span = Math.max(60, end.length() * 0.6);
  camera.position.set(mid.x + span * 0.6, span * 0.8, mid.z + span * 0.6);
  camera.far = Math.max(1000, span * 4);
  camera.updateProjectionMatrix();
  scene.fog.far = Math.max(380, span * 3);
}

// ---- Panel
const piecesEl = document.getElementById('pieces');
for (const p of PIECES) {
  const b = document.createElement('button');
  b.className = p.theme;
  b.innerHTML = `${p.name}<small>${p.obstacles.map((o) => o.type).join(', ') || 'clean road'}</small>`;
  b.onclick = () => playRound(p.id);
  piecesEl.appendChild(b);
}
document.getElementById('random').onclick = () => playRound(randomPieceIds(1)[0]);
document.getElementById('reset').onclick = () => {
  picks = [];
  round = 1;
  course.rebuild(picks);
  lookAtCourse();
  refreshPanel();
};
document.getElementById('drive').onclick = () => (ball.active = !ball.active, (ball.i = 0), (ball.cp = 0));

function refreshPanel(extra = '') {
  document.getElementById('round').textContent = `Round ${round}: pick one piece (the 3 AI racers pick at random).`;
  const names = course.pieces.map((p) => p.name).join(' > ');
  document.getElementById('log').textContent =
    `${names}\n\nLength ${Math.round(course.length)} m, ${course.checkpoints.length} checkpoints, ` +
    `${course.obstacles.length} obstacles, ${course.samples.length} samples.\n${extra}`;
}
refreshPanel();

// ---- Test ball: follows the centre line (with a lane offset) and reacts to obstacle effects.
const ball = {
  active: false, i: 0, speed: 25, lane: 0, vy: 0, y: 0, spin: 0, cp: 0, last: '',
  mesh: new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 12), new THREE.MeshStandardMaterial({ color: 0x3fa0ff })),
};
ball.mesh.castShadow = true;
scene.add(ball.mesh);
const hazards = [];
const pos = new THREE.Vector3();

function updateBall(dt, time) {
  ball.mesh.visible = ball.active;
  if (!ball.active) return;
  const s = course.samples;
  let speed = ball.speed;
  ball.lane = Math.sin(time * 0.7) * 4; // weave so it meets obstacles in every lane

  // Effects from the obstacles under the ball.
  pos.copy(s[Math.floor(ball.i)].pos).addScaledVector(s[Math.floor(ball.i)].side, ball.lane);
  for (const e of course.hazardsAt(pos, hazards)) {
    if (e.type === 'slow' || e.type === 'lava') speed = Math.min(speed, e.maxSpeed);
    if (e.type === 'boost') speed = e.speed;
    if (e.type === 'launch' && ball.y <= 0.01) ball.vy = e.upSpeed;
    if (e.type === 'knock') ball.spin = 1;
    if (e.type === 'wall') speed = 4;
    if (ball.last !== e.obstacle) refreshPanel(`Test ball hit: ${e.obstacle} (${e.type})`);
    ball.last = e.obstacle;
  }
  if (ball.spin > 0) {
    ball.spin -= dt;
    speed *= 0.3;
  }
  ball.i += (speed * dt) / 1.5;

  // Checkpoints passed (gameplay will give points for these).
  const cp = course.checkpoints[ball.cp];
  if (cp && ball.i >= cp.index) {
    course.markCheckpoint(ball.cp);
    refreshPanel(`Test ball passed ${cp.isFinish ? 'the FINISH' : `checkpoint ${ball.cp + 1}`}`);
    ball.cp++;
  }
  if (ball.i >= s.length - 1) {
    ball.i = 0;
    ball.cp = 0;
    course.gates.forEach((_, k) => course.markCheckpoint(k, false));
  }

  // Height: road (ramps), gaps, and jumps from geysers.
  const h = course.heightAt(Math.floor(ball.i));
  ball.vy -= 30 * dt;
  ball.y = Math.max(h.gap ? -3 : h.y, ball.y + ball.vy * dt);
  if (ball.y <= h.y) ball.vy = Math.max(ball.vy, 0);
  const sample = s[Math.floor(ball.i)];
  ball.mesh.position.copy(sample.pos).addScaledVector(sample.side, ball.lane).setY(ball.y + 1.1);
  ball.mesh.rotation.y += ball.spin > 0 ? 15 * dt : 0;
}

// ---- Tuning
const f = gui.addFolder('World (B)');
f.add(lighting.sun, 'intensity', 0, 6).name('sun');
f.add(ball, 'speed', 5, 45).name('test ball speed');

loop.add((dt, time) => {
  course.update(dt, time);
  updateBall(dt, time);
  controls.update();
  lighting.follow(ball.active ? ball.mesh.position : controls.target);
});
loop.start();

if (import.meta.env.DEV) window.__world = { course, scene, camera, controls, playRound };
