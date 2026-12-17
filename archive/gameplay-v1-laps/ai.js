// OWNER: C (gameplay). AI racers fill in the same controls as the keyboard.
// They follow the racing line with a personal lane and a slow wobble (variation), keep off the walls,
// get mild rubber-banding (a bit faster when far behind the player, a bit slower when far ahead),
// and respawn if they get stuck.
import * as THREE from 'three';
import { tuning } from './racer.js';

const target = new THREE.Vector3();

export function createAIBrain({ skill = 0.85, lane = 0, phase = Math.random() * 10 } = {}) {
  return { skill, lane, phase, rlIndex: -1, stuck: 0, controls: { throttle: 0, steer: 0, drift: false } };
}

/** gap: how many path samples the player is ahead of this AI (negative = AI ahead). */
export function updateAIControls(racer, brain, dt, time, data, gap) {
  const c = brain.controls;
  const rl = data.racingLine;
  brain.rlIndex = rl.nearest(racer.position, brain.rlIndex);

  // Look further ahead when faster.
  const look = 6 + Math.floor(Math.abs(racer.speed) * 0.3);
  const s = rl.at(brain.rlIndex + look);
  const wobble = Math.sin(time * 0.35 + brain.phase) * 1.2;
  target.copy(s.pos).addScaledVector(s.side, brain.lane + wobble);

  // Steer around lava: try a lane further right or left until the target is off the lava.
  if (data.lava?.contains(target)) {
    for (const shift of [4, -4, 7, -7]) {
      target.addScaledVector(s.side, shift);
      if (!data.lava.contains(target)) break;
      target.addScaledVector(s.side, -shift);
    }
  }

  // Keep the target inside the road (wall avoidance).
  const ci = data.centre.nearest(target, racer.trackIndex);
  const lat = data.centre.lateral(target, ci);
  const maxLat = data.width / 2 - 1.5;
  if (Math.abs(lat) > maxLat) target.addScaledVector(data.centre.at(ci).side, Math.sign(lat) * maxLat - lat);

  const dx = target.x - racer.position.x;
  const dz = target.z - racer.position.z;
  let diff = Math.atan2(-dx, -dz) - racer.heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // wrap to -PI..PI

  c.steer = THREE.MathUtils.clamp(diff * 3, -1, 1);
  c.throttle = Math.abs(diff) > 0.7 ? 0.35 : 1;
  c.drift = false;

  // Mild rubber-banding: +-8% top speed at most.
  const band = THREE.MathUtils.clamp(gap * 0.0012, -0.08, 0.08);
  racer.speedScale = brain.skill * (1 + band);

  // Stuck (against something, or facing the wrong way)? Respawn after a while.
  if (Math.abs(racer.speed) < 2 && racer.stun <= 0 && racer.respawnTimer <= 0) brain.stuck += dt;
  else brain.stuck = 0;
  return c;
}

/** Should the AI use its item right now? Simple rules per item. */
export function aiWantsItem(racer, racers) {
  if (!racer.item || racer.stun > 0) return false;
  if (racer.itemHeld > 8) return true; // do not hoard
  const fwd = racer.forward(new THREE.Vector3());
  let near = 0;
  for (const r of racers) {
    if (r === racer || r.respawnTimer > 0) continue;
    const to = new THREE.Vector3().subVectors(r.position, racer.position).setY(0);
    const dist = to.length();
    const ahead = to.dot(fwd);
    if (dist < 14) near++;
    if (racer.item === 'eggBomb' && ahead > 5 && dist < 40 && ahead / dist > 0.93) return true;
    if (racer.item === 'tailSwipe' && dist < 3.8) return true;
    if (racer.item === 'roarWave' && dist < 7) return true;
  }
  if (racer.item === 'roarWave' && near >= 2) return true;
  if (racer.item === 'speedMeteor' && racer.itemHeld > 0.8 && !racer.offroad) return true;
  return false;
}

export { tuning };
