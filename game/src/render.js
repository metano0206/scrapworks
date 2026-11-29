// Scrapworks — everything the player sees.
// One clear job: draw the workshop scene, the parts (coloured by function),
// the particles, the HUD and the title / result banners onto the canvas.

import { PARTS, VIEW, COURSE } from './config.js';
import { groundSegments, distanceMarkers, groundHeightAt } from './world.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [
      { x: 120, y: 90, s: 1.0 },
      { x: 480, y: 60, s: 0.7 },
      { x: 830, y: 110, s: 1.2 },
      { x: 1120, y: 70, s: 0.8 },
    ];
  }

  draw(game) {
    const ctx = this.ctx;
    const phys = game.physics;
    ctx.save();
    if (phys.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * phys.shake, (Math.random() - 0.5) * phys.shake);
    }
    this.drawSky(ctx);
    this.drawGround(ctx);
    this.drawFlag(ctx, game);
    this.drawSprings(ctx, phys);
    this.drawBeams(ctx, phys);
    this.drawPoints(ctx, phys);
    this.drawWheels(ctx, phys);
    this.drawRockets(ctx, phys);
    this.drawPropellers(ctx, phys);
    this.drawParticles(ctx, phys);
    this.drawFloaters(ctx, phys);
    if (game.ghost) this.drawGhost(ctx, game);
    ctx.restore();
    this.drawHud(ctx, game);
    if (game.mode === 'title') this.drawTitle(ctx, game);
    if (game.banner) this.drawBanner(ctx, game);
    if (game.mode === 'build' && !game.banner) this.drawBuildHint(ctx, game);
  }

  drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#7ec8e3');
    g.addColorStop(0.55, '#bfe6f2');
    g.addColorStop(1, '#f6e8c8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1050, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
    ctx.beginPath();
    ctx.arc(1050, 96, 62, 0, Math.PI * 2);
    ctx.fill();
    // Clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const c of this.clouds) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(c.x + 34 * c.s, c.y + 6, 38 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills and the workshop silhouette.
    ctx.fillStyle = '#8fb996';
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(220, 470, 460, 545);
    ctx.quadraticCurveTo(700, 610, 900, 540);
    ctx.quadraticCurveTo(1120, 480, 1280, 550);
    ctx.lineTo(1280, 620);
    ctx.lineTo(0, 620);
    ctx.closePath();
    ctx.fill();
    // Workshop back wall with crates on the left.
    ctx.fillStyle = '#b08954';
    ctx.fillRect(28, 528, 92, 92);
    ctx.fillStyle = '#c49a63';
    ctx.fillRect(28, 528, 92, 10);
    ctx.fillStyle = '#8a6a3e';
    ctx.fillRect(36, 540, 76, 4);
    ctx.fillRect(36, 556, 76, 4);
    ctx.fillStyle = '#a4713a';
    ctx.fillRect(120, 566, 54, 54);
  }

  drawGround(ctx) {
    // Fill the earth under the course profile, dipping around the pit so
    // the pit reads as a hole in the ground, not a wall on it.
    ctx.fillStyle = '#6b4a2b';
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.lineTo(520, 620);
    ctx.lineTo(700, 520);
    ctx.lineTo(860, 520);
    ctx.lineTo(860, 720);
    ctx.lineTo(960, 720);
    ctx.lineTo(960, 520);
    ctx.lineTo(1040, 470);
    ctx.lineTo(1120, 520);
    ctx.lineTo(1280, 520);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();
    // The packed-dirt top edge of the course.
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (const [x1, y1, x2, y2] of groundSegments()) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    // Plank seams on the flat floor.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.lineWidth = 2;
    for (let x = 40; x < 520; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 620);
      ctx.lineTo(x, 720);
      ctx.stroke();
    }
    // The junk pit: a dark hole with scrap at the bottom.
    ctx.fillStyle = '#241a12';
    ctx.fillRect(860, 520, 100, 200);
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath();
    ctx.moveTo(860, 520);
    ctx.lineTo(880, 560);
    ctx.lineTo(860, 600);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5b4630';
    ctx.fillRect(880, 690, 60, 30);
    ctx.fillStyle = '#7a5c38';
    ctx.beginPath();
    ctx.arc(912, 690, 14, Math.PI, 0);
    ctx.fill();
    // Danger stripes on the pit's edges.
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(852, 514, 8, 6);
    ctx.fillRect(960, 514, 8, 6);
    // Distance markers, sitting on the local ground.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const m of distanceMarkers()) {
      const gy = groundHeightAt(m.x);
      if (gy === Infinity) continue;
      ctx.fillRect(m.x - 1, gy - 6, 2, 6);
      ctx.fillText(m.label, m.x, gy - 14);
    }
    // Start line.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(COURSE.startX - 2, 600, 4, 20);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('START', COURSE.startX, 592);
  }

  drawFlag(ctx, game) {
    const x = COURSE.flagX;
    const y = groundHeightAt(x);
    ctx.strokeStyle = '#5b4630';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 150);
    ctx.stroke();
    // Checkered flag, waving a little with time.
    const wave = Math.sin(game.time * 3) * 4;
    ctx.save();
    ctx.translate(x, y - 150);
    const cell = 11;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 5; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.fillRect(c * cell, r * cell + (c % 2 === 0 ? wave * 0.3 : -wave * 0.3), cell, cell);
      }
    }
    ctx.restore();
    ctx.fillStyle = '#d64541';
    ctx.beginPath();
    ctx.arc(x, y - 152, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSprings(ctx, phys) {
    for (const s of phys.springs) {
      const pa = phys.points[s.a];
      const pb = phys.points[s.b];
      if (!pa || !pb) continue;
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const coils = 7;
      ctx.strokeStyle = PARTS.spring.color;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const off = (i % 2 === 0 ? -1 : 1) * 9;
        ctx.lineTo(pa.x + dx * t + nx * off, pa.y + dy * t + ny * off);
      }
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }

  drawBeams(ctx, phys) {
    for (const b of phys.beams) {
      if (b.broken) continue;
      const pa = phys.points[b.a];
      const pb = phys.points[b.b];
      if (!pa || !pb) continue;
      ctx.strokeStyle = PARTS.wood.dark;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
      ctx.strokeStyle = PARTS.wood.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
      ctx.strokeStyle = PARTS.wood.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y - 1.5);
      ctx.lineTo(pb.x, pb.y - 1.5);
      ctx.stroke();
    }
  }

  drawPoints(ctx, phys) {
    for (const p of phys.points) {
      ctx.fillStyle = p.pinned ? PARTS.pin.color : '#3b2f23';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.pinned ? 8 : 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (p.pinned) {
        ctx.strokeStyle = PARTS.pin.dark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x - 4, p.y - 4);
        ctx.lineTo(p.x + 4, p.y + 4);
        ctx.moveTo(p.x + 4, p.y - 4);
        ctx.lineTo(p.x - 4, p.y + 4);
        ctx.stroke();
      }
    }
  }

  drawWheels(ctx, phys) {
    for (const w of phys.wheels) {
      const p = phys.points[w.point];
      if (!p) continue;
      ctx.fillStyle = PARTS.wheel.dark;
      ctx.beginPath();
      ctx.arc(p.x, p.y, w.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PARTS.wheel.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, w.radius - 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PARTS.wheel.light;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = w.angle + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (w.radius - 5), p.y + Math.sin(a) * (w.radius - 5));
        ctx.stroke();
      }
      ctx.fillStyle = '#2f3a4a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRockets(ctx, phys) {
    for (const r of phys.rockets) {
      const p = phys.points[r.point];
      if (!p) continue;
      const ux = Math.cos(r.angle);
      const uy = Math.sin(r.angle);
      const nx = -uy;
      const ny = ux;
      if (r.firing) {
        const len = 34 + Math.random() * 18;
        const g = ctx.createLinearGradient(
          p.x - ux * 10, p.y - uy * 10,
          p.x - ux * (10 + len), p.y - uy * (10 + len),
        );
        g.addColorStop(0, '#ffe08a');
        g.addColorStop(0.5, '#ff9d00');
        g.addColorStop(1, 'rgba(255, 80, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(p.x - ux * 10 + nx * 9, p.y - uy * 10 + ny * 9);
        ctx.lineTo(p.x - ux * (10 + len), p.y - uy * (10 + len));
        ctx.lineTo(p.x - ux * 10 - nx * 9, p.y - uy * 10 - ny * 9);
        ctx.closePath();
        ctx.fill();
      }
      // Body: a red cylinder pointing along its aim.
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(r.angle);
      ctx.fillStyle = PARTS.rocket.color;
      ctx.beginPath();
      ctx.roundRect(-8, -9, 26, 18, 5);
      ctx.fill();
      ctx.fillStyle = PARTS.rocket.dark;
      ctx.fillRect(-12, -9, 5, 18);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(18, -9);
      ctx.lineTo(28, 0);
      ctx.lineTo(18, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawPropellers(ctx, phys) {
    for (const pr of phys.propellers) {
      const p = phys.points[pr.point];
      if (!p) continue;
      ctx.fillStyle = PARTS.propeller.dark;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      const a = pr.spin;
      ctx.strokeStyle = PARTS.propeller.color;
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const off of [0, Math.PI]) {
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a + off) * 8, p.y + Math.sin(a + off) * 8);
        ctx.lineTo(p.x + Math.cos(a + off) * 30, p.y + Math.sin(a + off) * 30);
        ctx.stroke();
      }
      if (pr.powered) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 30, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawParticles(ctx, phys) {
    for (const pt of phys.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.kind === 'flame') {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha + 1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(ctx, phys) {
    ctx.textAlign = 'center';
    for (const f of phys.floaters) {
      const alpha = Math.max(0, Math.min(1, f.life));
      ctx.globalAlpha = alpha;
      ctx.font = `bold ${f.size}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  drawGhost(ctx, game) {
    const g = game.ghost;
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.setLineDash([6, 5]);
    if (g.kind === 'beam' || g.kind === 'spring') {
      ctx.strokeStyle = g.kind === 'spring' ? PARTS.spring.color : PARTS.wood.color;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
      ctx.stroke();
    } else if (g.kind === 'aim') {
      ctx.strokeStyle = PARTS.rocket.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(g.x1, g.y1);
      ctx.lineTo(g.x2, g.y2);
      ctx.stroke();
      ctx.fillStyle = PARTS.rocket.color;
      ctx.beginPath();
      ctx.arc(g.x2, g.y2, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawHud(ctx, game) {
    // Top bar: title, distance, best, parts.
    ctx.fillStyle = 'rgba(20, 26, 34, 0.82)';
    ctx.beginPath();
    ctx.roundRect(10, 10, 560, 44, 10);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('SCRAPWORKS', 24, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`Distance ${Math.max(0, Math.round(game.distance))}m`, 190, 38);
    ctx.fillStyle = '#9ed1f5';
    ctx.fillText(`Best ${Math.round(game.bestDistance)}m`, 350, 38);
    ctx.fillStyle = '#d9a55f';
    ctx.fillText(`Parts ${game.partCount}`, 470, 38);
    // Power indicator, top right.
    ctx.fillStyle = 'rgba(20, 26, 34, 0.82)';
    ctx.beginPath();
    ctx.roundRect(1080, 10, 190, 44, 10);
    ctx.fill();
    ctx.fillStyle = game.power ? '#ff9d00' : '#8d99ae';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.power ? '⚡ POWER ON' : 'POWER OFF', 1175, 38);
    // Mode chip, bottom left.
    ctx.fillStyle = 'rgba(20, 26, 34, 0.82)';
    ctx.beginPath();
    ctx.roundRect(10, 668, 300, 42, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const modeText = game.mode === 'build'
      ? `BUILD — ${game.toolHint}`
      : game.mode === 'play'
        ? 'PLAY — hold SPACE for power'
        : 'Press ENTER to start building';
    ctx.fillText(modeText, 22, 694);
    // Buttons hint, bottom right.
    ctx.fillStyle = 'rgba(20, 26, 34, 0.82)';
    ctx.beginPath();
    ctx.roundRect(880, 668, 390, 42, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPACE power · R reset · C clear · M mute', 1075, 694);
  }

  drawBuildHint(ctx, game) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 26, 34, 0.75)';
    ctx.beginPath();
    ctx.roundRect(380, 66, 520, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Build a vehicle, then press PLAY or hold SPACE', 640, 88);
  }

  drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(20, 26, 34, 0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(60, 30, 0, 0.55)';
    ctx.strokeText('SCRAPWORKS', 640, 240);
    ctx.fillText('SCRAPWORKS', 640, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('Build junk vehicles. Fire rockets. Break things. Reach the flag.', 640, 292);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffe08a';
    ctx.fillText('Wood · Wheels · Rockets · Springs · Propellers', 640, 330);
    const blink = Math.sin(game.time * 4) > -0.2;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('— PRESS ENTER TO START BUILDING —', 640, 400);
    }
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Mouse builds · SPACE powers the machine · R resets · M mutes', 640, 440);
  }

  drawBanner(ctx, game) {
    const b = game.banner;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 26, 34, 0.72)';
    ctx.beginPath();
    ctx.roundRect(340, 250, 600, 150, 16);
    ctx.fill();
    ctx.fillStyle = b.color || '#ffd23e';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(b.title, 640, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(b.sub, 640, 360);
  }
}
