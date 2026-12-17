// OWNER: C (gameplay). Checkpoints, laps and race positions.
// The track is split into CHECKPOINTS equal parts. A racer must pass them in order;
// passing checkpoint 0 (the start line) after the last one completes a lap.
import * as THREE from 'three';

export const TOTAL_LAPS = 3;
const CHECKPOINTS = 8;

export function createLaps(track, scene) {
  const n = track.samples.length;
  const cpIndex = Array.from({ length: CHECKPOINTS }, (_, i) => Math.floor((i * n) / CHECKPOINTS));
  if (scene) cpIndex.forEach((idx, i) => scene.add(makeGate(track, idx, i === 0)));
  const reach = Math.floor(n / CHECKPOINTS / 2); // how far past a checkpoint still counts

  function passed(racer, cp) {
    const d = (racer.trackIndex - cpIndex[cp] + n) % n;
    return d < reach;
  }

  return {
    cpIndex,
    /** Call each frame per racer. Returns true on the frame a lap completes. */
    update(racer, time) {
      if (racer.finished) return false;
      if (!passed(racer, racer.nextCheckpoint)) return false;
      if (racer.nextCheckpoint === 0) {
        racer.completedLaps++;
        racer.nextCheckpoint = 1;
        if (racer.completedLaps >= TOTAL_LAPS) {
          racer.finished = true;
          racer.finishTime = time;
        }
        return true;
      }
      racer.nextCheckpoint = (racer.nextCheckpoint + 1) % CHECKPOINTS;
      return false;
    },
    /** Bigger = further ahead in the race. */
    progress(racer) {
      if (racer.finished) return 1e9 - racer.finishTime;
      let idx = racer.trackIndex;
      // Behind the start line before the first checkpoint of a lap: count as negative.
      if (racer.nextCheckpoint === 1 && idx > n / 2) idx -= n;
      return racer.completedLaps * n + idx;
    },
    /** 1-based race position of `racer` among `racers`. */
    position(racer, racers) {
      const p = this.progress(racer);
      return 1 + racers.filter((r) => r !== racer && this.progress(r) > p).length;
    },
  };
}

/** Grey-box checkpoint gate: two poles and a bar over the road. The start gate is red. */
function makeGate(track, index, isStart) {
  const s = track.samples[index];
  const mat = new THREE.MeshStandardMaterial({ color: isStart ? 0xd83b3b : 0x9aa3ad });
  const gate = new THREE.Group();
  const half = track.width / 2 + 0.8;
  for (const sign of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 0.4), mat);
    pole.position.set(sign * half, 2.5, 0);
    pole.castShadow = true;
    gate.add(pole);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.4, 0.5, 0.4), mat);
  bar.position.y = 5;
  bar.castShadow = true;
  gate.add(bar);
  gate.position.copy(s.pos);
  gate.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z); // local X lines up with the road's side
  return gate;
}
