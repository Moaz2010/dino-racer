// OWNER: C (gameplay). The party race match: lobby -> (build -> countdown -> race -> scores) x N -> winner.
// main.js calls createMatch(...) once and match.update(dt, time) every frame.
//
// Lobby: up to 4 players join on keyboards or gamepads (controls.js) and pick a dino (species.js); empty seats
//   are AI dinos. Weapons (item boxes + the 4 weapons) are on by default; T turns them off for a clean race.
// Build: every racer, in turn, plays one card from a hand of 3 (build.js): a road piece added to the end of the
//   course, or a hazard placed along it. The course carries over and grows every round.
// Race: one shared camera follows the leader. Leave the road and you sink, then respawn half a cell back; if
//   that spot (or you) is fully off the screen, you are OUT for the round (rounds.js has the rules).
// Scores: winner +3, runner-up +1; first to 10 wins.
import * as THREE from 'three';
import { createDino, DINO_TYPES } from '../dinos/dino.js';
import { createRacer, resetRacer, integrateRacer, separateRacers, shove, respawnPoint, respawn, tuning } from './racer.js';
import { createAIBrain, updateAIControls, aiWantsItem, aiWantsShove } from './ai.js';
import { createRoundRules, TARGET_SCORE } from './rounds.js';
import { createBuild } from './build.js';
import { createItems } from './items.js';
import { createRacerFx } from './effects.js';
import { createLeaderCamera, leaderCameraTuning } from './camera.js';
import { createHud } from './hud.js';
import { createSound } from './sound.js';
import { SPECIES, SPECIES_ORDER, SLOT_COLORS } from './species.js';
import { connectedDevices, deviceLabel, readDevice, pressed, keyPressed, pollGamepads, endControlsFrame } from './controls.js';

const SEATS = 4;
const DEFAULT_SPECIES = ['raptor', 'triceratops', 'pteranodon', 'trex'];
const AI_SKILL = [0.93, 0.9, 0.88, 0.91];
const OFFSCREEN_GRACE = 0.15; // seconds fully off screen before you are out
const SCORES_MIN = 2.5; // seconds the scoreboard stays before it can be skipped
const SCORES_AUTO = 7; // seconds before the next round starts by itself

/** createDino for known types; a coloured placeholder box for species Youssef has not added yet. */
function makeDino(type, color) {
  if (DINO_TYPES[type]) return createDino(type);
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 2.2), mat);
  body.position.y = 1.0;
  const wings = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 1.1), mat);
  wings.position.y = 1.3;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 1.4), mat);
  head.position.set(0, 1.5, -1.5);
  for (const m of [body, wings, head]) {
    m.castShadow = true;
    root.add(m);
  }
  return { root, setAnimation() {}, update() {} };
}

export function createMatch({ scene, camera, course, gui }) {
  const data = {};
  const sound = createSound(camera);
  const build = createBuild({ scene, course, data });
  build.newMatch();
  const items = createItems(scene, data, sound);
  const rules = createRoundRules(data);
  const events = [];
  const settings = { autopilot: false, itemsOn: true };
  // Counters for testing and tuning (see the Tuning panel and window.__game in dev).
  const stats = { hazards: {}, weapons: {}, shoves: 0, falls: 0, outs: 0, rounds: 0 };

  // ---- Seats (lobby)
  const seats = Array.from({ length: SEATS }, (_, i) => ({ device: null, species: DEFAULT_SPECIES[i] }));
  let racers = [];
  let humans = [];
  let round = 1;
  let state = 'lobby'; // lobby | build | countdown | race | scores | final
  let paused = false;
  let timer = 0;
  let lastCount = 0;
  let raceTime = 0;
  let matchWinner = null;
  const focus = new THREE.Vector3();

  const hud = createHud({
    start: () => startMatch(),
    items: () => toggleItems(),
    resume: () => setPaused(false),
    lobby: () => toLobby(),
    again: () => startMatch(),
  });

  // ---- Shared leader camera + "is it on screen?"
  const frustum = new THREE.Frustum();
  const projScreen = new THREE.Matrix4();
  const sphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
  function onScreen(pos) {
    camera.updateMatrixWorld();
    projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projScreen);
    sphere.center.copy(pos);
    sphere.center.y += 1;
    return frustum.intersectsSphere(sphere);
  }

  function leaderFocus() {
    const lead = rules.leader(racers) || racers[0];
    if (!lead) return null;
    focus.copy(lead.position);
    return { point: focus, velocity: lead.vel, heading: data.centre.heading(lead.trackIndex + 6) };
  }
  const leaderCam = createLeaderCamera(camera, leaderFocus);

  // ---- Lobby
  function renderLobby() {
    hud.renderLobby(
      seats.map((s, i) => ({
        color: SLOT_COLORS[i],
        human: !!s.device,
        device: s.device ? deviceLabel(s.device) : null,
        species: SPECIES[s.species].name,
        twist: SPECIES[s.species].twist,
      })),
      settings.itemsOn,
    );
  }

  function toggleItems() {
    settings.itemsOn = !settings.itemsOn;
    items.setEnabled(settings.itemsOn);
    renderLobby();
  }

  function lobbyInput() {
    for (const dev of connectedDevices()) {
      const seat = seats.find((s) => s.device === dev);
      if (seat) {
        const step = pressed(dev, 'right') ? 1 : pressed(dev, 'left') ? -1 : 0;
        if (step) {
          const k = SPECIES_ORDER.indexOf(seat.species);
          seat.species = SPECIES_ORDER[(k + step + SPECIES_ORDER.length) % SPECIES_ORDER.length];
          sound.play('menu');
          renderLobby();
        }
        if (pressed(dev, 'item')) {
          seat.device = null; // leave the seat
          renderLobby();
        }
        if (dev.startsWith('pad') && pressed(dev, 'start')) startMatch();
      } else if (pressed(dev, 'confirm')) {
        const free = seats.find((s) => !s.device);
        if (free) {
          free.device = dev;
          sound.unlock();
          sound.play('menu');
          renderLobby();
        }
      }
    }
    if (keyPressed('KeyT')) toggleItems();
    if (keyPressed('Enter') || keyPressed('NumpadEnter') || keyPressed('Space')) startMatch();
  }

  function toLobby() {
    paused = false;
    state = 'lobby';
    hud.showBuildPanel(false);
    hud.showScreen('lobby');
    renderLobby();
  }

  // ---- Match
  function createRacers() {
    for (const r of racers) scene.remove(r.dino.root);
    hud.clearTags();
    if (!seats.some((s) => s.device)) seats[0].device = 'kb1'; // nobody joined: Keyboard 1 plays
    racers = seats.map((seat, i) => {
      const sp = SPECIES[seat.species];
      const color = SLOT_COLORS[i];
      const dino = makeDino(sp.model, color);
      scene.add(dino.root);
      const racer = createRacer({ name: seat.device ? `P${i + 1} ${sp.name}` : sp.name, dino, species: sp });
      racer.color = color;
      racer.isHuman = !!seat.device;
      racer.isPlayer = racer.isHuman;
      racer.device = seat.device;
      racer.tagName = `P${i + 1}`;
      racer.score = 0;
      racer.brain = createAIBrain({ skill: AI_SKILL[i], lane: [-2, 2, -1, 1][i] });
      racer.fx = createRacerFx(racer);
      // A ring in the player's colour under the dino: readable from the high shared camera.
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.0, 32),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.12;
      dino.root.add(ring);
      return racer;
    });
    humans = racers.filter((r) => r.isHuman);
  }

  function startMatch() {
    sound.unlock();
    sound.play('menu');
    paused = false;
    createRacers();
    round = 1;
    matchWinner = null;
    build.newMatch();
    items.setEnabled(settings.itemsOn);
    startBuild();
  }

  function placeOnGrid() {
    racers.forEach((r, i) => resetRacer(r, data.spawns[i], data));
  }

  function startBuild() {
    state = 'build';
    hud.showScreen(null);
    hud.showBuildPanel(true);
    placeOnGrid();
    const top = Math.max(...racers.map((r) => r.score));
    const low = Math.min(...racers.map((r) => r.score));
    build.state.standings = (r) => ({ leading: r.score === top && top > low, trailing: r.score === low && top > low });
    build.start(round, racers, settings.autopilot);
    hud.message(`ROUND ${round}: BUILD`, 1.6);
  }

  function startCountdown() {
    hud.showBuildPanel(false);
    items.setSpots();
    items.reset();
    placeOnGrid();
    rules.reset(racers);
    for (const r of racers) r.offscreen = 0;
    state = 'countdown';
    timer = 3.999;
    lastCount = 4;
    raceTime = 0;
    leaderCam.snap();
  }

  function endRound() {
    state = 'scores';
    stats.rounds++;
    const order = rules.score(racers);
    const winner = order[0];
    sound.play('finish');
    matchWinner = null;
    const best = Math.max(...racers.map((r) => r.score));
    if (best >= TARGET_SCORE) {
      // Highest score wins; a tie goes to the better finish this round.
      matchWinner = order.find((r) => r.score === best);
    }
    hud.renderScores(`Round ${round}: ${winner.name} wins the round`, order, '', winner);
    hud.showScreen('scores');
    timer = 0;
  }

  function setPaused(p) {
    if (state === 'lobby' || state === 'final' || state === 'scores') return;
    paused = p;
    hud.showScreen(p ? 'pause' : null);
  }

  // ---- Tuning panel (Gameplay folder)
  const f = gui.addFolder('Gameplay (C)');
  f.add(tuning, 'maxSpeed', 10, 60);
  f.add(tuning, 'accel', 20, 120);
  f.add(tuning, 'turnRate', 1, 6);
  f.add(tuning, 'grip', 1, 15);
  f.add(tuning, 'driftGrip', 0.5, 6);
  f.add(tuning, 'shoveForce', 5, 60);
  f.add(tuning, 'shoveRange', 2, 10);
  f.add(leaderCameraTuning, 'height', 20, 120).name('camera height');
  f.add(leaderCameraTuning, 'lookAhead', -10, 20).name('camera look ahead');
  f.add(settings, 'autopilot').name('autopilot (test)');
  f.close();

  // ---- Events from physics: sounds, pops, respawn or out
  function handleEvents() {
    for (const e of events) {
      const r = e.racer;
      if (e.type === 'hazard') {
        stats.hazards[e.effect] = (stats.hazards[e.effect] || 0) + 1;
        if (r.isHuman && (e.effect === 'knock' || e.effect === 'wall')) sound.play('hit', 0.08);
        if (r.isHuman && e.effect === 'boost') sound.play('boost', 0.08);
      }
      if (e.type === 'fell') {
        stats.falls++;
        stats.hazards[e.cause] = (stats.hazards[e.cause] || 0) + 1;
        if (r.isHuman) sound.play('fall');
        hud.pop(e.cause === 'geyser' ? 'BOOM!' : e.cause === 'lava' ? 'SIZZLE!' : 'SPLASH!', r.position, camera, r.color);
      }
      if (e.type === 'sunk') {
        // Respawn half a cell back, unless that spot is already off the shared screen.
        const p = respawnPoint(r, data);
        if (onScreen(p.position)) {
          respawn(r, p);
          if (r.isHuman) sound.play('respawn');
        } else knockOut(r, 'fell behind');
      }
      if (e.type === 'stunt' && r.isHuman) sound.play('stunt');
      if (e.type === 'boost' && r.isHuman) sound.play('drift_boost');
      if (e.type === 'land' && r.isHuman) sound.play('land', 0.08);
    }
    events.length = 0;
  }

  function knockOut(r, cause) {
    if (!rules.knockOut(r, cause)) return;
    stats.outs++;
    hud.pop('OUT!', r.position, camera, r.color);
    sound.play('explosion', 0.1);
    if (r.isHuman) hud.message(`${r.tagName} OUT!`, 1.2);
  }

  // ---- Per frame
  function update(dt, time) {
    pollGamepads();
    if (keyPressed('KeyM')) hud.message(sound.toggleMute() ? 'MUTED' : 'SOUND ON', 0.8);
    if (keyPressed('Escape') || keyPressed('KeyP')) setPaused(!paused);
    if (paused) {
      if (keyPressed('Enter')) setPaused(false);
      sound.setEngine(0, false);
      endControlsFrame();
      return;
    }

    if (state === 'lobby') lobbyInput();
    else if (state === 'build') updateBuild(dt);
    else if (state === 'countdown' || state === 'race') updateRace(dt, time);
    else if (state === 'scores') updateScores(dt);
    else if (state === 'final') {
      if (keyPressed('Enter') || keyPressed('Space') || humans.some((h) => pressed(h.device, 'confirm'))) startMatch();
    }

    build.tick(dt, time);
    if (state !== 'lobby' && state !== 'final') {
      for (const r of racers) {
        r.dino.update(dt);
        r.fx.update(dt, time);
      }
      hud.update(dt, { camera, racers, round, humans, info: roundInfo() });
    }
    const fastest = humans.reduce((m, r) => Math.max(m, Math.abs(r.speed)), 0);
    sound.setEngine(fastest / tuning.maxSpeed, state === 'race' || state === 'countdown');
    endControlsFrame();
  }

  function roundInfo() {
    if (state === 'build') return 'building';
    if (state === 'scores') return 'scores';
    const alive = racers.filter((r) => !r.out).length;
    return `${alive} of ${racers.length} still in, ${Math.round(course.length)} m course`;
  }

  function updateBuild(dt) {
    const b = build.state;
    const human = b.builder?.isHuman && !settings.autopilot;
    const dev = b.builder?.device;
    const input = human
      ? { left: pressed(dev, 'left'), right: pressed(dev, 'right'), up: pressed(dev, 'up'), down: pressed(dev, 'down'), confirm: pressed(dev, 'confirm') }
      : {};
    const held = human ? readDevice(dev) : { steer: 0, throttle: 0 };
    const before = b.turn;
    build.update(dt, input, held, settings.autopilot);
    if (b.turn !== before) {
      const last = b.log.at(-1);
      if (last) hud.message(`${last.racer.name}: ${last.card.name}`, 1.2);
      sound.play('item');
    }
    if (build.done) {
      startCountdown();
      return;
    }
    hud.renderBuild(b, b.builder?.color || '#fff', human);
    // Build camera: high over the end of the course (or the hazard cursor).
    const t = build.focus();
    const want = new THREE.Vector3(t.x + 18, 58, t.z + 34);
    camera.position.lerp(want, 1 - Math.exp(-3 * dt));
    camera.lookAt(t);
    camera.fov = THREE.MathUtils.damp(camera.fov, 55, 3, dt);
    camera.updateProjectionMatrix();
  }

  function updateRace(dt, time) {
    if (state === 'countdown') {
      timer -= dt;
      const n = Math.ceil(timer);
      if (n !== lastCount && n > 0) {
        hud.message(String(n), 0.9);
        sound.play('countdown');
      }
      lastCount = n;
      if (timer <= 0) {
        state = 'race';
        raceTime = 0;
        hud.message('GO!', 0.8);
        sound.play('go');
      }
    }
    const racing = state === 'race';
    if (racing) raceTime += dt;
    const lead = rules.leader(racers);

    for (const r of racers) {
      let controls = { throttle: 0, steer: 0, drift: false };
      if (racing && !r.out) {
        const ai = !r.isHuman || settings.autopilot;
        if (ai) {
          const gap = lead && lead !== r ? (lead.trackIndex - r.trackIndex) * 1.5 : 0;
          controls = updateAIControls(r, r.brain, dt, time, data, gap);
        } else {
          controls = readDevice(r.device);
          r.speedScale = 1;
        }
        const wantShove = ai ? aiWantsShove(r, racers, data, dt, raceTime) : pressed(r.device, 'action');
        if (wantShove && r.sink <= 0) {
          const hit = shove(r, racers);
          if (hit) {
            stats.shoves++;
            if (hit.length) sound.play('bump', 0.1);
          }
        }
        const wantItem = items.enabled && (ai ? aiWantsItem(r, racers) : pressed(r.device, 'item'));
        if (wantItem) {
          const item = r.item;
          if (items.useItem(r, racers)) stats.weapons[item] = (stats.weapons[item] || 0) + 1;
        }
      }
      integrateRacer(r, controls, dt, { data, events });
      if (racing) {
        const ev = rules.update(r, raceTime);
        if (ev === 'finish') {
          hud.message(`${r.name} FINISHED!`, 1.6);
          sound.play('finish');
        } else if (ev === 'checkpoint' && r.isHuman) sound.play('lap', 0.06);
      }
    }

    for (const [a, b] of separateRacers(racers)) {
      items.ram(a, b);
      if (a.isHuman || b.isHuman) sound.play('bump', 0.05);
    }
    items.update(dt, time, racers, (r) => rules.position(r, racers));
    handleEvents();

    leaderCam.update(dt);

    // Off the shared screen = out (after the first moments of the race).
    if (racing && raceTime > 1.5) {
      for (const r of racers) {
        if (r.out || r.finished || r.sink > 0) continue;
        r.offscreen = onScreen(r.position) ? 0 : r.offscreen + dt;
        if (r.offscreen > OFFSCREEN_GRACE) knockOut(r, 'off screen');
      }
    }
    if (racing && rules.isOver(racers, raceTime)) endRound();
  }

  function updateScores(dt) {
    timer += dt;
    const ready = timer > SCORES_MIN;
    const left = Math.max(0, Math.ceil(SCORES_AUTO - timer));
    hud.scoresHint(
      matchWinner
        ? `${matchWinner.name} reaches ${TARGET_SCORE}!`
        : ready ? `Next round in ${left} s (shove or Enter to go now)` : '',
    );
    const skip = ready && (keyPressed('Enter') || keyPressed('Space') || humans.some((h) => pressed(h.device, 'confirm')));
    if (timer > SCORES_AUTO || skip || (settings.autopilot && timer > SCORES_MIN)) {
      if (matchWinner) {
        state = 'final';
        const order = racers.slice().sort((a, b) => b.score - a.score);
        for (const r of racers) r.round.points = 0;
        hud.renderFinal(matchWinner, order);
        hud.showScreen('final');
        sound.play('finish');
      } else {
        round++;
        startBuild();
      }
    }
  }

  toLobby();

  return {
    update,
    settings,
    stats,
    build,
    data,
    seats,
    get racers() {
      return racers;
    },
    get state() {
      return state;
    },
    get round() {
      return round;
    },
    get raceTime() {
      return raceTime;
    },
    /** What the sun's shadow box should follow. */
    get focus() {
      if (state === 'build') return build.focus();
      return focus.lengthSq() ? focus : data.centre.at(0).pos;
    },
    startMatch,
    toggleItems,
  };
}
