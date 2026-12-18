// OWNER: C (gameplay). Sounds, made on the fly with the Web Audio API (no files needed, nothing borrowed).
// sound.play('name') plays public/assets/audio/<name>.mp3 (or .ogg / .wav) when that file exists, otherwise the
// small synth recipe below (oscillators + filtered noise, all our own). Uses Three's AudioListener on the camera.
// Names: countdown, go, lap, finish, item, egg_throw, explosion, hit, swipe, roar, boost, drift_boost, stunt,
// land, bump, shove, fall, respawn, out, menu, place, tick, win. Loops: engine (follows speed), lava rumble,
// and the background music (music.js, a different song per world).
// Press M to mute.
import * as THREE from 'three';
import audioFiles from 'virtual:audio-list';
import { createMusic } from './music.js';

export function createSound(camera) {
  const listener = new THREE.AudioListener();
  camera.add(listener);
  const ctx = listener.context;
  // master -> gentle compressor -> listener (keeps a four-dino pile-up from clipping)
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(comp).connect(listener.getInput());
  const buffers = {};
  const loader = new THREE.AudioLoader();
  for (const file of audioFiles) {
    const name = file.replace(/\.(mp3|ogg|wav)$/i, '');
    loader.load(`/assets/audio/${file}`, (buf) => (buffers[name] = buf), undefined, () => {});
  }

  // One second of white noise, reused by every noisy sound.
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  let muted = false;
  const music = createMusic(ctx, master); // live-composed background music (music.js), one song per world
  let wantMusic = 'off';
  let engine = null;
  let rumble = null;

  /** A pitched blip: freq -> end over dur, with a quick attack and an exponential tail. */
  function tone(freq, dur, { type = 'sine', end = null, vol = 0.2, delay = 0, attack = 0.005, lp = null } = {}) {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (end) osc.frequency.exponentialRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = osc.connect(g);
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      node = g.connect(f);
    }
    node.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** A burst of filtered noise (whoosh, thud, sizzle). */
  function noise(dur, { type = 'lowpass', freq = 1000, end = null, q = 1, vol = 0.2, delay = 0, attack = 0.005 } = {}) {
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (end) f.frequency.exponentialRampToValueAtTime(end, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  // The recipes. v = the volume asked for (0.12 is the default "normal").
  const SYNTH = {
    menu: (v) => tone(880, 0.07, { type: 'triangle', vol: v * 1.2 }),
    tick: (v) => tone(1320, 0.05, { type: 'square', vol: v * 0.5, lp: 3000 }),
    deny: (v) => {
      tone(150, 0.16, { type: 'square', vol: v * 0.9, lp: 900 }); // a short low buzz: not here
      tone(140, 0.16, { type: 'square', vol: v * 0.9, lp: 900, delay: 0.1 });
    },
    countdown: (v) => {
      tone(392, 0.32, { type: 'square', vol: v * 1.1, lp: 2400 });
      tone(784, 0.2, { type: 'triangle', vol: v * 0.8 });
      noise(0.08, { type: 'highpass', freq: 4000, vol: v * 0.5 });
    },
    go: (v) => {
      for (const [f, d] of [[523, 0], [659, 0.02], [784, 0.04], [1046, 0.06]]) tone(f, 0.7, { type: 'square', vol: v * 0.55, delay: d, lp: 3200 });
      noise(0.5, { type: 'bandpass', freq: 600, end: 5000, q: 0.8, vol: v * 1.2 });
      tone(110, 0.35, { type: 'sine', end: 55, vol: v * 2 });
    },
    lap: (v) => tone(660, 0.2, { type: 'triangle', end: 990, vol: v }),
    finish: (v) => {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, { type: 'square', vol: v * 0.6, delay: i * 0.07, lp: 3500 }));
      [1046, 1318, 1568].forEach((f) => tone(f, 1.2, { type: 'triangle', vol: v * 0.5, delay: 0.38 }));
      noise(0.9, { type: 'highpass', freq: 6000, vol: v * 0.35, delay: 0.35 });
    },
    win: (v) => {
      [392, 523, 659, 784].forEach((f, i) => tone(f, 0.35, { type: 'square', vol: v * 0.6, delay: i * 0.12, lp: 3000 }));
      [523, 659, 784, 1046].forEach((f) => tone(f, 1.6, { type: 'triangle', vol: v * 0.45, delay: 0.5 }));
    },
    item: (v) => [988, 1319, 1760].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: v * 0.9, delay: i * 0.05 })),
    egg_throw: (v) => {
      noise(0.22, { type: 'bandpass', freq: 500, end: 2500, q: 2, vol: v * 1.2 });
      tone(260, 0.18, { type: 'triangle', end: 520, vol: v * 0.8 });
    },
    explosion: (v) => {
      noise(0.7, { type: 'lowpass', freq: 2200, end: 90, vol: v * 3 });
      tone(130, 0.5, { type: 'sine', end: 35, vol: v * 3 });
    },
    hit: (v) => {
      tone(320, 0.2, { type: 'square', end: 90, vol: v * 1.1, lp: 1800 });
      noise(0.06, { type: 'highpass', freq: 2500, vol: v });
      [1568, 1976].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: v * 0.4, delay: 0.08 + i * 0.06 })); // stars
    },
    swipe: (v) => noise(0.22, { type: 'bandpass', freq: 3000, end: 500, q: 1.5, vol: v * 1.8 }),
    roar: (v) => {
      tone(95, 0.75, { type: 'sawtooth', end: 60, vol: v * 2, attack: 0.03, lp: 700 });
      tone(142, 0.7, { type: 'sawtooth', end: 88, vol: v, attack: 0.03, lp: 900 });
      noise(0.7, { type: 'lowpass', freq: 900, end: 300, vol: v * 1.4, attack: 0.04 });
    },
    boost: (v) => {
      tone(180, 0.45, { type: 'sawtooth', end: 720, vol: v * 0.9, lp: 2200 });
      noise(0.45, { type: 'bandpass', freq: 400, end: 4000, q: 1, vol: v * 1.3 });
    },
    drift_boost: (v) => {
      tone(330, 0.25, { type: 'square', end: 880, vol: v * 0.6, lp: 2500 });
      noise(0.3, { type: 'bandpass', freq: 800, end: 4000, vol: v });
    },
    stunt: (v) => tone(700, 0.22, { type: 'triangle', end: 1250, vol: v }),
    land: (v) => tone(95, 0.12, { type: 'sine', end: 45, vol: v * 2 }),
    bump: (v) => {
      noise(0.09, { type: 'lowpass', freq: 600, vol: v * 2 });
      tone(150, 0.1, { type: 'sine', end: 70, vol: v * 1.6 });
    },
    shove: (v) => {
      noise(0.2, { type: 'bandpass', freq: 700, end: 2600, q: 1.2, vol: v * 1.6 });
      tone(170, 0.14, { type: 'sine', end: 60, vol: v * 2, delay: 0.04 });
    },
    fall: (v) => {
      noise(0.8, { type: 'highpass', freq: 2500, end: 6000, vol: v * 1.4 }); // sizzle
      tone(520, 0.55, { type: 'triangle', end: 110, vol: v * 0.9 });
    },
    respawn: (v) => [523, 784, 1046].forEach((f, i) => tone(f, 0.14, { type: 'sine', vol: v * 0.8, delay: i * 0.04 })),
    out: (v) => {
      tone(440, 0.28, { type: 'square', end: 330, vol: v * 0.9, lp: 1600 });
      tone(330, 0.55, { type: 'square', end: 160, vol: v * 0.9, delay: 0.28, lp: 1200 });
      noise(0.5, { type: 'lowpass', freq: 1500, end: 80, vol: v * 2 });
      tone(90, 0.4, { type: 'sine', end: 35, vol: v * 2.5 });
    },
    place: (v) => {
      tone(180, 0.22, { type: 'sine', end: 60, vol: v * 2.4 });
      noise(0.18, { type: 'lowpass', freq: 1400, end: 200, vol: v * 1.6 });
      tone(660, 0.12, { type: 'triangle', vol: v * 0.6, delay: 0.06 });
    },
  };

  function startRumble() {
    if (rumble) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 160;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(master);
    src.start();
    rumble = g;
  }

  return {
    /** Call from a click or key press: browsers only allow audio after the player interacts. */
    unlock() {
      if (ctx.state === 'suspended') ctx.resume().then(() => music.setMode(wantMusic));
      startRumble();
      music.setMode(wantMusic);
    },
    /** World (themes.js) music: root, scale and tempo. */
    setTheme(theme) {
      music.setSong(theme.music);
    },
    /** 'menu' | 'build' | 'race' | 'final' | 'off' */
    setMusic(mode) {
      wantMusic = mode;
      if (ctx.state === 'running') music.setMode(mode);
    },
    play(name, volume = 0.12) {
      if (muted || ctx.state !== 'running') return;
      if (buffers[name]) {
        const a = new THREE.Audio(listener);
        a.setBuffer(buffers[name]);
        a.setVolume(volume * 4);
        a.play();
      } else SYNTH[name]?.(volume);
    },
    /** Engine hum that follows speed (0..1+), plus the low lava rumble while a match is on. */
    setEngine(speedRatio, on = true) {
      if (ctx.state !== 'running') return;
      if (rumble) rumble.gain.setTargetAtTime(muted ? 0 : 0.05, ctx.currentTime, 0.3);
      if (!engine) {
        if (buffers.engine) {
          const a = new THREE.Audio(listener);
          a.setBuffer(buffers.engine).setLoop(true).setVolume(0.2).play();
          engine = { audio: a };
        } else {
          // Two detuned triangles through a lowpass: a soft running purr, not a buzz.
          const g = ctx.createGain();
          g.gain.value = 0;
          const f = ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = 500;
          const oscs = [0, 7].map((detune) => {
            const o = ctx.createOscillator();
            o.type = 'triangle';
            o.detune.value = detune * 10;
            o.connect(f);
            o.start();
            return o;
          });
          f.connect(g).connect(master);
          engine = { oscs, gain: g, filter: f };
        }
      }
      const vol = on && !muted ? 0.035 : 0;
      if (engine.oscs) {
        for (const o of engine.oscs) o.frequency.setTargetAtTime(60 + speedRatio * 120, ctx.currentTime, 0.08);
        engine.filter.frequency.setTargetAtTime(300 + speedRatio * 900, ctx.currentTime, 0.08);
        engine.gain.gain.setTargetAtTime(vol * Math.min(1, 0.3 + speedRatio), ctx.currentTime, 0.08);
      } else {
        engine.audio.setVolume(on && !muted ? 0.2 : 0);
        engine.audio.setPlaybackRate(0.7 + speedRatio * 0.8);
      }
    },
    toggleMute() {
      muted = !muted;
      music.setMuted(muted);
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
