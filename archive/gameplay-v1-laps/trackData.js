// OWNER: C (gameplay). Turns the track (B) into gameplay data.
//
// If B's track_main.glb is loaded (track.model), it reads these named empties from it:
//   path_000...        road centre line in driving order (required for .glb tracks); width in path_000 custom prop
//   racingline_000...  optional ideal line for the AI
//   checkpoint_00...   checkpoints in order (00 = start/finish line)
//   spawn_0..spawn_3   starting grid, the empty's -Z axis = driving direction (spawn_0 = player)
//   itembox_0...       item box positions
//   mesh "collision"   ground height (ramps and jumps come from its shape)
// Anything missing falls back to the grey-box data below, so the game always runs.
import * as THREE from 'three';
import { createPath } from './path.js';

const CHECKPOINTS = 8;

export function buildTrackData(track, scene) {
  const model = track.model || null;
  model?.updateMatrixWorld(true);

  const named = (prefix) => {
    const list = [];
    model?.traverse((o) => {
      if (o.name.startsWith(prefix)) list.push(o);
    });
    return list.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  };
  const worldPos = (o) => o.getWorldPosition(new THREE.Vector3()).setY(0);

  // ---- Centre line and width
  const pathEmpties = named('path_');
  const fromModel = pathEmpties.length >= 8;
  const centre = createPath(fromModel ? pathEmpties.map(worldPos) : track.samples.map((s) => s.pos.clone()));
  const width = (fromModel && pathEmpties[0].userData?.width) || track.width || 14;
  const n = centre.count;

  // ---- Racing line (AI)
  const rlEmpties = named('racingline_');
  const racingLine = createPath(rlEmpties.length >= 8 ? rlEmpties.map(worldPos) : greyBoxRacingLine(centre, width));

  // ---- Checkpoints (as indices on the centre line)
  let checkpoints = named('checkpoint_').map((o) => centre.nearest(worldPos(o)));
  if (checkpoints.length < 3) checkpoints = Array.from({ length: CHECKPOINTS }, (_, i) => Math.floor((i * n) / CHECKPOINTS));

  // ---- Spawn grid: staggered behind the start line; nobody right behind the player (camera view)
  let spawns = named('spawn_').map((o) => {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));
    return { position: worldPos(o), heading: Math.atan2(-dir.x, -dir.z) };
  });
  if (spawns.length < 4) {
    const spacing = centre.length / n;
    const start = checkpoints[0];
    const rows = [4, 7.5, 11, 14.5];
    const lanes = [4, -4, 0, -4];
    spawns = [0, 1, 2, 3].map((k) => {
      const i = start - Math.round(rows[k] / spacing);
      const s = centre.at(i);
      const lane = lanes[k];
      return { position: s.pos.clone().addScaledVector(s.side, lane), heading: centre.heading(i) };
    });
  }

  // ---- Item boxes: rows of 4 across the road
  let itemSpots = named('itembox_').map((o) => o.getWorldPosition(new THREE.Vector3()).setY(1.2));
  if (!itemSpots.length) {
    for (const f of [0.3, 0.68]) {
      const s = centre.at(Math.floor(f * n));
      for (const lane of [-4.5, -1.5, 1.5, 4.5]) itemSpots.push(s.pos.clone().addScaledVector(s.side, lane).setY(1.2));
    }
  }

  // ---- Ground height: collision mesh from the .glb, else flat ground plus one grey-box ramp
  const collision = model?.getObjectByName('collision') || null;
  const ramps = collision ? [] : [makeRamp(scene, centre, Math.floor(0.5 * n), 3.5)];
  const raycaster = new THREE.Raycaster();
  raycaster.far = 60;
  const origin = new THREE.Vector3();
  const DOWN = new THREE.Vector3(0, -1, 0);

  function groundHeight(pos) {
    if (collision) {
      origin.set(pos.x, pos.y + 3, pos.z);
      raycaster.set(origin, DOWN);
      const hit = raycaster.intersectObject(collision, true)[0];
      return hit ? hit.point.y : -100; // nothing below = off the map
    }
    for (const r of ramps) {
      const h = r.heightAt(pos);
      if (h > 0) return h;
    }
    return 0;
  }

  return { centre, racingLine, width, checkpoints, spawns, itemSpots, groundHeight, fromModel };
}

/** Grey-box racing line: shift the centre line towards the inside of each corner, then smooth it. */
function greyBoxRacingLine(centre, width) {
  const n = centre.count;
  const maxShift = width / 2 - 2.5;
  let shift = centre.samples.map((s, i) => {
    const ahead = centre.at(i + 10).tangent;
    const turn = ahead.dot(s.side); // > 0 means the road turns right
    return THREE.MathUtils.clamp(turn * 14, -maxShift, maxShift);
  });
  for (let pass = 0; pass < 3; pass++) {
    shift = shift.map((_, i) => {
      let sum = 0;
      for (let k = -12; k <= 12; k++) sum += shift[(i + k + n) % n];
      return sum / 25;
    });
  }
  return centre.samples.map((s, i) => s.pos.clone().addScaledVector(s.side, shift[i]));
}

/** A grey-box wedge ramp on one side of the road (B replaces it with the collision mesh). */
function makeRamp(scene, centre, index, lateral, { length = 10, width = 6, height = 1.8 } = {}) {
  const s = centre.at(index);
  const dir = s.tangent.clone();
  const side = s.side.clone();
  const start = s.pos.clone().addScaledVector(side, lateral).addScaledVector(dir, -length / 2);

  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(length, 0), new THREE.Vector2(length, height)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geo.translate(0, 0, -width / 2);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe0a030, roughness: 0.8 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.position.copy(start);
  mesh.rotation.y = Math.atan2(-dir.z, dir.x); // local X runs along the road
  mesh.name = 'greybox_ramp';
  scene.add(mesh);

  const rel = new THREE.Vector3();
  return {
    heightAt(pos) {
      rel.subVectors(pos, start);
      const along = rel.x * dir.x + rel.z * dir.z;
      const across = rel.x * side.x + rel.z * side.z;
      if (along < 0 || along > length || Math.abs(across) > width / 2) return 0;
      return (along / length) * height;
    },
  };
}
