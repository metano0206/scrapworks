// Scrapworks — mouse and keyboard.
// One clear job: turn pointer and key gestures into build actions (place
// beams, bolt on wheels, rockets, springs and propellers, erase) and game
// commands (play, pause, power, reset, demo, mute).

import { PARTS } from './config.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.mouse = { x: 0, y: 0, down: false };
    this.drag = null; // {tool, startX, startY, startPoint, currentX, currentY}
    this.bindPointer();
    this.bindKeys();
    this.bindToolbar();
  }

  toWorld(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  bindPointer() {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (e) => {
      const game = this.game;
      game.sound.ensure();
      const p = this.toWorld(e);
      this.mouse = { x: p.x, y: p.y, down: true };
      if (game.mode === 'title') return;
      canvas.setPointerCapture(e.pointerId);
      this.beginDrag(p.x, p.y);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = this.toWorld(e);
      this.mouse = { x: p.x, y: p.y, down: this.mouse.down };
      if (this.drag) {
        this.drag.currentX = p.x;
        this.drag.currentY = p.y;
        this.game.updateGhost(this.drag);
      }
    });
    canvas.addEventListener('pointerup', (e) => {
      const p = this.toWorld(e);
      this.mouse = { x: p.x, y: p.y, down: false };
      if (this.drag) {
        this.endDrag(p.x, p.y);
        this.drag = null;
        this.game.ghost = null;
      }
    });
    canvas.addEventListener('pointerleave', () => {
      this.mouse.down = false;
      this.drag = null;
      this.game.ghost = null;
    });
  }

  beginDrag(x, y) {
    const game = this.game;
    const tool = game.tool;
    const phys = game.physics;
    if (tool === 'erase') {
      const removed = phys.removeAt(x, y, 30);
      if (removed) game.sound.click();
      return;
    }
    if (game.mode !== 'build') return;
    const near = phys.nearestPoint(x, y, 34);
    if (tool === 'wood' || tool === 'spring') {
      // Start a beam/spring from the nearest point, or a fresh point.
      const startPoint = near >= 0 ? near : phys.addPoint(x, y);
      if (startPoint < 0) return;
      this.drag = { tool, startX: x, startY: y, startPoint, currentX: x, currentY: y };
    } else if (tool === 'wheel' || tool === 'propeller' || tool === 'pin') {
      if (near < 0) return;
      if (tool === 'wheel') {
        if (phys.addWheel(near, 22) >= 0) game.sound.build();
      } else if (tool === 'propeller') {
        if (phys.addPropeller(near, -Math.PI / 2) >= 0) game.sound.build();
      } else if (tool === 'pin') {
        phys.points[near].pinned = !phys.points[near].pinned;
        game.sound.click();
      }
    } else if (tool === 'rocket') {
      if (near < 0) return;
      // Drag to aim; releasing with almost no drag keeps the default aim.
      this.drag = { tool, startX: x, startY: y, startPoint: near, currentX: x, currentY: y };
    }
  }

  endDrag(x, y) {
    const game = this.game;
    const phys = game.physics;
    const d = this.drag;
    if (!d) return;
    if (d.tool === 'wood' || d.tool === 'spring') {
      let endPoint = phys.nearestPoint(x, y, 34);
      if (endPoint < 0) endPoint = phys.addPoint(x, y);
      if (endPoint < 0 || endPoint === d.startPoint) {
        if (endPoint >= 0 && endPoint !== d.startPoint) {
          // A zero-length drag leaves the fresh point behind; tidy it away.
          phys.dropOrphanPoints();
        }
        return;
      }
      const made = d.tool === 'wood'
        ? phys.addBeam(d.startPoint, endPoint)
        : phys.addSpring(d.startPoint, endPoint);
      if (made >= 0) game.sound.build();
      else phys.dropOrphanPoints();
    } else if (d.tool === 'rocket') {
      const dx = x - d.startX;
      const dy = y - d.startY;
      const angle = Math.hypot(dx, dy) > 12 ? Math.atan2(dy, dx) : -Math.PI / 4;
      if (phys.addRocket(d.startPoint, angle) >= 0) game.sound.build();
    }
  }

  bindKeys() {
    window.addEventListener('keydown', (e) => {
      const game = this.game;
      if (e.repeat) {
        if (e.code === 'Space') e.preventDefault();
        return;
      }
      game.sound.ensure();
      if (e.code === 'Enter') {
        if (game.mode === 'title') game.startBuild();
        else if (game.banner) game.dismissBanner();
        e.preventDefault();
        return;
      }
      if (e.code === 'Space') {
        game.setPower(true);
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyP') { game.togglePlay(); return; }
      if (e.code === 'KeyR') { game.resetVehicle(); return; }
      if (e.code === 'KeyC') { game.clearAll(); return; }
      if (e.code === 'KeyD') { game.runDemo(); return; }
      if (e.code === 'KeyM') {
        const muted = game.sound.toggleMute();
        game.toast(muted ? 'Sound off' : 'Sound on');
        return;
      }
      for (const [tool, def] of Object.entries(PARTS)) {
        if (e.code === `Digit${def.key}`) {
          game.setTool(tool);
          return;
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.game.setPower(false);
    });
    window.addEventListener('blur', () => this.game.setPower(false));
  }

  bindToolbar() {
    const game = this.game;
    const bar = document.getElementById('toolbar');
    if (!bar) return;
    for (const [tool, def] of Object.entries(PARTS)) {
      const btn = document.createElement('button');
      btn.className = 'tool';
      btn.dataset.tool = tool;
      btn.innerHTML = `<span class="swatch" style="background:${def.color}"></span>${def.label}<kbd>${def.key}</kbd>`;
      btn.addEventListener('click', () => {
        game.sound.ensure();
        game.setTool(tool);
        game.sound.click();
      });
      bar.appendChild(btn);
    }
    const playBtn = document.getElementById('btn-play');
    if (playBtn) playBtn.addEventListener('click', () => { game.sound.ensure(); game.togglePlay(); });
    const demoBtn = document.getElementById('btn-demo');
    if (demoBtn) demoBtn.addEventListener('click', () => { game.sound.ensure(); game.runDemo(); });
    const resetBtn = document.getElementById('btn-reset');
    if (resetBtn) resetBtn.addEventListener('click', () => { game.sound.ensure(); game.resetVehicle(); });
    const clearBtn = document.getElementById('btn-clear');
    if (clearBtn) clearBtn.addEventListener('click', () => { game.sound.ensure(); game.clearAll(); });
  }
}
