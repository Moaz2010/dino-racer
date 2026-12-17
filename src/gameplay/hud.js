// OWNER: C (gameplay). The HTML overlay (lap, position, item, speed, messages).
import { TOTAL_LAPS } from './laps.js';
import { ITEM_LABELS } from './items.js';

const el = (id) => document.getElementById(id);

export function createHud() {
  const lap = el('hud-lap');
  const pos = el('hud-pos');
  const item = el('hud-item');
  const speed = el('hud-speed');
  const message = el('hud-message');
  let messageTimer = 0;

  return {
    show(text, seconds = 1.5) {
      message.textContent = text;
      messageTimer = seconds;
    },
    update(dt, { racer, position, count }) {
      lap.textContent = `${Math.min(racer.completedLaps + 1, TOTAL_LAPS)} / ${TOTAL_LAPS}`;
      pos.textContent = `${position} / ${count}`;
      item.textContent = racer.item ? ITEM_LABELS[racer.item] : 'none';
      speed.textContent = `${Math.round(Math.abs(racer.speed) * 3.6)} km/h`;
      if (messageTimer > 0) {
        messageTimer -= dt;
        if (messageTimer <= 0) message.textContent = '';
      }
    },
  };
}
