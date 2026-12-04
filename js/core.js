/* Trajectoires — moteur physique et définitions des objets.
   Code partagé entre le jeu (navigateur) et les tests (Node). */
(function (root) {
  'use strict';
  const T = root.T || (root.T = {});

  const W = 1200, H = 800;
  const PHYS = {
    W, H,
    G: 1500,          // gravité (px/s²)
    BALL_R: 14,
    DT: 1 / 480,      // pas fixe : simulation déterministe
    MAX_SPEED: 2400,
    AIR: 0.02,        // traînée de l'air (1/s)
    ROLL: 18,         // résistance au roulement (px/s²)
    STOP_SPEED: 7,
    STOP_TIME: 2.2,
    MAX_TIME: 45,
  };
  T.PHYS = PHYS;

  // ---------- Petits outils vectoriels ----------
  function rot(x, y, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [x * c - y * s, x * s + y * c];
  }
  function toWorld(o, lx, ly) {
    const r = rot(lx, ly, o.angle || 0);
    return [o.x + r[0], o.y + r[1]];
  }
  function toLocal(o, wx, wy) {
    return rot(wx - o.x, wy - o.y, -(o.angle || 0));
  }
  function distToSeg(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + dx * t, cy = ay + dy * t;
    return { d: Math.hypot(px - cx, py - cy), cx, cy };
  }
  T.util = { rot, toWorld, toLocal, distToSeg };

  // ---------- Définition des objets ----------
  // angle = rotation (radians, sens horaire à l'écran) depuis l'orientation par défaut.
  const TYPES = {
    ramp: {
      label: 'Rampe', color: '#3b82f6', len: 240, r: 6, e: 0.25, mu: 0.02,
      desc: 'Guide la bille. Surface lisse.',
    },
    platform: {
      label: 'Plateforme', color: '#b7791f', len: 140, r: 10, e: 0.05, mu: 0.5,
      desc: 'Surface adhérente qui amortit et freine la bille.',
    },
    spring: {
      label: 'Ressort', color: '#16a34a', power: 1050,
      desc: 'Propulse la bille dans la direction de son plateau.',
    },
    fan: {
      label: 'Ventilateur', color: '#0891b2', range: 380, halfW: 56, wind: 760, k: 4,
      desc: 'Pousse la bille dans son souffle.',
    },
    magnet: {
      label: 'Aimant', color: '#dc2626', range: 300, strength: 2600,
      desc: 'Attire les billes métalliques (pas le bois).',
    },
    portal: {
      label: 'Portail', color: '#7c3aed',
      desc: "Paire de portails : la bille entre par l'un et ressort par l'autre.",
    },
    wall: {
      label: 'Mur', color: '#475569', len: 200, r: 9, e: 0.3, mu: 0.04,
      desc: 'Paroi fixe (bac à sable).', sandboxOnly: true,
    },
    star: {
      label: 'Étoile', color: '#f59e0b', desc: 'Étoile bonus (bac à sable).', sandboxOnly: true,
    },
  };
  T.TYPES = TYPES;
  T.PLAYER_TYPES = ['ramp', 'platform', 'spring', 'fan', 'magnet', 'portal'];

  const WALL_E = 0.3, WALL_MU = 0.02;

  // Colliders (capsules) d'un objet en coordonnées monde.
  function objectColliders(o) {
    const t = TYPES[o.type];
    const out = [];
    const seg = (lax, lay, lbx, lby, r, e, mu, kind) => {
      const a = toWorld(o, lax, lay), b = toWorld(o, lbx, lby);
      out.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], r, e, mu, kind: kind || 'solid', obj: o });
    };
    const len = o.len || t.len;
    switch (o.type) {
      case 'ramp': case 'platform': case 'wall':
        seg(-len / 2, 0, len / 2, 0, t.r, t.e, t.mu);
        break;
      case 'spring':
        seg(-26, 0, 26, 0, 12, 0.2, 0.2, 'spring');
        break;
      case 'fan':
        seg(-14, -20, -14, 20, 16, 0.3, 0.2);
        break;
      case 'magnet':
        seg(0, 4, 0, 4, 19, 0.15, 0.4);
        break;
    }
    return out;
  }
  T.objectColliders = objectColliders;

  // Direction "avant" de l'objet (vecteur unitaire monde)
  function facing(o) {
    switch (o.type) {
      case 'fan': return rot(1, 0, o.angle || 0);
      default: return rot(0, -1, o.angle || 0); // ressort, aimant, portail
    }
  }
  T.facing = facing;

  // Rayon approximatif (pour la sélection et les contrôles)
  T.objectRadius = function (o) {
    const t = TYPES[o.type];
    if (t.len) return (o.len || t.len) / 2;
    if (o.type === 'fan') return 36;
    if (o.type === 'portal') return 36;
    return 32;
  };

  // Distance d'un point à la forme d'un objet (pour toucher)
  T.objectHitDistance = function (o, px, py) {
    const t = TYPES[o.type];
    if (t.len) {
      const len = o.len || t.len;
      const a = toWorld(o, -len / 2, 0), b = toWorld(o, len / 2, 0);
      return distToSeg(px, py, a[0], a[1], b[0], b[1]).d - t.r;
    }
    if (o.type === 'portal') {
      const a = toWorld(o, -32, 0), b = toWorld(o, 32, 0);
      return distToSeg(px, py, a[0], a[1], b[0], b[1]).d - 10;
    }
    if (o.type === 'fan') {
      const a = toWorld(o, -14, 0), b = toWorld(o, 10, 0);
      return distToSeg(px, py, a[0], a[1], b[0], b[1]).d - 24;
    }
    if (o.type === 'star') return Math.hypot(px - o.x, py - o.y) - 18;
    return Math.hypot(px - o.x, py - o.y) - 26;
  };

  // ---------- Monde ----------
  // Construit un monde de simulation à partir d'un niveau et des objets posés.
  function buildWorld(level, placed) {
    const colliders = [];
    const fans = [], magnets = [], portals = [], springs = [];
    (level.walls || []).forEach(w => {
      colliders.push({ ax: w.a[0], ay: w.a[1], bx: w.b[0], by: w.b[1], r: w.r == null ? 8 : w.r,
        e: w.e == null ? WALL_E : w.e, mu: w.mu == null ? WALL_MU : w.mu, kind: 'solid', obj: null });
    });
    (level.blocks || []).forEach(b => {
      const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
      const e = b.e == null ? WALL_E : b.e, mu = b.mu == null ? WALL_MU : b.mu;
      [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].forEach(s => {
        colliders.push({ ax: s[0], ay: s[1], bx: s[2], by: s[3], r: 0, e, mu, kind: 'solid', obj: null });
      });
    });
    const all = (level.fixed || []).map(o => Object.assign({ fixed: true }, o)).concat(placed || []);
    all.forEach(o => {
      if (o.type === 'star') return;
      objectColliders(o).forEach(c => colliders.push(c));
      if (o.type === 'fan') fans.push(o);
      if (o.type === 'magnet') magnets.push(o);
      if (o.type === 'portal') portals.push(o);
      if (o.type === 'spring') springs.push(o);
    });
    // Appariement des portails
    portals.forEach(p => {
      p.twin = portals.find(q => q !== p && q.pair === p.pair) || null;
    });
    const stars = (level.stars || []).map((s, i) => ({ x: s.x, y: s.y, id: i }));
    all.filter(o => o.type === 'star').forEach((s, i) => stars.push({ x: s.x, y: s.y, id: 'p' + i }));
    return { colliders, fans, magnets, portals, springs, stars, objects: all };
  }
  T.buildWorld = buildWorld;

  // ---------- Simulation ----------
  class Sim {
    constructor(level, placed) {
      this.level = level;
      this.world = buildWorld(level, placed);
      const b = level.ball;
      this.ball = { x: b.x, y: b.y, vx: b.vx || 0, vy: b.vy || 0, rot: 0, metal: b.metal !== false };
      this.time = 0;
      this.acc = 0;
      this.status = 'running';
      this.reason = '';
      this.collected = new Set();
      this.events = [];
      this.stillTime = 0;
      this.portalCooldown = 0;
      this.trail = [[b.x, b.y]];
      this.trailTick = 0;
      this.springCool = new Map();
    }

    // Avance de `seconds` secondes de temps simulé (pas fixes).
    advance(seconds) {
      this.acc += seconds;
      let n = 0;
      while (this.acc >= PHYS.DT && this.status === 'running' && n < 2000) {
        this.step();
        this.acc -= PHYS.DT;
        n++;
      }
    }

    step() {
      const dt = PHYS.DT;
      const b = this.ball, w = this.world, R = PHYS.BALL_R;
      this.time += dt;

      // Forces
      b.vy += PHYS.G * dt;
      for (const f of w.fans) {
        const t = TYPES.fan;
        const d = facing(f);
        const o = toWorld(f, 8, 0);
        const rx = b.x - o[0], ry = b.y - o[1];
        const s = rx * d[0] + ry * d[1];
        const lat = Math.abs(-rx * d[1] + ry * d[0]);
        if (s > -R && s < t.range && lat < t.halfW + R * 0.5) {
          const fall = 1 - 0.6 * Math.max(0, s) / t.range;
          const edge = lat < t.halfW - 10 ? 1 : Math.max(0, (t.halfW + R * 0.5 - lat) / (R * 0.5 + 10));
          const vd = b.vx * d[0] + b.vy * d[1];
          const a = t.k * (t.wind * fall - vd) * edge;
          if (a > 0) { b.vx += d[0] * a * dt; b.vy += d[1] * a * dt; }
        }
      }
      if (b.metal) {
        for (const m of w.magnets) {
          const t = TYPES.magnet;
          const pole = toWorld(m, 0, -12);
          const dx = pole[0] - b.x, dy = pole[1] - b.y;
          const d = Math.hypot(dx, dy);
          if (d < t.range && d > 1) {
            const a = t.strength * (1 - d / t.range);
            b.vx += dx / d * a * dt; b.vy += dy / d * a * dt;
          }
        }
      }
      const drag = 1 - PHYS.AIR * dt;
      b.vx *= drag; b.vy *= drag;
      let sp = Math.hypot(b.vx, b.vy);
      if (sp > PHYS.MAX_SPEED) { b.vx *= PHYS.MAX_SPEED / sp; b.vy *= PHYS.MAX_SPEED / sp; }

      // Intégration
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Collisions
      let contact = false;
      for (let iter = 0; iter < 2; iter++) {
        for (const c of w.colliders) {
          const q = distToSeg(b.x, b.y, c.ax, c.ay, c.bx, c.by);
          const minD = c.r + R;
          if (q.d >= minD) continue;
          let nx, ny;
          if (q.d > 1e-6) { nx = (b.x - q.cx) / q.d; ny = (b.y - q.cy) / q.d; }
          else {
            const sx = c.bx - c.ax, sy = c.by - c.ay, sl = Math.hypot(sx, sy) || 1;
            nx = sy / sl; ny = -sx / sl;
            if (ny > 0) { nx = -nx; ny = -ny; }
          }
          const pen = minD - q.d;
          b.x += nx * pen; b.y += ny * pen;
          const vn = b.vx * nx + b.vy * ny;
          contact = true;
          if (c.kind === 'spring' && c.obj) {
            const sn = facing(c.obj);
            const cool = this.springCool.get(c.obj) || 0;
            if (nx * sn[0] + ny * sn[1] > 0.55 && this.time - cool > 0.12) {
              const vs = b.vx * sn[0] + b.vy * sn[1];
              const power = c.obj.power || TYPES.spring.power;
              b.vx += sn[0] * (power - vs);
              b.vy += sn[1] * (power - vs);
              this.springCool.set(c.obj, this.time);
              this.events.push({ type: 'spring', obj: c.obj, x: b.x, y: b.y });
              continue;
            }
          }
          if (vn < 0) {
            let tx = b.vx - vn * nx, ty = b.vy - vn * ny;
            const newVn = -vn > 90 ? -vn * c.e : 0;
            const dvn = newVn - vn;
            const tl = Math.hypot(tx, ty);
            if (tl > 0) {
              const drop = Math.min(tl, c.mu * dvn);
              tx -= tx / tl * drop; ty -= ty / tl * drop;
            }
            b.vx = tx + nx * newVn; b.vy = ty + ny * newVn;
            if (-vn > 260 && iter === 0) this.events.push({ type: 'bump', x: b.x - nx * R, y: b.y - ny * R, power: -vn });
          }
        }
      }
      if (contact) {
        sp = Math.hypot(b.vx, b.vy);
        if (sp > 0) {
          const k = Math.max(0, sp - PHYS.ROLL * dt) / sp;
          b.vx *= k; b.vy *= k;
        }
      }

      // Portails
      if (this.portalCooldown > 0) this.portalCooldown -= dt;
      else {
        for (const p of w.portals) {
          if (!p.twin) continue;
          const l = toLocal(p, b.x, b.y); // local : x le long de l'ouverture, y = -normale
          const n = facing(p);
          const vn = b.vx * n[0] + b.vy * n[1];
          if (Math.abs(l[0]) < 34 && l[1] > -18 && l[1] < 14 && vn < 0) {
            const q = p.twin;
            const da = (q.angle || 0) - (p.angle || 0) + Math.PI;
            let v = rot(b.vx, b.vy, da);
            const s = Math.hypot(v[0], v[1]);
            const minS = 160;
            const qn = facing(q);
            if (s < minS) { v = [qn[0] * minS, qn[1] * minS]; }
            const lateral = rot(-l[0], 0, q.angle || 0);
            this.events.push({ type: 'portal', x: p.x, y: p.y, obj: p });
            b.x = q.x + qn[0] * (R + 8) + lateral[0] * 0.5;
            b.y = q.y + qn[1] * (R + 8) + lateral[1] * 0.5;
            b.vx = v[0]; b.vy = v[1];
            this.events.push({ type: 'portal', x: q.x, y: q.y, obj: q });
            this.portalCooldown = 0.12;
            this.trail.push(null);
            break;
          }
        }
      }

      b.rot += b.vx * dt / R;

      // Étoiles
      for (const s of w.stars) {
        if (this.collected.has(s.id)) continue;
        if (Math.hypot(s.x - b.x, s.y - b.y) < R + 16) {
          this.collected.add(s.id);
          this.events.push({ type: 'star', x: s.x, y: s.y });
        }
      }

      // Trace
      if (++this.trailTick % 8 === 0) this.trail.push([b.x, b.y]);

      // Fin de partie
      const g = this.level.goal;
      if (g && b.x > g.x && b.x < g.x + g.w && b.y > g.y && b.y < g.y + g.h) {
        this.status = 'won';
        this.events.push({ type: 'goal', x: b.x, y: b.y });
        this.trail.push([b.x, b.y]);
        return;
      }
      if (b.x < -60 || b.x > W + 60 || b.y > H + 60 || b.y < -700) {
        this.status = 'lost'; this.reason = 'La bille est sortie du décor.';
        return;
      }
      if (Math.hypot(b.vx, b.vy) < PHYS.STOP_SPEED) {
        this.stillTime += dt;
        if (this.stillTime > PHYS.STOP_TIME) { this.status = 'lost'; this.reason = "La bille s'est arrêtée."; }
      } else this.stillTime = 0;
      if (this.time > PHYS.MAX_TIME) { this.status = 'lost'; this.reason = 'Temps écoulé.'; }
    }
  }
  T.Sim = Sim;

  // Note sur 3 étoiles selon le nombre d'objets utilisés
  T.rateStars = function (level, used) {
    const par = level.par || [1, 2];
    if (used <= par[0]) return 3;
    if (used <= par[1]) return 2;
    return 1;
  };

  // Compte les objets posés (une paire de portails compte pour un)
  T.countUsed = function (placed) {
    let n = 0;
    const pairs = new Set();
    placed.forEach(o => {
      if (o.type === 'portal') { if (!pairs.has(o.pair)) { pairs.add(o.pair); n++; } }
      else n++;
    });
    return n;
  };

  if (typeof module !== 'undefined') module.exports = T;
})(typeof window !== 'undefined' ? window : globalThis);
