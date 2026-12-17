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
// One camera for the whole race (one shared couch screen). It hangs behind and above the leading dino, tilted
// about 60 degrees, so the dinos are big and readable and the road ahead fans out at the top of the screen.
// The leader sits a little above the middle, which leaves about 27 m of road behind it on screen: that is the
// room the pack has before it drops off the bottom edge and is out (match.js warns with a red edge glow first).
// Play-test change (17 Dec): the old 66 m top-down camera made the dinos specks; this one is about 2.5x closer.
export const leaderCameraTuning = { height: 37, back: 20, behind: 6, pack: 13, lead: 0.2, follow: 4.5, turnLag: 1.6, fov: 45 };

const focusTmp = new THREE.Vector3();
const shakeTmp = new THREE.Vector3();
const leadNdc = new THREE.Vector3();

/** getFocus() -> { point: Vector3 (the leader), velocity: Vector3, heading (road direction) } */
export function createLeaderCamera(camera, getFocus) {
  let heading = 0;
  let shake = 0;
  let fovKick = 0;
  let extra = 0;
  let bias = 0; // metres the view slides forward to keep a runaway leader on screen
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
    // Aim a little behind the leader (room for the pack), plus a touch of its velocity (anticipation).
    const want = focusTmp.copy(f.point).addScaledVector(f.velocity, T.lead);
    // When the leader breaks away, the camera eases back towards the pack (up to `pack` m) so the chasers
    // get a fair look before they drop off; the leader still stays in the top part of the screen.
    extra = snap ? f.extraBehind || 0 : THREE.MathUtils.damp(extra, f.extraBehind || 0, 2, dt);
    want.x -= fx * (T.behind + extra - bias);
    want.z -= fz * (T.behind + extra - bias);
    want.y = 0;
    if (snap) target.copy(want);
    else target.lerp(want, 1 - Math.exp(-T.follow * dt));
    camera.position.set(target.x - fx * T.back, T.height, target.z - fz * T.back);
    camera.lookAt(target);
    // Keep the leader at least ~18% below the top edge: if it climbs higher, build up a forward bias (used from
    // the next frame on); it melts away again once the leader is back in the comfortable zone.
    if (!snap) {
      camera.updateMatrixWorld();
      const y = leadNdc.copy(f.point).project(camera).y;
      if (y > 0.6) bias = Math.min(20, bias + (y - 0.6) * 90 * dt);
      else bias = THREE.MathUtils.damp(bias, 0, 0.8, dt);
    } else bias = 0;
    if (shake > 0) {
      shake = Math.max(0, shake - dt * 2.2);
      const k = shake * shake * 1.6;
      shakeTmp.set((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k);
      camera.position.add(shakeTmp);
    }
    fovKick = THREE.MathUtils.damp(fovKick, 0, 3, dt || 1);
    camera.fov = T.fov + fovKick;
    camera.updateProjectionMatrix();
  }

  return {
    update: (dt) => place(dt),
    snap: () => place(0, true),
    /** Camera shake, 0..1 (a shove about 0.35, a blast 0.7). */
    shake(amount = 0.4) {
      shake = Math.min(1.2, Math.max(shake, amount));
    },
    /** Short field-of-view punch (boost, GO!). */
    kick(degrees = 4) {
      fovKick = Math.max(fovKick, degrees);
    },
  };
}

/**
 * Build view: straight down over the whole course (tilted a few degrees so the walls show), framed so every cell
 * and the next piece fit on screen with room for the card panel at the bottom. `extra` = points to include
 * (the ghost piece, the hazard cursor).
 */
const box = new THREE.Box3();
const buildWant = new THREE.Vector3();
const buildLook = new THREE.Vector3();
const buildLookNow = new THREE.Vector3();
export function placeBuildCamera(camera, samples, extra = [], dt = 0, from = 0) {
  box.makeEmpty();
  for (let i = Math.max(0, from); i < samples.length; i += 2) box.expandByPoint(samples[i].pos);
  for (const p of extra) box.expandByPoint(p);
  box.expandByScalar(10);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const w = box.max.x - box.min.x;
  const d = box.max.z - box.min.z;
  const fov = 40;
  const vHalf = THREE.MathUtils.degToRad(fov / 2);
  const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
  // The card panel covers about the bottom 26% of the screen: frame the course in the top 74%.
  const usable = 0.7;
  const height = Math.max(70, (d / 2) / (Math.tan(vHalf) * usable), (w / 2) / Math.tan(hHalf) / 0.92);
  buildLook.set(cx, 0, cz + (d / 2) * 0.32); // shift the view down so the course sits above the panel
  buildWant.set(cx, height, cz + height * 0.12 + (d / 2) * 0.32);
  if (dt > 0) {
    const k = 1 - Math.exp(-3.5 * dt);
    camera.position.lerp(buildWant, k);
    buildLookNow.lerp(buildLook, k);
  } else {
    camera.position.copy(buildWant);
    buildLookNow.copy(buildLook);
  }
  camera.up.set(0, 0, -1);
  camera.lookAt(buildLookNow);
  camera.up.set(0, 1, 0);
  camera.fov = fov;
  camera.updateProjectionMatrix();
}
