// Play-test bot (dev tool, not shipped). Opens the game in real Chromium, plays a match on autopilot (or with
// keys), screenshots every phase and logs round lengths, falls, knockouts, fps and console errors.
//
//   npm run dev                      (in another terminal)
//   node tools/playtest.cjs [out-dir] [seconds] [url-query]
//
// Needs Playwright; on Moaz's laptop it is borrowed from mogaos-next (no install here).
const path = require('path');
const fs = require('fs');
const PW = process.env.PLAYWRIGHT_PATH || 'C:/Users/Moaz/Documents/AI/In and Out/mogaos-next/node_modules/playwright';
const { chromium } = require(PW);
const CHROME = 'C:/Users/Moaz/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';

const out = process.argv[2] || 'playtest-out';
const seconds = Number(process.argv[3] || 90);
const query = process.argv[4] || '';
const W = Number(process.env.W || 1440), H = Number(process.env.H || 900);
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
  await page.goto((process.env.BASE || 'http://127.0.0.1:5173/') + '?debug' + (query ? '&' + query : ''), { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__game && window.__game.match, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(out, '00-lobby.png') });

  // Join keyboard 1 and keyboard 2 (Q and Right Shift), then start.
  if (!process.env.NOJOIN) {
    await page.keyboard.press('q');
    await page.waitForTimeout(300);
    await page.keyboard.press('ShiftRight');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, '01-lobby-joined.png') });
  }
  await page.evaluate(() => (window.__game.match.settings.autopilot = !window.__autoOff));
  await page.keyboard.press('Enter');

  const log = [];
  let lastState = '';
  let shot = 2;
  const stateShots = {};
  const t0 = Date.now();
  let frames = 0;
  await page.evaluate(() => {
    window.__fps = { n: 0, t: performance.now(), samples: [] };
    const tick = () => {
      const f = window.__fps;
      f.n++;
      const now = performance.now();
      if (now - f.t > 1000) { f.samples.push(f.n * 1000 / (now - f.t)); f.n = 0; f.t = now; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  while (Date.now() - t0 < seconds * 1000) {
    const s = await page.evaluate(() => {
      const m = window.__game.match;
      return { state: m.state, round: m.round, raceTime: m.raceTime, stats: JSON.parse(JSON.stringify(m.stats)),
        scores: m.racers.map((r) => r.score), out: m.racers.map((r) => !!r.out) };
    });
    if (s.state !== lastState) {
      log.push({ t: ((Date.now() - t0) / 1000).toFixed(1), ...s, stats: undefined });
      if (lastState === 'race') log.at(-1).lastRaceTime = prevRaceTime;
      lastState = s.state;
      stateShots[s.state] = 0;
    }
    var prevRaceTime = s.raceTime;
    // Up to 3 shots per state per round, spaced out.
    const key = s.state + s.round;
    stateShots[key] = stateShots[key] || 0;
    const due = { build: [0.8, 3.5, 7], countdown: [1.2], race: (process.env.RACESHOTS || '3,9,16').split(',').map(Number), scores: [1.8], final: [2] }[s.state] || [];
    const age = s.state === 'race' ? s.raceTime : (Date.now() - t0) / 1000 - Number(log.at(-1).t);
    if (s.round <= Number(process.env.MAXR || 2) && s.round >= Number(process.env.MINR || 1) && stateShots[key] < due.length && age > due[stateShots[key]]) {
      const name = `${String(shot++).padStart(2, '0')}-r${s.round}-${s.state}-${stateShots[key]}.png`;
      await page.screenshot({ path: path.join(out, name) });
      stateShots[key]++;
    }
    await page.waitForTimeout(250);
  }
  const fps = await page.evaluate(() => window.__fps.samples);
  const stats = await page.evaluate(() => window.__game.match.stats);
  const report = {
    log,
    stats,
    fps: { min: Math.min(...fps).toFixed(0), avg: (fps.reduce((a, b) => a + b, 0) / fps.length).toFixed(0) },
    errors: [...new Set(errors)].slice(0, 20),
  };
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1).slice(0, 4000));
  await browser.close();
})();
