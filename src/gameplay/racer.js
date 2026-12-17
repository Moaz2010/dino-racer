// OWNER: C (gameplay). A racer = a dino visual (from A) + arcade kart physics.
// Player and AI use the SAME physics: they only differ in who fills in `controls`.
//
// controls = { throttle: -1..1, steer: -1..1 (+1 = left), drift: bool }
import * as THREE from 'three';

// Live-tunable numbers (see the Tuning panel). Write good values back here.
export const tuning = {
  maxSpeed: 30, // m/s on the road (about 108 km/h)
  accel: 24, // m/s^2 from standstill; fades out near top speed (acceleration curve)
  brake: 40,
  reverseMax: 8,
  drag: 7, // speed lost per second when coasting
  turnRate: 2.3, // rad/s at full steering
  highSpeedSteer: 0.35, // how much steering drops at top speed (0 = none)
  driftMinSpeed: 12,
  driftBase: 0.8, // drift turn rate without steering, as part of turnRate
  driftSteer: 0.5, // extra turn when steering into the drift
  driftSlide: 0.12, // sideways slide while drifting
  driftTier1: 0.7, // seconds of drift for a blue boost
  driftTier2: 1.5, // seconds of drift for an orange boost
  boostFactor: 1.4, // top speed multiplier while boosting
  offroadFactor: 0.5, // top speed multiplier on grass
  lavaMaxSpeed: 9,
  gravity: 30,
  stunTime: 1.0, // seconds spinning after a hit
  invulnTime: 1.5, // seconds of blinking safety after a hit or respawn
  respawnDelay: 1.0,
  offMapMargin: 16, // metres outside the road edge before you respawn
  bump: 7, // how hard racers bounce off each other
};

const NO_CONTROLS = { throttle: 0, steer: 0, drift: false };
const tmp = new THREE.Vector3();
const right = new THREE.Vector3();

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
    speedScale: 1, // AI skill and rubber-banding scale top speed
    vy: 0,
    groundVy: 0,
    grounded: true,
    airtime: 0,
    drift: { active: false, dir: 0, charge: 0 },
    driftYaw: 0,
    boost: 0,
    boostKind: null, // 'blue' | 'orange' | 'stunt' | 'meteor'
    push: new THREE.Vector3(),
    stun: 0,
    invuln: 0,
    respawnTimer: 0,
    offroad: false,
    onLava: false,
    trackIndex: 0,
    lastCheckpointIdx: 0,
    // race state (laps.js)
    completedLaps: 0,
    nextCheckpoint: 1,
    finished: false,
    finishTime: 0,
    finishPlace: 0,
    lapStart: 0,
    lapTimes: [],
    item: null,
    itemHeld: 0,
    forward(out = tmp) {
      return out.set(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    },
  };
}

/** Put a racer at a spawn point with a fresh state. */
export function resetRacer(racer, spawn, data) {
  racer.position.copy(spawn.position);
  racer.heading = spawn.heading;
  racer.trackIndex = data.centre.nearest(spawn.position);
  racer.lastCheckpointIdx = racer.trackIndex;
  Object.assign(racer, {
    speed: 0, vy: 0, groundVy: 0, grounded: true, airtime: 0, driftYaw: 0, boost: 0, boostKind: null,
    stun: 0, invuln: 0, respawnTimer: 0, completedLaps: 0, nextCheckpoint: 1, finished: false,
    finishTime: 0, finishPlace: 0, lapStart: 0, lapTimes: [], item: null, itemHeld: 0,
  });
  racer.drift = { active: false, dir: 0, charge: 0 };
  racer.push.set(0, 0, 0);
  racer.dino.root.visible = true;
  racer.dino.root.rotation.set(0, racer.heading, 0);
  racer.dino.setAnimation('idle');
}

/**
 * Knock a racer out for a moment (Egg Bomb, Tail Swipe, Roar Wave close range, meteor ram).
 * Returns false when the racer is protected (already spinning, blinking or respawning).
 */
export function hitRacer(racer, pushVelocity) {
  if (racer.stun > 0 || racer.invuln > 0 || racer.respawnTimer > 0) return false;
  racer.stun = tuning.stunTime;
  racer.speed *= 0.3;
  racer.boost = 0;
  racer.drift.active = false;
  if (pushVelocity) racer.push.add(pushVelocity);
  if (racer.grounded) {
    racer.grounded = false; // a little hop when hit
    racer.vy = 5;
  }
  return true;
}

function startRespawn(racer, events) {
  racer.respawnTimer = tuning.respawnDelay;
  racer.dino.root.visible = false;
  racer.speed = 0;
  racer.boost = 0;
  racer.drift.active = false;
  events?.push({ type: 'fell', racer });
}

function finishRespawn(racer, data) {
  // Back at the last checkpoint the racer passed (the Make Way rule, but always fair).
  const i = racer.lastCheckpointIdx;
  const s = data.centre.at(i);
  racer.position.copy(s.pos);
  racer.position.y = Math.max(0, data.groundHeight(racer.position));
  racer.heading = data.centre.heading(i);
  racer.trackIndex = i;
  Object.assign(racer, { speed: 0, vy: 0, grounded: true, stun: 0, invuln: tuning.invulnTime });
  racer.push.set(0, 0, 0);
  racer.dino.root.visible = true;
}

/** One physics step. `events` collects things the race reacts to (sounds, HUD). */
export function integrateRacer(racer, controls, dt, { data, lava, events }) {
  const T = tuning;
  const root = racer.dino.root;

  if (racer.respawnTimer > 0) {
    racer.respawnTimer -= dt;
    if (racer.respawnTimer <= 0) {
      finishRespawn(racer, data);
      events?.push({ type: 'respawn', racer });
    }
    return;
  }

  // ---- Timers: stun (spin), invulnerability (blink), boost
  if (racer.stun > 0) {
    racer.stun -= dt;
    if (racer.stun <= 0) racer.invuln = T.invulnTime;
  } else if (racer.invuln > 0) {
    racer.invuln -= dt;
  }
  root.visible = racer.invuln > 0 ? Math.floor(racer.invuln * 12) % 2 === 0 : true;
  if (racer.boost > 0) {
    racer.boost -= dt;
    if (racer.boost <= 0) racer.boostKind = null;
  }

  const c = racer.stun > 0 || racer.finished ? NO_CONTROLS : controls;
  const absSpeed = Math.abs(racer.speed);

  // ---- Where are we on the track?
  const centre = data.centre;
  racer.trackIndex = centre.nearest(racer.position, racer.trackIndex);
  const lateral = centre.lateral(racer.position, racer.trackIndex);
  racer.offroad = Math.abs(lateral) > data.width / 2 + 0.3;
  racer.onLava = !!lava?.contains(racer.position);

  let top = T.maxSpeed * racer.speedScale;
  if (racer.offroad) top *= T.offroadFactor;
  if (racer.boost > 0) top = T.maxSpeed * racer.speedScale * T.boostFactor;
  if (racer.onLava) top = Math.min(top, T.lavaMaxSpeed);

  // ---- Throttle with an acceleration curve (strong at low speed, fades near top speed)
  if (racer.grounded) {
    if (c.throttle > 0) {
      const ratio = top > 0.1 ? Math.max(0, racer.speed) / top : 1;
      racer.speed += T.accel * c.throttle * Math.max(0.15, 1 - ratio * ratio) * dt;
    } else if (c.throttle < 0) {
      if (racer.speed > 0) racer.speed -= T.brake * -c.throttle * dt;
      else racer.speed = Math.max(-T.reverseMax, racer.speed - T.accel * 0.5 * dt);
    } else {
      racer.speed -= Math.sign(racer.speed) * Math.min(absSpeed, T.drag * dt);
    }
    if (racer.speed > top) racer.speed = THREE.MathUtils.damp(racer.speed, top, racer.offroad ? 3 : 1.5, dt);
    if (racer.boost > 0 && racer.stun <= 0) racer.speed = Math.max(racer.speed, top * 0.97);
  }
  if (racer.finished) racer.speed *= 1 - Math.min(1, 1.2 * dt);

  // ---- Drift: hold drift + steer at speed. Longer drift = bigger boost on release.
  const d = racer.drift;
  if (!d.active && c.drift && racer.grounded && Math.abs(c.steer) > 0.2 && racer.speed > T.driftMinSpeed) {
    d.active = true;
    d.dir = Math.sign(c.steer);
    d.charge = 0;
    racer.grounded = false; // small hop to start the drift
    racer.vy = 3.5;
    events?.push({ type: 'driftStart', racer });
  }
  if (d.active) {
    if (!c.drift || racer.speed < T.driftMinSpeed * 0.7 || racer.stun > 0) {
      if (racer.stun <= 0 && d.charge >= T.driftTier1) {
        const orange = d.charge >= T.driftTier2;
        giveBoost(racer, orange ? 1.1 : 0.6, orange ? 'orange' : 'blue');
        events?.push({ type: 'boost', racer, kind: racer.boostKind });
      }
      d.active = false;
    } else if (racer.grounded) {
      d.charge += dt;
    }
  }

  // ---- Steering
  let turn;
  if (d.active) {
    const into = Math.max(0, c.steer * d.dir) - Math.max(0, -c.steer * d.dir) * 0.6;
    turn = d.dir * T.turnRate * (T.driftBase + T.driftSteer * into);
  } else {
    const grip = 1 - T.highSpeedSteer * Math.min(1, absSpeed / T.maxSpeed);
    turn = c.steer * T.turnRate * grip * Math.min(1, absSpeed / 8) * Math.sign(racer.speed || 1);
  }
  if (!racer.grounded) turn *= 0.5; // a little air control
  racer.heading += turn * dt;
  racer.driftYaw = THREE.MathUtils.damp(racer.driftYaw, d.active ? d.dir * 0.45 : 0, 8, dt);

  // ---- Move
  const fwd = racer.forward();
  racer.position.addScaledVector(fwd, racer.speed * dt);
  if (d.active) {
    right.set(Math.cos(racer.heading), 0, -Math.sin(racer.heading));
    racer.position.addScaledVector(right, d.dir * racer.speed * T.driftSlide * dt);
  }
  racer.position.addScaledVector(racer.push, dt);
  racer.push.multiplyScalar(Math.exp(-4 * dt));

  // ---- Vertical: follow the ground, fly off ramp edges, land
  const ground = data.groundHeight(racer.position);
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
    if (racer.position.y <= ground && racer.vy <= 0) {
      racer.position.y = ground;
      racer.grounded = true;
      racer.groundVy = 0;
      // Stunt landing: real airtime gives a small boost (from Make Way's stunt idea).
      if (racer.airtime > 0.45 && racer.stun <= 0) {
        giveBoost(racer, 0.5, 'stunt');
        events?.push({ type: 'stunt', racer });
      }
      if (racer.airtime > 0.25) events?.push({ type: 'land', racer });
      racer.vy = 0;
      racer.airtime = 0;
    }
  }

  // ---- Off the map: respawn at the last checkpoint
  if (racer.position.y < -15 || Math.abs(lateral) > data.width / 2 + T.offMapMargin) {
    startRespawn(racer, events);
    return;
  }

  // ---- Visuals: spin when stunned, nose into the drift, animation
  if (racer.stun > 0) root.rotation.y += 12 * dt;
  else root.rotation.y = racer.heading + racer.driftYaw;
  if (racer.finished && racer.finishPlace <= 3) racer.dino.setAnimation('win');
  else racer.dino.setAnimation(racer.stun > 0 ? 'hit' : absSpeed > 1 ? 'run' : 'idle');
}

export function giveBoost(racer, seconds, kind) {
  if (racer.boost < seconds) {
    racer.boost = seconds;
    racer.boostKind = kind;
  }
}

/**
 * Push overlapping racers apart and bounce them (Make Way style bumps).
 * Returns pairs that touched so the race can play a sound or let a meteor ram hit.
 */
export function separateRacers(racers) {
  const minDist = 2.2;
  const touched = [];
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const ra = racers[i];
      const rb = racers[j];
      if (ra.respawnTimer > 0 || rb.respawnTimer > 0) continue;
      const a = ra.position;
      const b = rb.position;
      tmp.subVectors(b, a).setY(0);
      const dist = tmp.length();
      if (dist > 0.0001 && dist < minDist && Math.abs(a.y - b.y) < 1.5) {
        tmp.divideScalar(dist);
        const overlap = (minDist - dist) / 2;
        a.addScaledVector(tmp, -overlap);
        b.addScaledVector(tmp, overlap);
        ra.push.addScaledVector(tmp, -tuning.bump * 0.5);
        rb.push.addScaledVector(tmp, tuning.bump * 0.5);
        touched.push([ra, rb]);
      }
    }
  }
  return touched;
}
