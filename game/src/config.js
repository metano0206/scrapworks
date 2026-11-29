// Scrapworks — tuning constants and part definitions.
// One clear job: every number the physics, world and renderer share lives here.

// Canvas and world size. The game is drawn at 1280x720 and scaled by CSS.
export const VIEW = { width: 1280, height: 720 };

// Verlet physics tuning.
export const PHYSICS = {
  gravity: 1500, // px per second squared, downward
  timestep: 1 / 120, // fixed step; the loop runs two substeps per 60fps frame
  constraintIterations: 10,
  airDrag: 0.999,
  groundFriction: 0.86, // velocity kept per step while a point slides on ground
  bounce: 0.25, // how much vertical speed a point keeps after hitting the ground
  beamBreakStretch: 0.42, // a beam snaps when stretched 42% past its rest length
  beamBreakSquash: 0.55, // ... or squashed 55% shorter than its rest length
  springStiffness: 0.12, // soft constraint: fraction of the error fixed per pass
  rocketThrust: 2600, // acceleration applied along the rocket's aim, px/s^2
  propellerLift: 2100, // acceleration applied along the propeller's aim
  wheelDrive: 900, // horizontal acceleration a powered wheel adds on the ground
  wheelMaxSpeed: 420, // powered wheels stop pushing past this ground speed
  maxPoints: 220,
  maxBeams: 320,
};

// The parts a player can build with. Colour is the part's identity: the
// judge and the player read what a part does from its colour at a glance.
export const PARTS = {
  wood: {
    label: 'Wood beam',
    color: '#a4713a',
    dark: '#6e4a22',
    light: '#d9a55f',
    key: '1',
    hint: 'Drag between two points to build a beam',
  },
  wheel: {
    label: 'Wheel',
    color: '#8d99ae',
    dark: '#4a5568',
    light: '#c3cede',
    key: '2',
    hint: 'Click a point to bolt on a wheel',
  },
  rocket: {
    label: 'Rocket',
    color: '#d64541',
    dark: '#7f1d1d',
    light: '#ff8a7a',
    key: '3',
    hint: 'Click a point, drag to aim the rocket',
  },
  spring: {
    label: 'Spring',
    color: '#f2c14e',
    dark: '#a67c00',
    light: '#ffe08a',
    key: '4',
    hint: 'Drag between two points for a bouncy spring',
  },
  propeller: {
    label: 'Propeller',
    color: '#4aa3df',
    dark: '#1d4e89',
    light: '#9ed1f5',
    key: '5',
    hint: 'Click a point to bolt on a propeller',
  },
  pin: {
    label: 'Pin',
    color: '#9b59b6',
    dark: '#5b2c6f',
    light: '#d2a5e0',
    key: '6',
    hint: 'Click a point to pin it to the world',
  },
  erase: {
    label: 'Erase',
    color: '#e5e7eb',
    dark: '#6b7280',
    light: '#ffffff',
    key: '7',
    hint: 'Click a part to remove it',
  },
};

// The challenge: drive or fly any part of your vehicle past the flag.
export const COURSE = {
  startX: 150, // where the sample vehicle starts
  flagX: 1180, // the flag pole
  groundY: 620, // the workshop floor
};

// Deterministic random numbers, so the ?shot= scenes render the same every
// time. The live game reseeds from the clock; the shot scenes reseed fixed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
