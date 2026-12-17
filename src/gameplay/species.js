// OWNER: C (gameplay). The dino species: speed, mass and one twist each (Moaz's prototype spec).
//
//   speed   top speed multiplier
//   mass    decides who moves in a bump and how hard a shove lands (force x my mass / their mass)
//   twist   Raptor: fastest, easiest to shove. Triceratops: shoves hardest, hardest to move.
//           Pteranodon: glides over tar pits and geysers. T-Rex: longer shove reach.
//           Stegosaurus: spiked shove stuns twice as long.
// `model` is the dino type passed to createDino (src/dinos/, Youssef). A species without a model yet
// gets a placeholder box in its colour (see makeDino in match.js).
export const SPECIES = {
  raptor: { name: 'Raptor', model: 'raptor', speed: 1.12, mass: 0.8, twist: 'Fastest, easiest to shove' },
  triceratops: { name: 'Triceratops', model: 'triceratops', speed: 0.92, mass: 1.5, twist: 'Shoves hardest, hardest to move' },
  pteranodon: { name: 'Pteranodon', model: 'pteranodon', speed: 1.0, mass: 0.9, glide: true, twist: 'Glides over tar and geysers' },
  trex: { name: 'T-Rex', model: 'trex', speed: 1.0, mass: 1.2, shoveReach: 95 / 70, twist: 'Shove reaches further' },
  stegosaurus: { name: 'Stegosaurus', model: 'stegosaurus', speed: 0.97, mass: 1.35, shoveStun: 2, twist: 'Spiked shove stuns longer' },
};

export const SPECIES_ORDER = ['raptor', 'triceratops', 'pteranodon', 'trex', 'stegosaurus'];

/** Fixed player colours (spec): red, blue, yellow, green, used on the dino ring, name tag, cards, scoreboard. */
export const SLOT_COLORS = ['#e8413c', '#3c8ee8', '#f2c230', '#3cc46a'];
