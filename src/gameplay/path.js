// OWNER: C (gameplay). A path made of points (centre line or racing line).
// Gives each point a tangent (forward) and side (right) vector, and finds the nearest point fast.
// closed = true: a loop (indices wrap around). closed = false: a start-to-finish road (indices are
// clamped, never wrapped), which is what B's round-based course is.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

/** points: array of THREE.Vector3 in driving order. */
export function createPath(points, { closed = true } = {}) {
  const n = points.length;
  const idx = closed ? (i) => ((i % n) + n) % n : (i) => Math.min(n - 1, Math.max(0, i));
  const samples = points.map((p, i) => {
    const next = points[idx(i + 1)];
    const prev = points[idx(i - 1)];
    const tangent = new THREE.Vector3().subVectors(next, prev).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, UP).normalize();
    return { pos: p.clone(), tangent, side };
  });
  let length = 0;
  for (let i = 0; i < n - (closed ? 0 : 1); i++) length += samples[i].pos.distanceTo(samples[idx(i + 1)].pos);

  return {
    samples,
    length,
    count: n,
    closed,
    /** Wraps (loop) or clamps (open road) any index into 0..count-1. */
    index: idx,
    at(i) {
      return samples[idx(i)];
    },
    /** Nearest sample index. Pass the previous index as hint: then only nearby samples are checked. */
    nearest(position, hint = -1) {
      let best = 0;
      let bestD = Infinity;
      const range = hint < 0 ? n : 24;
      const from = hint < 0 ? 0 : closed ? hint - range : Math.max(0, hint - range);
      const to = hint < 0 ? n - 1 : closed ? hint + range : Math.min(n - 1, hint + range);
      for (let k = from; k <= to; k++) {
        const i = idx(k);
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
      const s = samples[idx(i)];
      return (position.x - s.pos.x) * s.side.x + (position.z - s.pos.z) * s.side.z;
    },
    /** Signed distance along the path from sample i (positive = further down the road). */
    along(position, i) {
      const s = samples[idx(i)];
      return (position.x - s.pos.x) * s.tangent.x + (position.z - s.pos.z) * s.tangent.z;
    },
    /** Heading (radians, 0 = facing -Z) that points along the path at sample i. */
    heading(i) {
      const t = samples[idx(i)].tangent;
      return Math.atan2(-t.x, -t.z);
    },
  };
}
