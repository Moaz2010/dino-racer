// OWNER: B (world and graphics). Dev-only preview page: open http://localhost:5173/world-preview.html
// Tests the grid course without the gameplay code: add pieces, draw a hand, fill the track until no piece
// fits, show the grid cells, and probe onTrack / progressAt under the mouse (green = on the path, red = lava).
// Not part of the game build (vite only builds index.html).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRenderer } from '../core/renderer.js';
import { createLoop } from '../core/loop.js';
import { createDebug } from '../core/debug.js';
import { createLighting } from './lighting.js';
import { createPostFX } from './postfx.js';
import { createEmbers } from './embers.js';
import { createCourse, drawHand, CELL, getPathMaterial } from './course.js';
import { PIECES, HAZARD_IDS } from './pieces.js';

const { renderer, scene, camera } = createRenderer(document.getElementById('app'));
const { gui, stats } = createDebug();
const post = createPostFX(renderer, scene, camera); // bloom
const loop = createLoop({ renderer: post.asRenderer, scene, camera, stats });
const lighting = createLighting(scene, { preset: 'lava' });
const embers = createEmbers(scene);
lighting.sun.shadow.camera.far = 300;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

const course = createCourse(scene);
const stoneNormal = getPathMaterial().normalMap;
let cellsOn = false;

// ---- Item box markers (gameplay spawns the real boxes from course.itemBoxes)
const boxGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
const boxMat = new THREE.MeshStandardMaterial({ color: 0xff9a2a, emissive: 0x663300, transparent: true, opacity: 0.85 });
const boxes = new THREE.Group();
scene.add(boxes);

function refresh({ frame = false, text = '' } = {}) {
  boxes.clear();
  for (const b of course.itemBoxes) {
    const m = new THREE.Mesh(boxGeo, boxMat);
    m.position.copy(b.pos);
    boxes.add(m);
  }
  for (const btn of document.querySelectorAll('#pieces button')) btn.classList.toggle('nofit', !course.canPlace(btn.dataset.id));
  const names = course.placed.map((p) => p.id).join(' > ');
  document.getElementById('info').textContent =
    `${names} > finish\n${course.cells.length} cells, ${Math.round(course.length)} m, ${course.hazards.length} hazards, ` +
    `${course.itemBoxes.length} item box spots, ${course.samples.length} samples.\n${text}`;
  if (frame) frameCourse();
}

function frameCourse() {
  const box = new THREE.Box3();
  course.samples.forEach((s) => box.expandByPoint(s.pos));
  const centre = box.getCenter(new THREE.Vector3());
  const size = Math.max(60, box.getSize(new THREE.Vector3()).length());
  controls.target.copy(centre);
  camera.position.set(centre.x + size * 0.15, size * 0.9, centre.z + size * 0.45); // nearly top-down
  camera.far = Math.max(1000, size * 4);
  camera.updateProjectionMatrix();
  scene.fog.far = Math.max(380, size * 3);
}

// ---- Panel
const piecesEl = document.getElementById('pieces');
for (const p of PIECES) {
  const b = document.createElement('button');
  b.dataset.id = p.id;
  b.innerHTML = `${p.name}<small>${p.id}: ${p.moves.join(' ')}</small>`;
  b.onclick = () => {
    if (!course.addPiece(p.id)) return;
    refresh({ frame: true });
    course.showGhost(p.id); // still hovering: show where the same piece would go next
  };
  b.onmouseenter = () => course.showGhost(p.id);
  b.onmouseleave = () => course.showGhost(null);
  piecesEl.appendChild(b);
}
// Hazard cursor: pick a type, step along the cells, place.
const hazardsEl = document.getElementById('hazards');
let cursorType = null;
let cursorCell = -1;
function moveCursor(step) {
  if (!cursorType) return;
  const n = course.cells.length;
  cursorCell = THREE.MathUtils.clamp(cursorCell + step, 0, n - 1);
  const ok = course.showHazardCursor(cursorCell, cursorType);
  refresh({ text: `Cursor: ${cursorType} on cell ${cursorCell} (${ok ? 'allowed' : 'not allowed'}).` });
}
for (const type of HAZARD_IDS) {
  const b = document.createElement('button');
  b.textContent = type;
  b.onclick = () => {
    cursorType = type;
    hazardsEl.querySelectorAll('button').forEach((x) => x.classList.toggle('picked', x === b));
    cursorCell = course.hazardCells(type)[0] ?? 0;
    moveCursor(0);
  };
  hazardsEl.appendChild(b);
}
document.getElementById('prev').onclick = () => moveCursor(-1);
document.getElementById('next').onclick = () => moveCursor(1);
document.getElementById('place').onclick = () => {
  if (!cursorType) return;
  const h = course.placeHazard(cursorType, cursorCell);
  refresh({ text: h ? `Placed ${cursorType} on cell ${cursorCell}.` : `Cannot place ${cursorType} on cell ${cursorCell}.` });
  moveCursor(0);
};
document.getElementById('random-all').onclick = () => {
  const placed = [];
  for (const t of HAZARD_IDS) {
    const free = course.hazardCells(t);
    const cell = free[Math.floor(Math.random() * free.length)];
    if (cell !== undefined && course.placeHazard(t, cell)) placed.push(`${t} on cell ${cell}`);
  }
  refresh({ text: placed.length ? `Placed ${placed.join(', ')}.` : 'No free cell left.' });
};
document.getElementById('hand-btn').onclick = () => {
  const hand = drawHand(course);
  document.getElementById('hand').textContent = `Hand: ${hand.pieces.join(', ') || '(no piece fits)'} + hazard ${hand.hazard}`;
};
document.getElementById('fill').onclick = () => {
  let added = 0;
  while (added < 200) {
    const hand = drawHand(course);
    if (!hand.pieces.length) break;
    course.addPiece(hand.pieces[0]);
    added++;
  }
  refresh({ frame: true, text: `Added ${added} pieces, now nothing fits.` });
};
document.getElementById('reset').onclick = () => {
  course.reset();
  refresh({ frame: true });
};
document.getElementById('cells').onclick = () => course.showCells((cellsOn = !cellsOn));
// Downloads the cell meshes, stone textures and world data for the Unreal port (see exportUnreal.js).
document.getElementById('export').onclick = async () => {
  const { downloadForUnreal } = await import('./exportUnreal.js');
  const names = await downloadForUnreal();
  refresh({ text: `Exported ${names.length} files for Unreal.` });
};

// ---- Mouse probe: onTrack and progressAt under the cursor
const ray = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3();
const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2, 12), new THREE.MeshBasicMaterial({ color: 0x00ff00 }));
scene.add(marker);
let lastSegment = -1;
renderer.domElement.addEventListener('pointermove', (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  if (!ray.ray.intersectPlane(plane, hit)) return;
  marker.position.copy(hit).setY(1);
  const on = course.onTrack(hit);
  marker.material.color.set(on ? 0x00ff00 : 0xff0000);
  const p = course.progressAt(hit, lastSegment);
  lastSegment = p.segment;
  document.getElementById('probe').textContent =
    `${on ? 'ON the path' : 'off: LAVA'}  (${course.distanceToCentre(hit).toFixed(2)} m from centre, limit ${(0.44 * CELL).toFixed(2)})\n` +
    `progress: cell ${p.segment}, ${p.along.toFixed(1)} m into it, ${p.total.toFixed(1)} m total`;
  probeAt = hit.clone();
});
let probeAt = null;
const effects = [];
function probeHazards() {
  if (!probeAt) return;
  const list = course.hazardsAt(probeAt, effects).map((e) => `${e.hazard.type}: ${e.type}` + (e.factor ? ` x${e.factor}` : ''));
  const geysers = course.hazards.filter((h) => h.type === 'geyser').map((h) => `cell ${h.cell} ${h.phase}`);
  document.getElementById('effects').textContent =
    `hazard under mouse: ${list.join(', ') || 'none'}` + (geysers.length ? `\ngeysers: ${geysers.join(', ')}` : '');
}

const f = gui.addFolder('World (B)');
f.add(lighting.sun, 'intensity', 0, 6).name('sun');
post.addGui(f);
embers.addGui(f);
f.add(course.lavaLook, 'flow', 0, 2).name('lava flow');
const pathLook = { bumps: 1, normalMap: true };
f.add(pathLook, 'bumps', 0, 3).name('path bumps').onChange((v) => getPathMaterial().normalScale.set(v, v));
f.add(pathLook, 'normalMap').name('path normal map').onChange((on) => {
  const m = getPathMaterial();
  m.normalMap = on ? stoneNormal : null;
  m.needsUpdate = true; // the shader changes when a map is added or removed
});
f.add(course.lavaLook, 'glow', 0, 2).name('lava glow');

loop.add((dt, time) => {
  course.update(dt, time);
  embers.update(dt, time, controls.target);
  boxes.children.forEach((b, i) => (b.rotation.y = time * 1.5 + i));
  probeHazards();
  controls.update();
  lighting.follow(controls.target);
});
loop.start();
refresh({ frame: true });

if (import.meta.env.DEV) window.__world = { exportUnreal: () => import('./exportUnreal.js'), course, scene, camera, controls, drawHand, post, embers, lighting, pathLook };
