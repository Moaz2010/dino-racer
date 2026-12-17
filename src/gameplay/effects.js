// OWNER: C (gameplay). Simple feedback visuals attached to each racer:
// boost flame (colour = boost kind) and drift sparks (blue, then orange when the boost is ready).
// B can replace these with real particles later; keep the same update(racer) call.
import * as THREE from 'three';
import { tuning } from './racer.js';

const BOOST_COLORS = { blue: 0x4fb3ff, orange: 0xff8a1a, stunt: 0xffe14a, meteor: 0xff4a1a };

export function createRacerFx(racer) {
  const group = new THREE.Group();
  racer.dino.root.add(group);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1a, transparent: true, opacity: 0.85 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 10), flameMat);
  flame.rotation.x = Math.PI / 2; // tip points backwards (+Z)
  flame.position.set(0, 0.7, 2.1);
  group.add(flame);

  const sparkMat = new THREE.MeshBasicMaterial({ color: 0x4fb3ff });
  const sparks = [-0.8, 0.8].map((x) => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), sparkMat);
    s.position.set(x, 0.15, 1.3);
    group.add(s);
    return s;
  });

  return {
    update(dt, time) {
      const boosting = racer.boost > 0 && racer.respawnTimer <= 0;
      flame.visible = boosting;
      if (boosting) {
        flameMat.color.setHex(BOOST_COLORS[racer.boostKind] || 0xff8a1a);
        const flicker = 0.8 + Math.sin(time * 50) * 0.2;
        flame.scale.set(flicker, 1 + Math.sin(time * 37) * 0.3, flicker);
      }
      const d = racer.drift;
      const show = d.active && d.charge >= tuning.driftTier1 * 0.5;
      for (const s of sparks) {
        s.visible = show;
        s.rotation.y += dt * 20;
        s.scale.setScalar(0.7 + Math.random() * 0.6);
      }
      if (show) sparkMat.color.setHex(d.charge >= tuning.driftTier2 ? 0xff8a1a : d.charge >= tuning.driftTier1 ? 0x4fb3ff : 0xdddddd);
    },
  };
}
