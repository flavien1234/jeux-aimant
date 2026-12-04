/* Trajectoires — rendu Canvas 2D */
(function (root) {
  'use strict';
  const T = root.T;
  const { TYPES, PHYS } = T;
  const { toWorld } = T.util;

  const C = {
    bg: '#f5f3ee',
    grid: 'rgba(60,70,90,0.055)',
    wall: '#3f4654',
    wallTop: '#566070',
    block: '#d9dde4',
    blockEdge: '#3f4654',
    goal: '#22c55e',
    star: '#f59e0b',
    noBuild: 'rgba(220,60,60,0.07)',
    noBuildLine: 'rgba(220,60,60,0.22)',
  };
  const PORTAL_COLORS = [['#6366f1', '#f97316'], ['#db2777', '#0d9488'], ['#8b5cf6', '#eab308']];
  T.portalColor = function (o) {
    const set = PORTAL_COLORS[(o.pairIndex || 0) % PORTAL_COLORS.length];
    return o.side === 'B' ? set[1] : set[0];
  };

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = v => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  T.shade = shade;

  function starPath(ctx, x, y, R, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const d = i % 2 ? r : R;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
  }
  T.starPath = starPath;

  // ----- Décor -----
  function drawBackground(ctx, edit) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, PHYS.W, PHYS.H);
    if (edit) {
      ctx.strokeStyle = C.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 40; x < PHYS.W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, PHYS.H); }
      for (let y = 40; y < PHYS.H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(PHYS.W, y); }
      ctx.stroke();
    }
  }

  function drawNoBuild(ctx, level) {
    (level.noBuild || []).forEach(z => {
      ctx.save();
      ctx.fillStyle = C.noBuild;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.beginPath();
      ctx.rect(z.x, z.y, z.w, z.h);
      ctx.clip();
      ctx.strokeStyle = C.noBuildLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = -z.h; k < z.w; k += 22) { ctx.moveTo(z.x + k, z.y + z.h); ctx.lineTo(z.x + k + z.h, z.y); }
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawWalls(ctx, level) {
    (level.blocks || []).forEach(b => {
      rr(ctx, b.x, b.y, b.w, b.h, 4);
      ctx.fillStyle = C.block;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = C.blockEdge;
      ctx.stroke();
    });
    ctx.lineCap = 'round';
    (level.walls || []).forEach(w => {
      const r = w.r == null ? 8 : w.r;
      ctx.strokeStyle = C.wall;
      ctx.lineWidth = r * 2;
      ctx.beginPath(); ctx.moveTo(w.a[0], w.a[1]); ctx.lineTo(w.b[0], w.b[1]); ctx.stroke();
      if (r >= 6) {
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy) || 1;
        let nx = dy / l, ny = -dx / l;
        if (ny > 0) { nx = -nx; ny = -ny; }
        ctx.beginPath();
        ctx.moveTo(w.a[0] + nx * (r - 3), w.a[1] + ny * (r - 3));
        ctx.lineTo(w.b[0] + nx * (r - 3), w.b[1] + ny * (r - 3));
        ctx.stroke();
      }
    });
  }

  function drawGoal(ctx, g, t) {
    if (!g) return;
    ctx.save();
    rr(ctx, g.x, g.y, g.w, g.h, 10);
    ctx.fillStyle = 'rgba(34,197,94,0.13)';
    ctx.fill();
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -t * 20;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(22,163,74,0.75)';
    ctx.stroke();
    ctx.setLineDash([]);
    // drapeau
    const fx = g.x + g.w / 2, fy = g.y + g.h / 2 + 12;
    ctx.strokeStyle = '#3f4654';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 40); ctx.stroke();
    const wave = Math.sin(t * 3) * 2;
    ctx.fillStyle = C.goal;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 40);
    ctx.quadraticCurveTo(fx + 12, fy - 36 + wave, fx + 24, fy - 32);
    ctx.lineTo(fx, fy - 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawStart(ctx, ball) {
    ctx.save();
    ctx.strokeStyle = 'rgba(63,70,84,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, PHYS.BALL_R + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    const sp = Math.hypot(ball.vx || 0, ball.vy || 0);
    if (sp > 1) {
      const dx = ball.vx / sp, dy = ball.vy / sp;
      const L = 22 + sp * 0.04;
      const sx = ball.x + dx * (PHYS.BALL_R + 10), sy = ball.y + dy * (PHYS.BALL_R + 10);
      const ex = sx + dx * L, ey = sy + dy * L;
      ctx.strokeStyle = 'rgba(63,70,84,0.55)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey);
      ctx.moveTo(ex - dx * 9 - dy * 6, ey - dy * 9 + dx * 6); ctx.lineTo(ex, ey);
      ctx.lineTo(ex - dx * 9 + dy * 6, ey - dy * 9 - dx * 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStars(ctx, stars, collected, t) {
    stars.forEach(s => {
      if (collected && collected.has(s.id)) return;
      const bob = Math.sin(t * 2.2 + s.x * 0.05) * 2.5;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.rotate(Math.sin(t * 1.3 + s.y) * 0.12);
      ctx.shadowColor = 'rgba(245,158,11,0.45)';
      ctx.shadowBlur = 10;
      starPath(ctx, 0, 0, 15, 6.5);
      ctx.fillStyle = C.star;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#b45309';
      ctx.stroke();
      ctx.restore();
    });
  }

  // ----- Champs (souffle des ventilateurs, portée des aimants) -----
  function drawFanField(ctx, o, t, strong) {
    const ft = TYPES.fan;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle || 0);
    const x0 = 8, L = ft.range, hw = ft.halfW;
    const g = ctx.createLinearGradient(x0, 0, x0 + L, 0);
    g.addColorStop(0, strong ? 'rgba(8,145,178,0.16)' : 'rgba(8,145,178,0.09)');
    g.addColorStop(1, 'rgba(8,145,178,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, -hw, L, hw * 2);
    ctx.strokeStyle = 'rgba(8,145,178,0.35)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const yy = -hw + 12 + i * (hw * 2 - 24) / 4;
      const ph = ((t * 1.4 + i * 0.37) % 1);
      const xx = x0 + ph * L;
      const a = 1 - ph;
      ctx.globalAlpha = a * (strong ? 0.9 : 0.6);
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.quadraticCurveTo(xx + 14, yy + Math.sin(t * 6 + i) * 3, xx + 28, yy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMagnetField(ctx, o, t, strong) {
    const mt = TYPES.magnet;
    const pole = toWorld(o, 0, -12);
    ctx.save();
    const g = ctx.createRadialGradient(pole[0], pole[1], 10, pole[0], pole[1], mt.range);
    g.addColorStop(0, strong ? 'rgba(220,38,38,0.13)' : 'rgba(220,38,38,0.07)');
    g.addColorStop(1, 'rgba(220,38,38,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(pole[0], pole[1], mt.range, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(220,38,38,0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const ph = 1 - ((t * 0.5 + i / 3) % 1);
      ctx.globalAlpha = (1 - ph) * (strong ? 0.9 : 0.5);
      ctx.beginPath(); ctx.arc(pole[0], pole[1], 24 + ph * (mt.range - 30), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // ----- Objets -----
  // opts: { selected, invalid, ghost, anim, time }
  function drawObject(ctx, o, opts) {
    opts = opts || {};
    const t = TYPES[o.type];
    if (!t && o.type !== '_start' && o.type !== '_goal') return;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle || 0);
    if (opts.ghost) ctx.globalAlpha = 0.35;
    const time = opts.time || 0;
    let col = t ? t.color : '#000';
    if (o.type === 'portal') col = T.portalColor(o);
    if (opts.invalid) col = '#ef4444';

    // halo de sélection
    if (opts.selected) {
      ctx.save();
      ctx.shadowColor = 'rgba(37,99,235,0.55)';
      ctx.shadowBlur = 16;
      drawShape(ctx, o, col, time, opts);
      ctx.restore();
    }
    drawShape(ctx, o, col, time, opts);
    if (o.fixed && o.type !== 'portal') {
      // petit rivet pour marquer les objets fixes
      ctx.fillStyle = 'rgba(30,35,45,0.55)';
      ctx.beginPath(); ctx.arc(0, o.type === 'spring' ? 8 : 0, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawShape(ctx, o, col, time, opts) {
    const t = TYPES[o.type];
    switch (o.type) {
      case 'ramp': case 'wall': {
        const len = o.len || t.len, h = t.r * 2;
        rr(ctx, -len / 2 - t.r, -t.r, len + h, h, t.r);
        ctx.fillStyle = col; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        rr(ctx, -len / 2, -t.r + 2, len, 3, 1.5); ctx.fill();
        break;
      }
      case 'platform': {
        const len = o.len || t.len, h = t.r * 2;
        rr(ctx, -len / 2 - t.r, -t.r, len + h, h, 6);
        ctx.fillStyle = col; ctx.fill();
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(0,0,0,0.13)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = -len / 2; x < len / 2 + 10; x += 16) { ctx.moveTo(x, t.r); ctx.lineTo(x + 10, -t.r); }
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        rr(ctx, -len / 2, -t.r + 2, len, 3, 1.5); ctx.fill();
        break;
      }
      case 'spring': {
        const c = Math.max(0, opts.anim || 0); // 0..1 détente
        const top = -10 - c * 10;
        ctx.fillStyle = '#4b5563';
        rr(ctx, -30, 4, 60, 9, 3); ctx.fill();
        ctx.strokeStyle = '#6b7280';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const n = 5, y0 = 4, y1 = top + 4;
        ctx.moveTo(0, y0);
        for (let i = 0; i <= n; i++) {
          const yy = y0 + (y1 - y0) * (i / n);
          ctx.lineTo(i % 2 ? 16 : -16, yy);
        }
        ctx.lineTo(0, y1);
        ctx.stroke();
        rr(ctx, -32, top - 4, 64, 9, 4.5);
        ctx.fillStyle = col; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        rr(ctx, -28, top - 2, 56, 2.5, 1.2); ctx.fill();
        break;
      }
      case 'fan': {
        rr(ctx, -30, -36, 34, 72, 10);
        ctx.fillStyle = col; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        rr(ctx, -26, -32, 8, 64, 4); ctx.fill();
        // grille + hélice
        ctx.save();
        ctx.translate(2, 0);
        ctx.strokeStyle = shade(col, -0.35);
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, 30); ctx.stroke();
        const sp = opts.running ? time * 20 : 0.6;
        ctx.fillStyle = shade(col, 0.55);
        for (let i = 0; i < 3; i++) {
          const a = sp + i * Math.PI * 2 / 3;
          const yy = Math.sin(a) * 24;
          const w = Math.abs(Math.cos(a)) * 5 + 2;
          ctx.beginPath(); ctx.ellipse(4, yy * 0.95, w, 8, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = shade(col, -0.4);
        ctx.beginPath(); ctx.arc(4, 0, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        break;
      }
      case 'magnet': {
        // fer à cheval, pôles vers le haut (local -y)
        ctx.lineCap = 'butt';
        ctx.lineWidth = 13;
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(-14, -12); ctx.lineTo(-14, 4);
        ctx.arc(0, 4, 14, Math.PI, 0, true);
        ctx.lineTo(14, -12);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 4, 17, Math.PI * 0.95, Math.PI * 0.55, true); ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-20.5, -22, 13, 10);
        ctx.fillRect(7.5, -22, 13, 10);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-20.5, -14, 13, 2);
        ctx.fillRect(7.5, -14, 13, 2);
        break;
      }
      case 'portal': {
        const pulse = 1 + Math.sin(time * 4 + (o.side === 'B' ? 1.5 : 0)) * 0.04;
        ctx.save();
        ctx.scale(pulse, 1);
        const g = ctx.createLinearGradient(0, 0, 0, -26);
        g.addColorStop(0, col);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha *= 0.28;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, -6, 34, 20, 0, Math.PI, 0); ctx.fill();
        ctx.globalAlpha /= 0.28;
        ctx.lineWidth = 5;
        ctx.strokeStyle = col;
        ctx.beginPath(); ctx.ellipse(0, 0, 34, 9, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = shade(col, 0.75);
        ctx.beginPath(); ctx.ellipse(0, 0, 30, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        // flèche "sortie" discrète
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(-6, -15); ctx.lineTo(6, -15); ctx.closePath(); ctx.fill();
        break;
      }
      case 'star': {
        starPath(ctx, 0, 0, 15, 6.5);
        ctx.fillStyle = C.star; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#b45309'; ctx.stroke();
        break;
      }
      case '_start': {
        drawBallAt(ctx, 0, 0, 0, o.metal !== false);
        ctx.strokeStyle = 'rgba(63,70,84,0.5)';
        ctx.setLineDash([4, 4]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, PHYS.BALL_R + 7, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        break;
      }
      case '_goal': {
        ctx.fillStyle = 'rgba(34,197,94,0.25)';
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        break;
      }
    }
  }

  function drawBallAt(ctx, x, y, rot, metal) {
    const R = PHYS.BALL_R;
    ctx.save();
    ctx.translate(x, y);
    // ombre douce
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.beginPath(); ctx.ellipse(2, 3, R, R, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(-R * 0.4, -R * 0.45, 2, 0, 0, R);
    if (metal) {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#cfd6df');
      g.addColorStop(1, '#5d6776');
    } else {
      g.addColorStop(0, '#ffe2bd');
      g.addColorStop(0.4, '#e0a764');
      g.addColorStop(1, '#9a5b25');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(rot);
    ctx.strokeStyle = metal ? 'rgba(40,50,65,0.35)' : 'rgba(110,60,20,0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (metal) { ctx.moveTo(-R * 0.55, 0); ctx.lineTo(R * 0.55, 0); }
    else { ctx.arc(0, 0, R * 0.55, 0.3, 2.2); ctx.moveTo(R * 0.2, -R * 0.1); ctx.arc(0, 0, R * 0.3, 3.4, 5.2); }
    ctx.stroke();
    ctx.restore();
  }

  function drawTrail(ctx, trail, style) {
    if (!trail || trail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (style === 'ghost') {
      ctx.strokeStyle = 'rgba(71,85,105,0.32)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([2, 7]);
    } else {
      ctx.strokeStyle = 'rgba(71,85,105,0.16)';
      ctx.lineWidth = 3;
    }
    ctx.beginPath();
    let pen = false;
    for (const p of trail) {
      if (!p) { pen = false; continue; }
      if (!pen) { ctx.moveTo(p[0], p[1]); pen = true; } else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Icône d'inventaire
  function drawIcon(canvas, type, extra) {
    const dpr = Math.min(3, root.devicePixelRatio || 1);
    const w = canvas.clientWidth || 56, h = canvas.clientHeight || 44;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const s = { ramp: 0.2, platform: 0.3, spring: 0.55, fan: 0.48, magnet: 0.72, portal: 0.62, wall: 0.21, star: 1, _start: 1.1, _goal: 1 }[type] || 0.5;
    ctx.translate(w / 2, h / 2);
    ctx.scale(s, s);
    const o = Object.assign({ type, x: 0, y: 0, angle: 0 }, extra || {});
    if (type === 'ramp') o.angle = -0.35;
    if (type === 'wall') o.angle = 0;
    if (type === 'spring') o.y = 4;
    if (type === 'fan') o.x = 10;
    if (type === 'magnet') o.y = 4;
    if (type === 'portal') {
      drawObject(ctx, { type, x: -26, y: 8, angle: 0, side: 'A' }, { time: 0 });
      drawObject(ctx, { type, x: 26, y: 8, angle: 0, side: 'B' }, { time: 0 });
      return;
    }
    drawObject(ctx, o, { time: 0 });
  }

  T.render = {
    C, rr, drawBackground, drawNoBuild, drawWalls, drawGoal, drawStart, drawStars,
    drawFanField, drawMagnetField, drawObject, drawBallAt, drawTrail, drawIcon,
  };
})(typeof window !== 'undefined' ? window : globalThis);
