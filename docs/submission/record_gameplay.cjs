// Records a gameplay video for the CSC317 submission (dev tool, not shipped).
//
//   1. A production preview must be running:  npm run build && npx vite preview --port 4173
//   2. node docs/submission/record_gameplay.cjs            (writes docs/submission/dino-racer-gameplay.webm)
//
// What it shows, in order: the lobby (two keyboard players join with Q and Right Shift, G cycles through the four
// worlds), Enter starts the match, the AI plays every seat (autopilot) through a build phase and a race, the
// player's chase camera is switched on with C mid-race and orbited with a mouse drag and the wheel, C switches back
// to the shared camera, the scoreboard shows the points, then round 2 (a new world) builds and races.
// Playwright records the page at 1280 x 720 (WebM, no sound). ?debug only exposes window.__game; its fps meter
// and Tuning panel are hidden with a style tag.
const path = require('path');
const fs = require('fs');
const PW = process.env.PLAYWRIGHT_PATH || 'C:/Users/Moaz/Documents/AI/In and Out/mogaos-next/node_modules/playwright';
const { chromium } = require(PW);
const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const OUT_DIR = __dirname;
const OUT = path.join(OUT_DIR, 'dino-racer-gameplay.webm');
const TMP = path.join(OUT_DIR, '_video_tmp');
const SIZE = { width: 1280, height: 720 };
const MAX_SECONDS = 150; // hard stop for the whole clip

const wait = (page, ms) => page.waitForTimeout(ms);
const until = (page, fn, t = 90000) => page.waitForFunction(fn, null, { timeout: t, polling: 200 });
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)} s]`, ...a);
let t0 = Date.now();

async function orbitDrag(page, dx, dy, steps = 12) {
  const cx = SIZE.width / 2;
  const cy = SIZE.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(cx + (dx * i) / steps, cy + (dy * i) / steps);
    await wait(page, 15);
  }
  await page.mouse.up();
}

(async () => {
  fs.rmSync(TMP, { recursive: true, force: true });
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Moaz/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'],
  });
  const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: TMP, size: SIZE } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('page error:', e.message));
  const g = (expr) => page.evaluate(expr);

  try {
    await page.goto(`${BASE}?debug`, { waitUntil: 'commit' });
    await page.addStyleTag({ content: '.lil-gui, #fps-meter { display: none !important; }' }).catch(() => {});
    await until(page, () => window.__game?.match, 60000);
    await page.addStyleTag({ content: '.lil-gui, #fps-meter { display: none !important; }' });
    t0 = Date.now();
    await wait(page, 3000);

    // Lobby: two keyboard players join, then G steps through the four worlds and back to "rotate".
    log('lobby');
    await page.keyboard.press('q');
    await wait(page, 1200);
    await page.keyboard.press('ShiftRight');
    await wait(page, 1500);
    await page.keyboard.press('d'); // P1 looks at the next species
    await wait(page, 1200);
    await page.keyboard.press('a'); // and back to the Raptor
    await wait(page, 1000);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('g');
      await wait(page, 1300);
    }
    // A key press can be missed while the lobby rebuilds: make sure the world is back on "rotate".
    for (let i = 0; i < 5 && (await g(() => window.__game.match.settings.theme)) !== 'rotate'; i++) {
      await page.keyboard.press('g');
      await wait(page, 900);
    }

    // Autopilot: the AI plays every seat, so the clip is a real match without a human at the keys.
    await g(() => (window.__game.match.settings.autopilot = true));
    await page.keyboard.press('Enter');
    log('build phase');
    await until(page, () => window.__game.match.state === 'build');
    await wait(page, 2500);
    // The mouse wheel zooms the build map.
    await page.mouse.move(SIZE.width / 2, SIZE.height / 3);
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, -100);
      await wait(page, 250);
    }
    await wait(page, 1500);
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, 100);
      await wait(page, 250);
    }

    await until(page, () => window.__game.match.state === 'countdown');
    log('countdown');
    await until(page, () => window.__game.match.state === 'race');
    log('race');
    await until(page, () => window.__game.match.raceTime > 7 || window.__game.match.state !== 'race');

    if (await g(() => window.__game.match.state === 'race')) {
      // Player camera: C switches to P1's orbit chase camera; drag to orbit, wheel to zoom.
      await page.keyboard.press('c');
      log('chase camera');
      await wait(page, 2000);
      await orbitDrag(page, 380, 0);
      await wait(page, 600);
      await orbitDrag(page, -700, -60, 18);
      await wait(page, 600);
      for (let i = 0; i < 4; i++) {
        await page.mouse.wheel(0, 100);
        await wait(page, 200);
      }
      await wait(page, 2200);
      for (let i = 0; i < 4; i++) {
        await page.mouse.wheel(0, -100);
        await wait(page, 200);
      }
      await wait(page, 2500);
    }
    // Back to the shared camera (C only works during a countdown or a race, so wait for one if the round ended).
    if (await g(() => window.__game.match.view.mode === 'orbit')) {
      await until(page, () => ['race', 'countdown'].includes(window.__game.match.state), 70000);
      await page.keyboard.press('c');
      log('shared camera');
    }

    await until(page, () => window.__game.match.state === 'scores', 70000);
    log('scoreboard');
    await wait(page, 5500);

    // Round 2: a new world (the world rotates every round), build, then race for a while.
    await until(page, () => window.__game.match.state === 'build' || window.__game.match.state === 'countdown', 30000);
    log('round 2');
    const left = MAX_SECONDS - (Date.now() - t0) / 1000;
    await until(page, () => window.__game.match.state === 'race' && window.__game.match.raceTime > 20, Math.max(5000, (left - 4) * 1000)).catch(() => log('time cap reached'));
    await wait(page, 1500);
    const s = await g(() => ({ round: window.__game.match.round, state: window.__game.match.state, scores: window.__game.match.racers.map((r) => r.score) }));
    log('end', JSON.stringify(s));
  } catch (e) {
    console.log('recording stopped early:', e.message);
  }

  const video = page.video();
  await context.close(); // writes the video file
  await browser.close();
  const file = await video.path();
  fs.copyFileSync(file, OUT);
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log('video:', OUT, (fs.statSync(OUT).size / 1e6).toFixed(1), 'MB');
})();
