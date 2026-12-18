// OWNER: B (world and graphics). Procedural PBR textures for the stone path: base colour, normal map, roughness.
// Made in code from one height map, so the three always line up and nothing has to be downloaded (all ours).
//
// How the normal map is made (for the report):
//   1. Height map: every cobblestone is a rounded square that rises smoothly from the mortar (height 0) to its
//      domed top (height about 1), with its own small tilt and a little grain.
//   2. Normal map: the slope of the height map in u and v (central differences) gives a surface normal per
//      pixel: n = normalize(-dh/du * strength, -dh/dv * strength, 1). It is stored as colour (n * 0.5 + 0.5).
//      The renderer bends the lighting with it, so flat triangles look like bumpy stones.
//   3. Roughness: the mortar is matt (1.0); the worn tops of the stones are a little shinier.
import * as THREE from 'three';

const SIZE = 512; // pixels; 8 x 8 cobbles of 64 px (1024 px is the asset limit; 512 is plenty here)
const STONE = 64;

let cached = null;

/** { map, normalMap, roughnessMap }, made once and shared. */
export function getStoneTextures() {
  if (cached) return cached;
  const height = new Float32Array(SIZE * SIZE);
  const colour = new Uint8ClampedArray(SIZE * SIZE * 4);
  const rough = new Uint8ClampedArray(SIZE * SIZE * 4);

  for (let y = 0; y < SIZE; y++) {
    const row = Math.floor(y / STONE);
    const shift = row % 2 ? STONE / 2 : 0; // every other row offset by half a stone, like real paving
    for (let x = 0; x < SIZE; x++) {
      const sx = (x - shift + SIZE) % SIZE;
      const col = Math.floor(sx / STONE);
      const id = hash(row * 31 + col * 7 + 1); // one random number per stone, wraps with the texture
      // Signed distance to a rounded square inside the 32 px cell (negative = inside the stone).
      const lx = (sx % STONE) - STONE / 2;
      const ly = (y % STONE) - STONE / 2;
      const d = roundBox(lx, ly, 29, 10); // stone fills the cell but a 3 px mortar joint
      const inside = THREE.MathUtils.smoothstep(-d, 0, 5); // 0 in the mortar, 1 on top: a short bevel
      const dome = 1 - (lx * lx + ly * ly) / (2 * 32 * 32); // tops are slightly rounded
      const tilt = (lx * (hash(id * 3) - 0.5) + ly * (hash(id * 5) - 0.5)) * 0.006;
      const grain = (hash(x * 13 + y * 7919) - 0.5) * 0.03;
      const h = inside * (0.7 + 0.2 * dome + id * 0.15 + tilt) + grain;
      height[y * SIZE + x] = h;

      // Base colour: warm grey-brown stones (no red, blue, yellow or green: player colours), dark mortar.
      const edge = 1; // was edgeDarken(...): the path now uses world-space UVs and the rock walls mark its edges
      const shade = 0.75 + 0.25 * inside;
      const v = 120 + id * 50;
      const stone = [v + 12, v + 2, v - 14];
      const mortar = [59, 51, 45];
      const i4 = (y * SIZE + x) * 4;
      for (let k = 0; k < 3; k++) colour[i4 + k] = (mortar[k] + (stone[k] - mortar[k]) * inside) * shade * edge;
      colour[i4 + 3] = 255;
      const r = 255 * (1 - inside * (0.3 + 0.1 * id)); // mortar 1.0, stone tops about 0.65
      rough[i4] = rough[i4 + 1] = rough[i4 + 2] = r;
      rough[i4 + 3] = 255;
    }
  }

  // Normal map from the height slopes. Canvas rows go down while texture v goes up, hence the sign on y.
  const strength = 3;
  const normal = new Uint8ClampedArray(SIZE * SIZE * 4);
  const at = (x, y) => height[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let nx = -(at(x + 1, y) - at(x - 1, y)) * strength;
      let ny = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const i4 = (y * SIZE + x) * 4;
      normal[i4] = (nx * 0.5 + 0.5) * 255;
      normal[i4 + 1] = (ny * 0.5 + 0.5) * 255;
      normal[i4 + 2] = (nz * 0.5 + 0.5) * 255;
      normal[i4 + 3] = 255;
    }
  }

  const map = toTexture(colour, true);
  const normalMap = toTexture(normal, false);
  const roughnessMap = toTexture(rough, false);
  cached = { map, normalMap, roughnessMap };
  return cached;
}

/** Signed distance from (x, y) to a square of half size `half` with rounded corners of radius `r`. */
function roundBox(x, y, half, r) {
  const qx = Math.abs(x) - half + r;
  const qy = Math.abs(y) - half + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

/** 1 in the middle of the path, darker near u = 0 and u = 1 (the rock edges). */
function edgeDarken(u) {
  const e = Math.min(u, 1 - u);
  return 0.25 + 0.75 * THREE.MathUtils.smoothstep(e, 0, 0.08);
}

/** Repeatable pseudo-random number in 0..1 from an integer. */
function hash(n) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function toTexture(pixels, isColour) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  c.getContext('2d').putImageData(new ImageData(pixels, SIZE, SIZE), 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.colorSpace = isColour ? THREE.SRGBColorSpace : THREE.NoColorSpace; // normals and roughness are data
  t.userData.keep = true;
  return t;
}
