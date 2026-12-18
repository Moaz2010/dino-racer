// OWNER: C (gameplay). AI racers fill in the same controls as a keyboard or gamepad.
// They follow the racing line with a personal lane and a slow wobble, stay on the road (leaving it means falling),
// steer around tar, bone piles, lava and geyser vents, aim for boost pads, line up straight for the canyon jump,
// shove rivals that come close, use their weapons, and back out when stuck.
import * as THREE from 'three';
import { tuning } from './racer.js';

const target = new THREE.Vector3();
const probe = new THREE.Vector3();
// Scratch vectors for the per-frame checks below (no allocations every frame: no garbage-collector hitches).
const fwdTmp = new THREE.Vector3();
const toTmp = new THREE.Vector3();
/** Corner speeds (m/s) the AI slows to: gentle bends .. sharp corners and S-bends. */
export const AI_CORNER = { fast: 25, slow: 13 }; // scaled with the 30 m/s top speed (was 30 / 17)
const AVOID = new Set(['tar', 'bones', 'geyser', 'lava', 'stomper', 'log', 'bumper']);

export function createAIBrain({ skill = 0.9, lane = 0, phase = Math.random() * 10 } = {}) {
  return { skill, lane, phase, rlIndex: -1, stuck: 0, reverse: 0, controls: { throttle: 0, steer: 0, drift: false } };
}

/** How far from each hazard's centre the AI keeps its target (metres). */
const AVOID_R = { tar: 5, log: 4.4, bumper: 4.2, geyser: 4.8, bones: 4.2, lava: 3.6 };

/** Is a point bad to drive through (a hazard nearby or off the road)? Pure geometry: it never "touches" a hazard. */
function bad(data, p, i) {
  if (Math.abs(data.centre.lateral(p, i)) > data.width / 2 - 1.0) return true;
  for (const o of data.obstacles) {
    if (!AVOID.has(o.type)) continue;
    const r = AVOID_R[o.type] || 3.6;
    const dx = o.position.x - p.x;
    const dz = o.position.z - p.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

/** Largest change of road direction (radians) between sample i and i + n. */
function turnWithin(data, i, n) {
  let most = 0;
  const h0 = data.centre.heading(i);
  for (let k = 2; k <= n; k += 2) {
    let dh = data.centre.heading(i + k) - h0;
    dh = Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh)));
    most = Math.max(most, dh);
  }
  return most;
}

/** gap: metres the race leader is ahead of this AI (0 when this AI leads). */
export function updateAIControls(racer, brain, dt, time, data, gap = 0) {
  const c = brain.controls;
  const rl = data.racingLine;
  brain.rlIndex = rl.nearest(racer.position, brain.rlIndex);

  // Backing out after getting stuck.
  if (brain.reverse > 0) {
    brain.reverse -= dt;
    c.throttle = -1;
    c.steer = brain.reverseSteer;
    c.drift = false;
    return c;
  }

  let look = 5 + Math.floor(Math.abs(racer.speed) * 0.28);
  const ai = racer.trackIndex;
  const nearGap = data.gaps.some((g) => g.start - ai > -2 && g.start - ai < 45);
  const wobble = nearGap ? 0 : Math.sin(time * 0.35 + brain.phase) * 1.0;
  let s = rl.at(brain.rlIndex + look);
  target.copy(s.pos).addScaledVector(s.side, nearGap ? 0 : brain.lane + wobble);
  // Never aim across the lava: if the straight line to the target leaves the path (cutting the inside of a tight
  // corner, typical right after a slow respawn), aim closer. Play-test: AIs fell in at the same corner forever.
  if (data.distanceToCentre) {
    const edge = data.width / 2 - 0.8;
    const cuts = () => [0.33, 0.66].some((t) => data.distanceToCentre(probe.lerpVectors(racer.position, target, t)) > edge);
    while (look > 2 && cuts()) {
      look -= 2;
      s = rl.at(brain.rlIndex + look);
      target.copy(s.pos).addScaledVector(s.side, nearGap ? 0 : (brain.lane + wobble) * 0.5);
    }
  }

  // Boost pad ahead and reachable: go for it, unless a corner follows right after it (a boost into a corner
  // throws you into the lava: play-test, Fri 18, AIs looped pad -> lava -> respawn -> pad forever).
  for (const o of data.obstacles) {
    if (o.type !== 'boostpad') continue;
    const ahead = o.index - ai;
    if (ahead > 3 && ahead < 22 && turnWithin(data, o.index, 26) < 0.3) {
      target.copy(o.position);
      break;
    }
  }

  // Dodge hazards: try lanes across the road (closest to the wanted lane first) until the target and two probe
  // points on the way there are all clear. The lanes reach close to the edge: a bumper or log in the middle
  // leaves only a narrow gap on one side.
  let dodging = false;
  if (!nearGap) {
    const ti0 = data.centre.nearest(target, ai);
    const want = data.centre.lateral(target, ti0);
    const lanes = [want, 0, -2.4, 2.4, -3.9, 3.9].sort((a, b) => Math.abs(a - want) - Math.abs(b - want));
    const tS = data.centre.at(ti0);
    for (const lane of lanes) {
      target.copy(tS.pos).addScaledVector(tS.side, lane);
      let clear = !bad(data, target, ti0);
      for (const f of [0.3, 0.65]) {
        if (!clear) break;
        const pi = ai + Math.round((ti0 - ai) * f);
        const ps = data.centre.at(pi);
        probe.copy(ps.pos).addScaledVector(ps.side, lane);
        clear = !bad(data, probe, pi);
      }
      if (clear) {
        dodging = Math.abs(lane - want) > 0.5;
        break;
      }
    }
  }

  // Keep the target inside the road (the edge is a drop); a dodge may use the outer metre.
  const ci = data.centre.nearest(target, ai);
  const lat = data.centre.lateral(target, ci);
  const maxLat = data.width / 2 - (dodging ? 1.1 : 2);
  if (Math.abs(lat) > maxLat) target.addScaledVector(data.centre.at(ci).side, Math.sign(lat) * maxLat - lat);

  const dx = target.x - racer.position.x;
  const dz = target.z - racer.position.z;
  let diff = Math.atan2(-dx, -dz) - racer.heading;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // wrap to -PI..PI

  // Also correct for sideways slide drifting us towards the edge.
  const myLat = data.centre.lateral(racer.position, ai);
  const edge = Math.abs(myLat) / (data.width / 2);
  c.steer = THREE.MathUtils.clamp(diff * 3, -1, 1);
  c.throttle = Math.abs(diff) > 0.75 ? 0.2 : edge > 0.8 && Math.abs(diff) > 0.3 ? 0.5 : 1;

  // Brake for corners: how much does the road turn in the next stretch? (B's corners are tight quarter circles.)
  let turnAhead = 0;
  const reach = 8 + Math.floor(Math.max(0, racer.speed) * 0.45);
  for (let k = 2; k <= reach; k += 2) {
    let dh = data.centre.heading(ai + k) - data.centre.heading(ai);
    dh = Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh)));
    turnAhead = Math.max(turnAhead, dh);
  }
  const cornerSpeed = turnAhead > 0.25 ? THREE.MathUtils.lerp(AI_CORNER.fast, AI_CORNER.slow, Math.min(1, (turnAhead - 0.25) / 1.1)) : Infinity;
  if (racer.speed > cornerSpeed + 3) c.throttle = -1;
  else if (racer.speed > cornerSpeed) c.throttle = 0;
  if (nearGap) c.throttle = 1;
  c.drift = false;

  // Catch-up: faster when behind the leader (up to +22% at about 18 m), so the pack stays on the shared screen.
  // (Was +15% at 20 m; with the closer camera AI stragglers dropped out too early.)
  const band = THREE.MathUtils.clamp(gap * 0.012, 0, 0.22);
  racer.speedScale = brain.skill * (1 + band);

  // Stuck (against a bone pile, or facing the wrong way)? Back out for a moment.
  if (Math.abs(racer.speed) < 2 && racer.stun <= 0 && racer.sink <= 0) brain.stuck += dt;
  else brain.stuck = 0;
  if (brain.stuck > 1.2) {
    brain.stuck = 0;
    brain.reverse = 0.7;
    brain.reverseSteer = -Math.sign(diff || 1);
  }
  return c;
}

/**
 * Should the AI shove now? Not in the first moments of the race (no grid wipe-outs). Then: when the shove would
 * push a rival off the edge of the path, or a rival blocks it just ahead. A small chance per second keeps it
 * from firing the instant anyone is in range.
 */
export function aiWantsShove(racer, racers, data, dt, raceTime) {
  // Not in the first 6 s: at 2.5 s one AI shove used to knock three dinos off the start straight at once.
  if (racer.shoveCooldown > 0 || racer.stun > 0 || raceTime < 6 || racer.fresh > 1.5) return false;
  const reach = tuning.shoveRange * (racer.species.shoveReach || 1);
  const fwd = racer.forward(fwdTmp);
  for (const r of racers) {
    if (r === racer || r.out || r.sink > 0 || r.ghost > 0 || r.fresh > 0) continue;
    const to = toTmp.subVectors(r.position, racer.position).setY(0);
    const dist = to.length();
    if (dist > reach || dist < 0.01) continue;
    to.normalize();
    // Where would the shove leave them? (push decays at the grip rate: travel = speed / grip)
    const travel = (tuning.shoveForce * (racer.mass / r.mass)) / tuning.grip;
    const side = data.centre.at(r.trackIndex).side;
    const lat = data.centre.lateral(r.position, r.trackIndex) + to.dot(side) * travel;
    const offEdge = Math.abs(lat) > data.width / 2;
    const blocking = to.dot(fwd) > 0.8 && dist < 4;
    if ((offEdge && Math.random() < 1.2 * dt) || (blocking && Math.random() < 1.0 * dt)) return true;
  }
  return false;
}

/** Should the AI use its weapon right now? Simple rules per item. */
export function aiWantsItem(racer, racers) {
  if (!racer.item || racer.stun > 0 || racer.sink > 0) return false;
  if (racer.itemHeld > 8) return true; // do not hoard
  const fwd = racer.forward(fwdTmp);
  let near = 0;
  for (const r of racers) {
    if (r === racer || r.out || r.sink > 0) continue;
    const to = toTmp.subVectors(r.position, racer.position).setY(0);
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
