// OWNER: C (gameplay). Sound hooks.
// sound.play('name') plays public/assets/audio/<name>.mp3 (or .ogg / .wav) when that file exists,
// otherwise a short placeholder beep. Uses Three's AudioListener (attached to the camera).
// Names used by the game: countdown, go, lap, finish, item, egg_throw, explosion, hit, swipe, roar,
// boost, drift_boost, stunt, land, bump, fall, respawn, menu. Optional loop: engine.
// Press M to mute.
import * as THREE from 'three';
import audioFiles from 'virtual:audio-list';

// Placeholder beeps: [frequency Hz, seconds, wave type, end frequency]
const BEEPS = {
  countdown: [440, 0.15, 'square'],
  go: [880, 0.35, 'square'],
  lap: [660, 0.25, 'triangle', 990],
  finish: [523, 0.6, 'triangle', 1046],
  item: [990, 0.08, 'sine', 1320],
  egg_throw: [300, 0.12, 'triangle', 500],
  explosion: [120, 0.4, 'sawtooth', 40],
  hit: [200, 0.25, 'sawtooth', 80],
  swipe: [600, 0.12, 'sawtooth', 250],
  roar: [110, 0.5, 'sawtooth', 70],
  boost: [220, 0.4, 'sawtooth', 660],
  drift_boost: [330, 0.25, 'square', 660],
  stunt: [700, 0.2, 'sine', 1100],
  land: [90, 0.08, 'sine'],
  bump: [150, 0.06, 'square'],
  fall: [500, 0.5, 'sine', 100],
  respawn: [400, 0.15, 'sine', 800],
  menu: [700, 0.06, 'sine'],
};

export function createSound(camera) {
  const listener = new THREE.AudioListener();
  camera.add(listener);
  const ctx = listener.context;
  const out = listener.getInput();
  const buffers = {};
  const loader = new THREE.AudioLoader();
  for (const file of audioFiles) {
    const name = file.replace(/\.(mp3|ogg|wav)$/i, '');
    loader.load(`/assets/audio/${file}`, (buf) => (buffers[name] = buf), undefined, () => {});
  }

  let muted = false;
  let engine = null;

  function beep([freq, dur, type, endFreq], volume) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    /** Call from a click or key press: browsers only allow audio after the player interacts. */
    unlock() {
      if (ctx.state === 'suspended') ctx.resume();
    },
    play(name, volume = 0.12) {
      if (muted || ctx.state !== 'running') return;
      if (buffers[name]) {
        const a = new THREE.Audio(listener);
        a.setBuffer(buffers[name]);
        a.setVolume(volume * 4);
        a.play();
      } else if (BEEPS[name]) {
        beep(BEEPS[name], volume);
      }
    },
    /** Engine hum that follows speed (0..1+). Placeholder oscillator unless engine.mp3 exists. */
    setEngine(speedRatio, on = true) {
      if (ctx.state !== 'running') return;
      if (!engine) {
        if (buffers.engine) {
          const a = new THREE.Audio(listener);
          a.setBuffer(buffers.engine).setLoop(true).setVolume(0.2).play();
          engine = { audio: a };
        } else {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          gain.gain.value = 0;
          osc.connect(gain).connect(out);
          osc.start();
          engine = { osc, gain };
        }
      }
      const vol = on && !muted ? 0.02 : 0;
      if (engine.osc) {
        engine.osc.frequency.setTargetAtTime(55 + speedRatio * 110, ctx.currentTime, 0.05);
        engine.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.05);
      } else {
        engine.audio.setVolume(on && !muted ? 0.2 : 0);
        engine.audio.setPlaybackRate(0.7 + speedRatio * 0.8);
      }
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
