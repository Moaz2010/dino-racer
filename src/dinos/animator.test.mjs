// OWNER: A (dinos and animation). Tests for the animation state machine (animator.js).
//
//   node src/dinos/animator.test.mjs
//
// Runs in Node with three.js only (no browser): a tiny fake skeleton with one bone and short clips.
// It plays the same request pattern gameplay uses (setAnimation every frame, 'attack' followed by
// 'run' in the same frame) and checks what is actually on screen.
import * as THREE from 'three';
import { createAnimator, findClips, ANIMATIONS } from './animator.js';

let failures = 0;
function expect(name, actual, wanted) {
  const ok = actual === wanted;
  if (!ok) failures++;
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: got ${actual}, wanted ${wanted}`}`);
}

function model() {
  const root = new THREE.Object3D();
  const bone = new THREE.Bone();
  bone.name = 'b';
  root.add(bone);
  return root;
}
function clip(name, duration) {
  const q = new THREE.Quaternion().toArray();
  return new THREE.AnimationClip(name, duration, [
    new THREE.QuaternionKeyframeTrack('b.quaternion', [0, duration], [...q, ...q]),
  ]);
}
const FULL = () => [
  clip('idle', 2.4), clip('run', 0.6), clip('shove', 0.45), clip('attack', 0.7), clip('hit', 0.8),
  clip('stunned', 0.6), clip('sink', 0.7), clip('knockout', 1.0), clip('win', 1.2),
  clip('attack_egg', 0.6), clip('attack_roar', 0.8), clip('glide', 1.0),
];

/** Run `seconds` of frames at 60 fps, asking for `name` every frame like racer.js does. */
function frames(a, seconds, name, opts) {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
    if (name) a.request(name);
    a.update(1 / 60, opts);
  }
}

// Silence the expected warnings, but count them.
const messages = [];
const realWarn = console.warn;
const realInfo = console.info;
console.warn = (m) => messages.push(['warn', m]);
console.info = (m) => messages.push(['info', m]);

console.log('base states');
{
  const a = createAnimator(model(), FULL(), { label: 'test' });
  a.request('idle');
  frames(a, 0.5, 'idle');
  expect('idle plays', a.current, 'idle');
  frames(a, 0.5, 'run');
  expect('run plays', a.current, 'run');
  // flicker guard: run -> idle -> run within a few frames stays on run's switch rules
  a.request('idle');
  a.update(1 / 60);
  expect('switch to idle', a.current, 'idle');
  a.request('run');
  a.update(1 / 60);
  expect('anti-flicker: stays idle inside the 0.15 s hold', a.current, 'idle');
  frames(a, 0.2, 'run');
  expect('then run', a.current, 'run');
}

console.log('attack is a one-shot that gameplay cannot cut off');
{
  const a = createAnimator(model(), FULL());
  frames(a, 0.5, 'run');
  a.request('attack'); // items.js
  a.request('run'); // racer.js, same frame
  a.update(1 / 60);
  expect('attack starts even though run was asked after it', a.current, 'attack');
  frames(a, 0.5, 'run');
  expect('still attack after 0.5 s of run requests', a.current, 'attack');
  frames(a, 0.4, 'run');
  expect('back to run once the 0.7 s clip ends', a.current, 'run');
}

console.log('hit beats attack; win and reset');
{
  const a = createAnimator(model(), FULL());
  frames(a, 0.3, 'run');
  a.request('attack');
  frames(a, 0.2, 'run');
  frames(a, 0.1, 'hit');
  expect('hit interrupts attack', a.current, 'hit');
  a.request('attack');
  a.update(1 / 60);
  expect('attack cannot interrupt hit', a.current, 'hit');
  frames(a, 1.0, 'hit');
  expect('hit holds while still asked (stun)', a.current, 'hit');
  frames(a, 0.3, 'run');
  expect('run after the stun', a.current, 'run');
  frames(a, 1, 'win');
  expect('win plays', a.current, 'win');
  frames(a, 0.3, 'idle');
  expect('idle after a race reset', a.current, 'idle');
}

console.log('run speed follows the dino speed');
{
  const a = createAnimator(model(), FULL());
  frames(a, 1, 'run', { speed: 32, runSpeed: 16 });
  expect('fast: time scale near 1.8 (capped)', a.actions.run.getEffectiveTimeScale() > 1.7, true);
  frames(a, 1.5, 'run', { speed: 4, runSpeed: 16 });
  expect('slow: time scale near 0.6 (floor)', a.actions.run.getEffectiveTimeScale() < 0.7, true);
}

console.log('missing clips are reported and handled');
{
  messages.length = 0;
  const a = createAnimator(model(), [clip('idle', 2), clip('run', 0.6)], { label: 'half.glb' });
  expect('one warning listing the missing clips', messages.filter(([k, m]) => k === 'warn' && m.includes('shove, attack, hit')).length, 1);
  expect('missing list', a.missing.join(','), 'shove,attack,hit,stunned,sink,knockout,win');
  frames(a, 0.5, 'run');
  frames(a, 0.3, 'hit');
  expect('hit missing: keeps the current clip', a.current, 'run');
  a.request('attack');
  a.update(1 / 60);
  expect('attack missing: keeps the current clip', a.current, 'run');
  frames(a, 0.5, 'win');
  expect('win missing: falls back to idle', a.current, 'idle');
}
{
  const a = createAnimator(model(), [], { label: 'empty.glb' });
  frames(a, 0.5, 'run');
  expect('no clips at all: no crash, nothing playing', a.current, null);
}

console.log('Phase B states: shove, stunned, sink, knockout, attack variants, glide');
{
  expect('the contract has 9 names', ANIMATIONS.length, 9);
  const a = createAnimator(model(), FULL());
  frames(a, 0.5, 'run');
  a.request('shove');
  a.request('run');
  a.update(1 / 60);
  expect('shove is a one-shot that run cannot cut off', a.current, 'shove');
  frames(a, 0.6, 'run');
  expect('back to run after the 0.45 s shove', a.current, 'run');

  a.request('attack', 'egg');
  a.update(1 / 60);
  expect('playAttack(egg) uses attack_egg', a.currentClip, 'attack_egg');
  frames(a, 0.8, 'run');
  a.request('attack', 'swipe'); // no attack_swipe clip in this set
  a.update(1 / 60);
  expect('variant without a clip uses the plain attack', a.currentClip, 'attack');
  frames(a, 0.8, 'run');

  frames(a, 0.5, 'stunned');
  expect('stunned loops while asked', a.current, 'stunned');
  frames(a, 0.3, 'run');
  expect('run after the stun', a.current, 'run');

  frames(a, 0.1, 'sink');
  expect('sink cuts in', a.current, 'sink');
  frames(a, 1.0, 'run');
  expect('sink holds until it ends', a.current, 'run');
  frames(a, 0.1, 'sink');
  a.request('knockout');
  a.update(1 / 60);
  expect('knockout beats sink', a.current, 'knockout');
  frames(a, 0.5, 'win');
  expect('nothing interrupts knockout', a.current, 'knockout');
  frames(a, 2, 'knockout');
  expect('knockout ends held on its last frame', a.current, 'knockout');
  frames(a, 0.3, 'idle');
  expect('idle again for the next round', a.current, 'idle');

  a.setGlide(true);
  frames(a, 0.5, 'run');
  expect('glide replaces run', a.current, 'glide');
  frames(a, 0.1, 'shove');
  expect('a shove still plays while gliding', a.current, 'shove');
  frames(a, 0.6, 'run');
  expect('glide again after the shove', a.current, 'glide');
  a.setGlide(false);
  frames(a, 0.4, 'run');
  expect('run after landing', a.current, 'run');
}
{
  // An old model with only the first 5 clips: the new names fall back safely.
  const a = createAnimator(model(), [clip('idle', 2.4), clip('run', 0.6), clip('hit', 0.8), clip('attack', 0.7), clip('win', 1.2)]);
  frames(a, 0.3, 'run');
  a.request('shove');
  a.update(1 / 60);
  expect('no shove clip: uses attack', a.current, 'attack');
  frames(a, 1, 'run');
  frames(a, 0.2, 'knockout');
  expect('no knockout or sink clip: uses hit', a.current, 'hit');
  a.setGlide(true);
  frames(a, 1, 'run');
  expect('no glide clip: keeps run', a.current, 'run');
}

console.log('clip names from other tools');
{
  const { found, renamed } = findClips([clip('Armature|Run', 1), clip('Idle', 1), clip('Bite_Front', 1)]);
  expect('"Armature|Run" used as run', found.run?.name, 'Armature|Run');
  expect('"Idle" used as idle', found.idle?.name, 'Idle');
  expect('"Bite_Front" used as attack', found.attack?.name, 'Bite_Front');
  expect('renames are reported', Object.keys(renamed).length, 3);
  const exact = findClips([clip('run', 1), clip('Run', 1)]);
  expect('exact name wins over an alias', exact.found.run.name, 'run');
}

console.warn = realWarn;
console.info = realInfo;
console.log(failures ? `\n${failures} test(s) FAILED` : '\nAll animator tests passed.');
process.exit(failures ? 1 : 0);
