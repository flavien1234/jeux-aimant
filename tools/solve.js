// Outil de conception : recherche aléatoire / affinage de solutions.
//   node tools/solve.js <id> random <type,type,...> [essais]
//   node tools/solve.js <id> refine [essais]      (part de level.solution, cherche aussi les étoiles)
'use strict';
const path = require('path');
require(path.join(__dirname, '../js/core.js'));
require(path.join(__dirname, '../js/levels.js'));
const T = globalThis.T;
const { toWorld } = T.util;
const DEG = Math.PI / 180;

const [id, mode, a3, a4] = process.argv.slice(2);
const lv = T.LEVELS.find(l => l.id === id);
if (!lv) { console.error('niveau inconnu'); process.exit(1); }

function pts(o) {
  const t = T.TYPES[o.type] || {};
  const p = [[o.x, o.y]];
  if (t.len) for (let k = -0.5; k <= 0.5001; k += 0.125) p.push(toWorld(o, t.len * k, 0));
  else if (o.type === 'portal' || o.type === 'spring') p.push(toWorld(o, -30, 0), toWorld(o, 30, 0));
  else if (o.type === 'fan') p.push(toWorld(o, -26, -30), toWorld(o, -26, 30), toWorld(o, 4, -30), toWorld(o, 4, 30));
  return p;
}
function valid(o) {
  for (const p of pts(o)) {
    if (p[0] < 6 || p[0] > 1194 || p[1] < 6 || p[1] > 794) return false;
    for (const z of lv.noBuild || []) if (p[0] > z.x && p[0] < z.x + z.w && p[1] > z.y && p[1] < z.y + z.h) return false;
  }
  return T.objectHitDistance(o, lv.ball.x, lv.ball.y) >= T.PHYS.BALL_R + 4;
}
function score(placed, wantStars) {
  if (!placed.every(valid)) return { v: -1e9, won: false, st: 0 };
  const s = new T.Sim(lv, JSON.parse(JSON.stringify(placed)));
  const g = lv.goal;
  const gx = g.x + g.w / 2, gy = g.y + g.h / 2;
  let md = Infinity;
  while (s.status === 'running') {
    s.advance(1 / 30);
    md = Math.min(md, Math.hypot(s.ball.x - gx, s.ball.y - gy));
  }
  const st = s.collected.size;
  if (s.status === 'won') return { v: 10000 + (wantStars ? st * 3000 : 0) - s.time, won: true, st, t: s.time };
  return { v: -md, won: false, st };
}
const r5 = v => Math.round(v / 5) * 5;
function rnd(type, pair, side) {
  for (let k = 0; k < 200; k++) {
    const o = { type, x: r5(40 + Math.random() * 1120), y: r5(40 + Math.random() * 720), angle: Math.round((Math.random() * 360 - 180) / 5) * 5 * DEG };
    if (type === 'ramp' || type === 'platform') o.angle = Math.round((Math.random() * 120 - 60) / 5) * 5 * DEG;
    if (pair) { o.pair = pair; o.side = side; }
    if (valid(o)) return o;
  }
  return null;
}
function fmt(sol) {
  return '[' + sol.map(o => {
    let deg = Math.round(o.angle / DEG); deg = ((deg + 180) % 360 + 360) % 360 - 180;
    return `{ type: '${o.type}', x: ${o.x}, y: ${o.y}, angle: ${deg} * D${o.pair ? `, pair: '${o.pair}', side: '${o.side}'` : ''} }`;
  }).join(',\n  ') + ']';
}

function trailOf(placed) {
  const lv2 = Object.assign({}, lv, { stars: [] });
  const s = new T.Sim(lv2, JSON.parse(JSON.stringify(placed)));
  while (s.status === 'running') s.advance(1 / 30);
  return s.status === 'won' ? s.trail.filter(Boolean) : null;
}
function randomSol(types) {
  const sol = [];
  for (let k = 0; k < types.length; k++) {
    const t = types[k];
    if (t === 'portal') { const a = rnd('portal', 'q' + k, 'A'), b = rnd('portal', 'q' + k, 'B'); if (!a || !b) return null; sol.push(a, b); }
    else { const o = rnd(t); if (!o) return null; sol.push(o); }
  }
  return sol;
}
if (mode === 'design') {
  // node tools/solve.js <id> design <types> [essais] [nbEtoiles]
  const types = a3.split(',');
  const N = +a4 || 4000, NS = +process.argv[6] || 1;
  const wins = [];
  if (lv.solution) { const tr = trailOf(lv.solution); if (tr) wins.push({ sol: lv.solution, tr }); }
  for (let i = 0; i < N; i++) {
    const sol = randomSol(types);
    if (!sol) continue;
    const tr = trailOf(sol);
    if (tr) wins.push({ sol, tr });
  }
  console.log('victoires', wins.length, '/', N);
  if (!wins.length) process.exit(0);
  const near = (tr, p) => tr.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 26);
  const g = lv.goal, gx = g.x + g.w / 2, gy = g.y + g.h / 2;
  const cands = [];
  wins.forEach(wn => wn.tr.forEach((p, k) => { if (k % 4 === 0) cands.push(p); }));
  const chosen = [];
  for (let n = 0; n < NS; n++) {
    let best = null;
    for (let k = 0; k < cands.length; k += Math.max(1, Math.floor(cands.length / 1500))) {
      const p = cands[k];
      if (Math.hypot(p[0] - lv.ball.x, p[1] - lv.ball.y) < 150 || Math.hypot(p[0] - gx, p[1] - gy) < 140) continue;
      if (p[1] < 30 || p[0] < 30 || p[0] > 1170 || p[1] > 770) continue;
      if (chosen.some(c => Math.hypot(c[0] - p[0], c[1] - p[1]) < 200)) continue;
      const f = wins.filter(wn => near(wn.tr, p)).length / wins.length;
      const sc = Math.abs(f - 0.15);
      if (f > 0 && (!best || sc < best.sc)) best = { p, f, sc };
    }
    if (!best) break;
    chosen.push([Math.round(best.p[0] / 5) * 5, Math.round(best.p[1] / 5) * 5]);
    console.log('étoile', chosen[chosen.length - 1], 'part des solutions :', best.f.toFixed(2));
  }
  const all = wins.find(wn => chosen.every(c => near(wn.tr, c)));
  const plain = wins[0];
  console.log('solution de base :');
  console.log(fmt(plain.sol));
  if (all) { console.log('solution avec toutes les étoiles :'); console.log(fmt(all.sol)); }
  console.log('stars: [' + chosen.map(c => `{ x: ${c[0]}, y: ${c[1]} }`).join(', ') + ']');
} else if (mode === 'random') {
  const types = a3.split(',');
  const N = +a4 || 3000;
  let best = null, wins = 0;
  for (let i = 0; i < N; i++) {
    const sol = [];
    let ok = true;
    types.forEach((t, k) => {
      if (t === 'portal') { const a = rnd('portal', 'q' + k, 'A'), b = rnd('portal', 'q' + k, 'B'); if (!a || !b) ok = false; else sol.push(a, b); }
      else { const o = rnd(t); if (!o) ok = false; else sol.push(o); }
    });
    if (!ok) continue;
    const sc = score(sol, true);
    if (sc.won) wins++;
    if (!best || sc.v > best.sc.v) best = { sol, sc };
  }
  console.log(`victoires : ${wins}/${N}`, best.sc);
  console.log(fmt(best.sol));
} else if (mode === 'refine') {
  const N = +a3 || 2000;
  let cur = JSON.parse(JSON.stringify(lv.solution));
  cur = cur.map(o => valid(o) ? o : Object.assign(rnd(o.type, o.pair, o.side), {}));
  if (process.argv[5] === 'random') cur = cur.map(o => rnd(o.type, o.pair, o.side));
  let sc = score(cur, true);
  console.log('départ', sc);
  for (let i = 0; i < N; i++) {
    const c = JSON.parse(JSON.stringify(cur));
    const k = Math.floor(Math.random() * c.length);
    const o = c[k];
    const big = Math.random() < 0.3 ? 4 : 1;
    o.x = r5(o.x + (Math.random() - 0.5) * 40 * big);
    o.y = r5(o.y + (Math.random() - 0.5) * 40 * big);
    if (Math.random() < 0.5) o.angle = Math.round((o.angle / DEG + (Math.random() - 0.5) * 20 * big) / 5) * 5 * DEG;
    if (!valid(o)) continue;
    const s2 = score(c, true);
    if (s2.v >= sc.v) { cur = c; sc = s2; }
  }
  console.log('fin', sc);
  console.log(fmt(cur));
}
