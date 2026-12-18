// SHARED (core). lil-gui tuning panel and stats.js fps meter.
// Each person adds their own folder: gui.addFolder('World (B)') etc.
// Players never see them: add ?debug to the URL to show both.
import GUI from 'lil-gui';
import Stats from 'stats.js';

export const DEBUG = new URLSearchParams(location.search).has('debug');

export function createDebug() {
  const stats = new Stats();
  stats.showPanel(0); // 0 = fps
  stats.dom.id = 'fps-meter';
  stats.dom.style.left = 'auto';
  stats.dom.style.right = '0px';
  if (DEBUG) document.body.appendChild(stats.dom);

  const gui = new GUI({ title: 'Tuning' });
  gui.domElement.style.top = '50px';
  gui.close();
  if (!DEBUG) gui.hide();
  return { gui, stats: DEBUG ? stats : null };
}
