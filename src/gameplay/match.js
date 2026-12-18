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
import { createRacerFx, createFx } from './effects.js';
import { createLeaderCamera, leaderCameraTuning, placeBuildCamera, createOrbitCamera } from './camera.js';
import { createHud } from './hud.js';
import { createSound } from './sound.js';
import { SPECIES, SPECIES_ORDER, SLOT_COLORS } from './species.js';
import { THEMES, THEME_ORDER, getTheme } from '../world/themes.js';
import { connectedDevices, deviceLabel, readDevice, pressed, keyPressed, pollGamepads, endControlsFrame, padStick } from './controls.js';

const SEATS = 4;
const PHYSICS_STEP = 1 / 60; // seconds per physics step (see updateRace)
const DEFAULT_SPECIES = ['raptor', 'triceratops', 'pteranodon', 'trex'];
const AI_SKILL = [0.93, 0.9, 0.88, 0.91];
const OFFSCREEN_GRACE = 0.6; // seconds past the screen edge before you are out (play-tests: 0.15 s, then 0.4 s felt unfair)
const OUT_EDGE = 1.06; // how far past the edge (normalised screen units, 1 = the edge) counts as off screen
const WARN_FROM = 0.5; // the red edge warning starts when a dino is in the bottom quarter of the screen
const SCORES_MIN = 2.5; // seconds the scoreboard stays before it can be skipped
const SCORES_AUTO = 7; // seconds before the next round starts by itself

/**
 * A cartoon outline in the player's colour around a dino model (inverted hull: a back-face copy of each skinned
 * mesh, pushed out along its normals in the vertex shader). From the high race camera this is what tells you
 * "the red one is me", whatever colour the species itself is.
 */
const OUTLINE = 0.07; // model units (the dino is drawn 1.7x, so about 12 cm)
function addOutline(dino, color) {
  dino.ready?.then((model) => {
    if (!model) return;
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <skinning_vertex>',
        `#include <skinning_vertex>
  transformed += normalize(objectNormal) * ${OUTLINE.toFixed(3)};`,
      );
    };
    const meshes = [];
    model.traverse((o) => o.isSkinnedMesh && meshes.push(o));
    for (const m of meshes) {
      const hull = new THREE.SkinnedMesh(smoothNormals(m.geometry), mat);
      hull.bind(m.skeleton, m.bindMatrix);
      hull.position.copy(m.position);
      hull.quaternion.copy(m.quaternion);
      hull.scale.copy(m.scale);
      hull.frustumCulled = false;
      hull.name = 'outline';
      m.parent.add(hull);
    }
  });
}

/**
 * Copy of a geometry whose normals are averaged over every vertex at the same position. The low-poly dinos have
 * hard edges (split normals); pushing those apart would tear the outline into spikes.
 */
const smoothCache = new WeakMap();
function smoothNormals(geo) {
  if (smoothCache.has(geo)) return smoothCache.get(geo);
  const out = geo.clone();
  const pos = out.attributes.position;
  const nrm = out.attributes.normal;
  const sum = new Map();
  const key = (i) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const v = sum.get(k) || [0, 0, 0];
    v[0] += nrm.getX(i);
    v[1] += nrm.getY(i);
    v[2] += nrm.getZ(i);
    sum.set(k, v);
  }
  const n = new THREE.Vector3();
  const smooth = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = sum.get(key(i));
    n.set(v[0], v[1], v[2]).normalize();
    smooth.set([n.x, n.y, n.z], i * 3);
  }
  out.setAttribute('normal', new THREE.BufferAttribute(smooth, 3));
  smoothCache.set(geo, out);
  return out;
}

/** createDino for known types; a coloured placeholder box for species Youssef has not added yet. */
function makeDino(type, color) {
  if (DINO_TYPES[type]) {
    const dino = createDino(type, { color }); // A's ring (with a front notch) and accent colour
    addOutline(dino, color);
    return dino;
  }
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

export function createMatch({ scene, camera, course, gui, post = null, lighting = null }) {
  const data = {};
  const sound = createSound(camera);
  // Browsers start audio only after a key press or click: the first one anywhere starts the lobby music.
  const firstTouch = () => sound.unlock();
  window.addEventListener('keydown', firstTouch, { once: true });
  window.addEventListener('pointerdown', firstTouch, { once: true });
  const build = createBuild({ scene, course, data });
  build.newMatch();
  const fx = createFx(scene);
  // Game feel hooks shared with items.js: particles, camera shake, a field-of-view punch.
  const feel = { fx, shake: (a) => leaderCam.shake(a), kick: (d) => leaderCam.kick(d) };
  const items = createItems(scene, data, sound, feel);
  let buildTime = 0;
  let clickedCard = -1; // a build card clicked with the mouse (played on the next frame)
  let buildZoom = 1; // mouse wheel zooms the build map
  window.addEventListener('wheel', (e) => {
    if (state === 'build') buildZoom = THREE.MathUtils.clamp(buildZoom * (1 + Math.sign(e.deltaY) * 0.08), 0.5, 1.35);
  }, { passive: true });
  // Mouse in the build phase: point at the course to aim the hazard cursor, click to drop it.
  const mouse = { ndc: new THREE.Vector2(), moved: false, click: false };
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  window.addEventListener('pointermove', (e) => {
    mouse.ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    mouse.moved = true;
  });
  window.addEventListener('pointerdown', (e) => {
    if (e.target instanceof HTMLCanvasElement && e.button === 0) mouse.click = true;
  });
  let ending = -1; // seconds left of the end-of-round beat (-1 = racing)
  let realDt = 0;
  let timeScale = 1; // < 1 for a short slow motion when someone crosses the finish
  let tickAt = 0;
  const rules = createRoundRules(data);
  const events = [];
  // theme: one world id from world/themes.js, or 'random' (one world rolled when the match starts). The whole
  // match stays in that world (play-test, Fri 18: the per-round rotation felt like a different game every round).
  // walls: guard rails along both edges (dinos bounce off) or open edges over the lava (the original rules).
  const settings = { autopilot: false, itemsOn: true, theme: 'volcano', walls: false };
  const url = new URLSearchParams(location.search);
  const urlWorld = url.get('world'); // ?world=jungle starts in one world (demos)
  if (THEMES[urlWorld] || urlWorld === 'random') settings.theme = urlWorld;
  if (url.has('walls')) settings.walls = url.get('walls') !== '0';
  let matchTheme = THEMES[settings.theme] ? settings.theme : THEME_ORDER[0];
  // Counters for testing and tuning (see the Tuning panel and window.__game in dev).
  const stats = { hazards: {}, weapons: {}, shoves: 0, falls: 0, outs: 0, rounds: 0, log: [] };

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
    theme: (id) => pickTheme(id),
    walls: () => toggleWalls(),
    card: (i) => (clickedCard = i), // mouse: click a build card to play it
    resume: () => setPaused(false),
    lobby: () => toLobby(),
    again: () => startMatch(),
  });

  // ---- Shared leader camera + "is it on screen?"
  // The leader camera drives a hidden RULE camera. The view you see is either that same shot (default) or the
  // player's orbit camera (C). Knockouts always use the rule camera, so the rules never depend on the view.
  const ruleCam = new THREE.PerspectiveCamera(45, camera.aspect, 0.5, 900);
  const ndc = new THREE.Vector3();
  /** Screen position of a racer's body on the SHARED screen: x, y in -1..1 when on screen. */
  function screenOf(pos) {
    ruleCam.updateMatrixWorld();
    ndc.copy(pos);
    ndc.y += 1;
    return ndc.project(ruleCam);
  }
  function onScreen(pos) {
    const p = screenOf(pos);
    return p.y > -OUT_EDGE && Math.abs(p.x) < OUT_EDGE && p.y < OUT_EDGE;
  }
  /** 0 = safe, 1 = at the bottom or side edge, more = past it. */
  function edgeDanger(pos) {
    const p = screenOf(pos);
    const below = (-p.y - WARN_FROM) / (1 - WARN_FROM);
    const side = (Math.abs(p.x) - 0.82) / 0.18;
    return Math.max(0, below, side);
  }

  function leaderFocus() {
    const lead = rules.leader(racers) || racers[0];
    if (!lead) return null;
    focus.copy(lead.position);
    // Gap (in metres along the road) from the leader to the last dino still racing: when the pack stretches,
    // the camera leans back towards the stragglers (at most leaderCameraTuning.pack m; the leader stays on screen).
    let last = Infinity;
    for (const r of racers) if (r !== lead && !r.out && r.sink <= 0) last = Math.min(last, r.trackIndex);
    const spacing = data.centre.length / Math.max(1, data.centre.count - 1);
    const gap = last < Infinity ? Math.max(0, (lead.trackIndex - last) * spacing) : 0;
    // Before GO the camera looks up the road instead (the start line sits low on screen, the course ahead shows).
    // In the first seconds the pack is still sorting itself out: the camera may lean back much further, so an early
    // stumble costs places, not the round (play-test: two dinos were OUT 2 s after GO).
    const room = raceTime < 6 ? THREE.MathUtils.lerp(40, leaderCameraTuning.pack, raceTime / 6) : leaderCameraTuning.pack;
    const extraBehind = state === 'countdown' ? -12 : THREE.MathUtils.clamp(gap - 6, 0, room);
    return { point: focus, velocity: lead.vel, heading: data.centre.heading(lead.trackIndex + 6), extraBehind };
  }
  const leaderCam = createLeaderCamera(ruleCam, leaderFocus);
  // Player camera: P1's dino (or the leader when no human is still racing), orbit with the mouse or right stick.
  let camMode = 'shared'; // 'shared' | 'orbit'
  const orbitTarget = () => humans.find((h) => !h.out) || rules.leader(racers) || racers[0];
  const orbitCam = createOrbitCamera(camera, orbitTarget);
  function toggleCamera() {
    camMode = camMode === 'shared' ? 'orbit' : 'shared';
    orbitCam.setActive(camMode === 'orbit');
    if (camMode === 'orbit') orbitCam.update(0, true);
    hud.camChip(camMode === 'orbit' ? `Chase cam on ${orbitTarget()?.tagName || 'P1'}: drag to orbit, wheel to zoom, C for the shared view` : '');
    sound.play('menu');
  }
  /** Show the race: the shared shot (copied from the rule camera) or the player's orbit camera. */
  function syncView(dt) {
    if (ruleCam.aspect !== camera.aspect) {
      ruleCam.aspect = camera.aspect;
      ruleCam.updateProjectionMatrix();
    }
    if (camMode === 'orbit') {
      camera.far = 900;
      orbitCam.update(dt);
      return;
    }
    camera.far = 900;
    camera.position.copy(ruleCam.position);
    camera.quaternion.copy(ruleCam.quaternion);
    camera.up.set(0, 1, 0);
    camera.fov = ruleCam.fov;
    camera.updateProjectionMatrix();
  }

  // ---- Lobby: the four seats' dinos stand side by side up the start straight, facing a slow camera.
  let lobbyDinos = [];
  let lobbyKey = '';
  let lobbyTime = 0;
  const lobbyLook = new THREE.Vector3();
  function lobbyFrame() {
    const s = data.centre.at(Math.min(data.centre.count - 1, (data.spawnIndex || 0) + 28));
    const fwd = s.tangent.clone().setY(0).normalize();
    return { pos: s.pos, fwd, side: s.side, heading: Math.atan2(-fwd.x, -fwd.z) };
  }
  function buildLobbyDinos() {
    const key = seats.map((s) => s.species).join();
    if (key === lobbyKey && lobbyDinos.length) return;
    lobbyKey = key;
    for (const d of lobbyDinos) scene.remove(d.root);
    const f = lobbyFrame();
    lobbyDinos = seats.map((seat, i) => {
      const d = makeDino(SPECIES[seat.species].model, SLOT_COLORS[i]);
      // Screen left is the road's right side from a camera looking back down the road: P1 ends up on the left.
      d.root.position.copy(f.pos).addScaledVector(f.side, (1.5 - i) * 4.4);
      d.root.rotation.y = f.heading + (1.5 - i) * 0.12;
      scene.add(d.root);
      return d;
    });
  }
  function clearLobbyDinos() {
    for (const d of lobbyDinos) scene.remove(d.root);
    lobbyDinos = [];
    lobbyKey = '';
  }
  function updateLobby(dt) {
    buildLobbyDinos();
    lobbyTime += dt;
    seats.forEach((seat, i) => {
      const d = lobbyDinos[i];
      if (!d) return;
      d.setAnimation(seat.device ? 'run' : 'idle');
      d.update(dt * (seat.device ? 0.6 : 1));
    });
    const f = lobbyFrame();
    const sway = Math.sin(lobbyTime * 0.25) * 2.5;
    camera.position.copy(f.pos).addScaledVector(f.fwd, 17).addScaledVector(f.side, sway).setY(5.2);
    lobbyLook.copy(f.pos).addScaledVector(f.fwd, -1).setY(1.2);
    camera.far = 900;
    camera.lookAt(lobbyLook);
    camera.fov = 42;
    camera.updateProjectionMatrix();
  }
  function cheer(i) {
    const d = lobbyDinos[i];
    if (!d) return;
    d.setAnimation('win');
    d.bump?.(1.2);
    fx.sparks(d.root.position, SLOT_COLORS[i], 26, 9);
    fx.shockwave(d.root.position, SLOT_COLORS[i], 5, 0.4);
  }

  function renderLobby() {
    hud.renderLobby(
      seats.map((s, i) => ({
        color: SLOT_COLORS[i],
        human: !!s.device,
        device: s.device ? deviceLabel(s.device) : null,
        species: SPECIES[s.species].name,
        twist: SPECIES[s.species].twist,
      })),
      { itemsOn: settings.itemsOn, walls: settings.walls, theme: settings.theme, shown: matchTheme },
    );
  }

  // ---- Worlds (themes): one world for the whole match, picked in the lobby (G or a click), or Random.
  function applyTheme(id) {
    const t = getTheme(id);
    course.setTheme(t.id);
    lighting?.setTheme(t.id);
    fx.setTheme(t);
    sound.setTheme?.(t);
  }
  /** Lobby: pick a world by id, or step to the next one (G). The lobby shows it at once behind the dinos. */
  function pickTheme(id = null) {
    const opts = [...THEME_ORDER, 'random'];
    settings.theme = id && opts.includes(id) ? id : opts[(opts.indexOf(settings.theme) + 1) % opts.length];
    if (settings.theme !== 'random') matchTheme = settings.theme;
    applyTheme(matchTheme);
    sound.play('menu');
    renderLobby();
  }

  /** Lobby: guard rails on or off (R or a click). */
  function toggleWalls() {
    settings.walls = !settings.walls;
    course.setWalls(settings.walls);
    sound.play('menu');
    renderLobby();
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
          buildLobbyDinos();
          cheer(seats.indexOf(seat));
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
          sound.play('respawn', 0.14);
          renderLobby();
          cheer(seats.indexOf(free));
        }
      }
    }
    if (keyPressed('KeyT')) toggleItems();
    if (keyPressed('KeyG')) pickTheme();
    if (keyPressed('KeyR')) toggleWalls();
    if (keyPressed('Enter') || keyPressed('NumpadEnter') || keyPressed('Space')) startMatch();
  }

  function toLobby() {
    podium.visible = false;
    paused = false;
    state = 'lobby';
    sound.setMusic('menu');
    for (const r of racers) r.dino.root.visible = false;
    hud.showBuildPanel(false);
    hud.wipe();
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
      racer.fx = createRacerFx(racer, fx);
      return racer;
    });
    humans = racers.filter((r) => r.isHuman);
  }

  function startMatch() {
    podium.visible = false;
    clearLobbyDinos();
    sound.unlock();
    sound.play('menu');
    paused = false;
    createRacers();
    round = 1;
    matchWinner = null;
    // Random rolls ONE world for the whole match.
    if (settings.theme === 'random') matchTheme = THEME_ORDER[Math.floor(Math.random() * THEME_ORDER.length)];
    course.setWalls(settings.walls);
    build.newMatch();
    applyTheme(matchTheme);
    items.setEnabled(settings.itemsOn);
    startBuild();
  }

  function placeOnGrid() {
    racers.forEach((r, i) => resetRacer(r, data.spawns[i], data));
  }

  function startBuild() {
    hud.wipe();
    sound.setMusic('build');
    items.setVisible(false);
    state = 'build';
    buildTime = 0;
    hud.showScreen(null);
    hud.showBuildPanel(true);
    placeOnGrid();
    const top = Math.max(...racers.map((r) => r.score));
    const low = Math.min(...racers.map((r) => r.score));
    build.state.standings = (r) => ({ leading: r.score === top && top > low, trailing: r.score === low && top > low });
    build.start(round, racers, settings.autopilot);
    hud.roundTitle(round, course.theme.name, settings.walls ? 'Walls on' : 'Open edges');
  }

  // The build view is high above the course: no fog up there, and the floor dims so the path stands out.
  function setBuildLook(on) {
    const t = course.theme;
    if (post?.bloom) post.bloom.strength = on ? 0.3 : 0.6;
    if (scene.fog) {
      scene.fog.near = on ? 3000 : t.fog[0];
      scene.fog.far = on ? 6000 : t.fog[1];
    }
    const look = course.lavaLook; // course.update copies it into the floor shader every frame
    look.glow = on ? THREE.MathUtils.damp(look.glow, t.floor.buildGlow, 4, 0.016) : t.floor.glow;
  }

  function startCountdown() {
    hud.wipe();
    setBuildLook(false);
    hud.clearMessages();
    hud.showBuildPanel(false);
    hud.cursor(null);
    items.setVisible(true);
    items.setSpots();
    items.reset();
    placeOnGrid();
    rules.reset(racers);
    for (const r of racers) {
      r.offscreen = 0;
      r.brain.stuck = 0; // a brain that was backing out at the end of the last race must not start this one in reverse
      r.brain.reverse = 0;
      r.brain.rlIndex = -1;
    }
    state = 'countdown';
    timer = 3.6; // a short settle, then 3, 2, 1, GO
    lastCount = 4;
    raceTime = 0;
    leaderCam.snap();
    syncView(0);
    if (camMode === 'shared' && round <= 2) hud.camChip('Press C for your own chase camera (mouse to orbit)', 4);
  }

  function endRound() {
    state = 'scores';
    sound.setMusic('menu');
    stats.rounds++;
    const order = rules.score(racers);
    const winner = order[0];
    ending = -1;
    matchWinner = null;
    const best = Math.max(...racers.map((r) => r.score));
    if (best >= TARGET_SCORE) {
      // Highest score wins; a tie goes to the better finish this round.
      matchWinner = order.find((r) => r.score === best);
    }
    hud.clearMessages();
    hud.renderScores(`Round ${round}: ${winner.name} wins the round`, order, '', winner);
    // A tick for every point as the pips fill in (the pip animation runs 90 ms apart after 400 ms).
    order.forEach((r, i) => {
      for (let k = 0; k < (r.round.points || 0); k++) setTimeout(() => sound.play('tick', 0.14), 400 + i * 70 + k * 90 + 250);
    });
    setTimeout(() => sound.play('item', 0.12), 1100);
    hud.showScreen('scores');
    timer = 0;
  }

  function setPaused(p) {
    if (state === 'lobby' || state === 'final' || state === 'scores') return;
    paused = p;
    hud.showScreen(p ? 'pause' : null);
    sound.setMusic(p ? 'off' : state === 'race' ? 'race' : state === 'build' ? 'build' : 'menu');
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
  f.add(leaderCameraTuning, 'height', 10, 120).name('camera height');
  f.add(leaderCameraTuning, 'back', 0, 60).name('camera back');
  f.add(leaderCameraTuning, 'behind', -10, 20).name('camera aim behind leader');
  f.add(leaderCameraTuning, 'fov', 25, 70).name('camera fov');
  f.add(settings, 'autopilot').name('autopilot (test)');
  f.close();

  // ---- Events from physics: sounds, pops, respawn or out
  function handleEvents() {
    for (const e of events) {
      const r = e.racer;
      if (e.type === 'hazard') {
        stats.hazards[e.effect] = (stats.hazards[e.effect] || 0) + 1;
        if (e.effect === 'knock') {
          fx.sparks(r.position, 0xffe070, 16, 10);
          leaderCam.shake(0.35);
        }
        if (r.isHuman && (e.effect === 'knock' || e.effect === 'wall')) sound.play('hit', 0.08);
        if (e.effect === 'boost') fx.shockwave(r.position, 0x5cf2ff, 4, 0.3);
        if (r.isHuman && e.effect === 'boost') sound.play('boost', 0.08);
      }
      if (e.type === 'fell') {
        stats.falls++;
        r.lastFall = e.cause;
        if (stats.log.length < 400) stats.log.push(`r${round} ${raceTime.toFixed(1)}s fall ${r.name} (${e.cause}) speed ${r.speed.toFixed(0)}`);
        stats.hazards[e.cause] = (stats.hazards[e.cause] || 0) + 1;
        if (r.isHuman) sound.play('fall');
        if (e.cause === 'geyser') fx.burst(r.position, 0xff7a20);
        else fx.splash(r.position);
        leaderCam.shake(r.isHuman ? 0.35 : 0.2);
        hud.pop(e.cause === 'geyser' ? 'BOOM!' : e.cause === 'lava' ? course.theme.fallWord : 'SPLASH!', r.position, camera, r.color);
      }
      if (e.type === 'sunk') {
        // Respawn half a cell back; if that spot has scrolled off the shared screen, come back closer to where
        // you fell (never further than the fall point). Only when even that is off screen are you out.
        // (Play-test, Fri 18: a fall next to the leader meant OUT, because the leader drove 20 m on while you sank.)
        let p = null;
        for (const back of [tuning.respawnBack, 3, 0]) {
          p = respawnPoint(r, data, back);
          if (onScreen(p.position)) break;
        }
        // Still off screen: one fall should not end the round. Come back at the bottom of the screen instead (up the
        // road, a little behind the pack), in the danger zone: you are still in, but you have to fight.
        if (!onScreen(p.position)) {
          for (let ahead = 3; ahead <= 90; ahead += 3) {
            const q = respawnPoint(r, data, -ahead);
            const sp = screenOf(q.position);
            if (sp.y > -0.62 && Math.abs(sp.x) < 0.85) {
              p = q;
              break;
            }
          }
        }
        if (onScreen(p.position)) {
          respawn(r, p);
          fx.shockwave(p.position, r.color, 4, 0.35);
          fx.sparks(p.position, r.color, 10, 5);
          if (r.isHuman) sound.play('respawn');
        } else knockOut(r, 'fell behind');
      }
      if (e.type === 'wall') {
        // Bounced off a guard rail: sparks in the rail's kerb colour, a thud for players.
        fx.sparks(e.at, course.theme.splash.ring, Math.min(18, 4 + Math.round(e.speed)), 7);
        if (r.isHuman) {
          sound.play('bump', 0.06);
          if (e.speed > 12) leaderCam.shake(0.18);
        }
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
    if (stats.log.length < 400) stats.log.push(`r${round} ${raceTime.toFixed(1)}s OUT ${r.name} (${cause}, fell from ${r.lastFall || '-'})`);
    hud.pop('OUT!', r.position, camera, r.color, true);
    fx.burst(r.position, r.color);
    leaderCam.shake(0.7);
    if (post) {
      post.flashColor.set(r.color);
      post.flash = 0.22;
    }
    sound.play('out', 0.14);
    hud.knockout(r);
  }

  // ---- Per frame
  function update(rawDt, time) {
    pollGamepads();
    timeScale = Math.min(1, timeScale + rawDt * 1.4);
    const dt = rawDt * (state === 'race' ? timeScale : 1);
    realDt = rawDt;
    if (post) {
      post.flash = Math.max(0, post.flash - rawDt * 2.2);
      if (state !== 'race') {
        post.danger = THREE.MathUtils.damp(post.danger, 0, 6, rawDt);
        post.speed = THREE.MathUtils.damp(post.speed, 0, 6, rawDt);
      }
    }
    fx.update(dt, camera, window.innerHeight);
    fx.ambient(dt, state === 'lobby' ? data.centre.at(0).pos : camera.position, (p) => !course.onTrack(p));
    if (keyPressed('KeyM')) hud.message(sound.toggleMute() ? 'MUTED' : 'SOUND ON', 0.8);
    orbitCam.state.active = camMode === 'orbit' && (state === 'race' || state === 'countdown');
    if ((state === 'race' || state === 'countdown') && (keyPressed('KeyC') || humans.some((h) => pressed(h.device, 'view')))) toggleCamera();
    if (keyPressed('Escape') || keyPressed('KeyP')) setPaused(!paused);
    if (paused) {
      if (keyPressed('Enter')) setPaused(false);
      sound.setEngine(0, false);
      endControlsFrame();
      return;
    }

    if (state === 'lobby') {
      lobbyInput();
      if (state === 'lobby') updateLobby(dt);
    }
    else if (state === 'build') updateBuild(dt);
    else if (state === 'countdown' || state === 'race') updateRace(dt, time);
    else if (state === 'scores') updateScores(dt);
    else if (state === 'final') {
      updateFinal(dt);
      if (keyPressed('Enter') || keyPressed('Space') || humans.some((h) => pressed(h.device, 'confirm'))) startMatch();
    }

    build.tick(dt, time);
    if (state !== 'lobby' && state !== 'final') {
      for (const r of racers) {
        r.dino.update(dt);
        r.fx.update(dt, time);
      }
      hud.update(dt, { camera, racers, round, humans, info: roundInfo(), tags: state !== 'build' });
    }
    const fastest = humans.reduce((m, r) => Math.max(m, Math.abs(r.speed)), 0);
    sound.setEngine(fastest / tuning.maxSpeed, state === 'race' || state === 'countdown');
    endControlsFrame();
  }

  // Final: the champion stands in a golden light pillar on a glowing ring; the camera swings slowly around it
  // while confetti keeps coming. Wide screens: the champion on the right, the results card on the left.
  // Narrow screens: the champion in the top half, the card below.
  let finalTime = 0;
  const podium = new THREE.Group();
  {
    const gold = new THREE.Color(2.4, 1.7, 0.6); // above 1: blooms
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.6, 40, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.03, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    beam.position.y = 20;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.7, 3.3, 48),
      new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 1.32;
    // A basalt pedestal past the finish line, away from the gate and the other racers.
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 4, 2.4, 40), // reaches down into the floor
      new THREE.MeshStandardMaterial({ color: 0x2a201c, roughness: 0.7, metalness: 0.1, emissive: 0x3a2008, emissiveIntensity: 0.6 }),
    );
    base.position.y = 0.1;
    base.castShadow = true;
    base.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.12, 8, 48), new THREE.MeshBasicMaterial({ color: gold }));
    lip.rotation.x = -Math.PI / 2;
    lip.position.y = 1.3;
    podium.add(base, lip, beam, ring);
    podium.userData.ring = ring;
    podium.visible = false;
    scene.add(podium);
  }
  const camRight = new THREE.Vector3();
  function updateFinal(dt) {
    if (!matchWinner) return;
    finalTime += dt;
    const w = matchWinner;
    w.dino.root.visible = true;
    for (const r of racers) if (r !== w) r.dino.root.visible = false; // the stage is the champion's alone
    w.dino.root.position.copy(w.position);
    w.dino.setGhost?.(false); // solid and fully lit on the stage (it may have been a ghost after a respawn)
    w.dino.root.visible = true;
    w.dino.setAnimation('win');
    w.dino.update(dt);
    podium.visible = true;
    podium.userData.ring.scale.setScalar(1 + 0.06 * Math.sin(finalTime * 4));
    // A short push-in at the start (the reveal), then a slow orbit.
    const a = 0.6 + finalTime * 0.22;
    const dist = THREE.MathUtils.lerp(30, 16, 1 - Math.exp(-finalTime * 1.6));
    camera.far = 900;
    camera.position.set(w.position.x + Math.sin(a) * dist, w.position.y + 7.5, w.position.z + Math.cos(a) * dist);
    const wide = camera.aspect > 1.2;
    camRight.set(Math.cos(a), 0, -Math.sin(a)); // the camera's right on the ground
    lobbyLook.copy(w.position).setY(w.position.y + (wide ? 2 : -1.5));
    if (wide) lobbyLook.addScaledVector(camRight, -dist * 0.3); // aim left of the champion: it stands on the right
    camera.lookAt(lobbyLook);
    camera.fov = 40;
    camera.updateProjectionMatrix();
    if (Math.floor(finalTime / 0.9) !== Math.floor((finalTime - dt) / 0.9)) {
      fx.confetti(w.position, [w.color, '#ffd23f', '#ffffff', '#ff7a2a'], 70, 0.3);
      fx.shockwave(w.position, '#ffd23f', 7, 0.6);
    }
  }

  function roundInfo() {
    if (state === 'build') return 'building';
    if (state === 'scores') return 'scores';
    const alive = racers.filter((r) => !r.out).length;
    return `${alive} of ${racers.length} still in &middot; ${Math.round(course.length)} m`;
  }

  let deniedBefore = false;
  function updateBuild(dt) {
    const b = build.state;
    const human = b.builder?.isHuman && !settings.autopilot;
    const dev = b.builder?.device;
    const input = human
      ? { left: pressed(dev, 'left'), right: pressed(dev, 'right'), up: pressed(dev, 'up'), down: pressed(dev, 'down'), confirm: pressed(dev, 'confirm') }
      : {};
    // A card clicked with the mouse (human builder choosing a card): highlight it and play it.
    if (human && clickedCard >= 0 && b.mode === 'cards' && b.hand[clickedCard]) {
      b.highlight = clickedCard;
      input.confirm = true;
    }
    clickedCard = -1;
    // Mouse aims the hazard cursor: the cell and lane under the pointer (a forbidden cell shows why in red).
    if (human && b.mode === 'place') {
      if (mouse.moved) {
        ray.setFromCamera(mouse.ndc, camera);
        if (ray.ray.intersectPlane(ground, hit)) {
          const near = course.nearest(hit);
          const s = course.samples[near.index];
          if (near.distance < course.width / 2 + 3 && s) {
            const lateral = (hit.x - s.pos.x) * s.side.x + (hit.z - s.pos.z) * s.side.z;
            build.pointAt(s.cell, Math.round(lateral / build.laneWidth()) + 1);
          }
        }
      }
      if (mouse.click) input.confirm = true;
    }
    mouse.moved = false;
    mouse.click = false;
    const held = human ? readDevice(dev) : { steer: 0, throttle: 0 };
    const before = b.turn;
    build.update(dt, input, held, settings.autopilot);
    // Last 3 seconds of a human builder's turn: a ticking clock.
    if (human && b.timer < 3.5 && Math.ceil(b.timer) !== tickAt) {
      tickAt = Math.ceil(b.timer);
      if (tickAt > 0) sound.play('tick', 0.1);
    }
    if (b.turn !== before) {
      const last = b.log.at(-1);
      if (last) {
        hud.banner(`${last.racer.name}: <b>${last.card.name}</b>`, last.racer.color);
        if (last.at) {
          fx.sparks(last.at, last.racer.color, 30, 12);
          fx.shockwave(last.at, last.racer.color, 14, 0.5);
        }
      }
      sound.play('place');
    }
    if (build.done) {
      startCountdown();
      return;
    }
    hud.renderBuild(b, b.builder?.color || '#fff', human);
    const card = b.hand[b.highlight];
    hud.cursor(b.mode === 'place' ? build.cursorPoint() : null, card?.name || '', build.validCell(b.cursor.cell), b.builder?.color, camera, build.whyNot(b.cursor.cell), b.denied > 0);
    if (b.denied > 0 && !deniedBefore) sound.play('deny', 0.14); // a refused drop: a low buzz, the label says why
    deniedBefore = b.denied > 0;
    // Build camera: straight down over the whole course, the ghost piece and the hazard cursor included.
    // First a look at the whole course, then the camera settles on its end, where the next piece goes.
    // The first frame snaps straight to the overhead view: easing up from the low race camera swung the view through
    // a sideways shot of the horizon for a second (review, Fri 18).
    const first = buildTime === 0;
    buildTime += dt;
    const tail = buildTime < 1.8 ? 0 : course.samples.length - 8 * data.perCell;
    placeBuildCamera(camera, course.samples, build.extraPoints(), first ? 0 : dt, tail, buildZoom);
    setBuildLook(true);
  }

  function updateRace(dt, time) {
    if (state === 'countdown') {
      timer -= dt;
      const n = Math.ceil(timer);
      if (n !== lastCount && n > 0) {
        hud.countdown(String(n), ['#3cc46a', '#f2c230', '#e8413c'][n - 1] || '#fff');
        sound.play('countdown');
      }
      lastCount = n;
      if (timer <= 0) {
        state = 'race';
        raceTime = 0;
        sound.setMusic('race');
        hud.countdown('GO!', '#ffd23f', true);
        sound.play('go');
        leaderCam.kick(7);
        leaderCam.shake(0.3);
        if (post) {
          post.flashColor.set('#fff4d0');
          post.flash = 0.35;
        }
        for (const r of racers) fx.dust(r.position, 0xd9c4a0, 8, 2);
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
          // An AI sliding towards the bottom edge digs in (up to +25%): AI rivals stay in the fight longer, so a
          // round is decided by play, not by one AI dropping off after a bump. Humans get no such help.
          if (r.danger > 0.2) r.speedScale *= 1 + 0.25 * Math.min(1, r.danger);
        } else {
          controls = readDevice(r.device);
          r.speedScale = 1;
        }
        const wantShove = ai ? aiWantsShove(r, racers, data, dt, raceTime) : pressed(r.device, 'action');
        if (wantShove && r.sink <= 0) {
          const hit = shove(r, racers);
          if (hit) {
            stats.shoves++;
            const reach = tuning.shoveRange * (r.species.shoveReach || 1);
            fx.shockwave(r.position, r.color, reach + 1, 0.28);
            fx.dust(r.position, 0xd9c4a0, 5, 2);
            sound.play('shove', r.isHuman ? 0.12 : 0.06);
            if (hit.length) {
              sound.play('bump', 0.12);
              for (const v of hit) fx.sparks(v.position, r.color, 12, 9);
              leaderCam.shake(0.3);
            }
          }
        }
        // No weapons in the first 6 s (the first item boxes sit at the start: no grid wipe-outs, no meteor escapes).
        const wantItem = items.enabled && raceTime > 6 && (ai ? aiWantsItem(r, racers) && Math.random() < 1.2 * dt : pressed(r.device, 'item'));
        if (wantItem) {
          const item = r.item;
          if (items.useItem(r, racers)) stats.weapons[item] = (stats.weapons[item] || 0) + 1;
        }
      }
      // Semi-fixed timestep: physics runs in equal steps of at most 1/60 s, so handling, grip and collisions feel
      // the same at 30 fps as at 60 fps (a slow laptop frame becomes two small steps, not one big jump).
      const steps = Math.max(1, Math.ceil(dt / PHYSICS_STEP - 1e-6));
      for (let k = 0; k < steps; k++) integrateRacer(r, controls, dt / steps, { data, events });
      if (racing) {
        const ev = rules.update(r, raceTime);
        if (ev === 'finish' && r === rules.winnerByFinish) {
          hud.message(`${r.name} FINISHED!`, 2.2, r.color);
          sound.play('finish');
          timeScale = 0.25; // a short slow motion as the winner crosses the line
          fx.confetti(r.position, [r.color, '#ffd23f', '#ffffff', '#ff7a2a'], 140);
          fx.shockwave(r.position, '#ffd23f', 16, 0.7);
          leaderCam.kick(6);
          if (post) {
            post.flashColor.set('#ffffff');
            post.flash = 0.5;
          }
        } else if (ev === 'checkpoint' && r.isHuman) sound.play('lap', 0.06);
      }
    }

    for (const [a, b] of separateRacers(racers)) {
      items.ram(a, b);
      if (a.isHuman || b.isHuman) sound.play('bump', 0.05);
    }
    items.update(dt, time, racers, (r) => rules.position(r, racers));
    handleEvents();

    // Wrong way: a player driving back up the course for a moment gets a warning with the real direction.
    if (racing) {
      for (const h of humans) {
        if (h.out || h.sink > 0 || h.finished) continue;
        const t = data.centre.at(h.trackIndex).tangent;
        const back = h.vel.x * t.x + h.vel.z * t.z < -4;
        h.wrongWay = back ? (h.wrongWay || 0) + dt : 0;
        if (h.wrongWay > 0.8) {
          h.wrongWay = -1.5; // then quiet for a moment
          hud.wrongWay(h);
        }
      }
    }

    leaderCam.update(dt);
    // Gamepad right stick orbits the player camera; C or a pad's Back button switches views.
    if (camMode === 'orbit') for (const h of humans) if (h.device?.startsWith('pad')) orbitCam.stick(...padStick(h.device), dt);
    syncView(dt);

    // Off the shared screen = out (after the first moments of the race). Close to the edge: red warning glow.
    let danger = 0;
    for (const r of racers) {
      r.danger = 0;
      if (r.out || r.finished || r.sink > 0 || !racing) continue;
      r.danger = edgeDanger(r.position);
      danger = Math.max(danger, Math.min(1, r.danger) * (r.isHuman ? 1 : 0.25)); // the red edge glow is for players
      if (raceTime <= 4 || ending >= 0) continue;
      r.offscreen = onScreen(r.position) ? 0 : r.offscreen + dt;
      // Early in the race a dino gets longer to fight its way back onto the screen.
      if (r.offscreen > (raceTime < 15 ? 1.5 : OFFSCREEN_GRACE)) knockOut(r, 'off screen');
    }
    if (post) {
      // The red edge glow belongs to the shared screen; in the chase view the name tags still pulse instead.
      post.danger = THREE.MathUtils.damp(post.danger, camMode === 'orbit' ? 0 : danger * 0.6, 8, dt); // x0.6: a warning, not a red wash (review)
      const boosting = humans.some((h) => h.boost > 0 && !h.out && h.sink <= 0);
      post.speed = THREE.MathUtils.damp(post.speed, boosting ? 1 : 0, 6, dt);
    }
    // The round is decided: let the moment play out (slow motion, confetti) for a beat, then the scores.
    if (racing && ending < 0 && rules.isOver(racers, raceTime)) {
      ending = 1.7;
      if (!rules.winnerByFinish) {
        const last = racers.find((r) => !r.out);
        if (last) {
          hud.message(`${last.isHuman ? last.tagName : last.name} survives!`, 2, last.color);
          fx.confetti(last.position, [last.color, '#ffd23f', '#ffffff'], 100);
          timeScale = 0.3;
        }
      }
    }
    if (ending >= 0) {
      ending -= realDt;
      if (ending < 0) endRound();
    }
  }

  function updateScores(dt) {
    timer += dt;
    const ready = timer > SCORES_MIN;
    const left = Math.max(0, Math.ceil(SCORES_AUTO - timer));
    hud.scoresHint(
      matchWinner
        ? `${matchWinner.name} reaches ${TARGET_SCORE}!`
        : ready ? `Round ${round + 1} in ${left} s (shove or Enter to go now)` : `Round ${round + 1} next: a new hand of cards for everyone`,
      !!matchWinner,
    );
    const skip = ready && (keyPressed('Enter') || keyPressed('Space') || humans.some((h) => pressed(h.device, 'confirm')));
    if (timer > SCORES_AUTO || skip || (settings.autopilot && timer > SCORES_MIN)) {
      if (matchWinner) {
        state = 'final';
        const order = racers.slice().sort((a, b) => b.score - a.score);
        for (const r of racers) r.round.points = 0;
        hud.renderFinal(matchWinner, order);
        hud.wipe();
        // The champion's stage: a pedestal 30 m past the finish (clear of the gate), the champion on top.
        const end = course.endFrame;
        podium.position.set(end.pos.x - Math.sin(end.heading) * 30, 0, end.pos.z - Math.cos(end.heading) * 30);
        matchWinner.position.copy(podium.position).setY(1.3);
        matchWinner.dino.root.rotation.set(0, end.heading + Math.PI, 0); // faces back towards the course
        sound.setMusic('final');
        finalTime = 0;
        sound.play('win', 0.14);
        hud.showScreen('final');
      } else {
        round++;
        startBuild();
      }
    }
  }

  course.setWalls(settings.walls);
  applyTheme(matchTheme);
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
    /** Which view is shown ('shared' or 'orbit') and the orbit angle (tests, tools). */
    get view() {
      return { mode: camMode, yaw: orbitCam.state.yaw };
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
