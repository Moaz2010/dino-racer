// Build-phase test as a player (dev tool, not shipped). Opens the game, P1 joins with Q and plays its build turns
// with the real keys and the mouse, for many rounds; the races run on autopilot. Checks, on EVERY turn (AI turns too):
//   * every card in the hand can be played (road pieces fit, hazards have a free cell)
//   * a click on a forbidden cell (the start zone) is refused with a reason, and nothing is placed
//   * a click on the course drops the hazard there; every piece type and every hazard type gets played
//   * the world never changes during the match
//
//   npm run dev  (or vite preview)      then   BASE=http://127.0.0.1:5173/ node tools/build-test.cjs [out] [rounds] [query]
const fs = require('fs');
const path = require('path');
const PW = process.env.PLAYWRIGHT_PATH || 'C:/Users/Moaz/Documents/AI/In and Out/mogaos-next/node_modules/playwright';
const { chromium } = require(PW);
const out = process.argv[2] || 'build-test-out';
const ROUNDS = Number(process.argv[3] || 6);
const QUERY = process.argv[4] || '';
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: 'C:/Users/Moaz/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe',
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`${process.env.BASE || 'http://127.0.0.1:5173/'}?debug&${QUERY}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__game?.match, null, { timeout: 90000 });
  await page.addStyleTag({ content: '.lil-gui, #fps-meter { display: none !important; }' });
  await page.waitForTimeout(2000);
  await page.keyboard.press('q'); // P1 joins on keyboard 1
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');

  const report = { turns: 0, badHands: [], handSizes: {}, played: {}, refused: 0, refusedWithReason: 0, refusedPlaced: 0, mouseDrops: 0, mouseMiss: 0, worlds: new Set(), shots: [] };
  // Card choice for P1: walk through the hand so every type comes up (index rotates each turn).
  let p1Turn = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 25 * 60 * 1000) {
    const s = await page.evaluate(() => {
      const m = window.__game.match;
      const b = m.build.state;
      return { state: m.state, round: m.round, mode: b.mode, turn: b.turn, human: !!b.builder?.isHuman, world: window.__game.course.theme.id };
    });
    report.worlds.add(s.world);
    if (s.round > ROUNDS || s.state === 'final') break;
    // Races and scores: autopilot drives P1 too.
    if (s.state !== 'build') {
      await page.evaluate(() => (window.__game.match.settings.autopilot = true));
      await page.waitForTimeout(400);
      continue;
    }
    await page.evaluate(() => (window.__game.match.settings.autopilot = false));
    // Check the hand of whoever is building now.
    const hand = await page.evaluate(() => {
      const { course, match } = window.__game;
      const b = match.build.state;
      return {
        key: `${match.round}|${b.turn}`,
        mode: b.mode,
        cards: b.hand.map((c) => ({ kind: c.kind, id: c.id, ok: c.kind === 'piece' ? course.canPlace(c.id) : course.cells.some((_, i) => match.build.validCell(i)) })),
      };
    });
    if (hand.mode === 'cards' && !report[hand.key]) {
      report[hand.key] = true;
      report.turns++;
      report.handSizes[hand.cards.length] = (report.handSizes[hand.cards.length] || 0) + 1;
      if (hand.cards.some((c) => !c.ok) || hand.cards.length !== 3) report.badHands.push(hand);
    }
    if (!s.human || s.mode === 'done') {
      await page.waitForTimeout(150);
      continue;
    }
    if (s.mode === 'cards') {
      // P1 picks card (p1Turn mod 3) with the D / A keys and plays it with Q, or clicks it with the mouse.
      const target = p1Turn % 3;
      const hl = await page.evaluate(() => window.__game.match.build.state.highlight);
      for (let k = 0; k < (target - hl + 3) % 3; k++) {
        await page.keyboard.press('d');
        await page.waitForTimeout(120);
      }
      const card = await page.evaluate(() => { const b = window.__game.match.build.state; return b.hand[b.highlight]; });
      report.played[card.id] = (report.played[card.id] || 0) + 1;
      if (report.shots.length < 3 && card.kind === 'piece') {
        const f = path.join(out, `ghost-${card.id}.png`);
        await page.waitForTimeout(400);
        await page.screenshot({ path: f });
        report.shots.push(f);
      }
      if (p1Turn % 2) await page.keyboard.press('q');
      else await page.click(`.g-cardp[data-i="${await page.evaluate(() => window.__game.match.build.state.highlight)}"]`);
      p1Turn++;
      await page.waitForTimeout(500);
      continue;
    }
    if (s.mode === 'place') {
      // 1. Click the start zone (cell 0): must be refused with a reason, nothing placed.
      const before = await page.evaluate(() => window.__game.course.hazards.length);
      const pt = await page.evaluate(() => {
        const { course, camera } = window.__game;
        const v = course.samples[4].pos.clone().project(camera);
        return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight, on: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
      });
      if (pt.on) {
        await page.mouse.move(pt.x, pt.y, { steps: 3 });
        await page.waitForTimeout(150);
        await page.mouse.click(pt.x, pt.y);
        await page.waitForTimeout(120);
        const after = await page.evaluate(() => ({ n: window.__game.course.hazards.length, text: document.querySelector('[data-k="cursor"]').textContent, denied: window.__game.match.build.state.denied }));
        report.refused++;
        if (/not here: .+/.test(after.text)) report.refusedWithReason++;
        if (after.n !== before) report.refusedPlaced++;
        if (report.refused === 1) await page.screenshot({ path: path.join(out, 'hazard-refused.png') });
      }
      // 2. Click a free cell in the middle of the visible course: must drop there.
      const target = await page.evaluate(() => {
        const { course, camera, match } = window.__game;
        const n = course.cells.length;
        for (let ci = n - 3; ci > 2; ci--) {
          if (!match.build.validCell(ci)) continue;
          const v = course.samples[ci * 8 + 4].pos.clone().project(camera);
          if (Math.abs(v.x) < 0.8 && v.y > -0.4 && v.y < 0.8) return { ci, x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
        }
        return null;
      });
      if (target) {
        await page.mouse.move(target.x, target.y, { steps: 4 });
        await page.waitForTimeout(200);
        if (report.mouseDrops === 0) await page.screenshot({ path: path.join(out, 'hazard-aim.png') });
        await page.mouse.click(target.x, target.y);
        await page.waitForTimeout(150);
        const placed = await page.evaluate((ci) => window.__game.course.cells[ci].hazard?.type || null, target.ci);
        if (placed) report.mouseDrops++;
        else report.mouseMiss++;
      } else {
        await page.keyboard.press('q'); // keyboard drop on the cursor's (always free) cell
      }
      await page.waitForTimeout(400);
      continue;
    }
    await page.waitForTimeout(150);
  }
  report.worlds = [...report.worlds];
  report.errors = errors.slice(0, 10);
  for (const k of Object.keys(report)) if (k.includes('|')) delete report[k];
  console.log(JSON.stringify(report, null, 1));
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 1));
  await browser.close();
})();
