// OWNER: B (world and graphics). Added in the finishing pass (Fri 18, Claude for Moaz): four environments.
// One course, four looks. A theme changes the floor shader's colours (lava, jungle river, canyon quicksand,
// tar swamp), the path tint, the rock walls, the light rig, the fog, the props around the course (props.js), the
// ambient particles and the word that pops when a dino falls in. Gameplay rules stay the same in every theme.
//
//   import { THEMES, THEME_ORDER } from './themes.js';
//   course.setTheme('jungle'); lighting.setTheme('jungle');
//
// Colours for the floor shader (lava.js) are linear RGB triples; values above 1.0 bloom.
// Hazards keep their own orange glow and players keep red / blue / yellow / green, so no theme uses those as accents.

export const THEMES = {
  volcano: {
    id: 'volcano',
    skyTop: 0x0e0606, skyHorizon: 0x4a1a10,
    name: 'Volcano',
    blurb: 'Basalt road over a lake of lava',
    floor: { crust: [0.05, 0.032, 0.03], cool: [0.62, 0.07, 0.01], hot: [1.0, 0.62, 0.16], glow: 0.85, buildGlow: 0.3, flow: 0.04, seam: 1, scale: 9 },
    sky: 0x1a0c0a,
    fog: [140, 420],
    hemi: { sky: 0xb9a6ff, ground: 0xff5a1a, intensity: 1.05 },
    sun: { color: 0xffe2b8, intensity: 3.1 },
    rim: { color: 0x9fc4ff, intensity: 0.9 },
    path: 0xfff0e0,
    wall: { color: 0x2a1e1a, glow: 0xff6a1a, glowPower: 2.2 },
    rail: { color: 0x2b201c, stripe: [2.6, 0.95, 0.22], band: 0x1a120f, post: [3.0, 1.2, 0.3] }, // basalt kerb, lava seam
    ambient: { color: [2.6, 1.0, 0.2], rate: 26, rise: 1.6, size: 0.35, glow: true },
    splash: { color: [3.2, 1.2, 0.25], smoke: [0.12, 0.08, 0.08], ring: 0xff7a20 },
    fallWord: 'SIZZLE!',
    floorWord: 'lava',
    props: 'volcano',
    music: { root: 45, scale: [0, 3, 5, 7, 10], bpm: 132 }, // A minor pentatonic, driving
  },
  jungle: {
    id: 'jungle',
    skyTop: 0x5aa8d8, skyHorizon: 0xc4eadc,
    name: 'Jungle',
    blurb: 'Mossy stones over a fast river',
    floor: { crust: [0.015, 0.1, 0.12], cool: [0.03, 0.22, 0.24], hot: [0.42, 0.85, 0.8], glow: 0.5, buildGlow: 0.4, flow: 0.3, seam: 0.15, scale: 4.5 },
    sky: 0x8fc7b4,
    fog: [150, 470],
    hemi: { sky: 0xe4f6ff, ground: 0x2f5a2c, intensity: 1.25 },
    sun: { color: 0xfff0cc, intensity: 3.0 },
    rim: { color: 0xfff3c0, intensity: 0.45 },
    path: 0xc8d6b0,
    wall: { color: 0x2c3a24, glow: 0x1a8070, glowPower: 0.7 },
    rail: { color: 0x6b4a2c, stripe: [0.95, 0.85, 0.55], band: 0x3c6a2a, post: [0.5, 1.6, 0.9] }, // timber logs, moss band
    ambient: { color: [1.6, 1.9, 1.2], rate: 8, rise: 0.5, size: 0.28, glow: true },
    splash: { color: [1.6, 2.4, 2.4], smoke: [0.75, 0.9, 0.9], ring: 0xbff6ff },
    fallWord: 'SPLASH!',
    floorWord: 'river',
    props: 'jungle',
    music: { root: 50, scale: [0, 2, 4, 7, 9], bpm: 120 }, // D major pentatonic, bouncy
  },
  canyon: {
    id: 'canyon',
    skyTop: 0x6f98cc, skyHorizon: 0xffc690,
    name: 'Canyon',
    blurb: 'Red sandstone over sinking quicksand',
    floor: { crust: [0.6, 0.36, 0.2], cool: [0.22, 0.12, 0.06], hot: [0.16, 0.08, 0.04], glow: 1, buildGlow: 0.85, flow: 0.015, seam: 0, scale: 11 },
    sky: 0xe9a874,
    fog: [150, 460],
    hemi: { sky: 0xffdcb0, ground: 0xa0583a, intensity: 1.1 },
    sun: { color: 0xffc890, intensity: 3.3 },
    rim: { color: 0x9fb8ff, intensity: 0.6 },
    path: 0xf0b08a,
    wall: { color: 0x7a3e24, glow: 0x000000, glowPower: 0 },
    rail: { color: 0xc27a4c, stripe: [0.95, 0.93, 0.88], band: 0xa83a26, post: [1.6, 1.25, 0.8] }, // sandstone, red and white kerb
    ambient: { color: [0.9, 0.7, 0.5], rate: 10, rise: 0.25, size: 0.6, glow: false },
    splash: { color: [0.9, 0.62, 0.36], smoke: [0.62, 0.45, 0.3], ring: 0xffd9a0 },
    fallWord: 'GULP!',
    floorWord: 'quicksand',
    props: 'canyon',
    music: { root: 52, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 126 }, // E phrygian dominant: desert twang
  },
  swamp: {
    id: 'swamp',
    skyTop: 0x0f140f, skyHorizon: 0x3e4c34,
    name: 'Tar Swamp',
    blurb: 'Rotten boardwalk over bubbling tar',
    floor: { crust: [0.05, 0.04, 0.065], cool: [0.05, 0.1, 0.05], hot: [0.3, 0.55, 0.22], glow: 0.3, buildGlow: 0.3, flow: 0.025, seam: 0.3, scale: 10 },
    sky: 0x1b2418,
    fog: [100, 380],
    hemi: { sky: 0xa8b8d8, ground: 0x3a5a20, intensity: 0.95 },
    sun: { color: 0xd8e8c0, intensity: 2.4 },
    rim: { color: 0xc0a0ff, intensity: 0.8 },
    path: 0xb89878,
    wall: { color: 0x1e1a14, glow: 0x4ab82a, glowPower: 0.5 },
    rail: { color: 0x3a2e22, stripe: [0.7, 2.0, 0.35], band: 0x16120d, post: [0.8, 2.2, 0.4] }, // rotten planks, swamp-light seam
    ambient: { color: [0.7, 1.8, 0.35], rate: 14, rise: 0.7, size: 0.32, glow: true },
    splash: { color: [0.9, 2.2, 0.3], smoke: [0.05, 0.05, 0.06], ring: 0x9aff6a },
    fallWord: 'GLOOP!',
    floorWord: 'tar',
    props: 'swamp',
    music: { root: 43, scale: [0, 3, 5, 6, 7, 10], bpm: 112 }, // G blues, swampy
  },
};

/** Order of the worlds in the lobby picker (a match stays in one world; 'random' picks one at the start). */
export const THEME_ORDER = ['volcano', 'jungle', 'canyon', 'swamp'];

export function getTheme(id) {
  return THEMES[id] || THEMES.volcano;
}
