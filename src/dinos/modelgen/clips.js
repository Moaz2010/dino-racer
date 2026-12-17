// OWNER: A (dinos and animation). The skeletal animation clips for every dino.
//
// Required by the contract (docs/agents/dinos-youssef.md):
//   idle, run, shove, attack, hit, stunned, sink, knockout, win
// Extra clips our code uses when present:
//   attack_egg, attack_swipe, attack_roar, attack_meteor   one motion per weapon (dino.playAttack)
//   glide                                                    Pteranodon only: wings open over tar and geysers
//
// Each clip is a pose function sampled into keyframes (makeClip in rig.js). Angles in radians.
// Rotation signs in this rig (dino faces -Z):
//   +X on a leg or arm swings it FORWARD; +X on the head or neck tips the nose UP;
//   the jaw OPENS with -X; +X on a tail bone bends the tail DOWN; +Y turns left (seen from above); +Z rolls.
// Loops (idle, run, stunned, win, glide) only use whole sine cycles, so the last frame equals the first.
// One-shots start at the rest pose; most end there too. sink and knockout END in their final pose on purpose
// (the game holds the last frame).
import * as THREE from 'three';
import { makeClip, TAU, smooth, pulse } from './rig.js';

const sin = Math.sin;
const cos = Math.cos;
const pos = (x) => Math.max(0, x);
const sides = [['L', 1], ['R', -1]];

/** Tail sway: each segment lags behind the one before. */
function tailWave(p, phase, amountY, amountX = 0) {
  p.tail1 = [amountX * cos(phase), amountY * sin(phase + 0.6), 0];
  p.tail2 = [amountX * cos(phase), amountY * 1.2 * sin(phase + 1.2), 0];
  p.tail3 = [amountX * cos(phase), amountY * 1.4 * sin(phase + 1.8), 0];
}

/** Bend the legs (crouch > 0) so the feet stay roughly on the ground while the hips drop. */
function crouchLegs(p, kind, c) {
  for (const [s] of sides) {
    if (kind === 'biped') {
      p[`thigh_${s}`] = [0.5 * c, 0, 0];
      p[`shin_${s}`] = [-0.9 * c, 0, 0];
      p[`foot_${s}`] = [0.4 * c, 0, 0];
    } else {
      p[`thigh_${s}`] = [0.35 * c, 0, 0];
      p[`shin_${s}`] = [-0.6 * c, 0, 0];
      p[`arm_${s}`] = [-0.25 * c, 0, 0];
      p[`forearm_${s}`] = [0.45 * c, 0, 0];
    }
  }
}

// ---------------------------------------------------------------- Pteranodon wing chain
// The wings are modelled spread. For a pose we give each wing bone a target DIRECTION (in the chest frame)
// and turn it into a local rotation, bone after bone (upper arm, forearm, finger).
function wingPoser(rig, tip) {
  const abs = (n) => rig.byName[n].userData.abs.clone();
  const rest = {};
  for (const [s, k] of sides) {
    const sh = abs(`wing_${s}`);
    const el = abs(`forearm_${s}`);
    const wr = abs(`finger_${s}`);
    const tp = new THREE.Vector3(tip[0] * k, tip[1], tip[2]);
    rest[s] = [el.clone().sub(sh).normalize(), wr.clone().sub(el).normalize(), tp.sub(wr).normalize()];
  }
  // Folded (walking on the knuckles): upper arm down and out, forearm down to the ground, finger back along the body.
  const FOLD = [[0.3, -0.93, -0.2], [0.05, -0.99, -0.1], [0.12, 0.55, 1.0]];
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  /**
   * fold 0 = spread, 1 = folded; flap = wings up (+) or down (-) when spread; swing = forward/back
   * step of the folded wing (radians, for walking); flapL/swingL apply only to the left wing if given.
   */
  return (p, { fold = 1, flap = 0, swing = 0, swingR = null }) => {
    for (const [s, k] of sides) {
      const sw = k > 0 ? swing : swingR ?? swing;
      const targets = rest[s].map((r, i) => {
        const spread = r.clone().applyAxisAngle(zAxis, flap * k);
        const folded = new THREE.Vector3(FOLD[i][0] * k, FOLD[i][1], FOLD[i][2]).normalize();
        return spread.lerp(folded, fold).normalize().applyAxisAngle(xAxis, sw * fold);
      });
      const qh = new THREE.Quaternion().setFromUnitVectors(rest[s][0], targets[0]);
      const inv1 = qh.clone().invert();
      const qf = new THREE.Quaternion().setFromUnitVectors(rest[s][1], targets[1].clone().applyQuaternion(inv1));
      const inv2 = qh.clone().multiply(qf).invert();
      const qg = new THREE.Quaternion().setFromUnitVectors(rest[s][2], targets[2].clone().applyQuaternion(inv2));
      p[`wing_${s}`] = qh;
      p[`forearm_${s}`] = qf;
      p[`finger_${s}`] = qg;
    }
    return p;
  };
}

// ---------------------------------------------------------------- idle: breathing, looking around
function idle(kind, wings) {
  return (t, u) => {
    const b = sin(TAU * u);
    const p = {
      hips_offset: [0, 0.012 * (1 + b), 0],
      spine: [0.015 * b, 0, 0],
      chest: [0.03 * b, 0, 0],
      neck: [0.04 * b, 0.12 * sin(TAU * u + 1), 0],
      head: [0.03 * sin(TAU * 2 * u), 0.22 * sin(TAU * u + 1), 0.05 * sin(TAU * u)],
      jaw: [-0.06 * (1 + sin(TAU * 2 * u)) * 0.5, 0, 0],
    };
    tailWave(p, TAU * u, 0.1);
    if (kind === 'biped') {
      for (const [s, k] of sides) {
        p[`thigh_${s}`] = [0.03 * b, 0, 0];
        p[`shin_${s}`] = [-0.05 * b, 0, 0];
        p[`foot_${s}`] = [0.02 * b, 0, 0];
        p[`arm_${s}`] = [0.12 * sin(TAU * u + k), 0, 0];
      }
    }
    if (wings) wings(p, { fold: 1, swing: 0.03 * b });
    return p;
  };
}

// ---------------------------------------------------------------- run: legs, body bob, tail swing
function run(kind, wings) {
  return (t, u) => {
    const ph = TAU * u;
    const p = {
      hips: [-0.06 + 0.03 * cos(2 * ph), 0.06 * sin(ph), 0],
      spine: [0.03 * cos(2 * ph), -0.06 * sin(ph), 0],
      chest: [0.03 * cos(2 * ph), -0.05 * sin(ph), 0],
      neck: [-0.05 * cos(2 * ph), 0.04 * sin(ph), 0],
      head: [0.08 * cos(2 * ph), 0.04 * sin(ph), 0],
      jaw: [-0.12 - 0.05 * sin(2 * ph), 0, 0],
    };
    tailWave(p, ph, 0.2, 0.05);
    if (kind === 'biped') {
      p.hips_offset = [0, 0.08 * Math.abs(sin(ph)), 0];
      for (const [s, k] of sides) {
        const leg = ph + (k > 0 ? 0 : Math.PI);
        const swing = 0.8 * sin(leg);
        const knee = -0.25 - 0.9 * pos(cos(leg)); // bend while the leg swings forward
        p[`thigh_${s}`] = [swing, 0, 0];
        p[`shin_${s}`] = [knee, 0, 0];
        p[`foot_${s}`] = [-(swing + knee) * 0.7, 0, 0]; // keep the foot roughly flat
        p[`arm_${s}`] = [0.35 * sin(leg + Math.PI), 0, 0];
      }
    } else {
      p.hips_offset = [0, 0.05 * Math.abs(sin(ph)), 0];
      for (const [s, k] of sides) {
        const back = ph + (k > 0 ? 0 : Math.PI); // diagonal pairs: back-left with front-right
        const front = back + Math.PI;
        p[`thigh_${s}`] = [0.6 * sin(back), 0, 0];
        p[`shin_${s}`] = [-0.15 - 0.6 * pos(cos(back)), 0, 0];
        p[`arm_${s}`] = [0.55 * sin(front), 0, 0];
        p[`forearm_${s}`] = [-0.1 - 0.6 * pos(cos(front)), 0, 0];
      }
      if (wings) wings(p, { fold: 1, swing: 0.45 * sin(ph + Math.PI), swingR: 0.45 * sin(ph) });
    }
    return p;
  };
}

// ---------------------------------------------------------------- hit: knocked back, head thrown up, wobble
function hit(kind, wings) {
  return (t, u) => {
    const e = pulse(u, 0.12);
    const shake = sin(TAU * 3 * u) * e;
    const p = {
      hips: [0.1 * e, 0, 0.18 * shake],
      spine: [0.15 * e, 0, -0.1 * shake],
      chest: [0.12 * e, 0, 0],
      neck: [0.3 * e, 0.2 * shake, 0],
      head: [0.4 * e, 0, 0.3 * shake],
      jaw: [-0.55 * e, 0, 0],
      tail1: [0.2 * e, 0.4 * shake, 0],
      tail2: [0.1 * e, 0.5 * shake, 0],
      tail3: [0, 0.6 * shake, 0],
    };
    for (const [s, k] of sides) {
      if (kind === 'biped') {
        p[`thigh_${s}`] = [(k > 0 ? 0.3 : -0.2) * e, 0, 0];
        p[`shin_${s}`] = [-0.3 * e, 0, 0];
        p[`foot_${s}`] = [0.1 * e, 0, 0];
        p[`arm_${s}`] = [0.9 * e, 0, 0.4 * k * e];
      } else {
        p[`arm_${s}`] = [0.35 * e, 0, 0];
        p[`forearm_${s}`] = [-0.4 * e, 0, 0];
        p[`thigh_${s}`] = [-0.1 * e, 0, 0];
      }
    }
    if (wings) wings(p, { fold: 1 - 0.6 * e, flap: 0.5 * shake });
    return p;
  };
}

// ---------------------------------------------------------------- stunned: dizzy wobble (loop)
function stunned(kind, wings) {
  return (t, u) => {
    const ph = TAU * u;
    const p = {
      hips: [0.04 * cos(ph), 0, 0.1 * sin(ph)],
      spine: [0, 0, -0.05 * sin(ph)],
      neck: [-0.1, 0.15 * cos(ph), -0.1 * sin(ph)],
      head: [-0.05, 0.3 * sin(ph), 0.22 * cos(ph)],
      jaw: [-0.25, 0, 0],
    };
    tailWave(p, ph + 1, 0.2);
    for (const [s, k] of sides) {
      if (kind === 'biped') p[`arm_${s}`] = [0.2 + 0.2 * sin(ph + k), 0, 0.2 * k];
      else p[`arm_${s}`] = [0.1 * sin(ph + k), 0, 0];
    }
    if (wings) wings(p, { fold: 0.85, flap: 0.12 * sin(ph) });
    return p;
  };
}

// ---------------------------------------------------------------- sink: falling into lava (ends held)
function sink(kind, wings) {
  return (t, u) => {
    const e = smooth(0, 0.25, u);
    const fast = TAU * 4 * u;
    const p = {
      hips: [0.35 * e, 0, 0],
      spine: [0.1 * e, 0, 0],
      chest: [0.1 * e, 0, 0],
      neck: [0.4 * e, 0, 0],
      head: [0.4 * e, 0.2 * sin(fast) * e, 0],
      jaw: [-0.6 * e * (0.7 + 0.3 * sin(fast)), 0, 0],
      tail1: [-0.3 * e, 0.3 * sin(fast) * e, 0],
      tail2: [-0.2 * e, 0.3 * sin(fast + 1) * e, 0],
    };
    for (const [s, k] of sides) {
      const flail = sin(fast + (k > 0 ? 0 : Math.PI));
      if (kind === 'biped') {
        p[`arm_${s}`] = [(1.2 + 0.5 * flail) * e, 0, 0.3 * k * e];
        p[`thigh_${s}`] = [0.5 * flail * e, 0, 0];
        p[`shin_${s}`] = [-0.4 * e, 0, 0];
      } else {
        p[`arm_${s}`] = [(0.7 + 0.4 * flail) * e, 0, 0];
        p[`forearm_${s}`] = [-0.5 * e, 0, 0];
        p[`thigh_${s}`] = [0.3 * flail * e, 0, 0];
      }
    }
    if (wings) wings(p, { fold: 1 - 0.8 * e, flap: 0.6 * sin(fast) * e });
    return p;
  };
}

// ---------------------------------------------------------------- knockout: stagger, then flop on the side (ends held)
function knockout(kind, wings) {
  return (t, u) => {
    const daze = (1 - smooth(0.1, 0.3, u)) * sin(TAU * 3 * u);
    const r = smooth(0.15, 0.6, u);
    const p = {
      hips_offset: [0, -0.45 * r, 0],
      hips: [0, 0.2 * daze, 1.35 * r],
      spine: [0, 0, 0.1 * r],
      neck: [-0.3 * r, 0.3 * daze, 0],
      head: [-0.2 * r, 0.3 * daze, 0.3 * r],
      jaw: [-0.5 * r, 0, 0],
      tail1: [0, 0, 0.2 * r],
      tail2: [0.1 * r, 0, 0],
    };
    for (const [s] of sides) {
      if (kind === 'biped') {
        p[`thigh_${s}`] = [0.4 * r, 0, 0];
        p[`arm_${s}`] = [0.6 * r, 0, 0];
      } else {
        p[`thigh_${s}`] = [0.3 * r, 0, 0];
        p[`arm_${s}`] = [0.4 * r, 0, 0];
      }
    }
    if (wings) wings(p, { fold: 1 - 0.6 * r, flap: -0.4 * r });
    return p;
  };
}

// ---------------------------------------------------------------- win: hop or rear up, roar, tail wag
function win(kind, wings) {
  return (t, u) => {
    const ph = TAU * u;
    const p = {
      neck: [0.3 + 0.05 * sin(2 * ph), 0, 0],
      head: [0.35 + 0.08 * sin(2 * ph), 0.1 * sin(ph), 0],
      jaw: [-0.45 - 0.2 * sin(2 * ph), 0, 0],
    };
    tailWave(p, 2 * ph, 0.3, -0.1);
    if (kind === 'biped' || kind === 'ptero') {
      const hop = pos(sin(ph)); // in the air for the first half of the loop
      p.hips_offset = [0, 0.35 * hop, 0];
      p.spine = [0.12, 0, 0];
      p.chest = [0.1, 0, 0];
      for (const [s, k] of sides) {
        p[`thigh_${s}`] = [0.55 * hop, 0, 0];
        p[`shin_${s}`] = [-0.9 * hop, 0, 0];
        p[`foot_${s}`] = [0.35 * hop, 0, 0];
        p[`arm_${s}`] = [1.0 + 0.35 * sin(2 * ph), 0, 0.3 * k];
      }
      if (wings) wings(p, { fold: 0.1, flap: 0.15 + 0.35 * sin(2 * ph) });
    } else {
      const rear = 0.5 - 0.5 * cos(ph); // rear up on the back legs once per loop
      p.hips = [0.28 * rear, 0, 0];
      p.spine = [0.05 * rear, 0, 0];
      for (const [s] of sides) {
        p[`thigh_${s}`] = [-0.28 * rear, 0, 0];
        p[`shin_${s}`] = [0, 0, 0];
        p[`arm_${s}`] = [0.7 * rear, 0, 0];
        p[`forearm_${s}`] = [-0.8 * rear, 0, 0];
      }
    }
    return p;
  };
}

// ---------------------------------------------------------------- glide (Pteranodon): wings open, lifted, slow flap
function glide(kind, wings) {
  return (t, u) => {
    const ph = TAU * u;
    const p = {
      hips_offset: [0, 0.45 + 0.06 * sin(ph), 0],
      hips: [-0.05, 0, 0.05 * sin(ph)],
      neck: [-0.1, 0, 0],
      head: [-0.05, 0.08 * sin(ph), 0],
    };
    tailWave(p, ph, 0.05);
    for (const [s] of sides) {
      p[`thigh_${s}`] = [-0.8, 0, 0]; // legs trail behind
      p[`shin_${s}`] = [-0.3, 0, 0];
    }
    wings(p, { fold: 0, flap: 0.08 + 0.22 * sin(ph) });
    return p;
  };
}

// ---------------------------------------------------------------- signature attack, one per species
const SIGNATURE = {
  // T-Rex: lean back, then lunge forward with a big snapping bite.
  bite: (kind) => (t, u) => {
    const wind = smooth(0, 0.3, u) * (1 - smooth(0.3, 0.45, u));
    const lunge = smooth(0.3, 0.45, u) * (1 - smooth(0.6, 1, u));
    const open = smooth(0.1, 0.35, u) * (1 - smooth(0.45, 0.52, u));
    return {
      hips_offset: [0, 0, -0.2 * lunge],
      hips: [0.06 * wind - 0.08 * lunge, 0, 0],
      spine: [0.15 * wind - 0.2 * lunge, 0, 0],
      chest: [0.1 * wind - 0.12 * lunge, 0, 0],
      neck: [0.25 * wind - 0.2 * lunge, 0, 0],
      head: [0.3 * wind - 0.25 * lunge, 0, 0],
      jaw: [-0.9 * open, 0, 0],
      tail1: [-0.15 * lunge, 0, 0],
      tail2: [-0.1 * lunge, 0, 0],
      thigh_L: [0.35 * lunge, 0, 0],
      thigh_R: [-0.2 * lunge, 0, 0],
      shin_L: [-0.2 * lunge, 0, 0],
      arm_L: [0.5 * lunge, 0, 0],
      arm_R: [0.5 * lunge, 0, 0],
    };
  },
  // Raptor: crouch, leap with both arms slashing forward and the sickle claws out.
  slash: (kind) => (t, u) => {
    const crouch = smooth(0, 0.2, u) * (1 - smooth(0.2, 0.3, u));
    const air = Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.2) / 0.5)));
    const swipe = smooth(0.25, 0.42, u) * (1 - smooth(0.6, 1, u));
    const p = {
      hips_offset: [0, 0.35 * air - 0.08 * crouch, -0.15 * air],
      hips: [-0.15 * air, 0, 0],
      spine: [0.1 * crouch - 0.1 * swipe, 0, 0],
      neck: [0.2 * crouch - 0.15 * swipe, 0, 0],
      head: [0.15 * crouch - 0.1 * swipe, 0, 0],
      jaw: [-0.7 * swipe, 0, 0],
      tail1: [-0.2 * air, 0, 0],
      tail2: [-0.1 * air, 0, 0],
    };
    for (const [s] of sides) {
      p[`arm_${s}`] = [-0.6 * crouch + 1.5 * swipe, 0, 0];
      p[`thigh_${s}`] = [0.3 * crouch + 0.7 * air, 0, 0];
      p[`shin_${s}`] = [-0.5 * crouch - 1.1 * air, 0, 0];
      p[`foot_${s}`] = [0.2 * crouch + 0.5 * air, 0, 0];
    }
    return p;
  },
  // Triceratops: lower the horns, charge forward, toss the head up.
  charge: (kind) => (t, u) => {
    const down = smooth(0, 0.25, u) * (1 - smooth(0.55, 0.9, u));
    const thrust = smooth(0.28, 0.42, u) * (1 - smooth(0.55, 1, u));
    const toss = smooth(0.42, 0.52, u) * (1 - smooth(0.6, 0.95, u));
    const p = {
      hips_offset: [0, 0, -0.35 * thrust],
      hips: [-0.05 * down, 0, 0],
      spine: [-0.05 * down, 0, 0],
      neck: [-0.25 * down + 0.2 * toss, 0, 0],
      head: [-0.3 * down + 0.45 * toss, 0, 0],
      jaw: [-0.3 * toss, 0, 0],
      tail1: [-0.2 * thrust, 0, 0],
    };
    for (const [s] of sides) {
      p[`arm_${s}`] = [-0.3 * thrust, 0, 0];
      p[`forearm_${s}`] = [0.1 * thrust, 0, 0];
      p[`thigh_${s}`] = [-0.35 * thrust, 0, 0];
      p[`shin_${s}`] = [0.1 * thrust, 0, 0];
    }
    return p;
  },
  // Stegosaurus: wind the spiked tail one way, then whip it hard across.
  tailswipe: (kind) => tailWhip(1),
  // Pteranodon: rear back, then stab forward with the long beak.
  peck: (kind, wings) => (t, u) => {
    const back = smooth(0, 0.25, u) * (1 - smooth(0.25, 0.4, u));
    const stab = smooth(0.25, 0.4, u) * (1 - smooth(0.55, 1, u));
    const p = {
      hips_offset: [0, 0.1 * back, -0.25 * stab],
      hips: [0.1 * back - 0.12 * stab, 0, 0],
      chest: [0.1 * back - 0.1 * stab, 0, 0],
      neck: [0.4 * back - 0.5 * stab, 0, 0],
      head: [0.2 * back - 0.3 * stab, 0, 0],
      jaw: [-0.5 * (back + stab * 0.3), 0, 0],
    };
    wings(p, { fold: 1 - 0.5 * back, flap: 0.3 * back });
    return p;
  },
};

/** Tail whip to one side (Stegosaurus signature, Tail Swipe weapon). strength 1 = full. */
function tailWhip(strength) {
  return (t, u) => {
    const wind = smooth(0, 0.25, u) * (1 - smooth(0.25, 0.42, u));
    const whip = smooth(0.25, 0.42, u) * (1 - smooth(0.55, 1, u));
    const k = strength;
    return {
      hips: [0, k * (0.12 * wind - 0.3 * whip), 0],
      spine: [0, k * (-0.08 * wind + 0.15 * whip), 0],
      chest: [0, k * (-0.05 * wind + 0.1 * whip), 0],
      neck: [0.1 * whip, k * (-0.1 * wind + 0.2 * whip), 0],
      head: [0.15 * whip, k * (-0.1 * wind + 0.2 * whip), 0],
      jaw: [-0.3 * whip, 0, 0],
      tail1: [-0.1 * whip, k * (0.35 * wind - 0.55 * whip), 0],
      tail2: [-0.05 * whip, k * (0.4 * wind - 0.7 * whip), 0],
      tail3: [0, k * (0.45 * wind - 0.8 * whip), 0],
      arm_L: [0, 0, 0.1 * whip],
      arm_R: [0, 0, 0.1 * whip],
    };
  };
}

// ---------------------------------------------------------------- shove (action button), one style per species
const SHOVES = {
  // Raptor: quick forward hop, shoulder first, arms out.
  lunge: (kind) => (t, u) => {
    const l = pulse(u, 0.25);
    const p = {
      hips_offset: [0, 0.12 * l, -0.3 * l],
      hips: [-0.1 * l, 0.25 * l, 0],
      spine: [-0.1 * l, -0.15 * l, 0],
      neck: [-0.15 * l, 0, 0],
      head: [-0.1 * l, 0, 0],
      jaw: [-0.4 * l, 0, 0],
      tail1: [-0.25 * l, 0, 0],
    };
    for (const [s, k] of sides) {
      p[`arm_${s}`] = [1.1 * l, 0, 0.3 * k * l];
      p[`thigh_${s}`] = [(k > 0 ? 0.5 : -0.3) * l, 0, 0];
    }
    return p;
  },
  // Triceratops: horns down, short hard thrust, head flick up.
  horns: (kind) => (t, u) => {
    const down = pulse(u, 0.2);
    const flick = smooth(0.35, 0.5, u) * (1 - smooth(0.5, 1, u));
    const p = {
      hips_offset: [0, 0, -0.35 * down],
      neck: [-0.35 * down + 0.2 * flick, 0, 0],
      head: [-0.35 * down + 0.4 * flick, 0, 0],
      jaw: [-0.2 * flick, 0, 0],
      tail1: [-0.2 * down, 0, 0],
    };
    for (const [s] of sides) {
      p[`arm_${s}`] = [-0.25 * down, 0, 0];
      p[`thigh_${s}`] = [-0.3 * down, 0, 0];
    }
    return p;
  },
  // T-Rex: whole body twists so the heavy tail sweeps round (the long-reach shove), head counters.
  tailspin: (kind) => (t, u) => {
    const swing = sin(Math.PI * smooth(0, 0.75, u)); // out and back in one go
    const y = 0.8 * swing;
    return {
      hips: [0, y, 0],
      spine: [0, -0.3 * y, 0],
      chest: [0, -0.3 * y, 0],
      neck: [0, -0.3 * y, 0],
      head: [0.1 * swing, -0.2 * y, 0],
      jaw: [-0.3 * swing, 0, 0],
      tail1: [-0.1 * swing, 0.4 * y, 0],
      tail2: [0, 0.5 * y, 0],
      tail3: [0, 0.6 * y, 0],
      thigh_L: [0.2 * swing, 0, 0],
      thigh_R: [-0.2 * swing, 0, 0],
    };
  },
  // Pteranodon: snap the wings open with a hop (a wing buffet).
  wings: (kind, wings) => (t, u) => {
    const o = pulse(u, 0.2);
    const p = {
      hips_offset: [0, 0.18 * o, -0.1 * o],
      chest: [0.15 * o, 0, 0],
      neck: [0.2 * o, 0, 0],
      head: [0.15 * o, 0, 0],
      jaw: [-0.5 * o, 0, 0],
    };
    for (const [s] of sides) p[`thigh_${s}`] = [0.3 * o, 0, 0];
    wings(p, { fold: 1 - 0.9 * o, flap: 0.4 * o });
    return p;
  },
  // Stegosaurus: short spiked tail whip with a body barge.
  spikes: (kind) => {
    const whip = tailWhip(0.8);
    return (t, u) => {
      const p = whip(t, Math.min(1, u * 1.2));
      p.hips_offset = [0, 0, -0.15 * pulse(u, 0.3)];
      return p;
    };
  },
};

// ---------------------------------------------------------------- weapon motions (dino.playAttack)
const WEAPON = {
  // Egg Bomb: dip the head, then fling it up and forward, mouth opening on release.
  egg: (kind, wings) => (t, u) => {
    const dip = smooth(0, 0.25, u) * (1 - smooth(0.25, 0.4, u));
    const fling = smooth(0.25, 0.4, u) * (1 - smooth(0.55, 1, u));
    const p = {
      spine: [-0.1 * dip + 0.1 * fling, 0, 0],
      chest: [-0.1 * dip + 0.12 * fling, 0, 0],
      neck: [-0.3 * dip + 0.35 * fling, 0, 0],
      head: [-0.3 * dip + 0.5 * fling, 0, 0],
      jaw: [-0.7 * smooth(0.3, 0.4, u) * (1 - smooth(0.5, 0.8, u)), 0, 0],
      tail1: [0.1 * dip - 0.1 * fling, 0, 0],
    };
    if (kind === 'biped') for (const [s] of sides) p[`arm_${s}`] = [-0.4 * dip + 1.0 * fling, 0, 0];
    if (wings) wings(p, { fold: 1 - 0.3 * fling, flap: 0.2 * fling });
    return p;
  },
  // Tail Swipe: the tail whips to the side (all species).
  swipe: (kind, wings) => {
    const whip = tailWhip(1);
    return (t, u) => {
      const p = whip(t, u);
      if (wings) wings(p, { fold: 1 });
      return p;
    };
  },
  // Roar Wave: head back, jaw wide, chest up, a shake, then back down.
  roar: (kind, wings) => (t, u) => {
    const up = smooth(0, 0.2, u) * (1 - smooth(0.75, 1, u));
    const shake = sin(TAU * 6 * u) * up * 0.6;
    const p = {
      hips: [0.06 * up, 0, 0],
      spine: [0.1 * up, 0, 0],
      chest: [0.15 * up, 0, 0],
      neck: [0.4 * up, 0, 0],
      head: [0.5 * up, 0, 0.12 * shake],
      jaw: [-1.0 * up, 0, 0],
      tail1: [-0.2 * up, 0.15 * shake, 0],
      tail2: [-0.1 * up, 0.2 * shake, 0],
    };
    for (const [s, k] of sides) {
      if (kind === 'biped') p[`arm_${s}`] = [0.8 * up, 0, 0.5 * k * up];
      else if (kind === 'quad') p[`arm_${s}`] = [0.2 * up, 0, 0];
    }
    if (wings) wings(p, { fold: 1 - 0.8 * up, flap: 0.35 * up });
    return p;
  },
  // Speed Meteor: crouch low, then launch forward and stretch out.
  meteor: (kind, wings) => (t, u) => {
    const c = smooth(0, 0.3, u) * (1 - smooth(0.3, 0.42, u));
    const go = smooth(0.3, 0.45, u) * (1 - smooth(0.6, 1, u));
    const p = {
      hips_offset: [0, -0.12 * c + 0.15 * go, -0.2 * go],
      hips: [0.05 * c - 0.1 * go, 0, 0],
      spine: [0.05 * c - 0.15 * go, 0, 0],
      neck: [-0.2 * c - 0.1 * go, 0, 0],
      head: [-0.1 * c + 0.05 * go, 0, 0],
      jaw: [-0.3 * go, 0, 0],
      tail1: [0.1 * c - 0.25 * go, 0, 0],
      tail2: [-0.15 * go, 0, 0],
    };
    crouchLegs(p, kind === 'ptero' ? 'quad' : kind, c - 0.4 * go);
    if (wings) wings(p, { fold: 1 - 0.7 * go, flap: -0.2 * go });
    return p;
  },
};

/** Every clip for one species. `def` comes from species.js: { rig, kind, attack, shove }. */
export function makeClips(rig, def, { wingTip } = {}) {
  const { kind, attack, shove } = def;
  const wings = kind === 'ptero' ? wingPoser(rig, wingTip) : null;
  const legsKind = kind === 'ptero' ? 'quad' : kind; // the Pteranodon walks like a quadruped (wings = front legs)
  const clips = [
    makeClip('idle', 2.4, rig, idle(legsKind, wings)),
    makeClip('run', kind === 'biped' ? 0.6 : 0.5, rig, run(legsKind, wings)),
    makeClip('shove', 0.45, rig, SHOVES[shove](legsKind, wings)),
    makeClip('attack', 0.7, rig, SIGNATURE[attack](legsKind, wings)),
    makeClip('hit', 0.8, rig, hit(legsKind, wings)),
    makeClip('stunned', 0.6, rig, stunned(legsKind, wings)),
    makeClip('sink', 0.7, rig, sink(legsKind, wings)),
    makeClip('knockout', 1.0, rig, knockout(legsKind, wings)),
    makeClip('win', 1.2, rig, win(kind, wings)),
    makeClip('attack_egg', 0.6, rig, WEAPON.egg(kind, wings)),
    makeClip('attack_swipe', 0.7, rig, WEAPON.swipe(kind, wings)),
    makeClip('attack_roar', 0.8, rig, WEAPON.roar(kind, wings)),
    makeClip('attack_meteor', 0.6, rig, WEAPON.meteor(kind, wings)),
  ];
  if (wings) clips.push(makeClip('glide', 1.0, rig, glide(kind, wings)));
  return clips;
}
