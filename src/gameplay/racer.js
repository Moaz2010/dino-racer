// OWNER: C (gameplay). A racer = a dino visual (from A) + arcade handling.
// Player and AI use the SAME physics: they only differ in who fills in `controls`.
//
// controls = { throttle: -1..1, steer: -1..1 (+1 = left), drift: bool }
//
// Handling follows Moaz's prototype spec (numbers were in pixels, 120 px per grid cell; B's grid cell is 12 m,
// so 1 px = 10 cm and every ratio stays the same):
//   1. steer first (3.3 rad/s, less at low speed)
//   2. split the velocity into a forward and a sideways part using the new facing
//   3. forward: accel, brake, top speed, drag (light on throttle, heavy off it)
//   4. sideways: decays at `grip` per second (lower grip = more slide; holding drift lowers it)
//   5. recombine and move; dino-to-dino bumps are circle collisions weighted by mass
// Leaving the road (or lava, a geyser, the canyon gap) = you fall: sink 0.7 s, then respawn 8 m back on the
// centre line, stunned 0.4 s, then a ghost for 1 s. If that spot is off the shared camera, you are out.
import * as THREE from 'three';

const PX = 0.1; // metres per spec pixel (CELL = 12 m = 120 px)

// Live-tunable numbers (see the Tuning panel). Write good values back here.
export const tuning = {
  turnRate: 3.3, // rad/s at full steering
  // Play-test change (17 Dec): the spec's 43 m/s crossed a 12 m cell in 0.28 s, rounds lasted 7 s and the
  // closer race camera could not keep up. 30 m/s (108 km/h) with the same accel-to-top ratio reads clearly.
  accel: 950 * PX * 0.7, // m/s^2 (spec 95)
  brake: 760 * PX * 0.7, // spec 76
  maxSpeed: 430 * PX * 0.7, // m/s (30; spec 43)
  reverseMax: 9,
  dragOn: 0.4, // 1/s while on throttle
  dragOff: 1.6, // 1/s off throttle
  grip: 7, // sideways decay 1/s
  driftGrip: 2.2, // while holding drift
  driftTurn: 1.3, // turn rate multiplier while drifting
  driftMinSpeed: 12,
  driftTier1: 0.7, // seconds of drift for a short boost
  driftTier2: 1.5, // seconds of drift for a long boost
  boostFactor: 1.45, // top speed multiplier while boosting (boost pad, drift, meteor)
  padBoostTime: 0.9,
  tarFactor: 0.45, // top speed multiplier in a tar pit
  gravity: 30,
  edgeMargin: 0.3, // metres past the path edge (44% of a cell from the centre) before you fall
  sinkTime: 0.7,
  respawnBack: 60 * PX, // half a cell back (6 m)
  respawnStun: 0.4,
  ghostTime: 1.0,
  stunTime: 0.7, // spin after a weapon hit (play-test: 1.0 s with the speed cut to 30% sent the victim off screen)
  invulnTime: 1.2, // blink after a weapon hit
  radius: 1.1, // collision circle
  bounce: 0.5, // restitution in dino-to-dino bumps
  shoveRange: 70 * PX, // metres (T-Rex reaches further)
  shoveForce: 420 * PX, // m/s push, times my mass / their mass
  shoveStun: 0.3,
  shoveCooldown: 2.2,
  // Walls (lobby option "Walls: On"): guard rails on both edges. A dino's centre stays this far inside the edge,
  // and bounces off with this restitution (a little speed is scrubbed on a hard hit).
  wallInset: 0.8,
  wallBounce: 0.45,
};

const NO_CONTROLS = { throttle: 0, steer: 0, drift: false };
const tmp = new THREE.Vector3();
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();

const DEFAULT_SPECIES = { speed: 1, mass: 1 };

export function createRacer({ name, dino, species = DEFAULT_SPECIES, isPlayer = false }) {
  return {
    name,
    dino,
    species,
    isPlayer,
    get position() {
      return dino.root.position;
    },
    get mass() {
      return this.species.mass;
    },
    heading: 0, // radians around Y; 0 = facing -Z
    vel: new THREE.Vector3(), // horizontal velocity
    speed: 0, // forward part of vel (HUD, AI, items)
    speedScale: 1, // AI skill and catch-up
    vy: 0,
    groundVy: 0,
    grounded: true,
    airtime: 0,
    drift: { active: false, dir: 0, charge: 0 },
    driftYaw: 0,
    boost: 0,
    boostKind: null, // 'pad' | 'drift' | 'stunt' | 'meteor'
    push: new THREE.Vector3(), // impulses from weapons and shoves, added to vel next step
    stun: 0, // no control (shove 0.3 s, respawn 0.4 s, weapon hit 1 s with a spin)
    spin: false, // spinning (weapon hit)
    invuln: 0, // weapon hits ignored while > 0 (blink)
    ghost: 0, // no collisions, immune to hazards while > 0
    sink: 0, // falling / sinking timer (> 0 = gone from the race for a moment)
    sinkCause: '',
    respawnTimer: 0, // kept for items/AI: > 0 while sinking
    out: false, // out of the round
    offroad: false,
    inTar: false,
    trackIndex: 0,
    furthestIndex: 0,
    lastCheckpointIdx: 0,
    nextCheckpoint: 0,
    finished: false,
    finishTime: 0,
    finishPlace: 0,
    item: null,
    itemHeld: 0,
    shoveCooldown: 0,
    hazardTypes: new Set(),
    forward(out = tmp) {
      return out.set(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    },
  };
}

/** Put a racer at a spawn point with a fresh state for a new round. */
export function resetRacer(racer, spawn, data) {
  racer.position.copy(spawn.position);
  racer.position.y = Math.max(0, data.groundHeight(spawn.position));
  racer.heading = spawn.heading;
  racer.trackIndex = data.centre.nearest(spawn.position);
  racer.furthestIndex = racer.trackIndex;
  racer.lastCheckpointIdx = racer.trackIndex;
  Object.assign(racer, {
    speed: 0, vy: 0, groundVy: 0, grounded: true, airtime: 0, driftYaw: 0, boost: 0, boostKind: null,
    stun: 0, spin: false, invuln: 0, ghost: 0, fresh: 0, sink: 0, sinkCause: '', respawnTimer: 0, out: false,
    awaitingRespawn: false,
    nextCheckpoint: 0, finished: false, finishTime: 0, finishPlace: 0, item: null, itemHeld: 0, shoveCooldown: 0,
  });
  racer.vel.set(0, 0, 0);
  racer.push.set(0, 0, 0);
  racer.drift = { active: false, dir: 0, charge: 0 };
  racer.hazardTypes = new Set();
  racer.dino.root.visible = true;
  racer.dino.root.rotation.set(0, racer.heading, 0);
  racer.dino.setGhost?.(false); // solid on the grid (a respawn ghost from the last round must not carry over)
  racer.dino.setAnimation('idle');
}

/**
 * Weapon hit (Egg Bomb, Tail Swipe, Roar Wave close range, meteor ram): spin for stunTime.
 * Returns false when the racer is protected (spinning, blinking, ghost, gone).
 */
export function hitRacer(racer, pushVelocity, { stun = tuning.stunTime, spin = true } = {}) {
  if (racer.spin || racer.invuln > 0 || racer.ghost > 0 || racer.sink > 0 || racer.out) return false;
  racer.stun = Math.max(racer.stun, stun);
  racer.spin = spin;
  racer.vel.multiplyScalar(0.5);
  racer.boost = 0;
  racer.drift.active = false;
  if (pushVelocity) racer.push.add(pushVelocity);
  if (racer.grounded && spin) {
    racer.grounded = false; // a little hop when hit
    racer.vy = 5;
  }
  return true;
}

/** Start falling (off the road, lava, geyser, canyon gap). The race decides respawn or out after sinkTime. */
export function fall(racer, cause, events) {
  if (racer.sink > 0 || racer.out) return;
  racer.sink = tuning.sinkTime;
  racer.respawnTimer = racer.sink;
  racer.sinkCause = cause;
  racer.drift.active = false;
  racer.boost = 0;
  racer.spin = false;
  if (cause === 'geyser') racer.vy = 12; // tossed up by the blast
  racer.dino.setGhost?.(false);
  racer.dino.setAnimation(cause === 'geyser' ? 'hit' : 'sink');
  events?.push({ type: 'fell', racer, cause });
}

/** Where a fallen racer comes back: half a cell back on the centre line, on a lane that is safe. */
export function respawnPoint(racer, data, back = tuning.respawnBack) {
  const spacing = data.centre.length / Math.max(1, data.centre.count - 1);
  const start = data.spawnIndex ?? 0;
  const i = Math.max(start, Math.round(racer.trackIndex - back / spacing));
  const s = data.centre.at(i);
  const pos = s.pos.clone();
  for (const lane of [0, 3, -3, 5, -5]) {
    pos.copy(s.pos).addScaledVector(s.side, lane);
    const onPath = data.onTrack ? data.onTrack(pos) : !data.lava?.contains(pos);
    if (onPath && !(data.hazardsAt?.(pos, []) || []).length) break;
  }
  pos.y = Math.max(0, data.groundHeight(pos, i));
  return { index: i, position: pos, heading: data.centre.heading(i) };
}

export function respawn(racer, point) {
  racer.position.copy(point.position);
  racer.heading = point.heading;
  racer.trackIndex = point.index;
  racer.vel.set(0, 0, 0);
  racer.push.set(0, 0, 0);
  Object.assign(racer, {
    speed: 0, vy: 0, grounded: true, airtime: 0, sink: 0, respawnTimer: 0, sinkCause: '', spin: false,
    stun: tuning.respawnStun, ghost: tuning.ghostTime + tuning.respawnStun,
    fresh: 3, // seconds the AI leaves a respawned dino alone (stops two AIs shoving each other in forever)
  });
  racer.dino.root.visible = true;
  racer.awaitingRespawn = false;
}

/**
 * One physics step. ctx = { data, events }.
 * `events` collects things the race reacts to (sounds, HUD, points).
 */
export function integrateRacer(racer, controls, dt, { data, events }) {
  const T = tuning;
  const root = racer.dino.root;
  if (racer.out) return;
  // Sunk and waiting for the race to respawn us (or knock us out): do nothing until then. Without this, the
  // second physics substep of the same frame drove the sunk dino on from under the lava and it "fell" again.
  if (racer.awaitingRespawn) return;

  // ---- Falling or sinking: the race respawns us (or knocks us out) when sink reaches 0
  if (racer.sink > 0) {
    racer.sink -= dt;
    racer.respawnTimer = Math.max(racer.sink, 0.0001);
    if (racer.sinkCause === 'geyser') {
      racer.vy -= T.gravity * dt;
      racer.position.y += racer.vy * dt;
      root.rotation.y += 14 * dt;
    } else if (racer.sinkCause === 'gap') {
      racer.position.addScaledVector(racer.vel, dt);
      racer.position.y -= 14 * dt;
    } else {
      racer.position.y -= 2.6 * dt; // sinks into lava / falls off the edge
      racer.position.addScaledVector(racer.vel, dt * 0.3);
    }
    if (racer.sink <= 0) {
      racer.awaitingRespawn = true;
      events?.push({ type: 'sunk', racer });
    }
    return;
  }

  // ---- Timers
  if (racer.stun > 0) {
    racer.stun -= dt;
    if (racer.stun <= 0 && racer.spin) {
      racer.spin = false;
      racer.invuln = T.invulnTime;
    }
  } else if (racer.invuln > 0) racer.invuln -= dt;
  if (racer.ghost > 0) racer.ghost -= dt;
  if (racer.fresh > 0) racer.fresh -= dt;
  if (racer.shoveCooldown > 0) racer.shoveCooldown -= dt;
  if (racer.boost > 0) {
    racer.boost -= dt;
    if (racer.boost <= 0) racer.boostKind = null;
  }
  // Ghost after a respawn: A's see-through pulse in the player colour. Blink after a weapon hit.
  racer.dino.setGhost?.(racer.ghost > 0);
  root.visible = racer.invuln > 0 ? Math.floor(racer.invuln * 12) % 2 === 0 : true;

  const c = racer.stun > 0 || racer.finished ? NO_CONTROLS : controls;

  // ---- Where are we on the course?
  const centre = data.centre;
  racer.trackIndex = centre.nearest(racer.position, racer.trackIndex);
  if (racer.trackIndex > racer.furthestIndex) racer.furthestIndex = racer.trackIndex;
  const fromCentre = data.distanceToCentre ? data.distanceToCentre(racer.position) : Math.abs(centre.lateral(racer.position, racer.trackIndex));
  racer.offroad = fromCentre > data.width / 2 + T.edgeMargin;

  // ---- Obstacles on the course (B's hazardsAt): knock, wall, slow, lava, launch, boost
  applyHazards(racer, data, events);
  if (racer.sink > 0) return;

  // ---- 1. Steer first
  racer.forward(fwd);
  let vf = racer.vel.dot(fwd);
  const d = racer.drift;
  if (!d.active && c.drift && racer.grounded && Math.abs(c.steer) > 0.2 && vf > T.driftMinSpeed) {
    d.active = true;
    d.dir = Math.sign(c.steer);
    d.charge = 0;
    events?.push({ type: 'driftStart', racer });
  }
  if (d.active && (!c.drift || vf < T.driftMinSpeed * 0.7 || racer.stun > 0)) {
    if (racer.stun <= 0 && d.charge >= T.driftTier1) {
      giveBoost(racer, d.charge >= T.driftTier2 ? 1.0 : 0.5, 'drift');
      events?.push({ type: 'boost', racer });
    }
    d.active = false;
  }
  if (d.active && racer.grounded) d.charge += dt;

  const lowSpeed = Math.min(1, Math.abs(vf) / 6);
  let turn = c.steer * T.turnRate * lowSpeed * Math.sign(vf || 1);
  if (d.active) turn = (d.dir * 0.6 + c.steer * 0.6) * T.turnRate * T.driftTurn;
  if (!racer.grounded) turn *= 0.6; // air control
  racer.heading += turn * dt;
  racer.driftYaw = THREE.MathUtils.damp(racer.driftYaw, d.active ? d.dir * 0.4 : 0, 8, dt);

  // ---- 2. Split velocity using the new facing
  racer.forward(fwd);
  right.set(Math.cos(racer.heading), 0, -Math.sin(racer.heading));
  vf = racer.vel.dot(fwd);
  let vs = racer.vel.dot(right);

  // ---- 3. Forward
  let top = T.maxSpeed * racer.speedScale * racer.species.speed;
  if (racer.boost > 0) top *= T.boostFactor;
  if (racer.inTar) top *= T.tarFactor;
  if (racer.grounded) {
    let drag = T.dragOff;
    if (c.throttle > 0) {
      if (vf < top) vf = Math.min(top, vf + T.accel * c.throttle * dt); // throttle never pushes past top speed
      drag = T.dragOn;
    } else if (c.throttle < 0) {
      if (vf > 0) vf = Math.max(0, vf - T.brake * -c.throttle * dt);
      else vf = Math.max(-T.reverseMax, vf - T.accel * 0.4 * dt);
      drag = T.dragOn;
    }
    if (vf < top * 0.98 || c.throttle <= 0) vf -= vf * drag * dt; // drag (at top speed on throttle we hold it)
    if (vf > top) vf = THREE.MathUtils.damp(vf, top, racer.inTar ? 6 : 3, dt); // pushed past it: ease back
    if (racer.boost > 0 && racer.stun <= 0) vf = Math.max(vf, top * 0.95);
    // ---- 4. Sideways grip
    vs *= Math.exp(-(d.active ? T.driftGrip : T.grip) * dt);
  }

  // ---- 5. Recombine and move
  racer.vel.copy(fwd).multiplyScalar(vf).addScaledVector(right, vs).add(racer.push);
  racer.push.set(0, 0, 0);
  racer.speed = racer.vel.dot(fwd);
  if (racer.finished) racer.vel.multiplyScalar(1 - Math.min(1, 1.5 * dt));
  racer.position.addScaledVector(racer.vel, dt);
  if (data.course?.walls) bounceOffWalls(racer, data, events, dt);

  // ---- Vertical: follow the ground, fly off ramp edges, land
  const ground = data.groundHeight(racer.position, racer.trackIndex);
  if (racer.grounded) {
    if (ground > racer.position.y - 0.6 && ground > -50) {
      racer.groundVy = (ground - racer.position.y) / Math.max(dt, 1e-4);
      racer.position.y = ground;
    } else {
      racer.grounded = false; // the ground dropped away: we are flying
      racer.vy = Math.max(0, Math.min(racer.groundVy, 12));
      racer.airtime = 0;
    }
  } else {
    racer.vy -= T.gravity * dt;
    racer.position.y += racer.vy * dt;
    racer.airtime += dt;
    // Land only on a surface we come down onto; deeper means we are falling past its edge (the gap).
    if (racer.position.y <= ground && racer.vy <= 0 && racer.position.y > ground - 1.5) {
      racer.position.y = ground;
      racer.grounded = true;
      racer.groundVy = 0;
      if (racer.airtime > 0.45 && racer.stun <= 0) {
        giveBoost(racer, 0.4, 'stunt');
        events?.push({ type: 'stunt', racer });
      }
      if (racer.airtime > 0.25) events?.push({ type: 'land', racer });
      racer.vy = 0;
      racer.airtime = 0;
    }
  }

  // ---- Falling: off the road, or down the canyon gap
  if (racer.position.y < -2) fall(racer, 'gap', events);
  else if (racer.grounded && racer.offroad && racer.ghost <= 0) fall(racer, 'lava', events); // off the path = into the lava floor
  if (racer.sink > 0) return;

  // ---- Visuals: spin when hit, nose into the drift, animation
  if (racer.spin) root.rotation.y += 12 * dt;
  else root.rotation.y = racer.heading + racer.driftYaw;
  if (racer.finished) racer.dino.setAnimation('win');
  else racer.dino.setAnimation(racer.spin ? 'hit' : racer.stun > 0 ? 'stunned' : Math.abs(racer.speed) > 1 ? 'run' : 'idle');
}

const hazardList = [];
const n = new THREE.Vector3();
const wallP = new THREE.Vector3();
const wallN = new THREE.Vector3();

/**
 * Guard rails: keep the dino's centre inside the path (data.width / 2 - wallInset from the centre line) and
 * bounce its velocity off the rail. The centre line point comes from B's exact closestOnCentre, so corners and
 * the rounded ends behind the start and past the finish all work the same way.
 */
function bounceOffWalls(racer, data, events, dt) {
  const T = tuning;
  const d = data.course.closestOnCentre(racer.position, wallP);
  const limit = data.width / 2 - T.wallInset;
  racer.wallCool = Math.max(0, (racer.wallCool || 0) - dt);
  if (!(d > limit)) return;
  wallN.set(racer.position.x - wallP.x, 0, racer.position.z - wallP.z).divideScalar(d);
  racer.position.x = wallP.x + wallN.x * limit;
  racer.position.z = wallP.z + wallN.z * limit;
  const vn = racer.vel.x * wallN.x + racer.vel.z * wallN.z; // speed into the rail
  if (vn <= 0) return;
  racer.vel.x -= wallN.x * vn * (1 + T.wallBounce);
  racer.vel.z -= wallN.z * vn * (1 + T.wallBounce);
  if (vn > 8) racer.vel.multiplyScalar(0.9); // a hard hit costs a little speed
  if (vn > 5 && racer.wallCool <= 0) {
    racer.wallCool = 0.3;
    events?.push({ type: 'wall', racer, speed: vn, at: racer.position.clone().addScaledVector(wallN, 0.9) });
  }
}

/**
 * Apply B's obstacle effects (src/world/obstacles.js) to a racer, per Moaz's spec:
 *   knock (boulder, swinging log, stomper)  bumper: thrown away hard, short stun
 *   wall  (bone wall)                       solid: pushed out and bounced
 *   slow  (tar pit)                         top speed x0.45 (pteranodon glides over)
 *   lava  (lava strip)                      you fall in
 *   launch (steam geyser)                   erupting: knocks you out (falls), pteranodon glides over
 *   boost (boost pad)                       top speed x1.45 for 0.9 s
 * Pushes { type: 'hazard', kind, effect, racer } once per touch.
 */
function applyHazards(racer, data, events) {
  racer.inTar = false;
  if (!data.hazardsAt) return;
  const seen = new Set();
  const groundY = Math.max(0, data.groundHeight(racer.position, racer.trackIndex));
  const high = racer.position.y - groundY > 2; // high in the air you fly over everything
  const list = high ? [] : data.hazardsAt(racer.position, hazardList);
  const glide = !!racer.species.glide;
  for (const e of list) {
    const first = !racer.hazardTypes.has(e.obstacle);
    seen.add(e.obstacle);
    let hit = first;
    if (e.type === 'wall') {
      racer.position.add(e.push); // solid: slide out of it
      n.copy(e.push).setY(0).normalize();
      const into = racer.vel.dot(n);
      if (into < 0) racer.vel.addScaledVector(n, -1.6 * into); // bounce
    } else if (racer.ghost > 0) {
      hit = false; // ghosts pass through everything else
    } else if (e.type === 'knock') {
      hit = hitRacer(racer, tmp.copy(e.dir).setY(0).normalize().multiplyScalar((e.strength * 1.6) / Math.sqrt(racer.mass)), { stun: 0.5 });
    } else if (e.type === 'slow') {
      if (!glide) racer.inTar = true;
      else hit = false;
    } else if (e.type === 'lava') {
      if (racer.grounded) fall(racer, 'lava', events);
    } else if (e.type === 'launch') {
      if (glide) hit = false;
      else fall(racer, 'geyser', events);
    } else if (e.type === 'boost') {
      giveBoost(racer, tuning.padBoostTime, 'pad');
    }
    if (hit) events?.push({ type: 'hazard', kind: e.obstacle, effect: e.type, racer });
  }
  racer.hazardTypes = seen;
}

export function giveBoost(racer, seconds, kind) {
  if (racer.boost < seconds) {
    racer.boost = seconds;
    racer.boostKind = kind;
  }
}

/** Is this racer on the course and solid (not gone, out or a ghost)? */
export const solid = (r) => !r.out && r.sink <= 0 && r.ghost <= 0;

/**
 * Shove (the action button): push every rival in range away with force x (my mass / their mass) and
 * stun them shortly. Returns the racers it pushed (empty = nobody in range, but the shove still fires).
 */
export function shove(racer, racers) {
  if (racer.shoveCooldown > 0 || racer.stun > 0 || !solid(racer) && racer.ghost <= 0) return null;
  racer.shoveCooldown = tuning.shoveCooldown;
  racer.dino.setAnimation('shove');
  const reach = tuning.shoveRange * (racer.species.shoveReach || 1);
  const hit = [];
  for (const r of racers) {
    if (r === racer || !solid(r)) continue;
    tmp.subVectors(r.position, racer.position).setY(0);
    const dist = tmp.length();
    if (dist > reach + tuning.radius || Math.abs(r.position.y - racer.position.y) > 2) continue;
    if (dist < 0.01) tmp.copy(racer.forward(fwd));
    tmp.normalize();
    r.push.addScaledVector(tmp, tuning.shoveForce * (racer.mass / r.mass));
    r.stun = Math.max(r.stun, tuning.shoveStun * (racer.species.shoveStun || 1));
    r.drift.active = false;
    r.dino.bump?.(1.4 * (racer.mass / r.mass));
    hit.push(r);
  }
  return hit;
}

/**
 * Bumps: circle collisions weighted by mass (heavier dinos move less and shove more).
 * Returns pairs that touched so the race can play a sound or let a meteor ram hit.
 */
export function separateRacers(racers) {
  const minDist = tuning.radius * 2;
  const touched = [];
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const ra = racers[i];
      const rb = racers[j];
      if (!solid(ra) || !solid(rb)) continue;
      const a = ra.position;
      const b = rb.position;
      tmp.subVectors(b, a).setY(0);
      const dist = tmp.length();
      if (dist < 0.0001 || dist >= minDist || Math.abs(a.y - b.y) > 1.5) continue;
      tmp.divideScalar(dist);
      const shareA = rb.mass / (ra.mass + rb.mass); // how much of the overlap A takes
      const overlap = minDist - dist;
      a.addScaledVector(tmp, -overlap * shareA);
      b.addScaledVector(tmp, overlap * (1 - shareA));
      // Exchange velocity along the contact normal (with some bounce).
      const rel = rb.vel.dot(tmp) - ra.vel.dot(tmp);
      if (rel < 0) {
        const j = (-(1 + tuning.bounce) * rel) / (1 / ra.mass + 1 / rb.mass);
        ra.vel.addScaledVector(tmp, -j / ra.mass);
        rb.vel.addScaledVector(tmp, j / rb.mass);
      }
      touched.push([ra, rb]);
    }
  }
  return touched;
}
