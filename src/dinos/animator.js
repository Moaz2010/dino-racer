// OWNER: A (dinos and animation). The animation state machine for one dino.
//
// Gameplay calls setAnimation(name) EVERY frame (src/gameplay/racer.js) and sometimes twice in one frame
// (an item or a shove asks for an action, then the movement code asks for 'run'). So a call is a REQUEST;
// this file decides what actually plays:
//
//   state     loop     priority  rule
//   idle      repeat   0         base layer; held at least MIN_HOLD s so idle/run do not flicker
//   run       repeat   0         base layer; plays faster or slower with the dino's real speed
//   (glide)   repeat   0         Pteranodon: replaces idle/run while setGlide(true) (over tar or a geyser)
//   shove     once     1         the action button; idle/run requests wait for it to finish
//   attack    once     1         firing a weapon; the variant picks the clip (attack_egg, ...)
//   hit       once     2         struck by a weapon; interrupts shove/attack; holds its last frame
//   stunned   repeat   2         short dizzy wobble after a shove or a respawn
//   win       repeat   3         celebration
//   sink      once     4         falling into the lava; ends held
//   knockout  once     5         out of the round; ends held
//
// A request of a HIGHER priority always cuts in. While a one-shot plays, requests of the same or lower
// priority wait. Switching cross-fades (both clips blend for FADE seconds), so poses never snap.
// Missing clips: reported once with console.warn, then FALLBACK is used (never a crash).
import * as THREE from 'three';

/** The animation names in the contract (docs/agents/dinos-youssef.md). */
export const ANIMATIONS = ['idle', 'run', 'shove', 'attack', 'hit', 'stunned', 'sink', 'knockout', 'win'];
/** Weapon variants for dino.playAttack(weapon): clip attack_<variant>, else the plain 'attack' clip. */
export const ATTACK_VARIANTS = ['egg', 'swipe', 'roar', 'meteor'];

const STATES = {
  idle: { loop: true, priority: 0, fade: 0.2, fallback: null },
  run: { loop: true, priority: 0, fade: 0.2, fallback: 'idle' },
  glide: { loop: true, priority: 0, fade: 0.3, fallback: null },
  shove: { loop: false, priority: 1, fade: 0.08, fallback: 'attack' },
  attack: { loop: false, priority: 1, fade: 0.1, fallback: null },
  hit: { loop: false, priority: 2, fade: 0.08, fallback: 'stunned' },
  stunned: { loop: true, priority: 2, fade: 0.1, fallback: null },
  win: { loop: true, priority: 3, fade: 0.3, fallback: 'idle' },
  sink: { loop: false, priority: 4, fade: 0.1, fallback: 'hit' },
  knockout: { loop: false, priority: 5, fade: 0.15, fallback: 'sink' },
};
const MIN_HOLD = 0.15;

// Clip names other tools often use. Exact names (our rule) always win; these only help when a borrowed model
// was not renamed yet. Compared in lower case, after any "Armature|" prefix.
const ALIASES = {
  idle: ['idle', 'idle_a', 'idle1', 'stand', 'breathe'],
  run: ['run', 'running', 'gallop', 'sprint', 'run_forward'],
  shove: ['shove', 'push', 'bump', 'headbutt'],
  attack: ['attack', 'bite', 'bite_front', 'attack_tail'],
  hit: ['hit', 'hitreact', 'hit_react', 'hitrecieve', 'hitreceive', 'damage', 'hurt'],
  stunned: ['stunned', 'stun', 'dizzy'],
  sink: ['sink', 'drown', 'fall'],
  knockout: ['knockout', 'ko', 'death', 'die', 'dead'],
  win: ['win', 'victory', 'celebrate', 'roar'],
  glide: ['glide', 'fly', 'flying'],
};

const plain = (name) => name.split('|').pop().trim().toLowerCase().replace(/\s+/g, '_');

/**
 * Match a model's clips to our names.
 * Returns { found: { idle: clip, attack_egg: clip, ... }, missing: [required names], renamed: { run: 'Gallop' } }.
 */
export function findClips(clips) {
  const found = {};
  const renamed = {};
  const keys = [...ANIMATIONS, 'glide', ...ATTACK_VARIANTS.map((v) => `attack_${v}`)];
  for (const name of keys) {
    let clip = clips.find((c) => c.name === name);
    if (!clip && ALIASES[name]) {
      clip = clips.find((c) => ALIASES[name].includes(plain(c.name)) && !Object.values(found).includes(c));
      if (clip) renamed[name] = clip.name;
    }
    if (clip) found[name] = clip;
  }
  return { found, missing: ANIMATIONS.filter((n) => !found[n]), renamed };
}

/**
 * Create the animator for a loaded model.
 * `model` is the glTF scene (the mixer root), `clips` its AnimationClips, `label` is used in messages.
 */
export function createAnimator(model, clips, { label = 'dino' } = {}) {
  const mixer = new THREE.AnimationMixer(model);
  const { found, missing, renamed } = findClips(clips);
  if (missing.length) {
    console.warn(`[dinos] ${label}: no clip for ${missing.join(', ')}. ` +
      `Fallbacks: ${missing.map((n) => `${n} -> ${STATES[n].fallback || 'keep current'}`).join(', ')}.`);
  }
  for (const [name, from] of Object.entries(renamed)) {
    console.info(`[dinos] ${label}: using clip "${from}" as "${name}" (rename it in Blender to "${name}").`);
  }

  // One action per clip key ('idle', 'attack', 'attack_egg', ...).
  const actions = {};
  for (const [key, clip] of Object.entries(found)) {
    const state = key.startsWith('attack') ? 'attack' : key;
    const action = mixer.clipAction(clip);
    if (!STATES[state].loop) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true; // stay on the last frame instead of snapping to the bind pose
    }
    actions[key] = action;
  }

  let playing = null; // the state on screen ('idle', 'attack', ...), always one that has a clip
  let playingKey = null; // the clip key on screen ('attack_egg', ...)
  let wanted = 'idle'; // the latest request from gameplay
  let wantedVariant = null; // weapon for 'attack'
  let busy = false; // a one-shot is still playing
  let held = 0; // seconds since the last switch
  let gliding = false;
  let runScale = 1;

  mixer.addEventListener('finished', (e) => {
    if (e.action === actions[playingKey]) busy = false;
  });

  /** Which state to show for a request: the state itself, its fallback chain, or null (keep current). */
  function resolve(name) {
    const seen = new Set();
    let n = name;
    while (n && !seen.has(n)) {
      if (actions[n]) return n;
      seen.add(n);
      n = STATES[n].fallback;
    }
    return null;
  }

  function clipKey(state, variant) {
    if (state === 'attack' && variant && actions[`attack_${variant}`]) return `attack_${variant}`;
    return state;
  }

  function switchTo(state, key) {
    const next = actions[key];
    const prev = playingKey ? actions[playingKey] : null;
    // One-shots always start from frame 0. A loop that is still fading out keeps its phase.
    if (!STATES[state].loop || !next.isRunning()) next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) next.crossFadeFrom(prev, STATES[state].fade, false);
    else if (!prev) next.fadeIn(STATES[state].fade);
    playing = state;
    playingKey = key;
    busy = !STATES[state].loop;
    held = 0;
  }

  function decide() {
    let target = resolve(wanted);
    if (!target) return;
    if (gliding && STATES[target].priority === 0 && actions.glide) target = 'glide';
    const key = clipKey(target, wanted === 'attack' ? wantedVariant : null);
    if (key === playingKey) return;
    if (target === playing && busy) return; // same one-shot already running (e.g. attack again)
    const pNow = playing ? STATES[playing].priority : -1;
    const pNew = STATES[target].priority;
    if (busy && pNew <= pNow) return; // let the one-shot finish
    const bothBase = playing && pNew === 0 && pNow === 0;
    if (bothBase && held < MIN_HOLD) return; // anti-flicker; decided again next frame
    switchTo(target, key);
  }

  return {
    mixer,
    actions,
    missing,
    /** The state on screen right now ('idle', 'run', 'glide', ...), or null before any clip played. */
    get current() {
      return playing;
    },
    /** The clip on screen ('attack_egg', ...). */
    get currentClip() {
      return playingKey;
    },
    /** The last name gameplay asked for. */
    get wanted() {
      return wanted;
    },
    get gliding() {
      return gliding;
    },
    has: (name) => !!actions[name],
    /** Gameplay's request (already checked by dino.js). `variant` is a weapon for 'attack'. */
    request(name, variant = null) {
      wanted = name;
      if (name === 'attack') wantedVariant = variant;
      decide();
    },
    /** Pteranodon glide on or off (replaces idle/run while on). */
    setGlide(on) {
      gliding = !!on;
      decide();
    },
    /** Advance time. `speed` (m/s) sets how fast the run cycle plays. */
    update(dt, { speed = 0, runSpeed = 16, minScale = 0.6, maxScale = 1.8 } = {}) {
      held += dt;
      decide(); // a one-shot may have finished, or the anti-flicker hold may be over
      if (playing === 'run') {
        const target = THREE.MathUtils.clamp(speed / runSpeed, minScale, maxScale);
        runScale = THREE.MathUtils.damp(runScale, target, 6, dt);
        actions.run.setEffectiveTimeScale(runScale);
      }
      mixer.update(dt);
    },
  };
}
