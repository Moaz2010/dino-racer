// OWNER: C (gameplay). Checkpoints in order, laps, lap times and race positions.
// A racer must pass the checkpoints in order; passing checkpoint 0 (start/finish) after the
// last one completes a lap. Passed checkpoints are also where you respawn.
import * as THREE from 'three';

export const TOTAL_LAPS = 3;

export function createLaps(data, scene) {
  const n = data.centre.count;
  const cps = data.checkpoints;
  // How far past a checkpoint still counts (so a fast racer never skips one).
  let minGap = n;
  for (let i = 0; i < cps.length; i++) minGap = Math.min(minGap, (cps[(i + 1) % cps.length] - cps[i] + n) % n || n);
  const reach = Math.max(3, Math.floor(minGap * 0.45));

  if (scene && !data.fromModel) cps.forEach((idx, i) => scene.add(makeGate(data, idx, i === 0)));

  const passed = (racer, cp) => (racer.trackIndex - cps[cp] + n) % n < reach;
  let finishedCount = 0;

  return {
    checkpoints: cps,
    reset() {
      finishedCount = 0;
    },
    /** Call every frame per racer. Returns 'lap', 'finish' or null. */
    update(racer, raceTime) {
      if (racer.finished || racer.respawnTimer > 0) return null;
      if (!passed(racer, racer.nextCheckpoint)) return null;
      racer.lastCheckpointIdx = cps[racer.nextCheckpoint];
      if (racer.nextCheckpoint !== 0) {
        racer.nextCheckpoint = (racer.nextCheckpoint + 1) % cps.length;
        return null;
      }
      racer.lapTimes.push(raceTime - racer.lapStart);
      racer.lapStart = raceTime;
      racer.completedLaps++;
      racer.nextCheckpoint = 1;
      if (racer.completedLaps >= TOTAL_LAPS) {
        racer.finished = true;
        racer.finishTime = raceTime;
        racer.finishPlace = ++finishedCount;
        return 'finish';
      }
      return 'lap';
    },
    /** Bigger = further ahead in the race. */
    progress(racer) {
      if (racer.finished) return 1e9 - racer.finishTime;
      let rel = (racer.trackIndex - cps[0] + n) % n;
      if (racer.nextCheckpoint === 1 && rel > n / 2) rel -= n; // still behind the start line
      return racer.completedLaps * n + rel;
    },
    /** 1-based race position. */
    position(racer, racers) {
      const p = this.progress(racer);
      return 1 + racers.filter((r) => r !== racer && this.progress(r) > p).length;
    },
  };
}

/** Grey-box checkpoint gate: two poles and a bar over the road. The start gate is red. */
function makeGate(data, index, isStart) {
  const s = data.centre.at(index);
  const mat = new THREE.MeshStandardMaterial({ color: isStart ? 0xd83b3b : 0x9aa3ad });
  const gate = new THREE.Group();
  const half = data.width / 2 + 0.8;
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
  gate.rotation.y = data.centre.heading(index); // local X lines up with the road's side
  return gate;
}
