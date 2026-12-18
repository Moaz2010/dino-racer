// OWNER: C (gameplay). HUD and screens for the round-based party race. Plain DOM, styled in hud.css.
//   lobby     the four dinos stand on the start line (3D, match.js); join slots under them, start, weapons
//   build     the active builder's 3 cards (with a little map of each piece) and the timer bar
//   race      round chip, score race to 10, one panel per human player (weapon, shove), countdown, messages
//   tags      a name tag in the player's colour above every dino (pulses red near the screen edge)
//   pops      "OUT!" and "SIZZLE!" words where things happen, a knockout banner
//   scores    animated score pips between rounds
//   final     the match winner
//   pause     Esc
import './hud.css';
import * as THREE from 'three';
import { ITEM_LABELS, ITEM_COLORS } from './items.js';
import { TARGET_SCORE } from './rounds.js';
import { getPiece } from '../world/pieces.js';
import { THEMES, THEME_ORDER } from '../world/themes.js';

// Shown on the lobby screen (graded features). B: edit this list as your features land.
export const GRAPHICS_FEATURES = [
  'Custom GLSL shaders: one Voronoi floor shader drawn as lava, river, quicksand or tar; boost pads; build ghost',
  'Post-processing: half-resolution bloom, vignette, danger glow, speed lines',
  'Real-time PCF shadows; hemisphere, sun and rim lights per world',
  'Course and guard rails built at run time from road pieces (procedural meshes, instanced posts and props)',
  'PBR stone path: normal and roughness maps generated in code',
  'Animated .glb dinosaurs (skeletal animation, player-colour outline)',
  'Particles in two point-sprite draw calls with a custom shader (sparks, splashes, confetti); physics-driven Egg Bomb (cannon-es)',
];

/** CSS gradient that previews a world's floor (lava, river, quicksand, tar) from its shader colours. */
function floorCss(t) {
  const c = (v, k = 1) => `rgb(${v.map((x) => Math.round(Math.min(1, x * k) * 255)).join(',')})`;
  return `radial-gradient(circle at 30% 35%, ${c(t.floor.hot)} 0%, ${c(t.floor.cool, 1.6)} 45%, ${c(t.floor.crust, 1.4)} 100%)`;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---- Little pictures for the build cards
const DX = [0, -1, 0, 1];
const DZ = [-1, 0, 1, 0];

/** SVG map of a road piece from its moves (F, L, R), drawn from the bottom upwards like the course grows. */
function pieceSvg(id, color) {
  const piece = getPiece(id);
  if (!piece) return '';
  let x = 0;
  let z = 0;
  let dir = 0;
  const pts = [];
  let d = `M 0 0.5`;
  let minX = -0.5, maxX = 0.5, minZ = -0.5, maxZ = 0.5;
  for (const m of piece.moves) {
    const entry = dir;
    const nd = m === 'L' ? (dir + 1) % 4 : m === 'R' ? (dir + 3) % 4 : dir;
    const ex = x + DX[nd] * 0.5;
    const ez = z + DZ[nd] * 0.5;
    if (entry === nd) d += ` L ${ex} ${ez}`;
    else d += ` Q ${x} ${z} ${ex} ${ez}`;
    pts.push([x, z]);
    minX = Math.min(minX, x - 0.5);
    maxX = Math.max(maxX, x + 0.5);
    minZ = Math.min(minZ, z - 0.5);
    maxZ = Math.max(maxZ, z + 0.5);
    dir = nd;
    x += DX[nd];
    z += DZ[nd];
  }
  const pad = 0.2;
  const vb = `${minX - pad} ${minZ - pad} ${maxX - minX + pad * 2} ${maxZ - minZ + pad * 2}`;
  const cells = pts.map(([cx, cz]) => `<rect x="${cx - 0.47}" y="${cz - 0.47}" width="0.94" height="0.94" rx="0.12" class="pc"/>`).join('');
  return `<svg class="g-pic" viewBox="${vb}" aria-hidden="true">${cells}
    <path d="${d}" class="pr"/><path d="${d}" class="pl" style="stroke:${color}"/></svg>`;
}

const HAZARD_SVG = {
  tar: `<ellipse cx="12" cy="13" rx="9" ry="7" fill="#2a1a33"/><ellipse cx="9" cy="11" rx="3" ry="2" fill="#6a4a80"/><circle cx="15" cy="15" r="1.6" fill="#6a4a80"/>`,
  boostpad: `<path d="M6 16 L12 10 L18 16 M6 11 L12 5 L18 11" fill="none" stroke="#5cf2ff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  log: `<rect x="3" y="9" width="18" height="7" rx="3.5" fill="#eee3c8"/><circle cx="6.5" cy="12.5" r="2" fill="#c9b99a"/>`,
  bumper: `<rect x="6" y="4" width="12" height="9" rx="2" fill="#8a7a68"/><path d="M7 13 v4 M12 13 v5 M17 13 v4" stroke="#eee3c8" stroke-width="2.4" stroke-linecap="round"/>`,
  geyser: `<path d="M12 3 C8 9 16 10 12 17" fill="none" stroke="#ffd0a0" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="12" cy="19" rx="7" ry="2.6" fill="#ff7a1a"/>`,
};
const hazardSvg = (id) => `<svg class="g-pic hz" viewBox="0 0 24 24" aria-hidden="true">${HAZARD_SVG[id] || HAZARD_SVG.tar}</svg>`;

export function createHud(handlers) {
  const root = document.createElement('div');
  root.className = 'g-layer';
  root.innerHTML = `
    <div class="g-wipe" data-k="wipe"></div>
    <div class="g-tags" data-k="tags"></div>
    <div class="g-race" hidden>
      <div class="g-roundchip"><span class="g-label">Round</span><b data-k="round">1</b><span class="g-roundinfo" data-k="roundInfo"></span></div>
      <div class="g-board" data-k="board"></div>
      <div class="g-players" data-k="players"></div>
    </div>
    <div class="g-center" data-k="center"></div>
    <div class="g-count" data-k="count"></div>
    <div class="g-banners" data-k="banners"></div>
    <div class="g-cursor" data-k="cursor" hidden></div>
    <div class="g-roundtitle" data-k="roundTitle" hidden></div>
    <div class="g-wrongway" data-k="wrongWay" hidden></div>
    <div class="g-camchip" data-k="camchip" hidden></div>

    <div class="g-screen g-lobby" data-screen="lobby">
      <header class="g-lobbyhead">
        <h1 class="g-logo"><span>Dino</span><span>Racer</span></h1>
        <p class="g-tagline">Build the course together, then race it over lava, rivers, quicksand and tar.
          Drop off the bottom of the screen and you are out.</p>
        <ul class="g-rules"><li><b>+3</b> round winner</li><li><b>+1</b> runner-up</li><li>first to <b>${TARGET_SCORE}</b></li></ul>
      </header>
      <div class="g-lobbyfoot">
        <div class="g-options" data-k="options">
          <div class="g-opt g-opt-world">
            <span class="g-optlabel">World <kbd>G</kbd></span>
            <div class="g-worlds" data-k="worlds"></div>
          </div>
          <div class="g-opt">
            <span class="g-optlabel">Walls <kbd>R</kbd></span>
            <button class="g-seg" data-a="walls" data-k="wallsSeg"><span>On</span><span>Off</span></button>
            <small class="g-optnote" data-k="wallsNote"></small>
          </div>
          <div class="g-opt">
            <span class="g-optlabel">Weapons <kbd>T</kbd></span>
            <button class="g-seg" data-a="items" data-k="itemsSeg"><span>On</span><span>Off</span></button>
            <small class="g-optnote" data-k="itemsNote"></small>
          </div>
        </div>
        <div class="g-slots" data-k="slots"></div>
        <div class="g-lobbybar">
          <button class="g-btn primary" data-a="start">Start the match <kbd>Enter</kbd></button>
          <p class="g-joinhint" data-k="joinHint"></p>
          <button class="g-btn ghost" data-a="controls">Controls</button>
        </div>
        <div class="g-controls" data-k="controls" hidden>
          <table class="g-keys">
            <tr><td>Keyboard 1</td><td>WASD drive, Q shove, E weapon, Left Shift drift</td></tr>
            <tr><td>Keyboard 2</td><td>Arrows drive, Right Shift shove, Right Ctrl weapon</td></tr>
            <tr><td>Keyboard 3</td><td>IJKL drive, U shove, O weapon</td></tr>
            <tr><td>Keyboard 4</td><td>Numpad 8456 drive, Numpad 7 shove, Numpad 9 weapon</td></tr>
            <tr><td>Gamepad</td><td>Stick or D-pad steer, A/RT go, B/LT brake, X/RB shove, Y/LB weapon</td></tr>
            <tr><td>Camera</td><td>C switches the shared leader camera and P1's chase camera; in the chase camera drag the mouse to orbit, wheel to zoom</td></tr>
            <tr><td>Mouse</td><td>Click the buttons; in the build phase, wheel zooms the map</td></tr>
            <tr><td>Esc / M</td><td>Pause / mute (music and effects)</td></tr>
          </table>
          <p>Weapons: <b>Egg Bomb</b> (thrown forward), <b>Tail Swipe</b> (hits racers beside you),
          <b>Roar Wave</b> (pushes everyone away), <b>Speed Meteor</b> (boost, ram rivals).
          Build: left/right choose a card, shove (or a click) plays it; a hazard card gives you a cursor: point at
          the course with the mouse and click, or left/right along the course, up/down across it, shove drops it.</p>
          <p class="g-feat">Graphics: ${GRAPHICS_FEATURES.map(esc).join(' &middot; ')}</p>
        </div>
      </div>
    </div>

    <div class="g-build" data-k="build" hidden>
      <div class="g-build-head"><span class="g-builder" data-k="builder"></span><span class="g-buildhint" data-k="buildHint"></span></div>
      <div class="g-timer"><div data-k="buildTimer"></div></div>
      <div class="g-cards" data-k="cards"></div>
    </div>

    <div class="g-screen" data-screen="pause" hidden>
      <div class="g-card">
        <h2>Paused</h2>
        <div class="g-btns">
          <button class="g-btn primary" data-a="resume">Resume <kbd>Esc</kbd></button>
          <button class="g-btn" data-a="lobby">Back to lobby</button>
        </div>
      </div>
    </div>

    <div class="g-screen g-soft" data-screen="scores" hidden>
      <div class="g-card g-wide g-scorecard">
        <p class="g-label" data-k="scoresKicker">Round 1</p>
        <h2 data-k="scoresTitle">Round 1</h2>
        <div class="g-bars" data-k="bars"></div>
        <p class="g-hint" data-k="scoresHint"></p>
      </div>
    </div>

    <div class="g-screen g-soft g-final" data-screen="final" hidden>
      <div class="g-card g-wide g-scorecard">
        <p class="g-label">Match winner</p>
        <h1 class="g-wintitle" data-k="finalTitle">WINNER</h1>
        <div class="g-bars" data-k="finalBars"></div>
        <div class="g-btns">
          <button class="g-btn primary" data-a="again">Play again <kbd>Enter</kbd></button>
          <button class="g-btn" data-a="lobby">Lobby</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);

  const $ = (k) => root.querySelector(`[data-k="${k}"]`);
  const screens = Object.fromEntries([...root.querySelectorAll('[data-screen]')].map((e) => [e.dataset.screen, e]));
  const race = root.querySelector('.g-race');
  const center = $('center');
  const count = $('count');
  let centerTimer = 0;
  let countTimer = 0;
  let panelTimer = 0;

  root.addEventListener('click', (e) => {
    const card = e.target.closest('.g-cardp');
    if (card && !card.parentElement.classList.contains('solo')) return handlers.card?.(Number(card.dataset.i));
    const btn = e.target.closest('[data-a]');
    const a = btn?.dataset.a;
    if (!a) return;
    if (a === 'controls') $('controls').hidden = !$('controls').hidden;
    else handlers[a]?.(btn.dataset.id);
  });

  // ---- Name tags and pops (DOM over the canvas, placed by projecting world positions)
  const tags = new Map();
  const pops = [];
  const v = new THREE.Vector3();
  function project(pos, camera, yOffset = 0) {
    v.copy(pos);
    v.y += yOffset;
    v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, front: v.z < 1 };
  }

  const pips = (score, add, color) => {
    let out = '';
    for (let i = 0; i < TARGET_SCORE; i++) {
      const cls = i < score - add ? 'on' : i < score ? 'on new' : '';
      out += `<i class="${cls}" style="--c:${color};--d:${(i - (score - add)) * 90}ms"></i>`;
    }
    return `<span class="g-pips">${out}</span>`;
  };

  const scoreRows = (racers, highlight = null) =>
    racers
      .map((r, i) => {
        const add = r.round?.points || 0;
        const plus = add ? `<span class="g-add">+${add}</span>` : '';
        return `<div class="g-barrow${r === highlight ? ' win' : ''}" style="--c:${r.color};--i:${i}">
          <span class="g-rank">${i + 1}</span>
          <span class="g-barname"><span class="g-dot"></span>${esc(r.name)}${r.isHuman ? '' : ' <small>AI</small>'}</span>
          ${pips(r.score, add, r.color)}
          <span class="g-barnum">${r.score}${plus}</span>
          <span class="g-barres">${esc(r.round?.result || '')}</span></div>`;
      })
      .join('');

  function itemIcon(item) {
    return item ? `<span class="g-itemchip" style="--c:${ITEM_COLORS[item]}">${ITEM_LABELS[item]}</span>` : '<span class="g-itemchip empty">no weapon</span>';
  }

  return {
    showScreen(name) {
      for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
      root.classList.toggle('g-scoring', name === 'scores');
      race.hidden = name === 'lobby' || name === 'final';
      $('tags').hidden = name === 'lobby' || name === 'final';
      root.classList.toggle('g-inlobby', name === 'lobby');
    },
    showBuildPanel(on) {
      $('build').hidden = !on;
      root.classList.toggle('g-building', on); // the build cards replace the player panels
    },
    /** Small chip at the top centre about the camera ('' hides it). */
    camChip(text, seconds = 0) {
      $('camchip').textContent = text;
      $('camchip').hidden = !text;
      clearTimeout($('camchip')._t);
      if (text && seconds) $('camchip')._t = setTimeout(() => ($('camchip').hidden = true), seconds * 1000);
    },
    message(text, seconds = 1.2, color = null) {
      center.textContent = text;
      center.style.color = color || '';
      center.classList.remove('pop');
      void center.offsetWidth; // restart the pop animation
      center.classList.add('pop');
      centerTimer = seconds;
    },
    /** 3, 2, 1, GO! in the middle of the screen, huge, with a punch. */
    countdown(text, color, go = false) {
      count.textContent = text;
      count.style.setProperty('--c', color);
      count.className = `g-count ${go ? 'go' : ''}`;
      void count.offsetWidth;
      count.classList.add('pop');
      countTimer = go ? 0.9 : 1;
    },
    /** Banner sliding in from the left (knockouts, build log). */
    banner(html, color) {
      const el = document.createElement('div');
      el.className = 'g-banner';
      el.style.setProperty('--c', color);
      el.innerHTML = html;
      $('banners').appendChild(el);
      setTimeout(() => el.remove(), 2200);
    },
    /** Clear the banners and the centre message (a new phase starts). */
    clearMessages() {
      $('banners').innerHTML = '';
      center.textContent = '';
      centerTimer = 0;
    },
    /** "P1 IS OUT" */
    knockout(r) {
      this.banner(`<b>${esc(r.isHuman ? r.tagName : r.name)}</b> is out`, r.color);
    },
    /** Phase change (lobby to build, build to countdown, scores to final): the new view fades in from dark. */
    wipe() {
      const el = $('wipe');
      el.classList.remove('go');
      void el.offsetWidth;
      el.classList.add('go');
    },
    /** Big title card at the start of a round's build phase: ROUND n, the world, the walls rule. */
    roundTitle(round, world, rule) {
      const el = $('roundTitle');
      el.innerHTML = `<span class="g-rt-kicker">${esc(world)} &middot; ${esc(rule)}</span><span class="g-rt-big">Round ${round}</span>
        <span class="g-rt-sub">Build the course: one card each</span>`;
      el.hidden = false;
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
      clearTimeout(el._t);
      el._t = setTimeout(() => (el.hidden = true), 2300);
    },
    /** A player is driving back up the course. */
    wrongWay(r) {
      const el = $('wrongWay');
      el.style.setProperty('--c', r.color);
      el.innerHTML = `<b>${esc(r.tagName)}</b> wrong way! <span>Turn around</span>`;
      el.hidden = false;
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
      clearTimeout(el._t);
      el._t = setTimeout(() => (el.hidden = true), 1600);
    },
    /** slots: [{ color, device label or null, species name, twist, human }]; opts: { itemsOn, walls, theme, shown } */
    renderLobby(slots, opts) {
      const { itemsOn, walls, theme } = opts;
      $('worlds').innerHTML = [...THEME_ORDER, 'random']
        .map((id) => {
          const t = THEMES[id];
          const sw = t ? `--a:#${t.skyHorizon.toString(16).padStart(6, '0')};--b:#${t.rail.color.toString(16).padStart(6, '0')};--s:${floorCss(t)}` : '';
          return `<button class="g-world${id === theme ? ' on' : ''}${t ? '' : ' rnd'}" data-a="theme" data-id="${id}" style="${sw}">
            <span class="g-wsw" aria-hidden="true">${t ? '' : '?'}</span><span class="g-wname">${t ? esc(t.name) : 'Random'}</span></button>`;
        })
        .join('');
      $('wallsSeg').classList.toggle('off', !walls);
      $('wallsNote').textContent = walls ? 'Guard rails: bounce off the edges' : `Open edges: fall in the ${theme === 'random' ? 'abyss' : THEMES[theme].floorWord}`;
      $('itemsSeg').classList.toggle('off', !itemsOn);
      $('itemsNote').textContent = itemsOn ? 'Item boxes on the course' : 'A clean race: no item boxes';
      const joined = slots.filter((s) => s.human).length;
      $('joinHint').innerHTML = `<b>${joined || 1} of 4 players</b>. Join with your <b>shove</b> key: <kbd>Q</kbd> <kbd>R Shift</kbd> <kbd>U</kbd> <kbd>Num 7</kbd> or a pad's A. Left and right pick a dino; empty seats race as AI.`;
      $('slots').innerHTML = slots
        .map(
          (s, i) => `<div class="g-slot ${s.human ? 'joined' : ''}" style="--c:${s.color}">
            <div class="g-slottop"><span class="g-slotn">P${i + 1}</span><span class="g-slotdev">${s.human ? esc(s.device.split(' (')[0]) : 'AI'}</span></div>
            <div class="g-slotdino"><span class="arr">&lsaquo;</span>${esc(s.species)}<span class="arr">&rsaquo;</span></div>
            <div class="g-slottwist">${esc(s.twist)}</div>
            ${s.human ? '' : '<div class="g-slotjoin">press shove to join</div>'}</div>`,
        )
        .join('');
    },
    /** b = build state from build.js */
    renderBuild(b, color, human) {
      const name = b.builder ? b.builder.name : '';
      $('builder').innerHTML = `<span class="g-chip" style="--c:${color}">${esc(name)}</span> ${b.mode === 'place' ? 'places a hazard' : 'builds'}`;
      $('buildHint').innerHTML = b.mode === 'place'
        ? human ? '<b>Click</b> the course, or <kbd>&larr;</kbd><kbd>&rarr;</kbd> along it, <kbd>&uarr;</kbd><kbd>&darr;</kbd> across, <b>shove</b> drops it' : 'placing a hazard...'
        : human ? '<kbd>&larr;</kbd><kbd>&rarr;</kbd> choose, <b>shove</b> or a <b>click</b> plays the card' : 'choosing a card...';
      const total = b.mode === 'place' ? 10 : 12;
      const left = Math.max(0, b.timer / total);
      $('buildTimer').style.transform = `scaleX(${left})`;
      $('buildTimer').style.background = color;
      $('buildTimer').classList.toggle('urgent', b.timer < 3.5);
      const key = `${b.mode}|${b.turn}|${b.highlight}|${color}`;
      if ($('cards').dataset.key === key) return;
      $('cards').dataset.key = key;
      const shown = b.mode === 'place' ? [b.hand[b.highlight]] : b.hand; // placing: keep the chosen card in view
      $('cards').classList.toggle('solo', b.mode === 'place');
      $('cards').innerHTML = shown
          .map(
            (c, i) => `<div class="g-cardp ${c.kind} ${i === b.highlight || b.mode === 'place' ? 'hi' : ''}" data-i="${i}" style="--c:${color}">
              ${c.kind === 'piece' ? pieceSvg(c.id, i === b.highlight ? color : '#f6ead2') : hazardSvg(c.id)}
              <div class="g-cardtext"><div class="g-cardkind">${c.kind === 'piece' ? 'Road piece' : 'Hazard'}</div>
              <div class="g-cardname">${esc(c.name)}</div><div class="g-cardsub">${esc(c.text)}</div>
              <div class="g-danger" title="danger">${'<i></i>'.repeat(c.danger)}</div></div></div>`,
          )
          .join('');
    },
    renderScores(title, racers, hint, winner) {
      $('scoresKicker').textContent = title.split(':')[0];
      $('scoresTitle').innerHTML = `<span style="color:${winner.color}">${esc(winner.name)}</span> takes the round`;
      $('bars').innerHTML = scoreRows(racers, winner);
      $('scoresHint').textContent = hint;
    },
    renderFinal(winner, racers) {
      $('finalTitle').innerHTML = `<span style="color:${winner.color}">${esc(winner.name)}</span> wins!`;
      $('finalBars').innerHTML = scoreRows(racers, winner);
    },
    /** Update only the hint line under the scoreboard. */
    scoresHint(text, matchPoint = false) {
      const el = $('scoresHint');
      if (el.textContent !== text) el.textContent = text;
      el.classList.toggle('g-matchpt', matchPoint); // "X reaches 10!": the headline moment, an ember pill
    },
    pop(text, pos, camera, color = '#fff', big = false) {
      const el = document.createElement('div');
      el.className = `g-outpop${big ? ' big' : ''}`;
      el.textContent = text;
      el.style.color = color;
      $('tags').appendChild(el);
      // Two pops close together (a double sizzle) stack instead of overlapping.
      const near = pops.filter((q) => q.age < 0.8 && q.pos.distanceTo(pos) < 10).length;
      pops.push({ el, pos: pos.clone(), age: 0, lift: near * 3.5 });
    },
    /** Every frame: name tags over the dinos, pops, race panels. */
    update(dt, { camera, racers, round, info, humans, tags: tagsOn = true }) {
      const placed = []; // tags already placed this frame: stack a tag above any it would cover
      for (const r of racers) {
        let t = tags.get(r);
        if (!t) {
          t = document.createElement('div');
          t.className = 'g-tag';
          $('tags').appendChild(t);
          tags.set(r, t);
        }
        const show = tagsOn && !r.out && r.sink <= 0 && r.dino.root.parent;
        const p = project(r.position, camera, 4.2);
        t.hidden = !show || !p.front;
        if (show) {
          for (const q of placed) if (Math.abs(q.x - p.x) < 90 && Math.abs(q.y - p.y) < 26) p.y = q.y - 28;
          placed.push(p);
        }
        const danger = Math.min(1, r.danger || 0);
        t.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%) scale(${1 + danger * 0.25})`;
        t.style.setProperty('--c', r.color);
        t.classList.toggle('danger', danger > 0.05);
        const label = r.isHuman ? r.tagName : r.name;
        if (t.dataset.label !== label) {
          t.dataset.label = label;
          t.textContent = label;
        }
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const pp = pops[i];
        pp.age += dt;
        const p = project(pp.pos, camera, 2 + (pp.lift || 0) + pp.age * 4);
        const s = pp.age < 0.12 ? 0.4 + (pp.age / 0.12) * 0.9 : 1.3 - Math.min(0.3, (pp.age - 0.12) * 0.6);
        pp.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${s}) rotate(${-6 + pp.age * 6}deg)`;
        pp.el.style.opacity = String(Math.max(0, 1 - Math.max(0, pp.age - 0.9) / 0.5));
        if (pp.age > 1.4) {
          pp.el.remove();
          pops.splice(i, 1);
        }
      }
      if (countTimer > 0 && (countTimer -= dt) <= 0) count.textContent = '';
      if (centerTimer > 0 && (centerTimer -= dt) <= 0) center.textContent = '';
      panelTimer -= dt;
      if (panelTimer > 0) return;
      panelTimer = 0.1; // rebuild the panels 10 times a second, not every frame
      // Fade the player panels when a dino runs underneath them.
      const pl = $('players');
      const rect = pl.firstElementChild ? [...pl.children].map((c) => c.getBoundingClientRect()) : [];
      const under = racers.some((r) => {
        if (r.out || r.sink > 0) return false;
        const q = project(r.position, camera, 1);
        return rect.some((b) => q.x > b.left - 30 && q.x < b.right + 30 && q.y > b.top - 40 && q.y < b.bottom + 20);
      });
      pl.classList.toggle('under', under);
      $('round').textContent = String(round);
      $('roundInfo').innerHTML = info;
      $('board').innerHTML = racers
        .slice()
        .sort((a, b) => b.score - a.score)
        .map((r) => `<div class="g-boardrow ${r.out ? 'out' : ''}" style="--c:${r.color}">
          <span class="g-dot"></span><span class="g-boardname">${esc(r.isHuman ? r.tagName + ' ' + r.species.name : r.name)}</span>
          ${pips(r.score, 0, r.color)}<b>${r.score}</b></div>`)
        .join('');
      $('players').innerHTML = humans
        .map((r) => {
          const cd = Math.max(0, r.shoveCooldown) / 2.2;
          const state = r.out ? 'OUT' : r.finished ? 'FINISHED' : `${Math.round(Math.abs(r.speed) * 3.6)}<small> km/h</small>`;
          return `<div class="g-pp ${r.out ? 'out' : ''}" style="--c:${r.color}">
            <span class="g-ppname">${esc(r.tagName)}</span>
            <span class="g-ppspeed">${state}</span>
            ${itemIcon(r.item)}
            <span class="g-shove ${cd > 0 ? '' : 'ready'}" style="--p:${(1 - cd) * 100}%">shove</span></div>`;
        })
        .join('');
    },
    /** Label that follows the hazard cursor in the build view (pos = null hides it). */
    cursor(pos, text = '', ok = true, color = '#fff', camera = null, why = '', denied = false) {
      const el = $('cursor');
      el.hidden = !pos;
      if (!pos) return;
      const p = project(pos, camera, 6);
      p.y -= 56; // well above the model, so you can see what you are dropping
      p.y = Math.max(p.y, 78); // never clipped by the top of the screen
      p.x = Math.min(Math.max(p.x, 130), window.innerWidth - 130);
      el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
      el.style.setProperty('--c', color);
      el.classList.toggle('bad', !ok);
      el.classList.toggle('denied', denied);
      const html = `${esc(text)}<small>${ok ? 'drop it here' : `not here: ${esc(why)}`}</small>`;
      if (el.dataset.html !== html) {
        el.dataset.html = html;
        el.innerHTML = html;
      }
    },
    /** Remove name tags (new match with new racers). */
    clearTags() {
      for (const t of tags.values()) t.remove();
      tags.clear();
    },
  };
}
