// OWNER: C (gameplay). A racer = a dino visual (from A) + driving state.
// Player and AI racers share this so laps, items and hits work the same for everyone.
import * as THREE from 'three';

export const tuning = {
  maxSpeed: 30, // m/s on the road
  accel: 22,
  brake: 40,
  drag: 8, // speed lost per second when not pressing
  turnRate: 2.4, // radians per second at full speed
  lavaMaxSpeed: 9,
  stunTime: 1.2, // seconds spinning after an Egg Bomb hit
};

const FORWARD = new THREE.Vector3();
const offset = new THREE.Vector3();

export function createRacer({ name, dino, isPlayer = false }) {
  return {
    name,
    dino,
    isPlayer,
    get position() {
      return dino.root.position;
    },
    heading: 0, // radians around Y; 0 = facing -Z
    speed: 0,
    trackIndex: -1, // nearest centre-line sample (set by the race)
    completedLaps: 0,
    nextCheckpoint: 1,
    finished: false,
    finishTime: 0,
    item: null, // 'eggBomb' or null
    stun: 0,
    forward(out = FORWARD) {
      return out.set(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    },
  };
}

/** Move a racer by its speed and heading, then apply track limits, lava and stun. */
export function integrateRacer(racer, dt, { track, lava }) {
  if (racer.stun > 0) {
    racer.stun -= dt;
    racer.speed *= 1 - 3 * dt;
    racer.dino.root.rotation.y += 12 * dt; // spin
  } else {
    racer.dino.root.rotation.y = racer.heading;
  }

  if (lava?.contains(racer.position) && racer.speed > tuning.lavaMaxSpeed) {
    racer.speed = THREE.MathUtils.damp(racer.speed, tuning.lavaMaxSpeed, 6, dt);
  }

  racer.position.addScaledVector(racer.forward(), racer.speed * dt);

  // Track limits: invisible walls just inside the barrier posts.
  const near = track.nearest(racer.position, racer.trackIndex);
  racer.trackIndex = near.index;
  const s = track.samples[near.index];
  offset.subVectors(racer.position, s.pos);
  const lateral = offset.dot(s.side);
  const limit = track.width / 2 + 0.2;
  if (Math.abs(lateral) > limit) {
    racer.position.addScaledVector(s.side, (Math.sign(lateral) * limit) - lateral);
    racer.speed *= 1 - 2 * dt; // scraping the wall slows you down
  }
  racer.position.y = 0;

  racer.dino.setAnimation(racer.stun > 0 ? 'hit' : Math.abs(racer.speed) > 1 ? 'run' : 'idle');
}

/** Push overlapping racers apart (cheap circle collisions). */
export function separateRacers(racers) {
  const minDist = 2.2;
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i].position;
      const b = racers[j].position;
      offset.subVectors(b, a).setY(0);
      const d = offset.length();
      if (d > 0.0001 && d < minDist) {
        offset.multiplyScalar((minDist - d) / d / 2);
        a.sub(offset);
        b.add(offset);
      }
    }
  }
}
