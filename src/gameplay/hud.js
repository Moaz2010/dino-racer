// OWNER: C (gameplay). HUD (lap, time, position, item slot, speed, drift charge) and the menus
// (start, controls, pause, results). Plain DOM so it is easy to restyle in hud.css.
import './hud.css';
import { TOTAL_LAPS } from './laps.js';
import { ITEM_LABELS, ITEM_COLORS } from './items.js';
import { tuning } from './racer.js';

// Shown on the start screen (graded features). B: edit this list as your features land.
export const GRAPHICS_FEATURES = [
  'Custom GLSL shader: flowing lava with noise',
  'Real-time shadows and lighting',
  'Animated .glb dinosaurs (skeletal animation)',
  'Chase camera with speed field of view',
  'Physics-driven Egg Bomb (cannon-es)',
];

const CONTROLS = [
  ['W / Up', 'Accelerate'],
  ['S / Down', 'Brake and reverse'],
  ['A D / Left Right', 'Steer'],
  ['Shift', 'Drift (hold while turning, release for a boost)'],
  ['Space', 'Use item'],
  ['R', 'Respawn at last checkpoint'],
  ['Esc / P', 'Pause'],
  ['M', 'Mute'],
];

export const fmtTime = (t) => {
  if (!Number.isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
};
const ordinal = (n) => ['', '1st', '2nd', '3rd', '4th', '5th', '6th'][n] || `${n}th`;

export function createHud(handlers) {
  const root = document.createElement('div');
  root.className = 'g-layer';
  root.innerHTML = `
    <div class="g-race" hidden>
      <div class="g-panel g-laps">
        <div class="g-label">LAP</div><div class="big" data-k="lap">1 / ${TOTAL_LAPS}</div>
        <div class="g-row"><span class="g-label">TIME</span><span data-k="time">0:00.00</span></div>
        <div class="g-row"><span class="g-label">LAP TIME</span><span data-k="laptime">0:00.00</span></div>
        <div class="g-row"><span class="g-label">BEST</span><span data-k="best">--:--.--</span></div>
      </div>
      <div class="g-pos" data-k="pos">1st<small> / 4</small></div>
      <div class="g-panel g-item" data-k="item">
        <div class="g-label">ITEM</div><div class="slot"></div>
        <div class="name">none</div><div class="hint">Space to use</div>
      </div>
      <div class="g-panel g-speed">
        <div class="num"><span data-k="speed">0</span> <span class="g-label">KM/H</span></div>
        <div class="g-bar"><div data-k="speedbar"></div></div>
        <div class="g-bar g-drift"><div data-k="driftbar"></div></div>
      </div>
      <div class="g-hint">WASD drive · Shift drift · Space item · R respawn · Esc pause · M mute</div>
    </div>
    <div class="g-center" data-k="center"></div>

    <div class="g-screen" data-screen="menu">
      <div class="g-card">
        <h1 class="g-title">DINO RACER</h1>
        <p class="g-sub">Four dinosaurs. One volcano track. Three laps. Eggs will fly.</p>
        <div class="g-btns">
          <button class="g-btn primary" data-a="play">Play (Enter)</button>
          <button class="g-btn" data-a="controls">Controls</button>
        </div>
        <div class="g-small" data-k="controls" hidden>
          <table class="g-keys">${CONTROLS.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
          <p>Items: <b>Egg Bomb</b> (thrown forward), <b>Tail Swipe</b> (hits racers beside you),
          <b>Roar Wave</b> (pushes everyone away), <b>Speed Meteor</b> (boost, ram rivals).</p>
        </div>
        <div class="g-small"><p class="g-label" style="margin:16px 0 0">GRAPHICS FEATURES</p>
          <ul>${GRAPHICS_FEATURES.map((f) => `<li>${f}</li>`).join('')}</ul></div>
      </div>
    </div>

    <div class="g-screen" data-screen="pause" hidden>
      <div class="g-card">
        <h2>Paused</h2>
        <table class="g-keys g-small">${CONTROLS.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
        <div class="g-btns">
          <button class="g-btn primary" data-a="resume">Resume (Esc)</button>
          <button class="g-btn" data-a="restart">Restart</button>
          <button class="g-btn" data-a="menu">Main menu</button>
        </div>
      </div>
    </div>

    <div class="g-screen" data-screen="results" hidden>
      <div class="g-card">
        <h2 data-k="resultTitle">Results</h2>
        <table class="g-results">
          <thead><tr><th>POS</th><th>DINO</th><th>TOTAL</th><th>BEST LAP</th><th>LAPS</th></tr></thead>
          <tbody data-k="resultRows"></tbody>
        </table>
        <div class="g-btns">
          <button class="g-btn primary" data-a="restart">Race again (Enter)</button>
          <button class="g-btn" data-a="menu">Main menu</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);

  const $ = (k) => root.querySelector(`[data-k="${k}"]`);
  const screens = Object.fromEntries([...root.querySelectorAll('[data-screen]')].map((e) => [e.dataset.screen, e]));
  const race = root.querySelector('.g-race');
  const center = $('center');
  const itemBox = $('item');
  let centerTimer = 0;

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    if (a === 'controls') $('controls').hidden = !$('controls').hidden;
    else handlers[a]?.();
  });

  return {
    showScreen(name) {
      for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
      race.hidden = name === 'menu';
    },
    message(text, seconds = 1.2) {
      center.textContent = text;
      center.classList.remove('pop');
      void center.offsetWidth; // restart the pop animation
      center.classList.add('pop');
      centerTimer = seconds;
    },
    showResults(title, rows) {
      $('resultTitle').textContent = title;
      $('resultRows').innerHTML = rows
        .map(
          (r) => `<tr class="${r.me ? 'me' : ''}"><td>${ordinal(r.pos)}</td><td>${r.name}</td>` +
            `<td>${r.finished ? fmtTime(r.total) : 'racing...'}</td><td>${fmtTime(r.best)}</td><td>${r.laps} / ${TOTAL_LAPS}</td></tr>`,
        )
        .join('');
    },
    update(dt, { racer, position, count, raceTime, speedRatio }) {
      $('lap').textContent = `${Math.min(racer.completedLaps + 1, TOTAL_LAPS)} / ${TOTAL_LAPS}`;
      $('time').textContent = fmtTime(racer.finished ? racer.finishTime : raceTime);
      $('laptime').textContent = fmtTime(racer.finished ? racer.lapTimes.at(-1) : raceTime - racer.lapStart);
      $('best').textContent = fmtTime(racer.lapTimes.length ? Math.min(...racer.lapTimes) : NaN);
      $('pos').innerHTML = `${ordinal(position)}<small> / ${count}</small>`;
      itemBox.classList.toggle('has', !!racer.item);
      itemBox.querySelector('.name').textContent = racer.item ? ITEM_LABELS[racer.item] : 'none';
      itemBox.querySelector('.slot').style.background = racer.item ? ITEM_COLORS[racer.item] : '';
      $('speed').textContent = Math.round(Math.abs(racer.speed) * 3.6);
      $('speedbar').style.width = `${Math.min(100, speedRatio * 100)}%`;
      const d = racer.drift;
      $('driftbar').style.width = d.active ? `${Math.min(100, (d.charge / tuning.driftTier2) * 100)}%` : '0%';
      $('driftbar').style.background = d.active && d.charge >= tuning.driftTier2 ? '#ff8a1a' : '#4fb3ff';
      if (centerTimer > 0) {
        centerTimer -= dt;
        if (centerTimer <= 0) center.textContent = '';
      }
    },
  };
}
