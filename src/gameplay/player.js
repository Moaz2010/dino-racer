// OWNER: C (gameplay). Keyboard driving for the player racer (arcade feel, no tyre physics).
import { input } from '../core/input.js';
import { tuning } from './racer.js';

export function updatePlayer(racer, dt, track) {
  if (racer.finished) {
    racer.speed *= 1 - Math.min(1, 1.5 * dt); // roll to a stop after the finish
    return;
  }
  if (racer.stun > 0) return;

  if (input.forward) racer.speed += tuning.accel * dt;
  else if (input.back) racer.speed -= (racer.speed > 0 ? tuning.brake : tuning.accel * 0.6) * dt;
  else racer.speed -= Math.sign(racer.speed) * Math.min(Math.abs(racer.speed), tuning.drag * dt);

  racer.speed = Math.max(-tuning.maxSpeed * 0.35, Math.min(tuning.maxSpeed, racer.speed));

  // Steering gets stronger with speed, and flips when reversing (like a real car).
  const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const speedFactor = Math.min(1, Math.abs(racer.speed) / 8) * Math.sign(racer.speed || 1);
  racer.heading += steer * tuning.turnRate * speedFactor * dt;

  // R: put the racer back on the centre line facing forward.
  if (input.consume('KeyR')) {
    const s = track.samples[racer.trackIndex];
    racer.position.copy(s.pos);
    racer.heading = Math.atan2(-s.tangent.x, -s.tangent.z);
    racer.speed = 0;
  }
}
