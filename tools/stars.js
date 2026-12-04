// Outil de conception : place les étoiles bonus sur une variante gagnante
// qui s'écarte de la solution de référence, et produit la solution « preuve ».
//   node tools/stars.js <id> [essais]   → JSON { id, stars, proof }
'use strict';
const path = require('path');
require(path.join(__dirname, '../js/core.js'));
require(path.join(__dirname, '../js/levels.js'));
const T = globalThis.T;
const { toWorld } = T.util;
const DEG = Math.PI / 180;
const [id, nArg] = process.argv.slice(2);
const lv = T.LEVELS.find(l => l.id === id);
const N = +nArg || 2500;
const NS = lv.stars.length;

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
const bare = Object.assign({}, lv, { stars: [] });
function trail(sol) {
  const s = new T.Sim(bare, JSON.parse(JSON.stringify(sol)));
  while (s.status === 'running') s.advance(1 / 30);
  if (s.status !== 'won') return null;
  // trace dense (points tous les ~10 px)
  const out = [];
  let prev = null;
  for (const p of s.trail) {
    if (!p) { prev = null; continue; }
    if (prev) {
      const d = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      const n = Math.ceil(d / 10);
      for (let k = 1; k <= n; k++) out.push([prev[0] + (p[0] - prev[0]) * k / n, prev[1] + (p[1] - prev[1]) * k / n]);
    } else out.push(p);
    prev = p;
  }
  return out;
}
const r5 = v => Math.round(v / 5) * 5;
const ref = lv.solution;
const refTr = trail(ref);
const winners = [];
for (let i = 0; i < N; i++) {
  const c = JSON.parse(JSON.stringify(ref));
  const moves = 1 + Math.floor(Math.random() * 2);
  for (let m = 0; m < moves; m++) {
    const o = c[Math.floor(Math.random() * c.length)];
    const big = Math.random() < 0.4 ? 3 : 1;
    o.x = r5(o.x + (Math.random() - 0.5) * 50 * big);
    o.y = r5(o.y + (Math.random() - 0.5) * 50 * big);
    o.angle = Math.round((o.angle / DEG + (Math.random() - 0.5) * 16 * big) / 5) * 5 * DEG;
  }
  if (!c.every(valid)) continue;
  const tr = trail(c);
  if (tr) winners.push({ sol: c, tr });
}
const g = lv.goal, gx = g.x + g.w / 2, gy = g.y + g.h / 2;
const farFromRef = p => !refTr.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 75);
const okPt = p => Math.hypot(p[0] - lv.ball.x, p[1] - lv.ball.y) > 130 && Math.hypot(p[0] - gx, p[1] - gy) > 110 &&
  p[0] > 30 && p[0] < 1170 && p[1] > 30 && p[1] < 770 && !(p[0] > g.x - 20 && p[0] < g.x + g.w + 20 && p[1] > g.y - 20 && p[1] < g.y + g.h + 20);
let best = null;
for (const wn of winners) {
  const far = wn.tr.filter(p => okPt(p) && farFromRef(p));
  if (far.length < 3) continue;
  // privilégier une variante pas trop rare : compter les autres gagnants qui passent par ses points éloignés
  const mid = far[Math.floor(far.length / 2)];
  const share = winners.filter(w2 => w2.tr.some(q => Math.hypot(q[0] - mid[0], q[1] - mid[1]) < 24)).length / winners.length;
  const score = Math.min(far.length, 40) * (share > 0.02 ? 1 : 0.3);
  if (!best || score > best.score) best = { wn, far, score, share };
}
let stars = [], proof = null;
if (best) {
  const far = best.far;
  for (let k = 0; k < far.length && stars.length < NS; k++) {
    const idx = Math.floor((k * 7919) % far.length);
    const p = far[Math.floor(far.length * (stars.length + 0.5) / NS)] || far[idx];
    if (stars.every(s => Math.hypot(s[0] - p[0], s[1] - p[1]) > 140)) stars.push(p);
    else {
      const alt = far.find(q => stars.every(s => Math.hypot(s[0] - q[0], s[1] - q[1]) > 140));
      if (alt) stars.push(alt); else break;
    }
  }
  proof = best.wn.sol;
}
// compléter sur la trajectoire de référence si besoin
const refPts = refTr.filter(okPt);
while (stars.length < NS && refPts.length) {
  const p = refPts.find(q => stars.every(s => Math.hypot(s[0] - q[0], s[1] - q[1]) > 140));
  if (!p) break;
  stars.push(p);
}
stars = stars.map(p => ({ x: Math.round(p[0]), y: Math.round(p[1]) }));
// vérification
const lv2 = Object.assign({}, lv, { stars });
const check = sol => { const s = new T.Sim(lv2, JSON.parse(JSON.stringify(sol))); while (s.status === 'running') s.advance(1 / 30); return s.status === 'won' ? s.collected.size : -1; };
const got = proof ? check(proof) : check(ref);
console.log(JSON.stringify({ id, stars, proof: proof || ref, winners: winners.length, got, share: best && best.share }));
