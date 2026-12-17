// OWNER: C (gameplay). The race: menu -> countdown -> racing -> results, plus pause.
// main.js calls createRace(...) once and race.update(dt, time) every frame.
import * as THREE from 'three';
import { input } from '../core/input.js';
import { createDino } from '../dinos/dino.js';
import { buildTrackData } from './trackData.js';
import { createRacer, resetRacer, integrateRacer, separateRacers, tuning } from './racer.js';
import { readPlayerControls } from './player.js';
import { createAIBrain, updateAIControls, aiWantsItem } from './ai.js';
import { createLaps, TOTAL_LAPS } from './laps.js';
import { createItems } from './items.js';
import { createRacerFx } from './effects.js';
import { createChaseCamera, cameraTuning } from './camera.js';
import { createHud } from './hud.js';
import { createSound } from './sound.js';

// Order = grid order. The first one is the player.
const LINEUP = [
  { type: 'trex', name: 'T-Rex (you)', player: true },
  { type: 'raptor', name: 'Raptor', skill: 0.9, lane: -1.5 },
  { type: 'triceratops', name: 'Triceratops', skill: 0.86, lane: 1.5 },
  { type: 'stegosaurus', name: 'Stegosaurus', skill: 0.82, lane: 0 },
];

export function createRace({ scene, camera, track, lava, gui }) {
  const data = buildTrackData(track, scene);
  data.lava = lava; // AI steers around it
  const sound = createSound(camera);
  const events = [];

  const racers = LINEUP.map((l) => {
    const dino = createDino(l.type);
    scene.add(dino.root);
    const racer = createRacer({ name: l.name, dino, isPlayer: !!l.player });
    racer.brain = l.player ? null : createAIBrain({ skill: l.skill, lane: l.lane });
    racer.fx = createRacerFx(racer);
    return racer;
  });
  const player = racers[0];
  const autopilotBrain = createAIBrain({ skill: 0.95, lane: 0 });

  const laps = createLaps(data, scene);
  const items = createItems(scene, data, sound);
  const chase = createChaseCamera(camera, () => player);

  let state = 'menu'; // menu | countdown | racing | paused | results
  let countdown = 0;
  let lastCount = 0;
  let raceTime = 0;
  let resultsDelay = 0;
  let resultsTimer = 0;
  const settings = { autopilot: false };

  const hud = createHud({
    play: () => start(),
    resume: () => setPaused(false),
    restart: () => start(),
    menu: () => toMenu(),
  });

  function reset() {
    racers.forEach((r, i) => resetRacer(r, data.spawns[i], data));
    laps.reset();
    items.reset();
    raceTime = 0;
    chase.snap();
  }

  function start() {
    sound.unlock();
    sound.play('menu');
    reset();
    state = 'countdown';
    countdown = 3.999;
    lastCount = 4;
    hud.showScreen(null);
  }

  function toMenu() {
    reset();
    state = 'menu';
    hud.showScreen('menu');
  }

  function setPaused(p) {
    if (p && (state === 'racing' || state === 'countdown')) {
      state = state === 'racing' ? 'paused' : 'paused-countdown';
      hud.showScreen('pause');
    } else if (!p && state.startsWith('paused')) {
      state = state === 'paused' ? 'racing' : 'countdown';
      hud.showScreen(null);
    }
  }

  function results() {
    const rows = racers
      .map((r) => ({
        r,
        pos: laps.position(r, racers),
        name: r.name,
        me: r.isPlayer,
        finished: r.finished,
        total: r.finishTime,
        best: r.lapTimes.length ? Math.min(...r.lapTimes) : NaN,
        laps: r.completedLaps,
      }))
      .sort((a, b) => a.pos - b.pos);
    const title = `You finished ${['', '1st!', '2nd', '3rd', '4th'][player.finishPlace] || ''}`;
    hud.showResults(title, rows);
  }

  // ---- Tuning panel (Gameplay folder)
  const f = gui.addFolder('Gameplay (C)');
  f.add(tuning, 'maxSpeed', 10, 60);
  f.add(tuning, 'accel', 5, 60);
  f.add(tuning, 'turnRate', 0.5, 5);
  f.add(tuning, 'highSpeedSteer', 0, 0.8);
  f.add(tuning, 'driftBase', 0.2, 1.5);
  f.add(tuning, 'driftSteer', 0, 1.2);
  f.add(tuning, 'driftSlide', 0, 0.4);
  f.add(tuning, 'boostFactor', 1, 2);
  f.add(tuning, 'offroadFactor', 0.2, 1);
  f.add(tuning, 'gravity', 10, 60);
  f.add(tuning, 'bump', 0, 20);
  f.add(cameraTuning, 'distance', 4, 20);
  f.add(cameraTuning, 'height', 1, 12);
  f.add(cameraTuning, 'speedFov', 0, 30);
  f.add(settings, 'autopilot').name('autopilot (test)');
  f.close();

  function handleEvents() {
    for (const e of events) {
      const me = e.racer === player;
      if (e.type === 'fell' && me) {
        sound.play('fall');
        hud.message('OUT!', 0.8);
      }
      if (e.type === 'respawn' && me) sound.play('respawn');
      if (e.type === 'boost' && me) sound.play('drift_boost');
      if (e.type === 'stunt' && me) {
        sound.play('stunt');
        hud.message('STUNT BOOST', 0.8);
      }
      if (e.type === 'land' && me) sound.play('land', 0.08);
    }
    events.length = 0;
  }

  toMenu();

  function update(dt, time) {
    if (input.consume('Escape') || input.consume('KeyP')) setPaused(!state.startsWith('paused'));
    if (input.consume('KeyM')) hud.message(sound.toggleMute() ? 'MUTED' : 'SOUND ON', 0.8);
    if (input.consume('Enter') || input.consume('NumpadEnter')) {
      if (state === 'menu' || state === 'results') start();
      else if (state.startsWith('paused')) setPaused(false);
    }
    if (state.startsWith('paused')) {
      sound.setEngine(0, false);
      return;
    }

    // ---- Countdown 3, 2, 1, GO
    if (state === 'countdown') {
      countdown -= dt;
      const n = Math.ceil(countdown);
      if (n !== lastCount && n > 0) {
        hud.message(String(n), 0.9);
        sound.play('countdown');
      }
      lastCount = n;
      if (countdown <= 0) {
        state = 'racing';
        raceTime = 0;
        hud.message('GO!', 0.8);
        sound.play('go');
      }
    }

    const racing = state === 'racing' || state === 'results';
    if (racing) raceTime += dt;

    // ---- Controls and physics
    if (racing && (input.consume('Space') || (settings.autopilot && aiWantsItem(player, racers)))) {
      items.useItem(player, racers);
    }
    if (racing && input.consume('KeyR') && player.respawnTimer <= 0 && !player.finished) {
      player.respawnTimer = 0.0001; // respawn next frame at the last checkpoint
      player.dino.root.visible = false;
    }

    const playerProgress = laps.progress(player);
    for (const r of racers) {
      let controls = { throttle: 0, steer: 0, drift: false };
      if (racing) {
        if (r.isPlayer && !settings.autopilot) controls = readPlayerControls();
        else {
          const brain = r.isPlayer ? autopilotBrain : r.brain;
          const gap = r.isPlayer ? 0 : (playerProgress - laps.progress(r));
          controls = updateAIControls(r, brain, dt, time, data, gap);
          if (brain.stuck > 2.5) {
            brain.stuck = 0;
            r.respawnTimer = 0.0001;
          }
          if (!r.isPlayer && aiWantsItem(r, racers)) items.useItem(r, racers);
        }
      }
      integrateRacer(r, controls, dt, { data, lava, events });
      r.dino.update(dt);
      r.fx.update(dt, time);

      const lapEvent = racing ? laps.update(r, raceTime) : null;
      if (lapEvent && r.isPlayer) {
        if (lapEvent === 'finish') {
          sound.play('finish');
          hud.message(player.finishPlace === 1 ? 'YOU WIN!' : 'FINISH!', 2.5);
          state = 'results';
          resultsDelay = 2.5;
        } else {
          sound.play('lap');
          hud.message(r.completedLaps === TOTAL_LAPS - 1 ? 'FINAL LAP' : `LAP ${r.completedLaps + 1}`, 1.5);
        }
      }
    }

    for (const [a, b] of separateRacers(racers)) {
      items.ram(a, b);
      if (a === player || b === player) sound.play('bump', 0.06);
    }
    items.update(dt, time, racers, (r) => laps.position(r, racers));
    handleEvents();

    // Wrong way warning
    if (state === 'racing' && !player.finished && player.speed > 5) {
      const t = data.centre.at(player.trackIndex).tangent;
      if (player.forward().dot(t) < -0.5) hud.message('WRONG WAY', 0.2);
    }

    // Results screen a moment after the player finishes; it keeps updating while AIs finish.
    if (state === 'results') {
      if (resultsDelay > 0) {
        resultsDelay -= dt;
        if (resultsDelay <= 0) hud.showScreen('results');
      }
      resultsTimer -= dt;
      if (resultsTimer <= 0) {
        results();
        resultsTimer = 0.5;
      }
    }

    chase.update(dt);
    const speedRatio = Math.abs(player.speed) / tuning.maxSpeed;
    sound.setEngine(speedRatio, state === 'racing' || state === 'countdown');
    hud.update(dt, { racer: player, position: laps.position(player, racers), count: racers.length, raceTime, speedRatio });
  }

  return {
    update,
    start,
    racers,
    player,
    laps,
    data,
    settings,
    get state() {
      return state;
    },
    get raceTime() {
      return raceTime;
    },
  };
}

