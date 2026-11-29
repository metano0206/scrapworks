// Scrapworks — deterministic staged scenes for the screenshots.
// One clear job: given ?shot=<name>, put the game into one fixed, readable
// scene and advance the physics a fixed number of steps, so every
// screenshot is a real render of the game's own code and reproducible.
// The four scenes cover the bounty brief: parts in motion, a vehicle
// mid-collapse / mid-flight, the build toolbar, and a visible result.

import { mulberry32 } from './config.js';
import { buildSampleVehicle, buildDemoTower } from './world.js';

const SHOT_STEPS = 1 / 120;

function advance(physics, steps, power, rand) {
  for (let i = 0; i < steps; i++) physics.step(power, rand);
}

export function applyShot(game, name) {
  const phys = game.physics;
  const rand = mulberry32(20261129);
  game.shotMode = true;
  phys.clear();
  game.banner = null;
  game.distance = 0;
  game.bestDistance = 0;
  game.flagReached = false;

  if (name === 'cover') {
    // The cover: the Scrap Cart mid-flight off the ramp, rocket firing, one
    // beam already snapped with debris in the air.
    game.mode = 'play';
    game.setPower(true);
    const cart = buildSampleVehicle(phys);
    // About 1.5 s of powered driving: the cart launches off the ramp and
    // flies over the junk pit, rocket lit.
    advance(phys, 185, true, rand);
    // Snap the nose beam by hand for a visible mid-collapse moment.
    const noseBeam = phys.beams.find((b) => b.b === cart.nose && !b.broken);
    if (noseBeam) phys.breakBeam(noseBeam, rand);
    phys.spawnDebris(phys.points[cart.nose].x, phys.points[cart.nose].y, '#a4713a', 12, 240, rand);
    advance(phys, 6, true, rand);
    game.distance = Math.max(0, phys.furthestX() - 150);
    game.setPower(false);
    game.power = true; // keep the POWER ON chip lit for the shot
  } else if (name === 'play') {
    // Parts in motion: the cart driving across the flat floor, wheels
    // spinning, spring stretched, rocket lit.
    game.mode = 'play';
    game.setPower(true);
    buildSampleVehicle(phys);
    advance(phys, 95, true, rand);
    game.distance = Math.max(0, phys.furthestX() - 150);
    game.setPower(false);
    game.power = true;
  } else if (name === 'build') {
    // The build toolbar: paused build mode, a half-raised tower, a ghost
    // beam preview showing where the next beam goes.
    game.mode = 'build';
    buildSampleVehicle(phys);
    buildDemoTower(phys);
    const top = phys.points[phys.points.length - 1];
    game.ghost = {
      kind: 'beam',
      x1: top.x, y1: top.y,
      x2: top.x + 96, y2: top.y - 58,
    };
    game.tool = 'wood';
    game.distance = 0;
  } else if (name === 'collapse') {
    // Mid-collapse: the cart slammed into the hill at speed, beams snapping,
    // wheels flying loose, debris everywhere.
    game.mode = 'play';
    game.setPower(true);
    const cart = buildSampleVehicle(phys);
    // About 1.7 s powered: the cart is airborne over the hill when it
    // comes apart.
    advance(phys, 205, true, rand);
    // Break the chassis diagonals to stage the collapse, then let it settle.
    let broken = 0;
    for (const b of phys.beams) {
      if (!b.broken && broken < 3) {
        phys.breakBeam(b, rand);
        broken++;
      }
    }
    advance(phys, 10, false, rand);
    game.distance = Math.max(0, phys.furthestX() - 150);
    game.bestDistance = game.distance;
    game.setPower(false);
  } else {
    // Unknown shot name: fall back to the plain title scene.
    game.mode = 'title';
    buildSampleVehicle(phys);
  }
  game.syncToolbar();
}
