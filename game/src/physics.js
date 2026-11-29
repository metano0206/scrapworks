// Scrapworks — the physics engine.
// One clear job: verlet points, beams that can snap, springs, wheels,
// rockets and propellers, and collision with the course ground.
// Nothing here knows about the screen, the toolbar or the game state.

import { PHYSICS } from './config.js';

export class Physics {
  constructor(groundHeightAt) {
    this.groundHeightAt = groundHeightAt; // (x) => ground y, or Infinity (a gap)
    this.points = []; // {x, y, px, py, pinned, r, label}
    this.beams = []; // {a, b, rest, broken, kind: 'wood'|'spring'}
    this.springs = []; // {a, b, rest}
    this.wheels = []; // {point, radius, angle, powered}
    this.rockets = []; // {point, angle, firing}
    this.propellers = []; // {point, angle, spin, powered}
    this.particles = []; // {x, y, vx, vy, life, maxLife, size, color, kind}
    this.floaters = []; // {x, y, text, life, color, size}
    this.events = []; // {type, x, y, strength} drained by the game each frame
    this.time = 0;
    this.shake = 0;
  }

  addPoint(x, y, opts = {}) {
    if (this.points.length >= PHYSICS.maxPoints) return -1;
    const p = {
      x, y, px: x, py: y,
      pinned: !!opts.pinned,
      r: opts.r ?? 5,
      label: opts.label ?? '',
    };
    this.points.push(p);
    return this.points.length - 1;
  }

  addBeam(a, b, kind = 'wood') {
    if (a < 0 || b < 0 || a === b) return -1;
    if (this.beams.length >= PHYSICS.maxBeams) return -1;
    const pa = this.points[a];
    const pb = this.points[b];
    if (!pa || !pb) return -1;
    for (const beam of this.beams) {
      if (!beam.broken && ((beam.a === a && beam.b === b) || (beam.a === b && beam.b === a))) return -1;
    }
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    if (rest < 6) return -1;
    this.beams.push({ a, b, rest, broken: false, kind });
    return this.beams.length - 1;
  }

  addSpring(a, b) {
    if (a < 0 || b < 0 || a === b) return -1;
    const pa = this.points[a];
    const pb = this.points[b];
    if (!pa || !pb) return -1;
    for (const s of this.springs) {
      if ((s.a === a && s.b === b) || (s.a === b && s.b === a)) return -1;
    }
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    if (rest < 6) return -1;
    this.springs.push({ a, b, rest });
    return this.springs.length - 1;
  }

  addWheel(point, radius = 22) {
    if (point < 0 || !this.points[point]) return -1;
    if (this.wheels.some((w) => w.point === point)) return -1;
    this.wheels.push({ point, radius, angle: 0, powered: false });
    return this.wheels.length - 1;
  }

  addRocket(point, angle = -Math.PI / 4) {
    if (point < 0 || !this.points[point]) return -1;
    if (this.rockets.some((r) => r.point === point)) return -1;
    this.rockets.push({ point, angle, firing: false });
    return this.rockets.length - 1;
  }

  addPropeller(point, angle = -Math.PI / 2) {
    if (point < 0 || !this.points[point]) return -1;
    if (this.propellers.some((r) => r.point === point)) return -1;
    this.propellers.push({ point, angle, spin: 0, powered: false });
    return this.propellers.length - 1;
  }

  removeAt(x, y, radius = 26) {
    // Erase the nearest attached part (wheel / rocket / propeller / beam /
    // spring / point) within reach. Returns what was removed, or null.
    let best = null;
    let bestD = radius;
    const consider = (d, item) => {
      if (d < bestD) { bestD = d; best = item; }
    };
    for (const w of this.wheels) {
      const p = this.points[w.point];
      consider(Math.hypot(p.x - x, p.y - y), { kind: 'wheel', ref: w });
    }
    for (const r of this.rockets) {
      const p = this.points[r.point];
      consider(Math.hypot(p.x - x, p.y - y), { kind: 'rocket', ref: r });
    }
    for (const pr of this.propellers) {
      const p = this.points[pr.point];
      consider(Math.hypot(p.x - x, p.y - y), { kind: 'propeller', ref: pr });
    }
    for (const b of this.beams) {
      if (b.broken) continue;
      const pa = this.points[b.a];
      const pb = this.points[b.b];
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2;
      consider(Math.hypot(mx - x, my - y), { kind: 'beam', ref: b });
    }
    for (const s of this.springs) {
      const pa = this.points[s.a];
      const pb = this.points[s.b];
      const mx = (pa.x + pb.x) / 2;
      const my = (pa.y + pb.y) / 2;
      consider(Math.hypot(mx - x, my - y), { kind: 'spring', ref: s });
    }
    if (!best) return null;
    if (best.kind === 'wheel') this.wheels.splice(this.wheels.indexOf(best.ref), 1);
    if (best.kind === 'rocket') this.rockets.splice(this.rockets.indexOf(best.ref), 1);
    if (best.kind === 'propeller') this.propellers.splice(this.propellers.indexOf(best.ref), 1);
    if (best.kind === 'beam') best.ref.broken = true;
    if (best.kind === 'spring') this.springs.splice(this.springs.indexOf(best.ref), 1);
    this.dropOrphanPoints();
    return best.kind;
  }

  dropOrphanPoints() {
    // A point nothing uses any more is clutter: remove it and reindex.
    const used = new Set();
    for (const b of this.beams) if (!b.broken) { used.add(b.a); used.add(b.b); }
    for (const s of this.springs) { used.add(s.a); used.add(s.b); }
    for (const w of this.wheels) used.add(w.point);
    for (const r of this.rockets) used.add(r.point);
    for (const pr of this.propellers) used.add(pr.point);
    for (let i = 0; i < this.points.length; i++) {
      if (this.points[i].pinned) used.add(i);
    }
    if (used.size === this.points.length) return;
    const remap = new Map();
    const kept = [];
    for (let i = 0; i < this.points.length; i++) {
      if (used.has(i)) { remap.set(i, kept.length); kept.push(this.points[i]); }
    }
    const fix = (list, keys) => {
      for (const item of list) for (const k of keys) item[k] = remap.get(item[k]);
    };
    fix(this.beams, ['a', 'b']);
    fix(this.springs, ['a', 'b']);
    fix(this.wheels, ['point']);
    fix(this.rockets, ['point']);
    fix(this.propellers, ['point']);
    this.points = kept;
    this.beams = this.beams.filter((b) => b.a !== undefined && b.b !== undefined);
    this.springs = this.springs.filter((s) => s.a !== undefined && s.b !== undefined);
    this.wheels = this.wheels.filter((w) => w.point !== undefined);
    this.rockets = this.rockets.filter((r) => r.point !== undefined);
    this.propellers = this.propellers.filter((p) => p.point !== undefined);
  }

  nearestPoint(x, y, maxDist = 30) {
    let best = -1;
    let bestD = maxDist;
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  pointVelocity(i) {
    const p = this.points[i];
    const dt = PHYSICS.timestep;
    return { vx: (p.x - p.px) / dt, vy: (p.y - p.py) / dt };
  }

  spawnDebris(x, y, color, count, speed, rand) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const s = speed * (0.3 + rand() * 0.9);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 120,
        life: 0.5 + rand() * 0.7, maxLife: 1.2,
        size: 2 + rand() * 4,
        color, kind: 'debris',
      });
    }
  }

  spawnFlame(x, y, angle, rand) {
    const spread = 0.5;
    const a = angle + (rand() - 0.5) * spread;
    const s = 260 + rand() * 220;
    this.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.22 + rand() * 0.18, maxLife: 0.4,
      size: 4 + rand() * 6,
      color: rand() < 0.5 ? '#ff9d00' : '#ffd23e',
      kind: 'flame',
    });
  }

  addFloater(x, y, text, color = '#ffffff', size = 26) {
    this.floaters.push({ x, y, text, life: 1.4, color, size });
  }

  breakBeam(beam, rand) {
    if (beam.broken) return;
    beam.broken = true;
    const pa = this.points[beam.a];
    const pb = this.points[beam.b];
    const mx = (pa.x + pb.x) / 2;
    const my = (pa.y + pb.y) / 2;
    this.spawnDebris(mx, my, '#a4713a', 14, 260, rand);
    this.spawnDebris(mx, my, '#d9a55f', 8, 180, rand);
    this.addFloater(mx, my - 14, 'SNAP!', '#ffd23e', 24);
    this.events.push({ type: 'snap', x: mx, y: my, strength: 1 });
    this.shake = Math.min(14, this.shake + 7);
  }

  step(power, rand) {
    const dt = PHYSICS.timestep;
    const g = PHYSICS.gravity;
    this.time += dt;

    // Powered parts: rockets push, propellers lift, wheels will drive on contact.
    for (const r of this.rockets) {
      r.firing = power;
      if (!power) continue;
      const p = this.points[r.point];
      if (p.pinned) continue;
      const ax = Math.cos(r.angle) * PHYSICS.rocketThrust * dt * dt;
      const ay = Math.sin(r.angle) * PHYSICS.rocketThrust * dt * dt;
      p.x += ax;
      p.y += ay;
      this.spawnFlame(p.x - Math.cos(r.angle) * 16, p.y - Math.sin(r.angle) * 16, r.angle + Math.PI, rand);
      if (rand() < 0.25) this.events.push({ type: 'rocket', x: p.x, y: p.y, strength: 0.4 });
    }
    for (const pr of this.propellers) {
      pr.powered = power;
      pr.spin += power ? dt * 28 : dt * 2;
      if (!power) continue;
      const p = this.points[pr.point];
      if (p.pinned) continue;
      const ax = Math.cos(pr.angle) * PHYSICS.propellerLift * dt * dt;
      const ay = Math.sin(pr.angle) * PHYSICS.propellerLift * dt * dt;
      p.x += ax;
      p.y += ay;
      if (rand() < 0.12) {
        this.particles.push({
          x: p.x + (rand() - 0.5) * 30, y: p.y + (rand() - 0.5) * 30,
          vx: (rand() - 0.5) * 40, vy: 60 + rand() * 60,
          life: 0.5, maxLife: 0.5, size: 2 + rand() * 2, color: '#cfe8ff', kind: 'dust',
        });
      }
    }
    for (const w of this.wheels) w.powered = power;

    // Verlet integration.
    for (const p of this.points) {
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * PHYSICS.airDrag;
      const vy = (p.y - p.py) * PHYSICS.airDrag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g * dt * dt;
    }

    // Constraints, several passes.
    for (let iter = 0; iter < PHYSICS.constraintIterations; iter++) {
      for (const b of this.beams) {
        if (b.broken) continue;
        const pa = this.points[b.a];
        const pb = this.points[b.b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - b.rest) / dist;
        const wa = pa.pinned ? 0 : 0.5;
        const wb = pb.pinned ? 0 : 0.5;
        const sum = wa + wb;
        if (sum === 0) continue;
        const ox = dx * diff;
        const oy = dy * diff;
        pa.x += (ox * wa) / sum;
        pa.y += (oy * wa) / sum;
        pb.x -= (ox * wb) / sum;
        pb.y -= (oy * wb) / sum;
      }
      for (const s of this.springs) {
        const pa = this.points[s.a];
        const pb = this.points[s.b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - s.rest) / dist;
        const k = PHYSICS.springStiffness;
        const wa = pa.pinned ? 0 : 0.5;
        const wb = pb.pinned ? 0 : 0.5;
        const sum = wa + wb;
        if (sum === 0) continue;
        pa.x += dx * diff * k * (wa / sum);
        pa.y += dy * diff * k * (wa / sum);
        pb.x -= dx * diff * k * (wb / sum);
        pb.y -= dy * diff * k * (wb / sum);
      }
    }

    // Breakage: a beam stretched or squashed too far snaps.
    for (const b of this.beams) {
      if (b.broken) continue;
      const pa = this.points[b.a];
      const pb = this.points[b.b];
      const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      const strain = (dist - b.rest) / b.rest;
      if (strain > PHYSICS.beamBreakStretch || strain < -PHYSICS.beamBreakSquash) {
        this.breakBeam(b, rand);
      }
    }

    // Ground collision for points and wheels, with drive and friction.
    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      if (p.pinned) continue;
      const gy = this.groundHeightAt(p.x);
      if (gy === Infinity) continue;
      if (p.y > gy) {
        const vy = p.y - p.py;
        p.y = gy;
        p.py = p.y + vy * PHYSICS.bounce;
        p.px += (p.x - p.px) * (1 - PHYSICS.groundFriction) * 0.4;
        if (Math.abs(vy) > 260) {
          this.events.push({ type: 'thud', x: p.x, y: gy, strength: Math.min(1, Math.abs(vy) / 900) });
          if (rand() < 0.4) {
            this.particles.push({
              x: p.x, y: gy - 2, vx: (rand() - 0.5) * 90, vy: -40 - rand() * 60,
              life: 0.4, maxLife: 0.4, size: 2 + rand() * 3, color: '#c9b18a', kind: 'dust',
            });
          }
        }
      }
    }
    for (const w of this.wheels) {
      const p = this.points[w.point];
      const gy = this.groundHeightAt(p.x);
      if (gy === Infinity) continue;
      const rest = gy - w.radius;
      if (p.y > rest) {
        const vy = p.y - p.py;
        p.y = rest;
        p.py = p.y + vy * PHYSICS.bounce * 0.5;
        const vx = p.x - p.px;
        w.angle += (vx / w.radius) * 1.0;
        if (w.powered) {
          const speed = vx / dt;
          if (speed < PHYSICS.wheelMaxSpeed) {
            p.x += PHYSICS.wheelDrive * dt * dt;
          }
        } else {
          p.px += vx * 0.12; // rolling resistance when unpowered
        }
      }
    }

    // World bounds: soft walls left and right, a ceiling far above.
    for (const p of this.points) {
      if (p.pinned) continue;
      if (p.x < 8) { p.x = 8; }
      if (p.x > 1272) { p.x = 1272; }
      if (p.y < 4) { p.y = 4; }
    }

    // Particles and floaters age.
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
      pt.vy += (pt.kind === 'flame' ? -300 : 900) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    this.shake = Math.max(0, this.shake - dt * 30);
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  // The furthest any point has travelled to the right, for the challenge.
  furthestX() {
    let m = -Infinity;
    for (const p of this.points) m = Math.max(m, p.x);
    return m;
  }

  // Is any point in the junk pit (below the floor, inside the gap)?
  inPit() {
    for (const p of this.points) {
      if (p.y > 700 && p.x > 850 && p.x < 970) return true;
    }
    return false;
  }

  clear() {
    this.points = [];
    this.beams = [];
    this.springs = [];
    this.wheels = [];
    this.rockets = [];
    this.propellers = [];
    this.particles = [];
    this.floaters = [];
    this.events = [];
    this.time = 0;
    this.shake = 0;
  }
}
