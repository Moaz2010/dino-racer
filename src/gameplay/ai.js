// OWNER: C (gameplay). AI racers: look a few metres ahead on the centre line and steer to it.
import * as THREE from 'three';
import { tuning } from './racer.js';

const target = new THREE.Vector3();
const toTarget = new THREE.Vector3();

/** skill 0..1 sets top speed; lane is a sideways offset in metres so AIs do not stack. */
export function createAIBrain({ skill = 0.85, lane = 0 } = {}) {
  return { skill, lane, itemTimer: 0 };
}

export function updateAI(racer, brain, dt, track) {
  if (racer.finished) {
    racer.speed = THREE.MathUtils.damp(racer.speed, 0, 2, dt);
    return;
  }
  if (racer.stun > 0) return;

  const n = track.samples.length;
  const lookahead = 10 + Math.floor(Math.abs(racer.speed) * 0.4);
  const s = track.samples[(racer.trackIndex + lookahead) % n];
  target.copy(s.pos).addScaledVector(s.side, brain.lane);

  // Turn towards the target point.
  toTarget.subVectors(target, racer.position);
  const desired = Math.atan2(-toTarget.x, -toTarget.z);
  let diff = desired - racer.heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // wrap to -PI..PI
  const maxTurn = tuning.turnRate * 1.1 * dt;
  racer.heading += THREE.MathUtils.clamp(diff, -maxTurn, maxTurn);

  // Slow down for sharp corners.
  const cornerSlow = 1 - Math.min(0.45, Math.abs(diff) * 0.8);
  const targetSpeed = tuning.maxSpeed * brain.skill * cornerSlow;
  racer.speed += THREE.MathUtils.clamp(targetSpeed - racer.speed, -tuning.brake * dt, tuning.accel * dt);
}
