// OWNER: A (dinos and animation). The four original low-poly dinosaurs, built from simple shapes.
//
// Coordinates are metres in model space: Y up, the dino faces -Z (head at negative Z), feet on y = 0.
// Each species lists its bones (skeleton) and its parts (shapes glued to bones), then build.mjs
// scales it to the target size, adds the five clips from clips.js and exports a .glb.
// Body colours avoid red, orange and grey-brown, so a dino never blends into the lava or the stone path
// (docs/agents/dinos-youssef.md). Parts marked ACCENT are white-ish in the file and get the PLAYER'S colour
// in the game (red, blue, yellow, green): a saddle on every dino plus one species feature
// (T-Rex back scutes, Raptor crest, Triceratops frill, Pteranodon head crest, Stegosaurus plates).
import * as THREE from 'three';
import { RigBuilder, blob, box, tube, spike, plate } from './rig.js';

const EYE = 0x161616;
const ACCENT = { accent: true }; // goes into the player-colour mesh
const A_MAIN = 0xffffff; // accent shades (multiplied by the player colour)
const A_DARK = 0xc4c4c4;

/** A saddle with a small horn on the back: the player's colour, visible from the high camera. */
function saddle(rig, bone, y, z, w, d) {
  rig.add(bone, blob([w, 0.14, d], [0, y, z], [0, 0, 0], [8, 4]), A_MAIN, ACCENT);
  rig.add(bone, blob([w * 0.3, 0.14, d * 0.22], [0, y + 0.08, z - d * 0.38], [0, 0, 0], [6, 3]), A_DARK, ACCENT);
}
const MOUTH = 0x8c2f2f;
const IVORY = 0xf1e8d2;

// Biped skeleton (T-Rex, Raptor). Bone names are shared so clips.js can animate any biped.
function bipedBones(rig, p) {
  rig
    .bone('root', null, [0, 0, 0])
    .bone('hips', 'root', p.hips)
    .bone('spine', 'hips', p.spine)
    .bone('chest', 'spine', p.chest)
    .bone('neck', 'chest', p.neck)
    .bone('head', 'neck', p.head)
    .bone('jaw', 'head', p.jaw)
    .bone('tail1', 'hips', p.tail1)
    .bone('tail2', 'tail1', p.tail2)
    .bone('tail3', 'tail2', p.tail3);
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const m = (a) => [a[0] * s, a[1], a[2]];
    rig
      .bone(`thigh_${side}`, 'hips', m(p.thigh))
      .bone(`shin_${side}`, `thigh_${side}`, m(p.shin))
      .bone(`foot_${side}`, `shin_${side}`, m(p.foot))
      .bone(`arm_${side}`, 'chest', m(p.arm));
  }
}

// Quadruped skeleton (Triceratops, Stegosaurus): back legs thigh/shin, front legs arm/forearm.
function quadBones(rig, p) {
  rig
    .bone('root', null, [0, 0, 0])
    .bone('hips', 'root', p.hips)
    .bone('spine', 'hips', p.spine)
    .bone('chest', 'spine', p.chest)
    .bone('neck', 'chest', p.neck)
    .bone('head', 'neck', p.head)
    .bone('jaw', 'head', p.jaw)
    .bone('tail1', 'hips', p.tail1)
    .bone('tail2', 'tail1', p.tail2)
    .bone('tail3', 'tail2', p.tail3);
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const m = (a) => [a[0] * s, a[1], a[2]];
    rig
      .bone(`thigh_${side}`, 'hips', m(p.thigh))
      .bone(`shin_${side}`, `thigh_${side}`, m(p.shin))
      .bone(`arm_${side}`, 'chest', m(p.arm))
      .bone(`forearm_${side}`, `arm_${side}`, m(p.forearm));
  }
}

/** A pair of eyes glued to the head: white ball + dark pupil. */
function addEyes(rig, x, y, z, r = 0.07) {
  for (const s of [1, -1]) {
    rig.add('head', blob([r * 1.6, r * 2, r * 2], [x * s, y, z], [0, 0, 0], [6, 4]), 0xf4f1e6);
    rig.add('head', blob([r * 0.9, r * 1.3, r * 1.2], [(x + r * 0.55) * s, y + r * 0.1, z - r * 0.25], [0, 0, 0], [5, 4]), EYE);
  }
}

/** A row of teeth (small downward cones) on both sides. */
function addTeeth(rig, bone, x, y, zs, len, up = false) {
  for (const s of [1, -1]) {
    for (const z of zs) {
      const a = [x * s, y, z];
      const b = [x * s, y + (up ? len : -len), z];
      rig.add(bone, spike(a, b, len * 0.35, 4), IVORY);
    }
  }
}

// ---------------------------------------------------------------- T-Rex: big head, tiny arms
function trex() {
  const C = { main: 0x4f9e3c, belly: 0xdcd38e, dark: 0x2e6a2a };
  const rig = new RigBuilder('dino_trex');
  bipedBones(rig, {
    hips: [0, 1.15, 0.15], spine: [0, 1.3, -0.3], chest: [0, 1.42, -0.65], neck: [0, 1.55, -0.85],
    head: [0, 1.72, -1.0], jaw: [0, 1.6, -1.05], tail1: [0, 1.2, 0.55], tail2: [0, 1.15, 0.95],
    tail3: [0, 1.08, 1.3], thigh: [0.36, 1.08, 0.15], shin: [0.38, 0.6, 0.3], foot: [0.38, 0.12, 0.1],
    arm: [0.3, 1.32, -0.8],
  });
  // Body
  rig.add('hips', blob([0.95, 0.95, 1.0], [0, 1.22, 0.15]), C.main);
  rig.add('spine', blob([1.0, 1.0, 0.95], [0, 1.3, -0.3]), C.main);
  rig.add('spine', blob([0.74, 0.6, 0.9], [0, 1.06, -0.32]), C.belly);
  rig.add('chest', blob([0.82, 0.86, 0.72], [0, 1.46, -0.66]), C.main);
  rig.add('chest', blob([0.56, 0.5, 0.5], [0, 1.28, -0.76]), C.belly);
  rig.add('neck', blob([0.56, 0.62, 0.58], [0, 1.64, -0.92]), C.main);
  // Head: big skull, brow ridges, eyes, teeth; jaw with a red mouth
  rig.add('head', blob([0.62, 0.5, 0.98], [0, 1.84, -1.28], [0.08, 0, 0]), C.main);
  rig.add('head', blob([0.5, 0.3, 0.5], [0, 1.74, -1.66]), C.main);
  for (const s of [1, -1]) rig.add('head', blob([0.18, 0.1, 0.32], [0.19 * s, 2.03, -1.18], [0, 0.2 * s, 0], [5, 4]), C.dark);
  addEyes(rig, 0.27, 1.92, -1.2, 0.06);
  addTeeth(rig, 'head', 0.2, 1.62, [-1.3, -1.48, -1.66], 0.09);
  rig.add('jaw', blob([0.5, 0.2, 0.82], [0, 1.53, -1.38]), C.belly);
  rig.add('jaw', blob([0.4, 0.06, 0.66], [0, 1.62, -1.38], [0, 0, 0], [6, 3]), MOUTH);
  // Back scutes and tail
  for (const [bone, z, y] of [['chest', -0.62, 1.86], ['spine', -0.3, 1.78], ['hips', 0.08, 1.68], ['hips', 0.4, 1.6], ['tail1', 0.72, 1.48]]) {
    rig.add(bone, spike([0, y - 0.05, z], [0, y + 0.12, z + 0.08], 0.09, 4), A_MAIN, ACCENT);
  }
  saddle(rig, 'spine', 1.79, -0.22, 0.62, 0.55);
  rig.add('tail1', blob([0.64, 0.6, 0.85], [0, 1.2, 0.68]), C.main);
  rig.add('tail2', blob([0.42, 0.42, 0.75], [0, 1.14, 1.05]), C.main);
  rig.add('tail3', spike([0, 1.1, 1.3], [0, 1.08, 1.8], 0.17, 6), C.main);
  // Legs
  rig.pair('thigh', (s) => blob([0.38, 0.72, 0.6], [0.4 * s, 0.92, 0.2]), C.main);
  rig.pair('shin', (s) => tube([0.4 * s, 0.66, 0.3], [0.4 * s, 0.14, 0.1], 0.13, 0.09), C.main);
  rig.pair('foot', (s) => box([0.26, 0.12, 0.42], [0.4 * s, 0.06, -0.04]), C.dark);
  for (const dx of [-0.08, 0, 0.08]) {
    rig.pair('foot', (s) => spike([(0.4 + dx) * s, 0.06, -0.24], [(0.4 + dx) * s, 0.02, -0.36], 0.04, 4), IVORY);
  }
  // Tiny arms with two claws
  rig.pair('arm', (s) => tube([0.3 * s, 1.34, -0.8], [0.36 * s, 1.14, -0.98], 0.065, 0.045), C.main);
  for (const dx of [-0.03, 0.03]) rig.pair('arm', (s) => spike([(0.36 + dx) * s, 1.14, -0.98], [(0.37 + dx) * s, 1.06, -1.06], 0.02, 3), IVORY);
  return { rig, kind: 'biped', attack: 'bite', shove: 'tailspin', accent: C.dark };
}

// ---------------------------------------------------------------- Raptor: slim, long tail, crest, sickle claws
function raptor() {
  const C = { main: 0x3b7dd8, belly: 0xd3e2f2, dark: 0x22467d, crest: 0xf2b33d };
  const rig = new RigBuilder('dino_raptor');
  bipedBones(rig, {
    hips: [0, 0.98, 0.1], spine: [0, 1.04, -0.2], chest: [0, 1.1, -0.45], neck: [0, 1.18, -0.6],
    head: [0, 1.5, -0.8], jaw: [0, 1.44, -0.86], tail1: [0, 1.02, 0.42], tail2: [0, 1.04, 0.85],
    tail3: [0, 1.06, 1.22], thigh: [0.22, 0.94, 0.1], shin: [0.25, 0.54, 0.26], foot: [0.25, 0.12, 0.05],
    arm: [0.2, 1.02, -0.55],
  });
  rig.add('hips', blob([0.56, 0.6, 0.72], [0, 1.0, 0.1]), C.main);
  rig.add('spine', blob([0.6, 0.58, 0.66], [0, 1.04, -0.2]), C.main);
  rig.add('spine', blob([0.44, 0.34, 0.6], [0, 0.88, -0.22]), C.belly);
  rig.add('chest', blob([0.5, 0.56, 0.5], [0, 1.1, -0.46]), C.main);
  rig.add('neck', tube([0, 1.12, -0.55], [0, 1.5, -0.8], 0.15, 0.11), C.main);
  rig.add('head', blob([0.34, 0.3, 0.64], [0, 1.57, -0.98], [0.1, 0, 0]), C.main);
  rig.add('jaw', blob([0.26, 0.11, 0.5], [0, 1.44, -1.02]), C.belly);
  rig.add('jaw', blob([0.2, 0.04, 0.4], [0, 1.49, -1.02], [0, 0, 0], [6, 3]), MOUTH);
  addEyes(rig, 0.14, 1.63, -0.94, 0.045);
  addTeeth(rig, 'head', 0.1, 1.49, [-1.05, -1.17], 0.05);
  // Feather crest on head and neck
  for (const [bone, a, b] of [
    ['head', [0, 1.68, -0.92], [0, 1.86, -0.8]],
    ['head', [0, 1.66, -0.8], [0, 1.82, -0.66]],
    ['neck', [0, 1.42, -0.72], [0, 1.56, -0.58]],
    ['neck', [0, 1.3, -0.64], [0, 1.42, -0.5]],
  ]) rig.add(bone, spike(a, b, 0.06, 4), A_MAIN, ACCENT);
  saddle(rig, 'spine', 1.3, -0.12, 0.44, 0.42);
  // Stripes on the back
  for (const [bone, z, y] of [['chest', -0.45, 1.36], ['spine', -0.2, 1.31], ['hips', 0.08, 1.29], ['hips', 0.32, 1.22], ['tail1', 0.55, 1.16]]) {
    rig.add(bone, blob([0.42, 0.06, 0.1], [0, y, z], [0, 0, 0], [6, 3]), C.dark);
  }
  rig.add('tail1', blob([0.38, 0.36, 0.62], [0, 1.02, 0.47]), C.main);
  rig.add('tail2', blob([0.24, 0.22, 0.6], [0, 1.04, 0.88]), C.main);
  rig.add('tail3', spike([0, 1.05, 1.15], [0, 1.07, 1.6], 0.1, 5), C.main);
  for (const s of [1, -1]) rig.add('tail3', spike([0.03 * s, 1.08, 1.4], [0.15 * s, 1.1, 1.62], 0.04, 3), A_DARK, ACCENT);
  // Legs with a sickle claw
  rig.pair('thigh', (s) => blob([0.24, 0.5, 0.42], [0.26 * s, 0.8, 0.15]), C.main);
  rig.pair('shin', (s) => tube([0.26 * s, 0.58, 0.26], [0.26 * s, 0.14, 0.08], 0.08, 0.05), C.main);
  rig.pair('foot', (s) => box([0.16, 0.08, 0.3], [0.26 * s, 0.04, -0.03]), C.dark);
  rig.pair('foot', (s) => spike([0.31 * s, 0.08, -0.04], [0.33 * s, 0.2, -0.17], 0.035, 3), IVORY);
  for (const dx of [-0.05, 0.05]) rig.pair('foot', (s) => spike([(0.26 + dx) * s, 0.04, -0.17], [(0.26 + dx) * s, 0.02, -0.26], 0.025, 3), IVORY);
  // Arms with three claws
  rig.pair('arm', (s) => tube([0.2 * s, 1.04, -0.55], [0.27 * s, 0.84, -0.76], 0.05, 0.04), C.main);
  for (const dx of [-0.03, 0, 0.03]) rig.pair('arm', (s) => spike([(0.27 + dx) * s, 0.84, -0.76], [(0.28 + dx) * s, 0.74, -0.84], 0.018, 3), IVORY);
  return { rig, kind: 'biped', attack: 'slash', shove: 'lunge', accent: C.crest };
}

// ---------------------------------------------------------------- Triceratops: frill and three horns
function triceratops() {
  const C = { main: 0x2c9c8f, belly: 0xd9eee6, dark: 0x1b6b62, frill: 0x7fd6c4, beak: 0x2a3533 };
  const rig = new RigBuilder('dino_triceratops');
  quadBones(rig, {
    hips: [0, 1.0, 0.45], spine: [0, 1.05, 0.0], chest: [0, 0.98, -0.5], neck: [0, 0.95, -0.85],
    head: [0, 0.98, -1.05], jaw: [0, 0.8, -1.15], tail1: [0, 0.95, 0.95], tail2: [0, 0.86, 1.28],
    tail3: [0, 0.78, 1.55], thigh: [0.42, 0.92, 0.5], shin: [0.45, 0.48, 0.55], arm: [0.42, 0.8, -0.55],
    forearm: [0.45, 0.42, -0.6],
  });
  rig.add('hips', blob([1.12, 0.95, 1.0], [0, 1.0, 0.45]), C.main);
  rig.add('spine', blob([1.25, 1.02, 1.1], [0, 1.05, 0.0]), C.main);
  rig.add('spine', blob([0.95, 0.5, 1.2], [0, 0.72, 0.0]), C.belly);
  rig.add('chest', blob([1.05, 0.9, 0.82], [0, 0.98, -0.5]), C.main);
  rig.add('neck', blob([0.72, 0.66, 0.52], [0, 0.98, -0.86]), C.main);
  for (const [z, y] of [[-0.4, 1.42], [-0.05, 1.55], [0.32, 1.47], [0.65, 1.38]]) {
    const bone = z < -0.25 ? 'chest' : z < 0.2 ? 'spine' : 'hips';
    rig.add(bone, blob([0.3, 0.07, 0.24], [0, y, z], [0, 0, 0], [6, 3]), C.dark);
  }
  // Head: skull, beak, frill with spikes, three horns
  rig.add('head', blob([0.62, 0.55, 0.78], [0, 0.98, -1.27]), C.main);
  rig.add('head', spike([0, 0.92, -1.55], [0, 0.8, -1.8], 0.17, 5), C.beak);
  const frill = new THREE.CylinderGeometry(0.62, 0.62, 0.08, 9);
  frill.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(0, 1.32, -0.92),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.55, 0, 0)),
    new THREE.Vector3(1, 1, 1),
  ));
  rig.add('head', frill, A_MAIN, ACCENT); // the frill is the player-colour feature
  saddle(rig, 'spine', 1.56, 0.02, 0.62, 0.62);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (0.1 + (0.8 * i) / 6); // around the upper edge of the frill
    const cx = Math.cos(a) * 0.6;
    const cy = Math.sin(a) * 0.6;
    // The frill disc is tilted back; follow that tilt for the edge points.
    const tilt = 0.55;
    const base = [cx, 1.32 + cy * Math.cos(tilt), -0.92 + cy * Math.sin(tilt)];
    const tip = [cx * 1.22, 1.32 + cy * 1.22 * Math.cos(tilt), -0.92 + cy * 1.22 * Math.sin(tilt)];
    rig.add('head', spike(base, tip, 0.06, 4), A_DARK, ACCENT);
  }
  for (const s of [1, -1]) rig.add('head', spike([0.18 * s, 1.18, -1.2], [0.26 * s, 1.42, -1.68], 0.075, 5), IVORY);
  rig.add('head', spike([0, 1.08, -1.55], [0, 1.24, -1.74], 0.06, 5), IVORY);
  addEyes(rig, 0.27, 1.08, -1.27, 0.05);
  rig.add('jaw', blob([0.42, 0.18, 0.55], [0, 0.78, -1.38]), C.belly);
  rig.add('jaw', spike([0, 0.76, -1.6], [0, 0.76, -1.74], 0.1, 4), C.beak);
  // Tail
  rig.add('tail1', blob([0.6, 0.55, 0.6], [0, 0.92, 1.0]), C.main);
  rig.add('tail2', blob([0.38, 0.36, 0.5], [0, 0.84, 1.3]), C.main);
  rig.add('tail3', spike([0, 0.8, 1.48], [0, 0.72, 1.78], 0.14, 5), C.main);
  // Legs
  rig.pair('thigh', (s) => blob([0.4, 0.7, 0.62], [0.46 * s, 0.76, 0.5]), C.main);
  rig.pair('shin', (s) => tube([0.46 * s, 0.52, 0.55], [0.46 * s, 0.1, 0.5], 0.17, 0.15), C.main);
  rig.pair('shin', (s) => blob([0.36, 0.16, 0.42], [0.46 * s, 0.08, 0.44]), C.dark);
  rig.pair('arm', (s) => blob([0.34, 0.56, 0.46], [0.46 * s, 0.68, -0.55]), C.main);
  rig.pair('forearm', (s) => tube([0.46 * s, 0.46, -0.58], [0.46 * s, 0.1, -0.62], 0.14, 0.13), C.main);
  rig.pair('forearm', (s) => blob([0.3, 0.15, 0.36], [0.46 * s, 0.075, -0.67]), C.dark);
  for (const dx of [-0.08, 0, 0.08]) {
    rig.pair('shin', (s) => blob([0.08, 0.08, 0.08], [(0.46 + dx) * s, 0.05, 0.25], [0, 0, 0], [4, 3]), IVORY);
    rig.pair('forearm', (s) => blob([0.07, 0.07, 0.07], [(0.46 + dx) * s, 0.05, -0.84], [0, 0, 0], [4, 3]), IVORY);
  }
  return { rig, kind: 'quad', attack: 'charge', shove: 'horns', accent: C.frill };
}

// ---------------------------------------------------------------- Stegosaurus: back plates, spiked tail
function stegosaurus() {
  const C = { main: 0xd05aa5, belly: 0xf3d7ea, dark: 0x8a2f6c, plate: 0xf2d15a };
  const rig = new RigBuilder('dino_stegosaurus');
  quadBones(rig, {
    hips: [0, 1.12, 0.35], spine: [0, 1.06, -0.1], chest: [0, 0.9, -0.5], neck: [0, 0.78, -0.78],
    head: [0, 0.64, -1.02], jaw: [0, 0.54, -1.08], tail1: [0, 1.05, 0.8], tail2: [0, 0.98, 1.18],
    tail3: [0, 0.92, 1.5], thigh: [0.38, 1.0, 0.4], shin: [0.4, 0.5, 0.45], arm: [0.36, 0.72, -0.5],
    forearm: [0.37, 0.38, -0.52],
  });
  rig.add('hips', blob([1.0, 1.0, 1.0], [0, 1.1, 0.35]), C.main);
  rig.add('spine', blob([1.05, 1.02, 1.0], [0, 1.04, -0.1]), C.main);
  rig.add('spine', blob([0.8, 0.45, 1.1], [0, 0.74, 0.0]), C.belly);
  rig.add('chest', blob([0.8, 0.74, 0.66], [0, 0.88, -0.5]), C.main);
  rig.add('neck', tube([0, 0.86, -0.62], [0, 0.66, -0.98], 0.22, 0.15), C.main);
  rig.add('head', blob([0.32, 0.3, 0.56], [0, 0.64, -1.18], [0.12, 0, 0]), C.main);
  rig.add('jaw', blob([0.24, 0.1, 0.42], [0, 0.53, -1.22]), C.belly);
  addEyes(rig, 0.14, 0.7, -1.14, 0.04);
  // Two staggered rows of diamond plates along the back
  const plates = [
    ['chest', -0.56, 1.22, 0.3], ['spine', -0.3, 1.48, 0.42], ['spine', -0.05, 1.54, 0.5],
    ['hips', 0.2, 1.58, 0.52], ['hips', 0.46, 1.55, 0.46], ['tail1', 0.74, 1.27, 0.38],
    ['tail1', 0.96, 1.18, 0.3], ['tail2', 1.2, 1.1, 0.24],
  ];
  plates.forEach(([bone, z, y, size], i) => {
    const x = i % 2 ? -0.08 : 0.08;
    rig.add(bone, box([0.06, size * 0.72, size * 0.72], [x, y + size * 0.28, z], [Math.PI / 4, 0, 0]), i % 2 ? A_DARK : A_MAIN, ACCENT);
  });
  // Tail and its four spikes
  rig.add('tail1', blob([0.56, 0.52, 0.62], [0, 1.02, 0.86]), C.main);
  rig.add('tail2', blob([0.36, 0.34, 0.52], [0, 0.97, 1.2]), C.main);
  rig.add('tail3', spike([0, 0.95, 1.4], [0, 0.9, 1.86], 0.14, 5), C.main);
  for (const [z, y] of [[1.55, 0.95], [1.7, 0.93]]) {
    for (const s of [1, -1]) rig.add('tail3', spike([0.05 * s, y, z], [0.38 * s, y + 0.18, z + 0.18], 0.045, 4), IVORY);
  }
  // Legs (back legs longer than front legs)
  rig.pair('thigh', (s) => blob([0.38, 0.72, 0.58], [0.42 * s, 0.82, 0.42]), C.main);
  rig.pair('shin', (s) => tube([0.42 * s, 0.55, 0.45], [0.42 * s, 0.1, 0.42], 0.15, 0.13), C.main);
  rig.pair('shin', (s) => blob([0.32, 0.15, 0.38], [0.42 * s, 0.075, 0.37]), C.dark);
  rig.pair('arm', (s) => blob([0.28, 0.48, 0.38], [0.38 * s, 0.62, -0.5]), C.main);
  rig.pair('forearm', (s) => tube([0.38 * s, 0.42, -0.52], [0.38 * s, 0.1, -0.54], 0.12, 0.11), C.main);
  rig.pair('forearm', (s) => blob([0.26, 0.14, 0.3], [0.38 * s, 0.07, -0.58]), C.dark);
  return { rig, kind: 'quad', attack: 'tailswipe', shove: 'spikes', accent: C.plate };
}

// ---------------------------------------------------------------- Pteranodon: big wings, long beak, head crest
// Built with the wings SPREAD (easy to model). The clips fold them: on the ground it walks on its back legs
// and its folded wing knuckles; `glide` opens them (over tar and geysers). Wing bones per side:
// wing (upper arm) -> forearm -> finger (the long wing finger); a membrane plate is glued to each.
export const PTERA_WING_TIP = [2.55, 1.26, 0.06];
function pteranodon() {
  const C = { main: 0x8c63d6, belly: 0xe8e0f7, dark: 0x54389a, wing: 0xb9a3ea, beak: IVORY };
  const rig = new RigBuilder('dino_pteranodon');
  rig
    .bone('root', null, [0, 0, 0])
    .bone('hips', 'root', [0, 1.0, 0.25])
    .bone('spine', 'hips', [0, 1.1, -0.05])
    .bone('chest', 'spine', [0, 1.2, -0.32])
    .bone('neck', 'chest', [0, 1.35, -0.5])
    .bone('head', 'neck', [0, 1.72, -0.72])
    .bone('jaw', 'head', [0, 1.66, -0.84])
    .bone('tail1', 'hips', [0, 0.98, 0.5])
    .bone('tail2', 'tail1', [0, 0.95, 0.66])
    .bone('tail3', 'tail2', [0, 0.92, 0.8]);
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    rig
      .bone(`thigh_${side}`, 'hips', [0.18 * s, 0.95, 0.3])
      .bone(`shin_${side}`, `thigh_${side}`, [0.2 * s, 0.5, 0.38])
      .bone(`wing_${side}`, 'chest', [0.24 * s, 1.25, -0.3])
      .bone(`forearm_${side}`, `wing_${side}`, [0.84 * s, 1.28, -0.28])
      .bone(`finger_${side}`, `forearm_${side}`, [1.45 * s, 1.28, -0.22]);
  }
  // Body
  rig.add('hips', blob([0.46, 0.5, 0.62], [0, 1.02, 0.25]), C.main);
  rig.add('spine', blob([0.5, 0.52, 0.56], [0, 1.1, -0.05]), C.main);
  rig.add('spine', blob([0.36, 0.3, 0.5], [0, 0.94, -0.05]), C.belly);
  rig.add('chest', blob([0.52, 0.5, 0.46], [0, 1.2, -0.32]), C.main);
  rig.add('neck', tube([0, 1.28, -0.42], [0, 1.7, -0.7], 0.13, 0.1), C.main);
  saddle(rig, 'spine', 1.34, -0.08, 0.36, 0.4);
  // Head: skull, long beak (upper on the head, lower on the jaw), crest sweeping back
  rig.add('head', blob([0.26, 0.26, 0.42], [0, 1.76, -0.8]), C.main);
  rig.add('head', spike([0, 1.74, -0.96], [0, 1.66, -1.6], 0.09, 5), C.beak);
  rig.add('jaw', spike([0, 1.66, -0.9], [0, 1.62, -1.5], 0.065, 4), C.beak);
  rig.add('head', spike([0, 1.8, -0.72], [0, 2.02, -0.08], 0.11, 4), A_MAIN, ACCENT);
  addEyes(rig, 0.12, 1.81, -0.84, 0.04);
  // Little tail and legs
  rig.add('tail1', spike([0, 0.98, 0.48], [0, 0.93, 0.86], 0.07, 4), C.main);
  rig.pair('thigh', (s) => blob([0.16, 0.38, 0.24], [0.2 * s, 0.78, 0.34]), C.main);
  rig.pair('shin', (s) => tube([0.2 * s, 0.6, 0.38], [0.2 * s, 0.1, 0.42], 0.06, 0.045), C.main);
  rig.pair('shin', (s) => box([0.14, 0.06, 0.24], [0.2 * s, 0.03, 0.35]), C.dark);
  // Wings: bones as tubes, membranes as thin plates
  const [tx, ty, tz] = PTERA_WING_TIP;
  rig.pair('wing', (s) => tube([0.24 * s, 1.25, -0.3], [0.84 * s, 1.28, -0.28], 0.075, 0.06), C.main);
  rig.pair('forearm', (s) => tube([0.84 * s, 1.28, -0.28], [1.45 * s, 1.28, -0.22], 0.06, 0.05), C.main);
  rig.pair('finger', (s) => tube([1.45 * s, 1.28, -0.22], [tx * s, ty, tz], 0.045, 0.015, 4), C.dark);
  rig.pair('forearm', (s) => spike([1.45 * s, 1.28, -0.22], [1.48 * s, 1.18, -0.36], 0.03, 3), IVORY);
  const m = (s, pts) => pts.map(([x, z]) => [x * s, z]);
  rig.pair('wing', (s) => plate(m(s, [[0.22, -0.28], [0.84, -0.26], [0.86, 0.34], [0.22, 0.44]]), 1.24), C.wing);
  rig.pair('forearm', (s) => plate(m(s, [[0.84, -0.26], [1.45, -0.2], [1.42, 0.26], [0.86, 0.34]]), 1.25), C.wing);
  rig.pair('finger', (s) => plate(m(s, [[1.45, -0.2], [tx, tz], [1.42, 0.26]]), 1.25), C.wing);
  return { rig, kind: 'ptero', attack: 'peck', shove: 'wings', accent: 0xf2b33d };
}

export const SPECIES = { raptor, triceratops, pteranodon, trex, stegosaurus };
