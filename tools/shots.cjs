// Screenshot set for the report and the README (dev tool, not shipped).
//   npm run build && npx vite preview --port 4173      then   node tools/shots.cjs docs/submission/img
// Takes: lobby, build view with the ghost piece, a hazard being placed, the race in each of the four worlds
// (shared camera), the chase camera, a close look at the hazards, the scoreboard, and the lobby at phone width.
const path = require('path');
const fs = require('fs');
const PW = process.env.PLAYWRIGHT_PATH || 'C:/Users/Moaz/Documents/AI/In and Out/mogaos-next/node_modules/playwright';
const { chromium } = require(PW);
const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const out = process.argv[2] || 'shots';
fs.mkdirSync(out, { recursive: true });

async function open(browser, query, size = { width: 1440, height: 900 }) {
  const page = await browser.newPage({ viewport: size });
  await page.goto(`${BASE}?test&${query}`, { waitUntil: 'commit' }); // ?test: window.__game, no debug panels
  await page.waitForFunction(() => window.__game?.match, null, { timeout: 60000 });
  await page.waitForTimeout(3500);
  // ?debug is only here for window.__game: hide its fps meter and Tuning panel in the stills.
  await page.addStyleTag({ content: '.lil-gui, #fps-meter { display: none !important; }' });
  return page;
}
const until = (page, fn, t = 90000) => page.waitForFunction(fn, null, { timeout: t });

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Moaz/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
  });
  const shot = (page, name) => page.screenshot({ path: path.join(out, name) });

  // 1. Lobby with two players joined, then the build phase and the race (volcano).
  let page = await open(browser, 'world=volcano');
  await page.keyboard.press('q');
  await page.keyboard.press('ShiftRight');
  await page.waitForTimeout(900);
  await shot(page, '01-lobby.png');
  await page.evaluate(() => (window.__game.match.settings.autopilot = true));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2600);
  await shot(page, '02-build-overview.png');
  await until(page, () => window.__game.match.build.state.mode === 'place');
  await page.waitForTimeout(400);
  await shot(page, '03-build-hazard.png');
  await until(page, () => window.__game.match.state === 'countdown');
  await page.waitForTimeout(1300);
  await shot(page, '04-countdown.png');
  await until(page, () => window.__game.match.raceTime > 4.5);
  await shot(page, '05-race-volcano.png');
  await page.keyboard.press('c');
  await page.waitForTimeout(1500);
  await shot(page, '06-chase-camera.png');
  await page.keyboard.press('c');
  await page.evaluate(() => window.__game.match.racers.forEach((r) => (r.score = 8))); // this round decides the match
  await until(page, () => window.__game.match.state === 'scores');
  await page.waitForTimeout(1800);
  await shot(page, '07-scoreboard.png');
  await until(page, () => window.__game.match.state === 'final');
  await page.waitForTimeout(2500);
  await shot(page, '13-final.png');
  await page.close();

  // 2. The other worlds, mid-race.
  // Jungle and canyon with the guard rails on (Walls: On), the swamp with open edges.
  for (const [i, w] of ['jungle&walls=1', 'canyon&walls=1', 'swamp'].entries()) {
    page = await open(browser, `world=${w}`);
    await page.keyboard.press('q');
    await page.evaluate(() => (window.__game.match.settings.autopilot = true));
    await page.keyboard.press('Enter');
    await until(page, () => window.__game.match.raceTime > 5);
    await shot(page, `${String(8 + i).padStart(2, "0")}-race-${w.split('&')[0]}.png`);
    await page.close();
  }

  // 3. Hazards close up: place one of each on a fresh course and look at them from a low orbit.
  page = await open(browser, 'world=volcano');
  await page.evaluate(() => (window.__game.match.settings.autopilot = true));
  await page.keyboard.press('Enter');
  await until(page, () => window.__game.match.state === 'countdown');
  await page.evaluate(() => {
    const g = window.__game;
    g.match.update = () => {}; // freeze the match for this still
    ['boostpad', 'tar', 'log', 'bumper', 'geyser'].forEach((t, k) => g.course.placeHazard(t, 3 + k));
    const s = g.course.samples[5 * 8 + 4];
    g.camera.position.set(s.pos.x + 22, 16, s.pos.z + 10);
    g.camera.lookAt(s.pos.x, 0, s.pos.z);
  });
  await page.waitForTimeout(800);
  await shot(page, '11-hazards.png');
  await page.close();

  // 4. Lobby at phone width (layout check only: the game is played on a keyboard or gamepad).
  page = await open(browser, 'world=jungle', { width: 390, height: 844 });
  await shot(page, '12-lobby-phone.png');
  await page.close();
  await browser.close();
  console.log('shots in', out);
})();
