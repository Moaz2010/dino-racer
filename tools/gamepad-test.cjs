// Gamepad test with a mocked Gamepad API (dev tool, not shipped). No real controller needed:
// navigator.getGamepads() is replaced before the game loads, and the test presses "buttons" by editing the mock.
//   npm run dev   then   node tools/gamepad-test.cjs [out-dir]
// Checks: two pads join in the lobby (A), pad 1 changes its dino (D-pad right), Start begins the match, the pads'
// players drive with RT + stick during the race, Back switches to the chase camera, the right stick orbits it.
const path = require('path');
const fs = require('fs');
const PW = process.env.PLAYWRIGHT_PATH || 'C:/Users/Moaz/Documents/AI/In and Out/mogaos-next/node_modules/playwright';
const { chromium } = require(PW);
const out = process.argv[2] || 'gamepad-out';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Moaz/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const mk = (index) => ({ index, id: `Mock pad ${index}`, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
    window.__pads = [mk(0), mk(1)];
    navigator.getGamepads = () => window.__pads;
    window.__press = (i, b, on) => { window.__pads[i].buttons[b] = { pressed: on, value: on ? 1 : 0 }; };
  });
  const tap = async (pad, button) => {
    // Hold for a few frames (a slow first frame must not miss the press), then release.
    await page.evaluate(([p, b]) => window.__press(p, b, true), [pad, button]);
    await page.waitForTimeout(300);
    await page.evaluate(([p, b]) => window.__press(p, b, false), [pad, button]);
    await page.waitForTimeout(300);
  };
  const results = [];
  const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`);

  await page.goto((process.env.BASE || 'http://127.0.0.1:5173/') + '?debug&world=jungle', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__game?.match, null, { timeout: 60000 });
  await page.waitForTimeout(4000); // shaders compile in the first seconds
  await tap(0, 0); // pad 1: A joins
  await tap(1, 0); // pad 2: A joins
  let seats = await page.evaluate(() => window.__game.match.seats.map((s) => s.device));
  check('two pads join with A', seats[0] === 'pad0' && seats[1] === 'pad1', JSON.stringify(seats));
  const before = await page.evaluate(() => window.__game.match.seats[0].species);
  await tap(0, 15); // D-pad right: next dino
  const after = await page.evaluate(() => window.__game.match.seats[0].species);
  check('D-pad right changes pad 1 dino', before !== after, `${before} -> ${after}`);
  await page.screenshot({ path: path.join(out, 'pads-lobby.png') });
  await tap(0, 9); // Start
  await page.waitForTimeout(500);
  check('Start begins the match', await page.evaluate(() => window.__game.match.state === 'build'));
  // Let the build phase play itself (pads' turns time out to the highlighted card), then the race.
  await page.waitForFunction(() => window.__game.match.state === 'race', null, { timeout: 120000 });
  const p0 = await page.evaluate(() => window.__game.match.racers[0].trackIndex);
  await page.evaluate(() => { window.__press(0, 7, true); window.__press(1, 7, true); }); // RT held
  await page.waitForTimeout(2500);
  const moved = await page.evaluate(() => window.__game.match.racers.slice(0, 2).map((r) => Math.round(r.speed)));
  check('RT drives both pad players', moved.every((v) => v > 5), `speeds ${moved}`);
  const p1 = await page.evaluate(() => window.__game.match.racers[0].trackIndex);
  check('pad 1 player moves along the course', p1 > p0, `${p0} -> ${p1}`);
  await tap(0, 8); // Back: chase camera
  await page.evaluate(() => { window.__pads[0].axes[2] = 0.9; });
  await page.waitForTimeout(700);
  const view = await page.evaluate(() => window.__game.match.view);
  await page.screenshot({ path: path.join(out, 'pads-chase-cam.png') });
  await page.evaluate(() => { window.__pads[0].axes[2] = 0; });
  check('Back switches to the chase camera', view.mode === 'orbit', view.mode);
  check('right stick orbits the chase camera', Math.abs(view.yaw) > 0.3, `yaw ${view.yaw.toFixed(2)}`);
  check('no page errors', errors.length === 0, errors.join(' | '));
  console.log(results.join('\n'));
  fs.writeFileSync(path.join(out, 'gamepad-results.txt'), results.join('\n'));
  await browser.close();
})();
