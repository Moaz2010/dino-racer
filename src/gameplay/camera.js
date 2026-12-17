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
