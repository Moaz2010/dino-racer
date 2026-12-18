// OWNER: C (gameplay). Background music, composed live with the Web Audio API (no files, all our own).
// A small step sequencer: 16 steps per bar, scheduled a little ahead of time on the audio clock (the standard
// "lookahead" pattern: a 25 ms timer queues the notes of the next 0.12 s, so the beat never drifts with frame rate).
// Each world (themes.js) gives a root note, a scale and a tempo; the mode sets how busy it is:
//   'menu'  soft pad + slow arpeggio        'build'  pad + bass + hats (thinking music)
//   'race'  drums + bass + lead arpeggio    'final'  bright fanfare chords
//   'off'   silence (pause)
const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

export function createMusic(ctx, destination) {
  const out = ctx.createGain();
  out.gain.value = 0;
  out.connect(destination);
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  let song = { root: 45, scale: [0, 3, 5, 7, 10], bpm: 132 };
  let mode = 'off';
  let step = 0;
  let nextTime = 0;
  let timer = null;
  let level = 0.16; // music volume under the effects

  // Scale degree -> MIDI note (degrees past the scale wrap into the next octave).
  const note = (deg, octave = 0) => {
    const n = song.scale.length;
    const o = Math.floor(deg / n);
    return song.root + song.scale[((deg % n) + n) % n] + 12 * (o + octave);
  };
  const CHORDS = [0, 3, 4, 2]; // a four-bar loop of chord roots (scale degrees)

  function voice(freq, t, dur, { type = 'triangle', vol = 0.2, lp = 2400, attack = 0.01, release = null } = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    o.type = type;
    o.frequency.value = freq;
    f.type = 'lowpass';
    f.frequency.value = lp;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (release ?? dur));
    o.connect(f).connect(g).connect(out);
    o.start(t);
    o.stop(t + (release ?? dur) + 0.05);
  }
  function kick(t, vol = 0.9) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.25);
  }
  function hiss(t, dur, freq, vol, type = 'highpass') {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.3);
    s.stop(t + dur + 0.02);
  }

  /** Queue everything that plays on one 16th-note step. */
  function playStep(s, t) {
    const sixteenth = 60 / song.bpm / 4;
    const bar = Math.floor(s / 16);
    const i = s % 16;
    const chord = CHORDS[bar % CHORDS.length];
    if (mode === 'final') {
      if (i % 8 === 0) for (const d of [0, 2, 4]) voice(midiHz(note(chord + d, 1)), t, sixteenth * 7, { type: 'square', vol: 0.06, lp: 2600 });
      if (i % 4 === 0) kick(t, 0.5);
      return;
    }
    // Pad: the chord, held for the bar (every mode).
    if (i === 0) for (const d of [0, 2, 4]) voice(midiHz(note(chord + d)), t, sixteenth * 16, { type: 'triangle', vol: 0.05, lp: 1200, attack: 0.25 });
    if (mode === 'menu') {
      if (i % 4 === 0) voice(midiHz(note(chord + [0, 2, 4, 2][i / 4], 1)), t, sixteenth * 3, { type: 'sine', vol: 0.07 });
      return;
    }
    // Bass: root on the beat, fifth off-beat (build and race).
    if (i % 4 === 0 || (mode === 'race' && i % 4 === 3)) {
      const deg = i % 8 === 0 ? chord : chord + 4;
      voice(midiHz(note(deg, -2)), t, sixteenth * 2.5, { type: 'sawtooth', vol: mode === 'race' ? 0.16 : 0.1, lp: 520 });
    }
    hiss(t, 0.04, 7000, i % 2 ? 0.05 : 0.08); // hats
    if (mode === 'build') return;
    // Race: four on the floor, a clap on 2 and 4, and a running arpeggio that climbs over the bar.
    if (i % 4 === 0) kick(t);
    if (i === 4 || i === 12) hiss(t, 0.14, 1500, 0.22, 'bandpass');
    const arp = [0, 2, 4, 7, 4, 2, 4, 9][i % 8] + (bar % 2 && i >= 8 ? 1 : 0);
    if (i % 2 === 0) voice(midiHz(note(chord + arp, 1)), t, sixteenth * 1.6, { type: 'square', vol: 0.045, lp: 3200 });
  }

  function schedule() {
    const sixteenth = 60 / song.bpm / 4;
    while (nextTime < ctx.currentTime + 0.12) {
      if (mode !== 'off') playStep(step, nextTime);
      step++;
      nextTime += sixteenth;
    }
  }

  return {
    /** A world's song: { root (MIDI note), scale (semitones), bpm }. */
    setSong(s) {
      if (s) song = s;
    },
    setMode(m) {
      if (m === mode) return;
      mode = m;
      if (!timer && ctx.state === 'running') {
        nextTime = ctx.currentTime + 0.05;
        timer = setInterval(schedule, 25);
      }
      if (m === 'race') step = Math.ceil(step / 16) * 16; // start the race on a downbeat
      out.gain.setTargetAtTime(m === 'off' ? 0 : level, ctx.currentTime, 0.4);
    },
    setMuted(muted) {
      out.gain.setTargetAtTime(muted || mode === 'off' ? 0 : level, ctx.currentTime, 0.1);
    },
    get mode() {
      return mode;
    },
  };
}
