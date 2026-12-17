// SHARED (core). lil-gui tuning panel and stats.js fps meter.
// Each person adds their own folder: gui.addFolder('World (B)') etc.
import GUI from 'lil-gui';
import Stats from 'stats.js';

export function createDebug() {
  const stats = new Stats();
  stats.showPanel(0); // 0 = fps
  stats.dom.style.left = 'auto';
  stats.dom.style.right = '0px';
  document.body.appendChild(stats.dom);

  const gui = new GUI({ title: 'Tuning' });
  gui.domElement.style.top = '50px';
  gui.close();
  return { gui, stats };
}
