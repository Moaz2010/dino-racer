// OWNER: C (gameplay). Smooth chase camera.
// It turns with a lag (never snaps, unlike the camera reviewers disliked in Make Way), looks ahead,
// follows jumps, widens the field of view with speed and boost, and shakes a little on hits.
import * as THREE from 'three';
import { tuning } from './racer.js';

export const cameraTuning = { distance: 9, height: 4, turnLag: 5, followLag: 8, baseFov: 65, speedFov: 14 };

const desired = new THREE.Vector3();
const lookAt = new THREE.Vector3();

export function createChaseCamera(camera, getTarget) {
  let camHeading = 0;
  let camY = 0;
  let shake = 0;

  function place(dt, snap = false) {
    const racer = getTarget();
    let diff = racer.heading - camHeading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    camHeading = snap ? racer.heading : camHeading + diff * (1 - Math.exp(-cameraTuning.turnLag * dt));
    camY = snap ? racer.position.y : THREE.MathUtils.damp(camY, racer.position.y, 4, dt);

    const fx = -Math.sin(camHeading);
    const fz = -Math.cos(camHeading);
    desired.set(
      racer.position.x - fx * cameraTuning.distance,
      camY + cameraTuning.height,
      racer.position.z - fz * cameraTuning.distance,
    );
    if (snap) camera.position.copy(desired);
    else camera.position.lerp(desired, 1 - Math.exp(-cameraTuning.followLag * dt));

    if (shake > 0) {
      shake -= dt;
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }

    lookAt.set(racer.position.x + fx * 5, camY + 1.5, racer.position.z + fz * 5);
    camera.lookAt(lookAt);

    const speedRatio = Math.min(1.5, Math.abs(racer.speed) / tuning.maxSpeed);
    const fov = cameraTuning.baseFov + cameraTuning.speedFov * speedRatio + (racer.boost > 0 ? 6 : 0);
    camera.fov = snap ? fov : THREE.MathUtils.damp(camera.fov, fov, 4, dt);
    camera.updateProjectionMatrix();
  }

  return {
    update: (dt) => place(dt),
    snap: () => place(0, true),
    shake(amount = 0.6) {
      shake = Math.max(shake, amount);
    },
  };
}

// ---------------------------------------------------------------- shared leader camera (round mode)
// One camera for the whole race (one shared couch screen), nearly top-down above the leading dino and slightly
// ahead of where it is moving. Its scale matches the prototype spec: at 720 px tall the screen shows about
// 6 grid cells (about 10 px per metre, 120 px per 12 m cell). It never zooms out for the pack: whoever ends up
// fully outside the screen is out for the round (match.js checks every racer against this camera's view).
export const leaderCameraTuning = { height: 66, back: 6, lookAhead: 0, lead: 0.08, follow: 8, turnLag: 2.5, fov: 55 };

const focusTmp = new THREE.Vector3();

/** getFocus() -> { point: Vector3 (the leader), velocity: Vector3, heading (road direction) } */
export function createLeaderCamera(camera, getFocus) {
  let heading = 0;
  const target = new THREE.Vector3();

  function place(dt, snap = false) {
    const f = getFocus();
    if (!f) return;
    const T = leaderCameraTuning;
    let diff = f.heading - heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    heading = snap ? f.heading : heading + diff * (1 - Math.exp(-T.turnLag * dt));
    const fx = -Math.sin(heading);
    const fz = -Math.cos(heading);
    // Look a little ahead of the leader (its velocity), never so far that the pack drops off at once.
    const want = focusTmp.copy(f.point).addScaledVector(f.velocity, T.lead);
    if (snap) target.copy(want);
    else target.lerp(want, 1 - Math.exp(-T.follow * dt));
    camera.position.set(target.x - fx * T.back, target.y + T.height, target.z - fz * T.back);
    camera.up.set(fx, 0, fz); // screen up = down the road
    camera.lookAt(target.x + fx * T.lookAhead, target.y, target.z + fz * T.lookAhead);
    camera.up.set(0, 1, 0);
    camera.fov = T.fov;
    camera.updateProjectionMatrix();
  }

  return { update: (dt) => place(dt), snap: () => place(0, true) };
}

/** Top-down build view over the end of the course (pick and place phase). */
export function placeBuildCamera(camera, centre, dt = 0) {
  const n = centre.count;
  const end = centre.at(n - 1).pos;
  const mid = centre.at(Math.max(0, n - 90)).pos;
  const target = focusTmp.copy(end).lerp(mid, 0.5);
  const span = Math.max(70, end.distanceTo(mid) * 1.3);
  const want = new THREE.Vector3(target.x + span * 0.15, span * 1.1, target.z + span * 0.45);
  if (dt > 0) camera.position.lerp(want, 1 - Math.exp(-3 * dt));
  else camera.position.copy(want);
  camera.lookAt(target);
  camera.fov = THREE.MathUtils.damp(camera.fov, 55, 3, dt || 1);
  camera.updateProjectionMatrix();
}
