// Vérifie les 30 niveaux : la solution de référence gagne, le niveau vide échoue,
// les objets respectent l'inventaire et les zones interdites.
// Usage : node tools/check.js            (tous les niveaux)
//         node tools/check.js 2-3 trace  (trajectoire détaillée)
'use strict';
const path = require('path');
require(path.join(__dirname, '../js/core.js'));
require(path.join(__dirname, '../js/levels.js'));
const T = globalThis.T;
const { toWorld } = T.util;

function samplePoints(o) {
  const t = T.TYPES[o.type] || {};
  const pts = [[o.x, o.y]];
  if (t.len) for (let k = -0.5; k <= 0.5001; k += 0.125) pts.push(toWorld(o, t.len * k, 0));
  else if (o.type === 'portal' || o.type === 'spring') pts.push(toWorld(o, -30, 0), toWorld(o, 30, 0));
  else if (o.type === 'fan') pts.push(toWorld(o, -26, -30), toWorld(o, -26, 30), toWorld(o, 4, -30), toWorld(o, 4, 30));
  return pts;
}
function validity(level, o) {
  for (const p of samplePoints(o)) {
    if (p[0] < 6 || p[0] > T.PHYS.W - 6 || p[1] < 6 || p[1] > T.PHYS.H - 6) return 'hors décor';
    for (const z of level.noBuild || []) if (p[0] > z.x && p[0] < z.x + z.w && p[1] > z.y && p[1] < z.y + z.h) return 'zone interdite';
  }
  if (T.objectHitDistance(o, level.ball.x, level.ball.y) < T.PHYS.BALL_R + 4) return 'sur le départ';
  return null;
}
function run(level, placed, trace) {
  const s = new T.Sim(level, JSON.parse(JSON.stringify(placed)));
  let next = 0;
  while (s.status === 'running') {
    s.advance(1 / 60);
    if (trace && s.time >= next) {
      next += 0.1;
      const b = s.ball;
      console.log(`t=${s.time.toFixed(2)} x=${b.x.toFixed(0)} y=${b.y.toFixed(0)} vx=${b.vx.toFixed(0)} vy=${b.vy.toFixed(0)}`);
    }
  }
  return s;
}

const args = process.argv.slice(2);
const only = args[0];
let fails = 0;
T.LEVELS.forEach((lv, i) => {
  if (only && lv.id !== only) return;
  const issues = [];
  const sol = lv.solution || [];
  const empty = run(lv, []);
  if (empty.status === 'won') issues.push('GAGNE SANS OBJET');
  const s = run(lv, sol, args[1] === 'trace');
  if (s.status !== 'won') issues.push('solution échoue (' + s.reason + ` x=${s.ball.x.toFixed(0)} y=${s.ball.y.toFixed(0)})`);
  const used = T.countUsed(sol);
  if (used > lv.par[0]) issues.push(`solution ${used} objets > par ${lv.par[0]}`);
  const counts = {};
  sol.forEach(o => { counts[o.type] = (counts[o.type] || 0) + (o.type === 'portal' ? 0.5 : 1); });
  for (const k in counts) if (counts[k] > (lv.inventory[k] || 0)) issues.push(`trop de ${k}`);
  sol.forEach(o => { const v = validity(lv, o); if (v) issues.push(`${o.type} ${v}`); });
  const nb = (lv.stars || []).length;
  let got = new Set(s.collected);
  if (lv.proof) {
    const ps = run(lv, lv.proof);
    if (ps.status !== 'won') issues.push('preuve échoue');
    ps.collected.forEach(x => got.add(x));
    lv.proof.forEach(o => { const v = validity(lv, o); if (v) issues.push(`preuve ${o.type} ${v}`); });
  }
  if (nb && got.size < nb) issues.push(`étoiles non prouvées ${got.size}/${nb}`);
  got = got.size;
  if (issues.length) fails++;
  console.log(`${issues.length ? '✗' : '✓'} ${lv.id.padEnd(4)} ${lv.name.padEnd(26)} t=${s.time.toFixed(1)}s bonus ${got}/${nb} ${issues.join(' | ')}`);
});
console.log(fails ? `\n${fails} niveau(x) en échec` : '\nTous les niveaux sont valides.');
process.exitCode = fails ? 1 : 0;
