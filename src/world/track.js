// OWNER: B (world and graphics). Grey-box test track: a closed loop road built from a curve.
// Later: replace the road mesh with track_*.glb from public/assets/models/, but keep the
// same `track` API (samples, nearest, width) because gameplay (C) uses it for laps and AI.
import * as THREE from 'three';

const SAMPLES = 400; // points along the centre line
export const ROAD_WIDTH = 14; // metres

// Control points of the centre line (x, z). Edit these to reshape the track.
const POINTS = [
  [0, 60],
  [60, 55],
  [95, 20],
  [85, -35],
  [40, -60],
  [-10, -40],
  [-55, -65],
  [-95, -30],
  [-90, 25],
  [-50, 55],
];

export function createTrack(scene) {
  const curve = new THREE.CatmullRomCurve3(
    POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true, // closed loop
    'centripetal',
  );

  // Sample the centre line once; gameplay reads these every frame.
  const up = new THREE.Vector3(0, 1, 0);
  const samples = [];
  for (let i = 0; i < SAMPLES; i++) {
    const t = i / SAMPLES;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, up).normalize(); // points to the right
    samples.push({ pos, tangent, side });
  }

  scene.add(buildRoad(samples));
  scene.add(buildGround());
  addStartLine(scene, samples[0]);
  addBarriers(scene, samples);

  return {
    curve,
    samples,
    width: ROAD_WIDTH,
    /** Index of the nearest centre-line sample. Pass the last index as hint for speed. */
    nearest(position, hint = -1) {
      let best = 0;
      let bestD = Infinity;
      const check = (i) => {
        const s = samples[(i + SAMPLES) % SAMPLES];
        const d = s.pos.distanceToSquared(position);
        if (d < bestD) {
          bestD = d;
          best = (i + SAMPLES) % SAMPLES;
        }
      };
      if (hint < 0) for (let i = 0; i < SAMPLES; i++) check(i);
      else for (let k = -20; k <= 20; k++) check(hint + k);
      return { index: best, distance: Math.sqrt(bestD) };
    },
  };
}

function buildRoad(samples) {
  const half = ROAD_WIDTH / 2;
  const positions = [];
  const uvs = [];
  const indices = [];
  let dist = 0;
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i % samples.length];
    if (i > 0) dist += s.pos.distanceTo(samples[i - 1].pos);
    const l = s.pos.clone().addScaledVector(s.side, -half);
    const r = s.pos.clone().addScaledVector(s.side, half);
    positions.push(l.x, 0.02, l.z, r.x, 0.02, r.z);
    uvs.push(0, dist / ROAD_WIDTH, 1, dist / ROAD_WIDTH);
    if (i < samples.length) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // counter-clockwise from above = faces up
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x4a4d55, roughness: 0.9 });
  const road = new THREE.Mesh(geo, mat);
  road.receiveShadow = true;
  road.name = 'road';
  return road;
}

function buildGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({ color: 0x5f8a4a, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground';
  return ground;
}

function addStartLine(scene, s) {
  const line = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_WIDTH, 2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
  );
  line.rotation.x = -Math.PI / 2;
  line.rotation.z = Math.atan2(s.tangent.x, s.tangent.z);
  line.position.copy(s.pos).setY(0.04);
  line.receiveShadow = true;
  scene.add(line);
}

function addBarriers(scene, samples) {
  // Small posts along both edges, one InstancedMesh = one draw call (good for fps).
  const every = 4;
  const count = Math.floor(samples.length / every) * 2;
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.6, 1, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xd9d2c3 }),
    count,
  );
  const m = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i < samples.length; i += every) {
    const s = samples[i];
    for (const sign of [-1, 1]) {
      const p = s.pos.clone().addScaledVector(s.side, sign * (ROAD_WIDTH / 2 + 0.8));
      m.makeTranslation(p.x, 0.5, p.z);
      mesh.setMatrixAt(n++, m);
    }
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
