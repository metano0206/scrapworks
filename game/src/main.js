// Scrapworks — game state, the loop and the toolbar.
// One clear job: own the mode (title / build / play), the challenge state
// (distance, best, flag, pit), the demo and power switches, and drive the
// physics, renderer and sound once per animation frame.

import { PARTS, VIEW, COURSE, mulberry32 } from './config.js';
import { Physics } from './physics.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { groundHeightAt, buildSampleVehicle } from './world.js';
import { applyShot } from './shots.js';

class ScrapworksGame {
  constructor() {
    this.canvas = document.getElementById('game');
    this.canvas.width = VIEW.width;
    this.canvas.height = VIEW.height;
    this.physics = new Physics(groundHeightAt);
    this.renderer = new Renderer(this.canvas);
    this.sound = new SoundBank();
    this.mode = 'title';
    this.tool = 'wood';
    this.power = false;
    this.demoTimer = 0;
    this.time = 0;
    this.distance = 0;
    this.bestDistance = 0;
    this.flagReached = false;
    this.banner = null;
    this.ghost = null;
    this.shotMode = false;
    this.toastText = '';
    this.toastUntil = 0;
    this.rand = mulberry32((Date.now() % 2147483647) || 1);
    this.input = new Input(this, this.canvas);
    this.last = performance.now();
    this.accumulator = 0;
    this._buildInitialWorld();
    this._applyShotFromUrl();
    if (!this.shotMode) requestAnimationFrame((t) => this.frame(t));
    else this.renderer.draw(this);
  }

  _buildInitialWorld() {
    buildSampleVehicle(this.physics);
  }

  _applyShotFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (!shot) return;
    applyShot(this, shot);
  }

  get toolHint() {
    return PARTS[this.tool]?.hint ?? '';
  }

  get partCount() {
    const p = this.physics;
    return p.beams.filter((b) => !b.broken).length
      + p.springs.length + p.wheels.length + p.rockets.length + p.propellers.length;
  }

  startBuild() {
    this.mode = 'build';
    this.sound.click();
    this.syncToolbar();
  }

  togglePlay() {
    if (this.mode === 'title') { this.startBuild(); return; }
    this.mode = this.mode === 'build' ? 'play' : 'build';
    if (this.mode === 'build') this.setPower(false);
    this.sound.click();
    this.syncToolbar();
  }

  setPower(on) {
    if (this.mode === 'title') return;
    if (on && this.mode === 'build') this.mode = 'play';
    const was = this.power;
    this.power = on;
    if (on && !was) this.sound.startRocket();
    if (!on && was) this.sound.stopRocket();
    this.syncToolbar();
  }

  runDemo() {
    // DEMO: ignite everything for four seconds — the rocket fires, the cart
    // launches off the ramp and, usually, breaks apart on landing.
    if (this.mode === 'title') this.startBuild();
    this.mode = 'play';
    this.demoTimer = 4;
    this.setPower(true);
    this.sound.startRocket();
    this.syncToolbar();
  }

  resetVehicle() {
    this.physics.clear();
    buildSampleVehicle(this.physics);
    this.distance = 0;
    this.flagReached = false;
    this.banner = null;
    this.demoTimer = 0;
    this.setPower(false);
    if (this.mode === 'title') this.mode = 'build';
    this.sound.click();
    this.syncToolbar();
  }

  clearAll() {
    this.physics.clear();
    this.distance = 0;
    this.flagReached = false;
    this.banner = null;
    this.demoTimer = 0;
    this.setPower(false);
    this.mode = 'build';
    this.sound.click();
    this.syncToolbar();
  }

  setTool(tool) {
    this.tool = tool;
    this.ghost = null;
    this.syncToolbar();
  }

  toast(text) {
    this.toastText = text;
    this.toastUntil = this.time + 2;
  }

  dismissBanner() {
    this.banner = null;
  }

  updateGhost(drag) {
    if (drag.tool === 'wood' || drag.tool === 'spring') {
      this.ghost = {
        kind: drag.tool === 'spring' ? 'spring' : 'beam',
        x1: this.physics.points[drag.startPoint].x,
        y1: this.physics.points[drag.startPoint].y,
        x2: drag.currentX,
        y2: drag.currentY,
      };
    } else if (drag.tool === 'rocket') {
      this.ghost = {
        kind: 'aim',
        x1: drag.startX,
        y1: drag.startY,
        x2: drag.currentX,
        y2: drag.currentY,
      };
    }
  }

  syncToolbar() {
    for (const btn of document.querySelectorAll('#toolbar .tool')) {
      btn.classList.toggle('active', btn.dataset.tool === this.tool);
    }
    const playBtn = document.getElementById('btn-play');
    if (playBtn) {
      playBtn.textContent = this.mode === 'play' ? '⏸ Pause' : '▶ Play';
      playBtn.classList.toggle('primary', this.mode !== 'play');
    }
    const demoBtn = document.getElementById('btn-demo');
    if (demoBtn) demoBtn.classList.toggle('firing', this.power);
  }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.1) dt = 0.1;
    this.time += dt;

    if (this.demoTimer > 0) {
      this.demoTimer -= dt;
      if (this.demoTimer <= 0) this.setPower(false);
    }

    if (this.mode === 'play') {
      // Fixed-step physics: two 1/120 s substeps per 60 fps frame.
      this.accumulator += dt;
      const step = 1 / 120;
      let n = 0;
      while (this.accumulator >= step && n < 8) {
        this.physics.step(this.power, this.rand);
        this.accumulator -= step;
        n++;
      }
      if (n === 8) this.accumulator = 0;
      this._afterStep();
    }

    this.renderer.draw(this);
  }

  _afterStep() {
    const phys = this.physics;
    // Sounds for what just happened.
    for (const ev of phys.drainEvents()) {
      if (ev.type === 'snap') this.sound.snap();
      else if (ev.type === 'thud') this.sound.thud(ev.strength);
    }
    // Challenge: how far did anything get?
    this.distance = Math.max(0, phys.furthestX() - COURSE.startX);
    if (this.distance > this.bestDistance) this.bestDistance = this.distance;
    // The flag.
    if (!this.flagReached && phys.furthestX() >= COURSE.flagX) {
      this.flagReached = true;
      this.banner = {
        title: '🏁 FLAG REACHED!',
        sub: `Your junk machine made it ${Math.round(this.distance)}m — press ENTER to keep building`,
        color: '#7ee787',
      };
      this.sound.fanfare();
      for (let i = 0; i < 60; i++) {
        phys.particles.push({
          x: COURSE.flagX - 40 + this.rand() * 120,
          y: 420 + this.rand() * 120,
          vx: (this.rand() - 0.5) * 320,
          vy: -120 - this.rand() * 260,
          life: 1 + this.rand(), maxLife: 2,
          size: 3 + this.rand() * 4,
          color: ['#ffd23e', '#4aa3df', '#d64541', '#7ee787'][i % 4],
          kind: 'debris',
        });
      }
    }
    // The junk pit: a machine that falls in is fished out and reset.
    if (phys.inPit()) {
      this.banner = {
        title: '💥 INTO THE JUNK PIT!',
        sub: 'Your machine fell in the pit — press R to rebuild it',
        color: '#ff9d00',
      };
      this.sound.thud(1);
      this.mode = 'build';
      this.setPower(false);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.scrapworks = new ScrapworksGame();
});
