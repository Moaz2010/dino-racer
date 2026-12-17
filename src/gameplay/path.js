// OWNER: C (gameplay). A closed path made of points (centre line or racing line).
// Gives each point a tangent (forward) and side (right) vector, and finds the nearest point fast.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

/** points: array of THREE.Vector3 in driving order, forming a loop. */
export function createPath(points) {
  const n = points.length;
  const samples = points.map((p, i) => {
    const next = points[(i + 1) % n];
    const prev = points[(i - 1 + n) % n];
    const tangent = new THREE.Vector3().subVectors(next, prev).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
    return { pos: p.clone(), tangent, side };
  });
  let length = 0;
  for (let i = 0; i < n; i++) length += samples[i].pos.distanceTo(samples[(i + 1) % n].pos);

  return {
    samples,
    length,
    count: n,
    at(i) {
      return samples[((i % n) + n) % n];
    },
    /** Nearest sample index. Pass the previous index as hint: then only nearby samples are checked. */
    nearest(position, hint = -1) {
      let best = 0;
      let bestD = Infinity;
      const range = hint < 0 ? n : 24;
      const from = hint < 0 ? 0 : hint - range;
      const to = hint < 0 ? n - 1 : hint + range;
      for (let k = from; k <= to; k++) {
        const i = ((k % n) + n) % n;
        const dx = samples[i].pos.x - position.x;
        const dz = samples[i].pos.z - position.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return best;
    },
    /** Signed sideways distance from sample i (positive = right of the path). */
    lateral(position, i) {
      const s = samples[i];
      return (position.x - s.pos.x) * s.side.x + (position.z - s.pos.z) * s.side.z;
    },
    /** Heading (radians, 0 = facing -Z) that points along the path at sample i. */
    heading(i) {
      const t = samples[((i % n) + n) % n].tangent;
      return Math.atan2(-t.x, -t.z);
    },
  };
}
