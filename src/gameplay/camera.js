// OWNER: C (gameplay). Chase camera that lags a little behind the player.
import * as THREE from 'three';

export const cameraTuning = { distance: 9, height: 4, lag: 6 };

const desired = new THREE.Vector3();
const lookAt = new THREE.Vector3();
const fwd = new THREE.Vector3();

export function createChaseCamera(camera, racer) {
  function place(dt) {
    racer.forward(fwd);
    desired.copy(racer.position).addScaledVector(fwd, -cameraTuning.distance).setY(cameraTuning.height);
    if (dt === 0) camera.position.copy(desired);
    else camera.position.lerp(desired, 1 - Math.exp(-cameraTuning.lag * dt));
    lookAt.copy(racer.position).addScaledVector(fwd, 4).setY(1.5);
    camera.lookAt(lookAt);
  }
  place(0);
  return { update: place };
}
