// OWNER: B (world and graphics). Dev tool: exports the world for the Unreal port
// (docs/handoff/2026-12-17-world-to-unreal.md, section 4). Run it from /world-preview.html ("Export for Unreal").
//
// Files (names are the paths to save them at, from the repo root):
//   public/assets/models/track_cell_straight.glb    one 12 x 12 m cell, entered from +Z, driven towards -Z
//   public/assets/models/track_cell_turn_left.glb   same, turning left (exits towards -X)
//   public/assets/models/track_cell_turn_right.glb  same, turning right (exits towards +X)
//   public/assets/models/track_cell_finish.glb      straight cell + checkered plate (one mesh, two material slots)
//   public/assets/textures/T_Stone_BaseColor.png    path textures (512 px, from stoneTextures.js)
//   public/assets/textures/T_Stone_Normal_DX.png    normal map, DirectX style (green flipped) for Unreal
//   public/assets/textures/T_Stone_Roughness.png
//   public/assets/textures/T_Checker.png            finish plate
//   unreal/Data/world_b.json                        every number, readable (cm)
//   unreal/Data/DT_World.json, DT_Pieces.json, DT_Hazards.json   the same numbers as Data Table rows (flat, for
//                                                   unreal/Scripts/b_create_world_data.py or a manual JSON import)
//
// The .glb files hold geometry, UVs and a named plain material (M_Stone, M_Checker) but no images, so they stay
// small; Unreal builds M_Stone from the PNGs. Each cell's texture runs v = 0..1 along it, so cells tile seamlessly.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL, ON_TRACK, PATH, cellCentreLine } from './course.js';
import { PIECES, START_PIECE } from './pieces.js';
import { HAZARDS, GEYSER, RACER_RADIUS } from './hazards.js';
import { getStoneTextures } from './stoneTextures.js';

/** Returns { path: Uint8Array | string } for every file listed above. */
export async function exportForUnreal() {
  const files = {};
  const stone = new THREE.MeshStandardMaterial({ name: 'M_Stone', color: 0xffffff, roughness: 1 });
  const checker = new THREE.MeshStandardMaterial({ name: 'M_Checker', color: 0xffffff, roughness: 0.7 });

  const cells = { straight: 'F', turn_left: 'L', turn_right: 'R' };
  for (const [name, move] of Object.entries(cells)) {
    const mesh = new THREE.Mesh(cellGeometry(move), stone);
    mesh.name = `track_cell_${name}`;
    files[`public/assets/models/track_cell_${name}.glb`] = await toGlb(mesh);
  }

  // Finish: the straight cell plus a checkered plate just above the path.
  // One mesh with two material slots, so Unreal imports one static mesh (not two).
  const plateGeo = new THREE.PlaneGeometry(PATH.HALF * 2 - 0.6, CELL - 0.4);
  plateGeo.rotateX(-Math.PI / 2);
  plateGeo.translate(0, PATH.PATH_Y + 0.02, 0);
  plateGeo.attributes.uv.array.forEach((v, i, a) => (a[i] = v * 4)); // 4 x 4 repeats of the 8 x 8 checker
  const roadGeo = cellGeometry('F');
  const finishGeo = mergeGeometries([roadGeo.index ? roadGeo.toNonIndexed() : roadGeo, plateGeo.toNonIndexed()], true);
  const finish = new THREE.Mesh(finishGeo, [stone, checker]);
  finish.name = 'track_cell_finish';
  files['public/assets/models/track_cell_finish.glb'] = await toGlb(finish);

  // Textures.
  const t = getStoneTextures();
  files['public/assets/textures/T_Stone_BaseColor.png'] = await canvasPng(t.map.image);
  files['public/assets/textures/T_Stone_Normal_DX.png'] = await canvasPng(t.normalMap.image, { flipGreen: true });
  files['public/assets/textures/T_Stone_Roughness.png'] = await canvasPng(t.roughnessMap.image);
  files['public/assets/textures/T_Checker.png'] = await canvasPng(checkerCanvas());

  const data = worldData();
  files['unreal/Data/world_b.json'] = JSON.stringify(data, null, 2) + '\n';
  Object.assign(files, tableRows(data));
  return files;
}

/** Path mesh for one cell: top surface plus rock sides flaring down into the lava (same profile as course.js). */
function cellGeometry(move) {
  const pts = cellCentreLine(move, move === 'F' ? 4 : 16); // smooth curves; straights need few points
  const pos = [];
  const uv = [];
  const idx = [];
  const l = new THREE.Vector3();
  const r = new THREE.Vector3();
  pts.forEach((p, i) => {
    const side = new THREE.Vector3(Math.cos(p.heading), 0, -Math.sin(p.heading)); // right
    const v = i / (pts.length - 1); // 0 at the entry edge, 1 at the exit edge
    l.copy(p.pos).addScaledVector(side, -PATH.HALF);
    r.copy(p.pos).addScaledVector(side, PATH.HALF);
    pos.push(l.x, PATH.PATH_Y, l.z, r.x, PATH.PATH_Y, r.z);
    l.addScaledVector(side, -0.8);
    r.addScaledVector(side, 0.8);
    pos.push(l.x, PATH.LAVA_Y - 0.6, l.z, r.x, PATH.LAVA_Y - 0.6, r.z);
    uv.push(0.04, v, 0.96, v, 0, v, 1, v);
    if (i > 0) {
      const b = i * 4;
      const p0 = b - 4;
      idx.push(p0, p0 + 1, b, p0 + 1, b + 1, b); // top
      idx.push(p0 + 2, p0, b + 2, p0, b, b + 2); // left side
      idx.push(p0 + 1, p0 + 3, b + 1, p0 + 3, b + 3, b + 1); // right side
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Every number the Unreal side needs, in Unreal units (cm) where it says so. */
function worldData() {
  const cm = (m) => Math.round(m * 1000) / 10;
  return {
    note: 'Generated by src/world/exportUnreal.js from the web world. Lengths in cm. Lanes: + = right.',
    world: {
      Cell: cm(CELL),
      PathHalfWidth: cm(ON_TRACK),
      PathTopZ: cm(PATH.PATH_Y),
      LavaZ: cm(PATH.LAVA_Y),
      RacerRadius: cm(RACER_RADIUS),
      NoHazardCells: 2,
      StartStraightCells: START_PIECE.moves.length,
      StartRandomPieces: 2,
      ItemBoxLanes: { 1: [0], 2: [-220, 220], 3: [-320, 0, 320] },
      ItemBoxZ: 120,
    },
    pieces: [...PIECES, START_PIECE].map((p) => ({
      Id: p.id,
      Name: p.name,
      Moves: p.moves.join(''),
      Items: (p.items || []).map((r) => ({ Cell: r.cell, Count: r.count })),
      InHand: p !== START_PIECE,
    })),
    hazards: Object.entries(HAZARDS).map(([type, h]) => ({
      Type: type,
      Radius: cm(h.radius),
      DefaultLane: cm(h.lane),
      LaneAlternates: true, // lane x (cell is odd ? -1 : 1)
      ...{
        tar: { Effect: 'slow', Factor: 0.45 },
        boostpad: { Effect: 'boost', Factor: 1.45, Duration: 0.9 },
        log: { Effect: 'wall', CapsuleRadius: 80, CapsuleHalfLength: cm(h.radius - 0.8), TiltDegrees: 20 },
        bumper: { Effect: 'bumper', Force: 1800, SquashTime: 0.35 },
        geyser: { Effect: 'knockout', Period: GEYSER.period, Warn: GEYSER.warn, On: GEYSER.on, OffsetPerCell: 0.77 },
      }[type],
    })),
  };
}

function toGlb(object) {
  return new GLTFExporter().parseAsync(object, { binary: true }).then((buf) => new Uint8Array(buf));
}

/** PNG bytes of a canvas; flipGreen turns an OpenGL-style normal map into a DirectX-style one. */
function canvasPng(source, { flipGreen = false } = {}) {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const g = c.getContext('2d');
  g.drawImage(source, 0, 0);
  if (flipGreen) {
    const img = g.getImageData(0, 0, c.width, c.height);
    for (let i = 1; i < img.data.length; i += 4) img.data[i] = 255 - img.data[i];
    g.putImageData(img, 0, 0);
  }
  return new Promise((ok) => c.toBlob((b) => b.arrayBuffer().then((a) => ok(new Uint8Array(a))), 'image/png'));
}

/** 256 px checker (8 x 8 squares), the same pattern as the web finish cell. */
function checkerCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
    g.fillStyle = (x + y) % 2 ? '#151515' : '#f4f1ea';
    g.fillRect(x * 32, y * 32, 32, 32);
  }
  return c;
}

/** Browser download of every file (the preview button). Folders become part of the file name. */
export async function downloadForUnreal() {
  const files = await exportForUnreal();
  for (const [path, data] of Object.entries(files)) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data]));
    a.download = path.split('/').pop();
    a.click();
    await new Promise((r) => setTimeout(r, 150)); // browsers drop rapid repeated downloads
  }
  return Object.keys(files);
}

/**
 * The same numbers as flat Data Table rows. Unreal's JSON import wants one object per row with a "Name" key (the
 * row name) and one key per struct member, so nested lists are flattened here. Member names match the structs in
 * docs/handoff/2026-12-17-world-to-unreal.md, section 2.
 */
function tableRows(d) {
  const w = d.world;
  const json = (rows) => JSON.stringify(rows, null, 2) + '\n';
  const world = [{
    Name: 'Default', Cell: w.Cell, PathHalfWidth: w.PathHalfWidth, PathTopZ: w.PathTopZ, LavaZ: w.LavaZ,
    RacerRadius: w.RacerRadius, NoHazardCells: w.NoHazardCells, StartStraightCells: w.StartStraightCells,
    StartRandomPieces: w.StartRandomPieces, ItemLanes2: w.ItemBoxLanes['2'], ItemLanes3: w.ItemBoxLanes['3'],
    ItemBoxZ: w.ItemBoxZ,
  }];
  const pieces = d.pieces.map((p) => ({
    Name: p.Id, DisplayName: p.Name, Moves: p.Moves, InHand: p.InHand,
    ItemCell: p.Items.length ? p.Items[0].Cell : -1, ItemCount: p.Items.length ? p.Items[0].Count : 0,
  }));
  const zero = { Radius: 0, DefaultLane: 0, LaneAlternates: true, Effect: '', Factor: 0, Duration: 0, Force: 0,
    CapsuleRadius: 0, CapsuleHalfLength: 0, TiltDegrees: 0, SquashTime: 0, Period: 0, Warn: 0, On: 0, OffsetPerCell: 0 };
  const hazards = d.hazards.map(({ Type, ...h }) => ({ Name: Type, ...zero, ...h }));
  return {
    'unreal/Data/DT_World.json': json(world),
    'unreal/Data/DT_Pieces.json': json(pieces),
    'unreal/Data/DT_Hazards.json': json(hazards),
  };
}
