// Scrapworks — the course and the sample vehicle.
// One clear job: the ground profile the physics collides with, the flag and
// the challenge state, and the ready-made "Scrap Cart" the player starts with.

import { COURSE } from './config.js';

// Ground profile, left to right:
//  0–520   workshop floor (flat)
//  520–700 launch ramp rising to the plateau
//  700–860 plateau
//  860–960 the junk pit (a gap: no ground, a fall costs the run)
//  960–1120 a hill that rises and falls again
//  1120–1280 home straight with the flag at 1180
export function groundHeightAt(x) {
  if (x < 0 || x > 1280) return COURSE.groundY;
  if (x < 520) return COURSE.groundY;
  if (x < 700) return COURSE.groundY - ((x - 520) / 180) * 100;
  if (x < 860) return COURSE.groundY - 100;
  if (x < 960) return Infinity; // the pit: nothing to land on
  if (x < 1040) return COURSE.groundY - 100 - ((x - 960) / 80) * 50;
  if (x < 1120) return COURSE.groundY - 150 + ((x - 1040) / 80) * 50;
  return COURSE.groundY - 100;
}

// The same profile as a list of line segments, for the renderer to draw.
export function groundSegments() {
  return [
    [0, 620, 520, 620],
    [520, 620, 700, 520],
    [700, 520, 860, 520],
    [960, 520, 1040, 470],
    [1040, 470, 1120, 520],
    [1120, 520, 1280, 520],
  ];
}

// Distance markers painted on the floor every 100 px from the start line.
export function distanceMarkers() {
  const marks = [];
  for (let x = 250; x <= 1150; x += 100) {
    marks.push({ x, label: `${x - 150}m` });
  }
  return marks;
}

// Build the sample vehicle: the "Scrap Cart". A wooden chassis on two
// wheels, a spring over the rear axle and a rocket at the back. It is the
// player's first machine: drive it with Space, or hit DEMO to watch the
// rocket fire it off the ramp.
export function buildSampleVehicle(physics) {
  const sx = COURSE.startX;
  const gy = 620;
  // Chassis points: rear-low, front-low, rear-high, front-high, nose.
  const rl = physics.addPoint(sx, gy - 24);
  const fl = physics.addPoint(sx + 86, gy - 24);
  const rh = physics.addPoint(sx + 8, gy - 66);
  const fh = physics.addPoint(sx + 78, gy - 66);
  const nose = physics.addPoint(sx + 112, gy - 44);
  // Chassis beams.
  physics.addBeam(rl, fl);
  physics.addBeam(rh, fh);
  physics.addBeam(rl, rh);
  physics.addBeam(fl, fh);
  physics.addBeam(rl, fh);
  physics.addBeam(fl, rh);
  physics.addBeam(fh, nose);
  physics.addBeam(fl, nose);
  // Wheels under the chassis.
  physics.addWheel(rl, 22);
  physics.addWheel(fl, 22);
  // A spring from the rear top down to the rear axle: suspension that visibly
  // stretches when the cart lands.
  physics.addSpring(rh, rl);
  // A rocket on the rear top, aimed up and forward so it pushes the cart
  // ahead and gives it lift off the ramp.
  physics.addRocket(rh, -Math.PI * 0.25);
  // A propeller on the nose, aimed up: lift for the flight after the ramp.
  physics.addPropeller(nose, -Math.PI / 2);
  return { rearLow: rl, frontLow: fl, rearHigh: rh, frontHigh: fh, nose };
}

// A rickety tower for the build-mode screenshot: a stack of beams a player
// might raise, with a wheel and a rocket bolted on. It stands on the
// plateau, clear of the pit.
export function buildDemoTower(physics) {
  const bx = 800;
  const gy = groundHeightAt(bx);
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const y = gy - 26 - r * 52;
    const a = physics.addPoint(bx - 34, y);
    const b = physics.addPoint(bx + 34, y);
    rows.push([a, b]);
    if (r > 0) {
      physics.addBeam(rows[r - 1][0], a);
      physics.addBeam(rows[r - 1][1], b);
      physics.addBeam(rows[r - 1][0], b);
      physics.addBeam(rows[r - 1][1], a);
    }
    physics.addBeam(a, b);
  }
  physics.addWheel(rows[0][0], 20);
  physics.addRocket(rows[3][1], -Math.PI / 3);
  physics.addSpring(rows[1][0], rows[2][1]);
  return rows;
}
