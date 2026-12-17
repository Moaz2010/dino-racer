// OWNER: B. Records the 10 s lava clip frame by frame (fake clock, so it is smooth on any machine).
// Run with the dev server on: mkdir frames && node docs/report/clip/record_clip.cjs
// then: ffmpeg -framerate 30 -i frames/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 28 b_lava_world.mp4
const { chromium } = require('playwright');
const FPS = 30, SECONDS = 10;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install();
  await p.goto('http://localhost:5173/world-preview.html');
  await p.clock.runFor(1500);
  await p.evaluate(() => {
    for (const el of document.querySelectorAll('#panel, .lil-gui, #stats, body > div[style*="fixed"]')) el.style.display = 'none';
    for (const c of document.body.children) if (c.id !== 'app' && c.tagName !== 'SCRIPT') c.style.display = 'none';
    const c = window.__world.course;
    window.__world.scene.traverse(o => { if (o.isMesh && o.material?.color?.getHex?.() === 0x00ff00 && o.geometry.type === 'CylinderGeometry') o.visible = false; });
    for (const id of ['straight','left','straight','right','long','sLeft','right','straight','left']) if (c.canPlace(id)) c.addPiece(id);
    const types = ['boostpad','tar','geyser','bumper','log']; let k = 0;
    for (let cell = 4; cell < c.cells.length - 1 && k < 5; cell += 2) if (c.canPlaceHazard(types[k], cell)) { c.placeHazard(types[k], cell); k++; }
    window.__cam = (t) => {
      // glide along the road: a point ahead on the centre line, camera behind, up and to the side
      const w = window.__world, S = w.course.samples;
      const at = (u) => { const f = Math.min(u, S.length - 1.001), i = Math.floor(f), a = S[i].pos, b = S[i + 1].pos, r = f - i;
        return { x: a.x + (b.x - a.x) * r, z: a.z + (b.z - a.z) * r }; };
      const u = 2 + t * 13;                       // about 13 samples (metres) per second
      const back = at(u), look = at(u + 16);
      const rise = 10 + 3 * Math.sin(t * 0.5);    // slow crane up and down
      w.camera.position.set(back.x, rise, back.z);
      w.controls.target.set(look.x, 0, look.z);
      w.controls.update();
    };
  });
  for (let f = 0; f < FPS * SECONDS; f++) {
    await p.evaluate((t) => window.__cam(t), f / FPS);
    await p.clock.runFor(1000 / FPS);
    await p.screenshot({ path: `frames/f${String(f).padStart(4, '0')}.png` });
  }
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
