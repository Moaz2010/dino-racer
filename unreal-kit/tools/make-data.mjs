// Dino Racer -> Unreal: writes the Data Table CSVs (unreal-kit/data/DT_*.csv), the struct list
// (structs.json, read by import_data_tables.py) and data/STRUCTS.md from the web game's own code.
//
//   node unreal-kit/tools/make-data.mjs
//
// Re-run it whenever a number changes in src/ (racer.js tuning, species.js, pieces.js, picks.js, rounds.js,
// camera.js, build.js, ai.js). Numbers that the web code keeps in private constants (items.js, match.js,
// obstacles.js hit sizes) are copied below with the file they come from: change both places.
//
// UNITS. The web game uses metres and seconds (Three.js, Y up, forward = -Z). The spec doc used pixels
// (10 px = 1 m, 1 cell = 120 px = 12 m). Unreal uses centimetres and seconds (Z up, forward = +X):
//   distance  m -> cm   x100     (1 cell = 12 m = 1200 cm; spec px x10 = cm)
//   speed     m/s -> cm/s x100   (top speed 43 m/s = 4300 cm/s)
//   accel     m/s2 -> cm/s2 x100 (gravity 30 m/s2 = 3000 cm/s2)
//   rates (drag, grip, 1/s), times (s), multipliers and masses: unchanged
//   angles    rad -> degrees     (turn rate 3.3 rad/s = 189.08 deg/s)
//   heading   web heading h (0 = -Z, + = left)  ->  Unreal yaw = -h in degrees (0 = +X, + = right)
//   position  web (x, y, z) m  ->  Unreal (X = -z, Y = x, Z = y) x100 cm
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { tuning } from '../../src/gameplay/racer.js';
import { SPECIES, SPECIES_ORDER, SLOT_COLORS } from '../../src/gameplay/species.js';
import { PIECES, START_PIECE, CELL, HAZARD_IDS } from '../../src/world/pieces.js';
import { HAZARDS, cardForPiece } from '../../src/gameplay/picks.js';
import { TARGET_SCORE, WIN_POINTS, RUNNER_UP_POINTS, ROUND_TIME_LIMIT } from '../../src/gameplay/rounds.js';
import { leaderCameraTuning } from '../../src/gameplay/camera.js';
import { BUILD_TIME, PLACE_TIME } from '../../src/gameplay/build.js';
import { AI_CORNER } from '../../src/gameplay/ai.js';
import { ON_TRACK } from '../../src/world/course.js';
import { RACER_RADIUS } from '../../src/world/obstacles.js';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../data');

const CM = 100; // metres -> centimetres
const DEG = 180 / Math.PI;

// ---------------------------------------------------------------- formatting helpers
const num = (v) => {
  const r = Math.round(v * 10000) / 10000;
  return Number.isInteger(r) ? String(r) : String(r);
};
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** '#e8413c' -> UE FLinearColor text (linear space, like the colour picker's "Hex sRGB" field gives). */
function color(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => srgbToLinear(v / 255));
  return `(R=${r.toFixed(6)},G=${g.toFixed(6)},B=${b.toFixed(6)},A=1.000000)`;
}
const floatArray = (a) => `(${a.map(num).join(',')})`;
const vector = (x, y, z) => `(X=${num(x)},Y=${num(y)},Z=${num(z)})`;

function csvCell(v) {
  const s = typeof v === 'boolean' ? (v ? 'true' : 'false') : typeof v === 'number' ? num(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ---------------------------------------------------------------- struct definitions
// [field, UE type, meaning]. UE types: Float, Integer, Boolean, Name, String, LinearColor, Vector,
// "Array of Float", "Array of LinearColor". Create each struct ONCE in the editor with exactly these names.
const STRUCTS = {
  S_Species: {
    table: 'DT_Species',
    source: 'src/gameplay/species.js SPECIES',
    rowName: 'species id (raptor, triceratops, pteranodon, trex, stegosaurus)',
    fields: [
      ['DisplayName', 'String', 'Name on the lobby card'],
      ['SpeedMult', 'Float', 'Top speed multiplier'],
      ['Mass', 'Float', 'Relative mass: bumps and shove force use my mass / their mass'],
      ['ShoveReachMult', 'Float', 'Shove range multiplier (T-Rex 95/70)'],
      ['ShoveStunMult', 'Float', 'Shove stun multiplier (Stegosaurus 2)'],
      ['CanGlide', 'Boolean', 'Glides over tar and geysers (Pteranodon)'],
      ['Ability', 'String', 'One-line twist shown in the lobby'],
      ['ModelFile', 'String', 'Expected .glb from Youssef (dino_<id>.glb)'],
      ['LobbyOrder', 'Integer', 'Order when cycling left/right in the lobby'],
    ],
  },
  S_Handling: {
    table: 'DT_Handling',
    source: 'src/gameplay/racer.js tuning',
    rowName: 'Default (single row)',
    fields: [
      ['TurnRateDeg', 'Float', 'deg/s at full steer (3.3 rad/s)'],
      ['FullSteerSpeed', 'Float', 'cm/s: steering scales with min(1, |forward speed| / this)'],
      ['Accel', 'Float', 'cm/s2 forward acceleration on throttle'],
      ['Brake', 'Float', 'cm/s2 braking'],
      ['MaxSpeed', 'Float', 'cm/s top speed (x species SpeedMult x AI skill)'],
      ['ReverseMax', 'Float', 'cm/s reverse top speed'],
      ['ReverseAccelMult', 'Float', 'reverse acceleration = Accel x this'],
      ['DragOn', 'Float', '1/s drag while on throttle or brake (none when holding top speed)'],
      ['DragOff', 'Float', '1/s drag with no input'],
      ['Grip', 'Float', '1/s sideways velocity decay'],
      ['DriftGrip', 'Float', '1/s sideways decay while drifting'],
      ['DriftTurnMult', 'Float', 'turn rate multiplier while drifting'],
      ['DriftMinSpeed', 'Float', 'cm/s needed to start a drift'],
      ['DriftTier1', 'Float', 's of drift for the short boost'],
      ['DriftTier2', 'Float', 's of drift for the long boost'],
      ['DriftBoost1', 'Float', 's of boost for tier 1'],
      ['DriftBoost2', 'Float', 's of boost for tier 2'],
      ['BoostFactor', 'Float', 'top speed multiplier while boosting'],
      ['BoostHoldFraction', 'Float', 'while boosting, forward speed is at least top x this'],
      ['PadBoostTime', 'Float', 's of boost from a boost pad'],
      ['TarFactor', 'Float', 'top speed multiplier inside tar'],
      ['AirControl', 'Float', 'turn rate multiplier in the air'],
      ['Gravity', 'Float', 'cm/s2 for hops, geyser tosses and falls'],
      ['EdgeMargin', 'Float', 'cm past the on-track half width before you fall'],
      ['OnTrackHalfWidth', 'Float', 'cm from the centre line that still counts as on the path (44% of a cell)'],
      ['CollisionRadius', 'Float', 'cm, dino-to-dino circle'],
      ['Restitution', 'Float', 'bounce in dino-to-dino bumps'],
      ['HazardRadius', 'Float', 'cm, racer radius used by hazard hit tests (obstacles.js RACER_RADIUS)'],
      ['WeaponStun', 'Float', 's of spin after a weapon hit'],
      ['WeaponInvuln', 'Float', 's of blink (immune) after the spin'],
      ['WeaponVelocityKeep', 'Float', 'velocity is multiplied by this on a weapon hit'],
      ['WeaponHop', 'Float', 'cm/s upward hop on a weapon hit'],
      ['ShoveRange', 'Float', 'cm reach of the shove (x species ShoveReachMult)'],
      ['ShoveForce', 'Float', 'cm/s push, x (my mass / their mass)'],
      ['ShoveStun', 'Float', 's stun on the shoved racer (x ShoveStunMult)'],
      ['ShoveCooldown', 'Float', 's between shoves'],
      ['ShoveMaxHeightDiff', 'Float', 'cm, ignore racers further apart vertically'],
      ['SinkSpeed', 'Float', 'cm/s sinking into lava'],
      ['GeyserToss', 'Float', 'cm/s upward toss when a geyser knocks you out'],
      ['GeyserSpinDeg', 'Float', 'deg/s spin while tossed'],
      ['StuntAirtime', 'Float', 's in the air for a landing boost'],
      ['StuntBoost', 'Float', 's of boost after a stunt landing'],
      ['HighAboveGround', 'Float', 'cm: higher than this you fly over every hazard'],
      ['FinishedDamp', 'Float', '1/s slow-down after crossing the finish'],
      ['SpinDeg', 'Float', 'deg/s visual spin after a weapon hit'],
    ],
  },
  S_Hazard: {
    table: 'DT_Hazards',
    source: 'src/gameplay/picks.js HAZARDS, src/world/obstacles.js hit(), src/gameplay/racer.js applyHazards()',
    rowName: 'hazard id (tar, boostpad, log, bumper, geyser)',
    fields: [
      ['DisplayName', 'String', 'Card title'],
      ['CardText', 'String', 'Card line'],
      ['Effect', 'Name', 'Slow | Boost | Wall | Knock | Launch'],
      ['Shape', 'Name', 'Ellipse | Box | Circle (hit test in the hazard local frame, X = along the road)'],
      ['SizeAlong', 'Float', 'cm half size along the road (radius for Circle)'],
      ['SizeAcross', 'Float', 'cm half size across the road (radius for Circle)'],
      ['AddRacerRadius', 'Float', 'cm added to the sizes for the hit test (racer radius share)'],
      ['SpeedMult', 'Float', 'top speed multiplier (tar 0.45, boost 1.45)'],
      ['Duration', 'Float', 's the effect lasts after touching (boost)'],
      ['Strength', 'Float', 'cm/s push (bumper knock) or upward toss (geyser)'],
      ['ForceMult', 'Float', 'log: bounce = ForceMult x speed into it; bumper: push x ForceMult / sqrt(mass)'],
      ['Stun', 'Float', 's stun on hit'],
      ['Period', 'Float', 's cycle for timed hazards (0 = always on)'],
      ['WarnStart', 'Float', 'cycle phase 0..1 when the warning glow starts'],
      ['ActiveStart', 'Float', 'cycle phase 0..1 when it becomes dangerous'],
      ['ActiveEnd', 'Float', 'cycle phase 0..1 when it stops'],
      ['GliderImmune', 'Boolean', 'Pteranodon ignores it'],
      ['GhostImmune', 'Boolean', 'a respawned ghost ignores it (false for solid logs)'],
      ['Danger', 'Integer', 'card danger 0..3 (AI card choice)'],
      ['AIAvoidRadius', 'Float', 'cm, AI steers around this (0 = AI drives at it)'],
      ['Notes', 'String', 'where the number comes from / spec value'],
    ],
  },
  S_Piece: {
    table: 'DT_Pieces',
    source: 'src/world/pieces.js PIECES + START_PIECE, src/gameplay/picks.js PIECE_TEXT',
    rowName: 'piece id (start, straight, long, left, right, sLeft, sRight)',
    fields: [
      ['DisplayName', 'String', 'Card title'],
      ['Moves', 'String', 'one letter per cell: F straight, L turn left, R turn right'],
      ['CellCount', 'Integer', 'number of cells (length of Moves)'],
      ['ItemCell', 'Integer', 'which cell of the piece gets an item box row (-1 = none)'],
      ['ItemCount', 'Integer', 'boxes across that row (1, 2 or 3)'],
      ['Danger', 'Integer', 'card danger 0..3'],
      ['CardText', 'String', 'Card line'],
      ['InHand', 'Boolean', 'can be dealt in a hand (false for the start piece)'],
    ],
  },
  S_Weapon: {
    table: 'DT_Weapons',
    source: 'src/gameplay/items.js',
    rowName: 'weapon id (EggBomb, TailSwipe, RoarWave, SpeedMeteor)',
    fields: [
      ['DisplayName', 'String', 'HUD chip text'],
      ['Kind', 'Name', 'Projectile | Area | Boost'],
      ['Range', 'Float', 'cm: blast radius (egg), reach (swipe, roar)'],
      ['CloseRange', 'Float', 'cm: roar inside this = full weapon hit (spin)'],
      ['PushSpeed', 'Float', 'cm/s push on the victim (roar: at distance 0, fades to 0 at Range)'],
      ['SpeedKeep', 'Float', 'roar outer ring: victim velocity x this'],
      ['Duration', 'Float', 's: meteor boost / effect visual length'],
      ['ProjectileExtraSpeed', 'Float', 'cm/s added to the thrower forward speed'],
      ['ProjectileUpSpeed', 'Float', 'cm/s initial upward speed'],
      ['ProjectileGravity', 'Float', 'cm/s2 (UE default is 980: Gravity Scale = this / 980)'],
      ['ProjectileRadius', 'Float', 'cm'],
      ['AimRange', 'Float', 'cm: aim assist looks for a rival this far ahead'],
      ['AimCone', 'Float', 'dot product: rival must be within this cone (0.9 = about 26 degrees)'],
      ['AimMinSpeed', 'Float', 'cm/s clamp of the aimed throw'],
      ['AimMaxSpeed', 'Float', 'cm/s clamp of the aimed throw'],
      ['Lifetime', 'Float', 's before the egg explodes by itself'],
      ['HitRadius', 'Float', 'cm: egg touches a racer inside this (horizontal)'],
      ['SpawnAhead', 'Float', 'cm in front of the thrower'],
      ['SpawnUp', 'Float', 'cm above the thrower'],
      ['OddsFirst', 'Integer', 'box roll weight for a racer in 1st place'],
      ['OddsSecond', 'Integer', 'weight in 2nd'],
      ['OddsThird', 'Integer', 'weight in 3rd'],
      ['OddsFourth', 'Integer', 'weight in 4th'],
      ['ChipColor', 'LinearColor', 'HUD chip colour'],
      ['AIRule', 'String', 'when the AI fires it (ai.js aiWantsItem)'],
    ],
  },
  S_Rules: {
    table: 'DT_Rules',
    source: 'src/gameplay/rounds.js, match.js, build.js, camera.js, ai.js, items.js, world/course.js',
    rowName: 'Default (single row)',
    fields: [
      ['TargetScore', 'Integer', 'first to this wins the match'],
      ['WinPoints', 'Integer', 'round winner'],
      ['RunnerUpPoints', 'Integer', 'round runner-up'],
      ['RoundTimeLimit', 'Float', 's safety limit per race'],
      ['MaxSeats', 'Integer', 'players (humans + AI)'],
      ['ItemsOnByDefault', 'Boolean', 'weapons and item boxes on'],
      ['BuildTime', 'Float', 's to choose a card'],
      ['PlaceTime', 'Float', 's to place a hazard'],
      ['HandPieces', 'Integer', 'track pieces per hand'],
      ['HandHazards', 'Integer', 'hazards per hand'],
      ['SafeCells', 'Integer', 'no hazards or item boxes on the first cells'],
      ['StartStraightCells', 'Integer', 'start piece length'],
      ['StartRandomPieces', 'Integer', 'random pieces added at match start'],
      ['CellSize', 'Float', 'cm per grid cell'],
      ['SamplesPerCell', 'Integer', 'centre-line samples per cell'],
      ['HazardLaneOffset', 'Float', 'cm: hazard lanes are -this, 0, +this from the centre line'],
      ['CountdownTime', 'Float', 's of 3-2-1'],
      ['ScoresMinTime', 'Float', 's the scoreboard stays before it can be skipped'],
      ['ScoresAutoTime', 'Float', 's before the next round starts by itself'],
      ['OffscreenGrace', 'Float', 's fully off screen before you are out'],
      ['OffscreenGraceEarly', 'Float', 's off screen before you are out, early in the race'],
      ['OffscreenEarlyUntil', 'Float', 's after GO that the early grace applies'],
      ['OffscreenCheckAfter', 'Float', 's after GO before the off-screen rule starts'],
      ['WeaponsFrom', 'Float', 's after GO before anyone can fire a weapon'],
      ['OnScreenRadius', 'Float', 'cm: a racer is on screen while a sphere this big touches the view'],
      ['SinkTime', 'Float', 's sinking before respawn or out'],
      ['RespawnBack', 'Float', 'cm back along the centre line'],
      ['RespawnStun', 'Float', 's'],
      ['GhostTime', 'Float', 's of ghost after the respawn stun'],
      ['RespawnLanes', 'Array of Float', 'cm sideways offsets tried in order for a safe respawn'],
      ['SpawnLanes', 'Array of Float', 'cm sideways offsets of the 4 start slots'],
      ['SpawnCellFraction', 'Float', 'start slots sit this far into cell 0 (0.5 = middle)'],
      ['CamHeight', 'Float', 'cm above the leader'],
      ['CamBack', 'Float', 'cm behind the leader along the road'],
      ['CamLead', 'Float', 's: aim at leader position + velocity x this'],
      ['CamFollow', 'Float', '1/s smoothing of the aim point'],
      ['CamTurnLag', 'Float', '1/s smoothing of the camera yaw'],
      ['CamHeadingAhead', 'Integer', 'samples ahead of the leader used for the road direction'],
      ['CamFOVVertical', 'Float', 'deg, the web value (Three.js FOV is vertical)'],
      ['CamFOVHorizontal', 'Float', 'deg, the same view for a 16:9 UE camera (UE FOV is horizontal)'],
      ['BuildCamOffset', 'Vector', 'cm from the build focus point'],
      ['BuildCamLerp', 'Float', '1/s smoothing of the build camera'],
      ['SeatColors', 'Array of LinearColor', 'red, blue, yellow, green'],
      ['AISkill', 'Array of Float', 'AI top speed scale per seat'],
      ['AILanes', 'Array of Float', 'cm, each AI racing-line offset'],
      ['AIWobble', 'Float', 'cm wobble around the lane'],
      ['AICornerFast', 'Float', 'cm/s corner speed for gentle bends'],
      ['AICornerSlow', 'Float', 'cm/s corner speed for sharp corners'],
      ['AIEdgeKeep', 'Float', 'cm the AI target stays inside the edge'],
      ['AICatchUpMax', 'Float', 'max extra top speed when far behind (0.15 = +15%)'],
      ['AICatchUpFullGap', 'Float', 'cm behind the leader for the full catch-up'],
      ['AIShoveDelay', 'Float', 's after GO before AI may shove'],
      ['AIStuckTime', 'Float', 's slow before backing out'],
      ['AIReverseTime', 'Float', 's backing out'],
      ['AIItemHoardTime', 'Float', 's: AI fires any weapon held this long'],
      ['ItemBoxRespawn', 'Float', 's before a used box comes back'],
      ['ItemBoxPickupRadius', 'Float', 'cm'],
      ['ItemBoxHeight', 'Float', 'cm above the path'],
      ['ItemBoxSpacing2', 'Float', 'cm: 2 boxes at -this and +this'],
      ['ItemBoxSpacing3', 'Float', 'cm: 3 boxes at -this, 0, +this'],
      ['LavaDepth', 'Float', 'cm: lava surface below the path top'],
    ],
  },
};

// ---------------------------------------------------------------- rows
const T = tuning;

const species = SPECIES_ORDER.map((id, i) => {
  const s = SPECIES[id];
  return [id, {
    DisplayName: s.name,
    SpeedMult: s.speed,
    Mass: s.mass,
    ShoveReachMult: s.shoveReach || 1,
    ShoveStunMult: s.shoveStun || 1,
    CanGlide: !!s.glide,
    Ability: s.twist,
    ModelFile: `dino_${s.model}.glb`,
    LobbyOrder: i,
  }];
});

const handling = [['Default', {
  TurnRateDeg: T.turnRate * DEG,
  FullSteerSpeed: 6 * CM, // racer.js integrateRacer: lowSpeed = min(1, |vf| / 6)
  Accel: T.accel * CM,
  Brake: T.brake * CM,
  MaxSpeed: T.maxSpeed * CM,
  ReverseMax: T.reverseMax * CM,
  ReverseAccelMult: 0.4, // racer.js: vf - T.accel * 0.4 * dt
  DragOn: T.dragOn,
  DragOff: T.dragOff,
  Grip: T.grip,
  DriftGrip: T.driftGrip,
  DriftTurnMult: T.driftTurn,
  DriftMinSpeed: T.driftMinSpeed * CM,
  DriftTier1: T.driftTier1,
  DriftTier2: T.driftTier2,
  DriftBoost1: 0.5, // racer.js: giveBoost(racer, charge >= tier2 ? 1.0 : 0.5)
  DriftBoost2: 1.0,
  BoostFactor: T.boostFactor,
  BoostHoldFraction: 0.95, // racer.js: vf = max(vf, top * 0.95)
  PadBoostTime: T.padBoostTime,
  TarFactor: T.tarFactor,
  AirControl: 0.6, // racer.js: if (!racer.grounded) turn *= 0.6
  Gravity: T.gravity * CM,
  EdgeMargin: T.edgeMargin * CM,
  OnTrackHalfWidth: ON_TRACK * CM,
  CollisionRadius: T.radius * CM,
  Restitution: T.bounce,
  HazardRadius: RACER_RADIUS * CM,
  WeaponStun: T.stunTime,
  WeaponInvuln: T.invulnTime,
  WeaponVelocityKeep: 0.5, // racer.js hitRacer: vel.multiplyScalar(0.5)
  WeaponHop: 5 * CM, // racer.js hitRacer: vy = 5
  ShoveRange: T.shoveRange * CM,
  ShoveForce: T.shoveForce * CM,
  ShoveStun: T.shoveStun,
  ShoveCooldown: T.shoveCooldown,
  ShoveMaxHeightDiff: 2 * CM,
  SinkSpeed: 2.6 * CM, // racer.js: position.y -= 2.6 * dt
  GeyserToss: 12 * CM, // racer.js fall(): vy = 12
  GeyserSpinDeg: 14 * DEG,
  StuntAirtime: 0.45,
  StuntBoost: 0.4,
  HighAboveGround: 2 * CM, // racer.js applyHazards: high = y - ground > 2
  FinishedDamp: 1.5,
  SpinDeg: 12 * DEG, // racer.js: root.rotation.y += 12 * dt
}]];

const R = RACER_RADIUS * CM; // 120 cm (obstacles.js)
const hazardRows = {
  tar: { Effect: 'Slow', Shape: 'Ellipse', SizeAlong: 420, SizeAcross: 340, AddRacerRadius: 0, SpeedMult: T.tarFactor, Duration: 0, Strength: 0, ForceMult: 0, Stun: 0, Period: 0, WarnStart: 0, ActiveStart: 0, ActiveEnd: 1, GliderImmune: true, GhostImmune: true, AIAvoidRadius: 360, Notes: 'obstacles.js tar(): ellipse 3.4 x 4.2 m around the racer centre. Spec: 4.6 m radius.' },
  boostpad: { Effect: 'Boost', Shape: 'Box', SizeAlong: 350, SizeAcross: 250, AddRacerRadius: 0, SpeedMult: T.boostFactor, Duration: T.padBoostTime, Strength: 0, ForceMult: 0, Stun: 0, Period: 0, WarnStart: 0, ActiveStart: 0, ActiveEnd: 1, GliderImmune: false, GhostImmune: true, AIAvoidRadius: 0, Notes: 'obstacles.js boostpad(): 5 x 7 m pad. Spec: 3.8 m.' },
  log: { Effect: 'Wall', Shape: 'Box', SizeAlong: 300, SizeAcross: 190, AddRacerRadius: R, SpeedMult: 1, Duration: 0, Strength: 0, ForceMult: 1.6, Stun: 0, Period: 0, WarnStart: 0, ActiveStart: 0, ActiveEnd: 1, GliderImmune: false, GhostImmune: false, AIAvoidRadius: 420, Notes: 'Web stand-in is the bone pile (obstacles.js bones(): half 1.9 x 3.0 m + racer radius). Push out + bounce 1.6 x speed into it. Spec: 3 m.' },
  bumper: { Effect: 'Knock', Shape: 'Circle', SizeAlong: 220, SizeAcross: 220, AddRacerRadius: R, SpeedMult: 1, Duration: 0, Strength: 1400, ForceMult: 1.6, Stun: 0.5, Period: 0, WarnStart: 0, ActiveStart: 0, ActiveEnd: 1, GliderImmune: false, GhostImmune: true, AIAvoidRadius: 340, Notes: 'Spec bumper: solid 2.2 m post that launches. Web stand-in is the stomper (period 2.4 s, dangerous at phase 0.589 to 0.84, strength 14 m/s); set Period 2.4, ActiveStart 0.589, ActiveEnd 0.84 to copy it.' },
  geyser: { Effect: 'Launch', Shape: 'Circle', SizeAlong: 180, SizeAcross: 180, AddRacerRadius: R * 0.5, SpeedMult: 1, Duration: 0, Strength: 12 * CM, ForceMult: 0, Stun: 0, Period: 3, WarnStart: 0.45, ActiveStart: 0.75, ActiveEnd: 1, GliderImmune: true, GhostImmune: true, AIAvoidRadius: 360, Notes: 'obstacles.js geyser(): erupts the last 25% of a 3 s cycle (0.75 s), glow warns from 45%. Each geyser gets a random phase offset 0..3 s. Spec: 4 m, 0.8 s every 3 s.' },
};
const hazards = HAZARD_IDS.map((id) => {
  const h = HAZARDS[id];
  const r = hazardRows[id];
  const { Notes, ...rest } = r;
  return [id, { DisplayName: h.name, CardText: h.text, ...rest, Danger: h.danger, Notes }];
});

const pieces = [START_PIECE, ...PIECES].map((p) => {
  const card = p === START_PIECE ? { text: 'Start: 8 straight cells', danger: 0 } : cardForPiece(p.id);
  const row = (p.items || [])[0];
  return [p.id, {
    DisplayName: p.name,
    Moves: p.moves.join(''),
    CellCount: p.moves.length,
    ItemCell: row ? row.cell : -1,
    ItemCount: row ? row.count : 0,
    Danger: card.danger,
    CardText: card.text,
    InHand: p !== START_PIECE,
  }];
});

// items.js private constants (copied: keep in sync): ODDS, RESPAWN 3, EGG_LIFE 3, EGG_BLAST 4, SWIPE_RANGE 4.2,
// ROAR_RANGE 14, METEOR_TIME 2.2, egg throw vy 7, +22 m/s, clamp 10..45, gravity 22, aim range 45, cone 0.9.
const ODDS = [[5, 4, 1, 0], [4, 3, 2, 1], [2, 2, 3, 3], [1, 1, 3, 5]];
const odds = (k) => ({ OddsFirst: ODDS[0][k], OddsSecond: ODDS[1][k], OddsThird: ODDS[2][k], OddsFourth: ODDS[3][k] });
const noProjectile = { ProjectileExtraSpeed: 0, ProjectileUpSpeed: 0, ProjectileGravity: 0, ProjectileRadius: 0, AimRange: 0, AimCone: 0, AimMinSpeed: 0, AimMaxSpeed: 0, Lifetime: 0, HitRadius: 0, SpawnAhead: 0, SpawnUp: 0 };
const weapons = [
  ['EggBomb', { DisplayName: 'Egg Bomb', Kind: 'Projectile', Range: 4 * CM, CloseRange: 0, PushSpeed: 6 * CM, SpeedKeep: 1, Duration: 0.4,
    ProjectileExtraSpeed: 22 * CM, ProjectileUpSpeed: 7 * CM, ProjectileGravity: 22 * CM, ProjectileRadius: 0.4 * CM, AimRange: 45 * CM, AimCone: 0.9, AimMinSpeed: 10 * CM, AimMaxSpeed: 45 * CM, Lifetime: 3, HitRadius: 2 * CM, SpawnAhead: 2.5 * CM, SpawnUp: 1.5 * CM,
    ...odds(0), ChipColor: color('#f4ecd8'), AIRule: 'a rival 5 to 40 m ahead inside a narrow cone (ahead/dist > 0.93)' }],
  ['TailSwipe', { DisplayName: 'Tail Swipe', Kind: 'Area', Range: 4.2 * CM, CloseRange: 0, PushSpeed: 10 * CM, SpeedKeep: 1, Duration: 0.35, ...noProjectile,
    ...odds(1), ChipColor: color('#7ddc6a'), AIRule: 'a rival closer than 3.8 m' }],
  ['RoarWave', { DisplayName: 'Roar Wave', Kind: 'Area', Range: 14 * CM, CloseRange: 6 * CM, PushSpeed: 18 * CM, SpeedKeep: 0.6, Duration: 0.5, ...noProjectile,
    ...odds(2), ChipColor: color('#6ac7ff'), AIRule: 'a rival closer than 7 m, or 2+ rivals within 14 m' }],
  ['SpeedMeteor', { DisplayName: 'Speed Meteor', Kind: 'Boost', Range: 0, CloseRange: 0, PushSpeed: 10 * CM, SpeedKeep: 1, Duration: 1.5, ...noProjectile,
    ...odds(3), ChipColor: color('#ff8a2a'), AIRule: 'held for 0.8 s and on the path' }],
];

// Three.js FOV is vertical. UE CameraComponent FOV is horizontal: h = 2 atan(tan(v/2) x 16/9).
const vfov = leaderCameraTuning.fov;
const hfov = 2 * Math.atan(Math.tan((vfov * Math.PI) / 360) * (16 / 9)) * DEG;
const LANE = 0.8 * (ON_TRACK - 2.2); // build.js LANES x (course.width/2 - 2.2) in obstacles.js createObstacle

const rules = [['Default', {
  TargetScore: TARGET_SCORE,
  WinPoints: WIN_POINTS,
  RunnerUpPoints: RUNNER_UP_POINTS,
  RoundTimeLimit: ROUND_TIME_LIMIT,
  MaxSeats: 4, // match.js SEATS
  ItemsOnByDefault: true, // match.js settings.itemsOn
  BuildTime: BUILD_TIME,
  PlaceTime: PLACE_TIME,
  HandPieces: 2, // course.js drawHand
  HandHazards: 1,
  SafeCells: 2, // build.js SAFE_CELLS, course.js NO_ITEM_CELLS
  StartStraightCells: START_PIECE.moves.length,
  StartRandomPieces: 2, // course.js createCourse startPieces
  CellSize: CELL * CM,
  SamplesPerCell: 8, // course.js PER_CELL
  HazardLaneOffset: LANE * CM,
  CountdownTime: 3, // match.js startCountdown: timer = 3.999
  ScoresMinTime: 2.5, // match.js SCORES_MIN
  ScoresAutoTime: 7, // match.js SCORES_AUTO
  OffscreenGrace: 0.6, // match.js OFFSCREEN_GRACE (after OffscreenEarlyUntil)
  OffscreenGraceEarly: 1.5, // match.js: raceTime < 15 ? 1.5 : OFFSCREEN_GRACE
  OffscreenEarlyUntil: 15, // match.js: raceTime < 15
  OffscreenCheckAfter: 4, // match.js updateRace: raceTime <= 4 skips the check
  WeaponsFrom: 6, // match.js: weapons fire only when raceTime > 6
  OnScreenRadius: 1.6 * CM, // match.js sphere radius 1.6, centre 1 m up
  SinkTime: T.sinkTime,
  RespawnBack: T.respawnBack * CM,
  RespawnStun: T.respawnStun,
  GhostTime: T.ghostTime,
  RespawnLanes: floatArray([0, 3, -3, 5, -5].map((v) => v * CM)), // racer.js respawnPoint (+ = right)
  SpawnLanes: floatArray([-3.6, -1.2, 1.2, 3.6].map((v) => v * CM)), // course.js rebuild spawns
  SpawnCellFraction: 0.5,
  CamHeight: leaderCameraTuning.height * CM,
  CamBack: leaderCameraTuning.back * CM,
  CamLead: leaderCameraTuning.lead,
  CamFollow: leaderCameraTuning.follow,
  CamTurnLag: leaderCameraTuning.turnLag,
  CamHeadingAhead: 6, // match.js leaderFocus: heading(lead.trackIndex + 6)
  CamFOVVertical: vfov,
  CamFOVHorizontal: hfov,
  BuildCamOffset: vector(-34 * CM, 18 * CM, 58 * CM), // match.js updateBuild: (t.x + 18, 58, t.z + 34) in web axes
  BuildCamLerp: 3,
  SeatColors: `(${SLOT_COLORS.map(color).join(',')})`,
  AISkill: floatArray([0.93, 0.9, 0.88, 0.91]), // match.js AI_SKILL
  AILanes: floatArray([-2, 2, -1, 1].map((v) => v * CM)), // match.js createRacers brain lane
  AIWobble: 1 * CM,
  AICornerFast: AI_CORNER.fast * CM,
  AICornerSlow: AI_CORNER.slow * CM,
  AIEdgeKeep: 2 * CM,
  AICatchUpMax: 0.15,
  AICatchUpFullGap: 20 * CM,
  AIShoveDelay: 6, // ai.js: no AI shove while raceTime < 6
  AIStuckTime: 1.2,
  AIReverseTime: 0.7,
  AIItemHoardTime: 8,
  ItemBoxRespawn: 3,
  ItemBoxPickupRadius: 2.4 * CM,
  ItemBoxHeight: 1.2 * CM,
  ItemBoxSpacing2: 2.2 * CM,
  ItemBoxSpacing3: 3.2 * CM,
  LavaDepth: 0.9 * CM,
}]];

// ---------------------------------------------------------------- write
const TABLES = { S_Species: species, S_Handling: handling, S_Hazard: hazards, S_Piece: pieces, S_Weapon: weapons, S_Rules: rules };

for (const [struct, rows] of Object.entries(TABLES)) {
  const def = STRUCTS[struct];
  const names = def.fields.map((f) => f[0]);
  const lines = [['Name', ...names].map(csvCell).join(',')];
  for (const [rowName, row] of rows) {
    const missing = names.filter((n) => !(n in row));
    const extra = Object.keys(row).filter((k) => !names.includes(k));
    if (missing.length || extra.length) throw new Error(`${def.table} row ${rowName}: missing ${missing} extra ${extra}`);
    lines.push([rowName, ...names.map((n) => row[n])].map(csvCell).join(','));
  }
  writeFileSync(resolve(out, `${def.table}.csv`), lines.join('\r\n') + '\r\n');
}

writeFileSync(resolve(out, 'structs.json'), JSON.stringify(STRUCTS, null, 2) + '\n');

// STRUCTS.md: the click list for creating the structs in the editor.
let md = `# Structs for the Data Tables

Generated by \`node unreal-kit/tools/make-data.mjs\` from the web game's code. Do not edit by hand: change the
code (or the copied constants in make-data.mjs) and run it again.

Create each struct **once**: Content Browser > \`/Game/DinoRacer/Data\` > right click > Blueprint > **Structure**,
name it exactly as below, then add the variables **in this order with these exact names and types** (the name
must match the CSV header; order only matters for readability). "Array of X": pick the type, then click the
small icon next to the type and choose Array. Save. Then run \`scripts/import_data_tables.py\`.

Units: centimetres, seconds, degrees (see README section "Units"). Every Float is a UE "Float" (double).
`;
for (const [name, def] of Object.entries(STRUCTS)) {
  md += `\n## ${name} (for ${def.table}.csv)\n\nRow name: ${def.rowName}. Source: \`${def.source}\`.\n\n| # | Field | Type | Meaning |\n|---|---|---|---|\n`;
  def.fields.forEach(([f, t, m], i) => {
    md += `| ${i + 1} | \`${f}\` | ${t} | ${m} |\n`;
  });
}
writeFileSync(resolve(out, 'STRUCTS.md'), md);

console.log('Wrote', Object.values(STRUCTS).map((s) => `${s.table}.csv`).join(', '), '+ structs.json + STRUCTS.md');
// Sanity: re-read one file so a broken write fails loudly.
readFileSync(resolve(out, 'DT_Rules.csv'), 'utf8');
