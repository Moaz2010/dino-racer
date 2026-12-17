// OWNER: C (gameplay). HUD and screens for the round-based party race. Plain DOM, styled in hud.css.
//   lobby     join slots (colour, device, dino), weapons on/off, start
//   build     the active builder's 3 cards and timer bar (bottom panel), or the hazard cursor hint
//   race      round, scoreboard to 10, one small panel per human player (weapon, shove), big centre messages
//   tags      a name tag in the player's colour above every dino, "OUT!" pops where someone is knocked out
//   scores    animated score bars between rounds
//   final     the match winner
//   pause     Esc
import './hud.css';
import * as THREE from 'three';
import { ITEM_LABELS, ITEM_COLORS } from './items.js';
import { TARGET_SCORE } from './rounds.js';

// Shown on the lobby screen (graded features). B: edit this list as your features land.
export const GRAPHICS_FEATURES = [
  'Custom GLSL shaders: flowing lava, scrolling boost pads',
  'Real-time shadows and lighting',
  'Course built at run time from road pieces (procedural mesh)',
  'Animated .glb dinosaurs (skeletal animation)',
  'Physics-driven Egg Bomb (cannon-es)',
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createHud(handlers) {
  const root = document.createElement('div');
  root.className = 'g-layer';
  root.innerHTML = `
    <div class="g-tags" data-k="tags"></div>
    <div class="g-race" hidden>
      <div class="g-panel g-round"><div class="g-label">ROUND</div><div class="big" data-k="round">1</div>
        <div class="g-small" data-k="roundInfo"></div></div>
      <div class="g-panel g-board" data-k="board"></div>
      <div class="g-players" data-k="players"></div>
    </div>
    <div class="g-center" data-k="center"></div>

    <div class="g-screen" data-screen="lobby">
      <div class="g-card g-wide">
        <h1 class="g-title">DINO RACER</h1>
        <p class="g-sub">Build the course together, then race it. Fall off the screen and you are out.
          Round winner +3, runner-up +1, first to ${TARGET_SCORE} wins.</p>
        <div class="g-slots" data-k="slots"></div>
        <p class="g-small">Join: press your <b>shove</b> key (Q, Right Shift, U, Numpad 7) or a gamepad's A.
          Left and right pick your dino. Empty seats are AI dinos.</p>
        <div class="g-btns">
          <button class="g-btn primary" data-a="start">Start (Enter)</button>
          <button class="g-btn" data-a="items" data-k="itemsBtn">Weapons: ON (T)</button>
          <button class="g-btn" data-a="controls">Controls</button>
        </div>
        <div class="g-small" data-k="controls" hidden>
          <table class="g-keys">
            <tr><td>Keyboard 1</td><td>WASD drive, Q shove, E weapon, Left Shift drift</td></tr>
            <tr><td>Keyboard 2</td><td>Arrows drive, Right Shift shove, Right Ctrl weapon</td></tr>
            <tr><td>Keyboard 3</td><td>IJKL drive, U shove, O weapon</td></tr>
            <tr><td>Keyboard 4</td><td>Numpad 8456 drive, Numpad 7 shove, Numpad 9 weapon</td></tr>
            <tr><td>Gamepad</td><td>Stick or D-pad steer, A/RT go, B/LT brake, X/RB shove, Y/LB weapon</td></tr>
            <tr><td>Esc</td><td>Pause</td></tr><tr><td>M</td><td>Mute</td></tr>
          </table>
          <p>Weapons: <b>Egg Bomb</b> (thrown forward), <b>Tail Swipe</b> (hits racers beside you),
          <b>Roar Wave</b> (pushes everyone away), <b>Speed Meteor</b> (boost, ram rivals).
          Build: left/right choose a card, shove plays it; a hazard card gives you a cursor (left/right along the
          course, up/down across it).</p>
        </div>
        <div class="g-small"><p class="g-label" style="margin:16px 0 0">GRAPHICS FEATURES</p>
          <ul>${GRAPHICS_FEATURES.map((f) => `<li>${f}</li>`).join('')}</ul></div>
      </div>
    </div>

    <div class="g-build" data-k="build" hidden>
      <div class="g-build-head"><span data-k="builder"></span><span data-k="buildHint"></span></div>
      <div class="g-timer"><div data-k="buildTimer"></div></div>
      <div class="g-cards" data-k="cards"></div>
    </div>

    <div class="g-screen" data-screen="pause" hidden>
      <div class="g-card">
        <h2>Paused</h2>
        <div class="g-btns">
          <button class="g-btn primary" data-a="resume">Resume (Esc)</button>
          <button class="g-btn" data-a="lobby">Back to lobby</button>
        </div>
      </div>
    </div>

    <div class="g-screen g-soft" data-screen="scores" hidden>
      <div class="g-card g-wide">
        <h2 data-k="scoresTitle">Round 1</h2>
        <div class="g-bars" data-k="bars"></div>
        <p class="g-small" data-k="scoresHint"></p>
      </div>
    </div>

    <div class="g-screen" data-screen="final" hidden>
      <div class="g-card g-wide">
        <h1 class="g-title" data-k="finalTitle">WINNER</h1>
        <div class="g-bars" data-k="finalBars"></div>
        <div class="g-btns">
          <button class="g-btn primary" data-a="again">Play again (Enter)</button>
          <button class="g-btn" data-a="lobby">Lobby</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);

  const $ = (k) => root.querySelector(`[data-k="${k}"]`);
  const screens = Object.fromEntries([...root.querySelectorAll('[data-screen]')].map((e) => [e.dataset.screen, e]));
  const race = root.querySelector('.g-race');
  const center = $('center');
  let centerTimer = 0;
  let panelTimer = 0;

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'controls') $('controls').hidden = !$('controls').hidden;
    else handlers[a]?.();
  });

  // ---- Name tags and OUT pops (DOM over the canvas, placed by projecting world positions)
  const tags = new Map();
  const pops = [];
  const v = new THREE.Vector3();
  function project(pos, camera, yOffset = 0) {
    v.copy(pos);
    v.y += yOffset;
    v.project(camera);
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight, front: v.z < 1 };
  }

  const scoreRows = (racers, highlight = null) =>
    racers
      .map((r) => {
        const pct = Math.min(100, (r.score / TARGET_SCORE) * 100);
        const before = Math.min(100, ((r.score - (r.round?.points || 0)) / TARGET_SCORE) * 100);
        const add = r.round?.points ? `<span class="g-add">+${r.round.points}</span>` : '';
        return `<div class="g-barrow${r === highlight ? ' win' : ''}">
          <span class="g-dot" style="background:${r.color}"></span>
          <span class="g-barname">${esc(r.name)}${r.isHuman ? '' : ' <small>AI</small>'}</span>
          <span class="g-bar g-scorebar"><span data-w="${pct}%" style="width:${before}%;background:${r.color}"></span></span>
          <span class="g-barnum">${r.score}${add}</span>
          <span class="g-barres">${esc(r.round?.result || '')}</span></div>`;
      })
      .join('');

  // Animated score bars: render at the old score, then grow to the new one.
  const grow = (el) => requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const b of el.querySelectorAll('[data-w]')) b.style.width = b.dataset.w;
  }));

  return {
    showScreen(name) {
      for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
      race.hidden = name === 'lobby' || name === 'final';
      $('tags').hidden = name === 'lobby';
    },
    showBuildPanel(on) {
      $('build').hidden = !on;
      root.classList.toggle('g-building', on); // the build cards replace the player panels
    },
    message(text, seconds = 1.2) {
      center.textContent = text;
      center.classList.remove('pop');
      void center.offsetWidth; // restart the pop animation
      center.classList.add('pop');
      centerTimer = seconds;
    },
    /** slots: [{ color, device label or null, species name, twist, human }] */
    renderLobby(slots, itemsOn) {
      $('slots').innerHTML = slots
        .map(
          (s, i) => `<div class="g-slot ${s.human ? 'joined' : ''}" style="--c:${s.color}">
            <div class="g-slotn">P${i + 1}</div>
            <div class="g-slotdino">&lsaquo; ${esc(s.species)} &rsaquo;</div>
            <div class="g-small">${esc(s.twist)}</div>
            <div class="g-slotdev">${s.human ? esc(s.device) : 'AI (press a shove key to join)'}</div></div>`,
        )
        .join('');
      $('itemsBtn').textContent = `Weapons: ${itemsOn ? 'ON' : 'OFF (clean race)'} (T)`;
    },
    /** b = build state from build.js */
    renderBuild(b, color, human) {
      const name = b.builder ? b.builder.name : '';
      $('builder').innerHTML = `<b style="color:${color}">${esc(name)}</b> builds`;
      $('buildHint').textContent = b.mode === 'place'
        ? human ? 'Place the hazard: left/right along the course, up/down across it, shove to drop it' : 'placing a hazard...'
        : human ? 'Left/right choose a card, shove to play it' : 'choosing...';
      const total = b.mode === 'place' ? 10 : 12;
      $('buildTimer').style.width = `${Math.max(0, (b.timer / total) * 100)}%`;
      $('buildTimer').style.background = color;
      $('cards').innerHTML = b.mode === 'place'
        ? ''
        : b.hand
          .map(
            (c, i) => `<div class="g-cardp ${c.kind} ${i === b.highlight ? 'hi' : ''} ${c.theme || ''}" style="--c:${color}">
              <div class="g-cardkind">${c.kind === 'piece' ? 'ROAD PIECE' : 'HAZARD'}</div>
              <div class="g-cardname">${esc(c.name)}</div><div class="g-small">${esc(c.text)}</div>
              <div class="g-danger">${'&#9650;'.repeat(c.danger)}</div></div>`,
          )
          .join('');
    },
    renderScores(title, racers, hint, winner) {
      $('scoresTitle').textContent = title;
      $('bars').innerHTML = scoreRows(racers, winner);
      $('scoresHint').textContent = hint;
      grow($('bars'));
    },
    renderFinal(winner, racers) {
      $('finalTitle').innerHTML = `<span style="color:${winner.color}">${esc(winner.name)}</span> WINS!`;
      $('finalBars').innerHTML = scoreRows(racers, winner);
      grow($('finalBars'));
    },
    /** Update only the hint line under the scoreboard. */
    scoresHint(text) {
      $('scoresHint').textContent = text;
    },
    pop(text, pos, camera, color = '#fff') {
      const el = document.createElement('div');
      el.className = 'g-outpop';
      el.textContent = text;
      el.style.color = color;
      $('tags').appendChild(el);
      pops.push({ el, pos: pos.clone(), age: 0 });
    },
    /** Every frame: name tags over the dinos, OUT pops, race panels. */
    update(dt, { camera, racers, round, info, humans }) {
      for (const r of racers) {
        let t = tags.get(r);
        if (!t) {
          t = document.createElement('div');
          t.className = 'g-tag';
          $('tags').appendChild(t);
          tags.set(r, t);
        }
        const show = !r.out && r.sink <= 0 && r.dino.root.parent;
        const p = project(r.position, camera, 3.4);
        t.hidden = !show || !p.front;
        t.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
        t.style.background = r.color;
        t.textContent = r.isHuman ? r.tagName : r.name;
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        const pp = pops[i];
        pp.age += dt;
        const p = project(pp.pos, camera, 2 + pp.age * 3);
        pp.el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${1 + pp.age * 0.6})`;
        pp.el.style.opacity = String(Math.max(0, 1 - pp.age / 1.4));
        if (pp.age > 1.4) {
          pp.el.remove();
          pops.splice(i, 1);
        }
      }
      panelTimer -= dt;
      if (panelTimer > 0) {
        if (centerTimer > 0 && (centerTimer -= dt) <= 0) center.textContent = '';
        return;
      }
      panelTimer = 0.1; // rebuild the panels 10 times a second, not every frame
      $('round').textContent = String(round);
      $('roundInfo').textContent = info;
      $('board').innerHTML = racers
        .slice()
        .sort((a, b) => b.score - a.score)
        .map((r) => `<div class="g-boardrow ${r.out ? 'out' : ''}"><span class="g-dot" style="background:${r.color}"></span>
          <span>${esc(r.name)}</span><b>${r.score}</b></div>`)
        .join('') + `<div class="g-small">first to ${TARGET_SCORE}</div>`;
      $('players').innerHTML = humans
        .map((r) => {
          const shove = r.shoveCooldown > 0 ? `shove ${r.shoveCooldown.toFixed(1)}s` : 'shove ready';
          const item = r.item ? `<span class="g-itemchip" style="background:${ITEM_COLORS[r.item]}">${ITEM_LABELS[r.item]}</span>` : '<span class="g-small">no weapon</span>';
          const state = r.out ? 'OUT' : r.finished ? 'FINISHED' : `${Math.round(Math.abs(r.speed) * 3.6)} km/h`;
          return `<div class="g-panel g-pp" style="border-color:${r.color}"><b style="color:${r.color}">${esc(r.tagName)}</b>
            <span class="g-small">${state}</span>${item}<span class="g-small">${shove}</span></div>`;
        })
        .join('');
      if (centerTimer > 0) {
        centerTimer -= dt;
        if (centerTimer <= 0) center.textContent = '';
      }
    },
    /** Remove name tags (new match with new racers). */
    clearTags() {
      for (const t of tags.values()) t.remove();
      tags.clear();
    },
  };
}
