/* Trajectoires — interface, interactions tactiles, boucle de jeu */
(function () {
  'use strict';
  const T = window.T;
  const { PHYS, TYPES, render: R } = T;
  const { toWorld, distToSeg } = T.util;
  const LEVELS = T.LEVELS, CHAPTERS = T.CHAPTERS;
  const $ = s => document.querySelector(s);
  const DEG = Math.PI / 180;

  // ============ Sauvegarde ============
  const SAVE_KEY = 'trajectoires.save.v1';
  function freshSave() { return { levels: {}, layouts: {}, sandbox: null, speed: 1, seenTips: {} }; }
  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      return Object.assign(freshSave(), s || {});
    } catch (e) { return freshSave(); }
  }
  let save = loadSave();
  let saveTimer = null;
  function persist(now) {
    clearTimeout(saveTimer);
    const write = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* stockage plein ou privé */ } };
    if (now) write(); else saveTimer = setTimeout(write, 250);
  }
  window.addEventListener('pagehide', () => persist(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) persist(true); });

  function levelRecord(id) { return save.levels[id] || null; }
  function isUnlocked(i) { return i === 0 || !!levelRecord(LEVELS[i - 1].id) || !!levelRecord(LEVELS[i].id); }
  function totals() {
    let stars = 0, bonus = 0, bonusMax = 0, done = 0;
    LEVELS.forEach(l => {
      const r = levelRecord(l.id);
      bonusMax += (l.stars || []).length;
      if (r) { stars += r.stars; bonus += (r.bonus || []).length; done++; }
    });
    return { stars, bonus, bonusMax, done };
  }

  // ============ Écrans ============
  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    running = id === 'screen-game';
    if (running) {
      resize(); lastTs = 0; requestAnimationFrame(frame);
      document.querySelectorAll('.inv-item').forEach(el => R.drawIcon(el.querySelector('canvas'), el.dataset.type));
    }
    if (id === 'screen-menu') drawMenu();
  }

  function drawMenu() {
    const t = totals();
    $('#menu-stats').textContent = t.done
      ? `★ ${t.stars} / ${LEVELS.length * 3}   ·   étoiles bonus ${t.bonus} / ${t.bonusMax}   ·   ${t.done} / ${LEVELS.length} niveaux`
      : `${LEVELS.length} niveaux en ${CHAPTERS.length} chapitres`;
    $('#btn-play').textContent = t.done ? 'Continuer' : 'Jouer';
    drawMenuArt();
  }

  // Petite scène décorative sur le menu
  let menuAnim = 0;
  function drawMenuArt() {
    const cv = $('#menu-art');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext('2d');
    cancelAnimationFrame(menuAnim);
    const t0 = performance.now();
    const loop = (ts) => {
      if (!$('#screen-menu').classList.contains('active')) return;
      const t = (ts - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const s = Math.min(w / 560, h / 200);
      ctx.translate((w - 560 * s) / 2, (h - 200 * s) / 2);
      ctx.scale(s, s);
      R.drawObject(ctx, { type: 'ramp', x: 130, y: 70, angle: 0.32 }, {});
      R.drawObject(ctx, { type: 'spring', x: 280, y: 160, angle: -0.25 }, { anim: Math.max(0, Math.sin(t * 2.4)) * 0.6 });
      R.drawObject(ctx, { type: 'fan', x: 470, y: 150, angle: Math.PI }, { time: t, running: true });
      R.drawObject(ctx, { type: 'magnet', x: 400, y: 50, angle: Math.PI }, {});
      R.drawObject(ctx, { type: 'portal', x: 210, y: 175, angle: 0, side: 'A' }, { time: t });
      R.drawGoal(ctx, { x: 500, y: 30, w: 50, h: 46 }, t);
      // bille sur une courbe
      const u = (t * 0.22) % 1;
      const bx = 40 + u * 460, by = 50 + Math.sin(u * Math.PI * 2.2) * 40 + u * 30;
      ctx.globalAlpha = 0.25;
      ctx.strokeStyle = '#475569'; ctx.setLineDash([2, 7]); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k <= u; k += 0.01) {
        const x = 40 + k * 460, y = 50 + Math.sin(k * Math.PI * 2.2) * 40 + k * 30;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      R.drawBallAt(ctx, bx, by, t * 6, true);
      menuAnim = requestAnimationFrame(loop);
    };
    menuAnim = requestAnimationFrame(loop);
  }

  function buildLevelList() {
    const list = $('#levels-list');
    list.innerHTML = '';
    const t = totals();
    $('#levels-stats').textContent = `★ ${t.stars} / ${LEVELS.length * 3}  ·  bonus ${t.bonus} / ${t.bonusMax}`;
    CHAPTERS.forEach((ch, ci) => {
      const sec = document.createElement('section');
      sec.className = 'chapter';
      const lv = LEVELS.map((l, i) => ({ l, i })).filter(x => x.l.chapter === ci);
      const chStars = lv.reduce((s, x) => s + ((levelRecord(x.l.id) || {}).stars || 0), 0);
      sec.innerHTML = `<div class="chapter-head"><h3>${ci + 1}. ${ch.name}</h3><span class="ch-desc">${ch.desc}</span>
        <span class="ch-stars">★ ${chStars} / ${lv.length * 3}</span></div><div class="level-grid"></div>`;
      const grid = sec.querySelector('.level-grid');
      lv.forEach(({ l, i }) => {
        const rec = levelRecord(l.id);
        const unlocked = isUnlocked(i);
        const b = document.createElement('button');
        b.className = 'level-tile' + (unlocked ? '' : ' locked');
        const st = rec ? rec.stars : 0;
        const nb = (l.stars || []).length;
        const got = rec ? (rec.bonus || []).length : 0;
        b.innerHTML = `<span class="accent" style="background:${ch.color}"></span>
          <span class="num">${l.id}</span><span class="name">${l.name}</span>
          <span class="stars">${[0, 1, 2].map(k => `<span class="${k < st ? 'on' : ''}">★</span>`).join('')}</span>
          ${nb ? `<span class="bonus ${got === nb ? 'full' : ''}">✦ ${got}/${nb}</span>` : ''}`;
        if (unlocked) b.addEventListener('click', () => openLevel(i));
        grid.appendChild(b);
      });
      list.appendChild(sec);
    });
    const sb = document.createElement('div');
    sb.className = 'sandbox-tile';
    sb.innerHTML = '<button class="btn btn-big" style="width:100%">Bac à sable — construire librement</button>';
    sb.firstChild.addEventListener('click', openSandbox);
    list.appendChild(sb);
  }

  // ============ État du jeu ============
  const G = {
    level: null, index: -1, sandbox: false,
    placed: [], inventory: {},
    mode: 'edit', sim: null, selected: null,
    history: [], lastTrail: null,
    hints: 0, particles: [], anims: new Map(),
    time: 0, speed: save.speed || 1,
    view: { scale: 1, ox: 0, oy: 0, dpr: 1 },
    drag: null, nextId: 1, winShown: false, endHandled: false,
  };
  let running = false, lastTs = 0;
  const canvas = $('#canvas');
  const ctx = canvas.getContext('2d');

  function clonePlaced(list) {
    return list.map(o => {
      const c = { id: o.id, type: o.type, x: o.x, y: o.y, angle: o.angle || 0 };
      if (o.pair != null) { c.pair = o.pair; c.side = o.side; c.pairIndex = o.pairIndex; }
      return c;
    });
  }

  function openLevel(i) {
    const lv = LEVELS[i];
    G.level = lv; G.index = i; G.sandbox = false;
    G.inventory = Object.assign({}, lv.inventory);
    G.placed = clonePlaced(save.layouts[lv.id] || []);
    G.nextId = G.placed.reduce((m, o) => Math.max(m, o.id || 0), 0) + 1;
    resetSession();
    $('#level-title').textContent = `${lv.id} · ${lv.name}`;
    const par = lv.par;
    $('#level-goal').textContent = `★★★ avec ${par[0]} objet${par[0] > 1 ? 's' : ''} max · ★★ avec ${par[1]}` +
      ((lv.stars || []).length ? ` · ✦ ${lv.stars.length} bonus` : '');
    $('#btn-hint').hidden = !(lv.solution && lv.solution.length);
    $('#btn-ball').hidden = true;
    show('screen-game');
    if (lv.tip) showTip(lv.tip);
    else hideTip();
  }

  function sandboxLevel() {
    const sb = save.sandbox || {
      ball: { x: 110, y: 110, vx: 0, vy: 0, metal: true },
      goal: { x: 1030, y: 640, w: 110, h: 90 },
      placed: [
        { id: 1, type: 'ramp', x: 190, y: 230, angle: 25 * DEG },
        { id: 2, type: 'wall', x: 1085, y: 740, angle: 0 },
      ],
    };
    save.sandbox = sb;
    return sb;
  }

  function openSandbox() {
    const sb = sandboxLevel();
    G.sandbox = true; G.index = -1;
    G.level = {
      id: 'sandbox', name: 'Bac à sable', ball: sb.ball, goal: sb.goal,
      walls: [], blocks: [], fixed: [], stars: [], noBuild: [], par: [99, 99],
    };
    G.inventory = {};
    ['ramp', 'platform', 'spring', 'fan', 'magnet', 'portal', 'wall', 'star'].forEach(t => { G.inventory[t] = Infinity; });
    G.placed = clonePlaced(sb.placed);
    G.nextId = G.placed.reduce((m, o) => Math.max(m, o.id || 0), 0) + 1;
    resetSession();
    $('#level-title').textContent = 'Bac à sable';
    $('#level-goal').textContent = 'Tous les objets, sans limite. Déplace aussi la bille et le drapeau.';
    $('#btn-hint').hidden = true;
    $('#btn-ball').hidden = false;
    updateBallBtn();
    show('screen-game');
    hideTip();
  }

  function resetSession() {
    G.mode = 'edit'; G.sim = null; G.selected = null; G.history = []; G.lastTrail = null;
    G.hints = 0; G.particles = []; G.anims = new Map(); G.drag = null; G.winShown = false;
    $('#modal-win').hidden = true;
    buildInventory();
    updateUI();
  }

  function storeLayout() {
    if (G.sandbox) {
      save.sandbox.placed = clonePlaced(G.placed);
      save.sandbox.ball = G.level.ball;
      save.sandbox.goal = G.level.goal;
    } else {
      save.layouts[G.level.id] = clonePlaced(G.placed);
    }
    persist();
  }

  // ============ Inventaire ============
  function usedOf(type) {
    if (type === 'portal') return new Set(G.placed.filter(o => o.type === 'portal').map(o => o.pair)).size;
    return G.placed.filter(o => o.type === type).length;
  }
  function remaining(type) { return (G.inventory[type] || 0) - usedOf(type); }

  function buildInventory() {
    const inv = $('#inventory');
    inv.innerHTML = '';
    const order = ['ramp', 'platform', 'spring', 'fan', 'magnet', 'portal', 'wall', 'star'];
    order.filter(t => G.inventory[t]).forEach(type => {
      const el = document.createElement('div');
      el.className = 'inv-item';
      el.dataset.type = type;
      el.innerHTML = `<canvas></canvas><span class="inv-label">${TYPES[type].label}</span><span class="inv-count"></span>`;
      inv.appendChild(el);
      requestAnimationFrame(() => R.drawIcon(el.querySelector('canvas'), type));
      el.addEventListener('pointerdown', e => trayDown(e, type, el));
    });
    updateInventory();
  }
  function updateInventory() {
    document.querySelectorAll('.inv-item').forEach(el => {
      const r = remaining(el.dataset.type);
      el.querySelector('.inv-count').textContent = r === Infinity ? '∞' : r;
      el.classList.toggle('empty', r <= 0);
    });
  }

  // ============ Interface ============
  function updateUI() {
    const sim = G.mode === 'sim';
    const bt = $('#btn-test');
    bt.innerHTML = sim ? '✎ Modifier' : '▶ Tester';
    bt.classList.toggle('sim', sim);
    $('#btn-restart').disabled = !sim;
    $('#btn-undo').disabled = sim || !G.history.length;
    $('#btn-reset').disabled = sim || !G.placed.length;
    $('#inventory').style.opacity = sim ? 0.45 : 1;
    $('#inventory').style.pointerEvents = sim ? 'none' : '';
    const sp = $('#btn-speed');
    sp.innerHTML = G.speed === 1 ? '🐢 <span class="lbl">Ralenti</span> ×1' : `🐢 <span class="lbl">Ralenti</span> ×${G.speed === 0.5 ? '½' : '¼'}`;
    sp.classList.toggle('on', G.speed !== 1);
    $('#btn-undo').innerHTML = '↶ <span class="lbl">Annuler</span>';
    $('#btn-reset').innerHTML = '⟲ <span class="lbl">Réinitialiser</span>';
    $('#btn-hint').innerHTML = '💡 <span class="lbl">Indice</span>';
    const badge = $('#sim-badge');
    badge.hidden = !(sim && G.speed !== 1);
    badge.textContent = G.speed === 0.5 ? 'Ralenti ×½' : 'Ralenti ×¼';
    updateInventory();
  }

  let toastTimer = null;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2600);
  }
  function showTip(text) { const t = $('#tip'); t.textContent = text; t.hidden = false; }
  function hideTip() { $('#tip').hidden = true; }
  $('#tip').addEventListener('click', hideTip);

  function confirmBox(text, yes) {
    $('#confirm-text').textContent = text;
    $('#modal-confirm').hidden = false;
    $('#confirm-yes').onclick = () => { $('#modal-confirm').hidden = true; yes(); };
    $('#confirm-no').onclick = () => { $('#modal-confirm').hidden = true; };
  }

  // ============ Historique ============
  function snapshot() {
    return {
      placed: clonePlaced(G.placed),
      ball: G.sandbox ? Object.assign({}, G.level.ball) : null,
      goal: G.sandbox ? Object.assign({}, G.level.goal) : null,
    };
  }
  function pushHistory(snap) {
    G.history.push(snap || snapshot());
    if (G.history.length > 120) G.history.shift();
  }
  function restore(s) {
    G.placed = clonePlaced(s.placed);
    if (G.sandbox && s.ball) { Object.assign(G.level.ball, s.ball); Object.assign(G.level.goal, s.goal); }
    G.selected = null;
  }
  function undo() {
    if (G.mode !== 'edit' || !G.history.length) return;
    restore(G.history.pop());
    storeLayout(); updateUI();
  }
  function resetLayout() {
    if (G.mode !== 'edit' || !G.placed.length) return;
    pushHistory();
    G.placed = [];
    G.selected = null;
    storeLayout(); updateUI();
    toast('Construction effacée — « Annuler » pour revenir en arrière');
  }

  // ============ Vue ============
  function resize() {
    const st = $('#stage');
    const w = st.clientWidth, h = st.clientHeight;
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const pad = 8;
    const scale = Math.min((w - pad * 2) / PHYS.W, (h - pad * 2) / PHYS.H);
    G.view = { scale, ox: (w - PHYS.W * scale) / 2, oy: (h - PHYS.H * scale) / 2, dpr, w, h };
  }
  window.addEventListener('resize', () => { if (running) resize(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { if (running) resize(); }, 200));

  function toWorldPt(cx, cy) {
    const r = canvas.getBoundingClientRect();
    return [(cx - r.left - G.view.ox) / G.view.scale, (cy - r.top - G.view.oy) / G.view.scale];
  }
  function overStage(cx, cy) {
    const r = canvas.getBoundingClientRect();
    return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
  }
  function overTray(cx, cy) {
    const r = $('#tray').getBoundingClientRect();
    return cy >= r.top && cx >= r.left && cx <= r.right;
  }

  // ============ Validité des placements ============
  function samplePoints(o) {
    const t = TYPES[o.type] || {};
    const pts = [[o.x, o.y]];
    if (t.len) {
      const len = o.len || t.len;
      for (let k = -0.5; k <= 0.5001; k += 0.125) pts.push(toWorld(o, len * k, 0));
    } else if (o.type === 'portal') {
      pts.push(toWorld(o, -30, 0), toWorld(o, 30, 0));
    } else if (o.type === 'fan') {
      pts.push(toWorld(o, -26, -30), toWorld(o, -26, 30), toWorld(o, 4, -30), toWorld(o, 4, 30));
    } else if (o.type === 'spring') {
      pts.push(toWorld(o, -30, 0), toWorld(o, 30, 0));
    }
    return pts;
  }
  function isValid(o) {
    if (o.type === '_start' || o.type === '_goal') {
      return o.x > 20 && o.x < PHYS.W - 20 && o.y > 20 && o.y < PHYS.H - 20;
    }
    const pts = samplePoints(o);
    for (const p of pts) {
      if (p[0] < 6 || p[0] > PHYS.W - 6 || p[1] < 6 || p[1] > PHYS.H - 6) return false;
      for (const z of (G.level.noBuild || [])) {
        if (p[0] > z.x && p[0] < z.x + z.w && p[1] > z.y && p[1] < z.y + z.h) return false;
      }
    }
    const b = G.level.ball;
    if (T.objectHitDistance(o, b.x, b.y) < PHYS.BALL_R + 4) return false;
    return true;
  }

  // ============ Objets sélectionnables ============
  function selectables() {
    const list = G.placed.slice();
    if (G.sandbox) {
      list.push({ type: '_start', x: G.level.ball.x, y: G.level.ball.y, proxy: 'ball' });
      const g = G.level.goal;
      list.push({ type: '_goal', x: g.x + g.w / 2, y: g.y + g.h / 2, proxy: 'goal' });
    }
    return list;
  }
  function hitTest(wx, wy) {
    const tol = Math.max(14, 26 / G.view.scale);
    let best = null, bd = Infinity;
    for (const o of selectables()) {
      let d;
      if (o.type === '_start') d = Math.hypot(wx - o.x, wy - o.y) - PHYS.BALL_R - 6;
      else if (o.type === '_goal') {
        const g = G.level.goal;
        d = (wx > g.x && wx < g.x + g.w && wy > g.y && wy < g.y + g.h) ? 0 : Infinity;
      } else d = T.objectHitDistance(o, wx, wy);
      // priorité légère à l'objet sélectionné
      if (o === G.selected) d -= 4;
      if (d < tol && d < bd) { bd = d; best = o; }
    }
    if (best && best.proxy) {
      // conserver la même référence pour le proxy sélectionné
      if (G.selected && G.selected.proxy === best.proxy) return G.selected;
    }
    return best;
  }
  function applyProxy(o) {
    if (o.proxy === 'ball') { G.level.ball.x = o.x; G.level.ball.y = o.y; }
    if (o.proxy === 'goal') { G.level.goal.x = o.x - G.level.goal.w / 2; G.level.goal.y = o.y - G.level.goal.h / 2; }
  }

  // Poignées (rotation / suppression) en coordonnées monde
  function handles(o) {
    if (!o || o.proxy) return null;
    const t = TYPES[o.type];
    const r = T.objectRadius(o);
    const ext = 30 / G.view.scale;
    let hl;
    if (o.type === 'star') return { del: [o.x + 30 / G.view.scale + 10, o.y - 30 / G.view.scale - 10] };
    if (t.len || o.type === 'fan') hl = [r + ext, 0];
    else hl = [0, -(r + ext)];
    const rotP = toWorld(o, hl[0], hl[1]);
    const dl = t.len ? [-hl[0], 0] : [-hl[1] * 0.85, hl[0] * 0.85 + (o.type === 'fan' ? 0 : 0)];
    const dlFix = t.len ? dl : (o.type === 'fan' ? [0, r + ext * 0.85] : [r + ext * 0.85, 0]);
    const delP = toWorld(o, dlFix[0], dlFix[1]);
    return { rot: rotP, del: delP, base: Math.atan2(hl[1], hl[0]) };
  }

  // ============ Entrées tactiles sur le canevas ============
  const pointers = new Map();
  canvas.addEventListener('pointerdown', e => {
    if (G.mode !== 'edit' || G.drag && G.drag.kind === 'new') return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    hideTip();
    const [wx, wy] = toWorldPt(e.clientX, e.clientY);

    // Deux doigts : rotation de l'objet sélectionné
    if (pointers.size === 2 && G.selected && !G.selected.proxy) {
      const ps = [...pointers.values()];
      const prev = G.drag;
      // annule le déplacement amorcé par le premier doigt
      if (prev && prev.kind === 'move' && prev.obj === G.selected) { G.selected.x = prev.sx; G.selected.y = prev.sy; }
      G.drag = {
        kind: 'twist', obj: G.selected, startAngle: G.selected.angle || 0,
        a0: Math.atan2(ps[1][1] - ps[0][1], ps[1][0] - ps[0][0]),
        snap: prev && prev.snap || snapshot(), changed: false,
      };
      $('#tray').classList.remove('removing');
      return;
    }
    if (pointers.size > 1) return;

    const hs = handles(G.selected);
    const hr = 30 / G.view.scale;
    if (hs) {
      if (hs.rot && Math.hypot(wx - hs.rot[0], wy - hs.rot[1]) < hr) {
        G.drag = { kind: 'rotate', obj: G.selected, base: hs.base, snap: snapshot(), changed: false, pid: e.pointerId };
        return;
      }
      if (hs.del && Math.hypot(wx - hs.del[0], wy - hs.del[1]) < hr) {
        removeObject(G.selected, true);
        return;
      }
    }
    const hit = hitTest(wx, wy);
    if (hit) {
      G.selected = hit;
      G.drag = {
        kind: 'move', obj: hit, dx: hit.x - wx, dy: hit.y - wy, sx: hit.x, sy: hit.y,
        snap: snapshot(), changed: false, pid: e.pointerId,
      };
    } else {
      G.selected = null;
      G.drag = null;
    }
  });

  canvas.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    const d = G.drag;
    if (!d) return;
    if (d.kind === 'twist') {
      if (pointers.size < 2) return;
      const ps = [...pointers.values()];
      const a = Math.atan2(ps[1][1] - ps[0][1], ps[1][0] - ps[0][0]);
      d.obj.angle = snapAngle(d.startAngle + (a - d.a0));
      d.changed = true;
      return;
    }
    if (e.pointerId !== d.pid) return;
    const [wx, wy] = toWorldPt(e.clientX, e.clientY);
    if (d.kind === 'move') {
      const nx = snapPos(wx + d.dx), ny = snapPos(wy + d.dy);
      if (nx !== d.obj.x || ny !== d.obj.y) d.changed = true;
      d.obj.x = nx; d.obj.y = ny;
      if (d.obj.proxy) applyProxy(d.obj);
      d.obj._invalid = !isValid(d.obj);
      const tr = $('#tray');
      const over = !d.obj.proxy && overTray(e.clientX, e.clientY);
      tr.classList.toggle('removing', !d.obj.proxy);
      $('#tray-remove').classList.toggle('hot', over);
      d.overTray = over;
    } else if (d.kind === 'rotate') {
      const o = d.obj;
      const a = Math.atan2(wy - o.y, wx - o.x) - d.base;
      const na = snapAngle(a);
      if (na !== o.angle) d.changed = true;
      o.angle = na;
      o._invalid = !isValid(o);
    }
  });

  function endCanvasPointer(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    const d = G.drag;
    if (!d) return;
    if (d.kind === 'twist') {
      if (pointers.size === 0) finishEdit(d);
      return;
    }
    if (e.pointerId !== d.pid) return;
    $('#tray').classList.remove('removing');
    if (d.kind === 'move' && d.overTray) {
      G.history.push(d.snap);
      removeObject(d.obj, false);
      G.drag = null;
      return;
    }
    finishEdit(d);
  }
  function finishEdit(d) {
    const o = d.obj;
    $('#tray').classList.remove('removing');
    if (o._invalid) {
      // retour à la position précédente
      restore(d.snap);
      G.selected = G.placed.find(p => p.id === o.id) || null;
      toast('Emplacement impossible ici');
    } else if (d.changed) {
      pushHistory(d.snap);
      storeLayout();
    }
    delete o._invalid;
    G.drag = null;
    updateUI();
  }
  canvas.addEventListener('pointerup', endCanvasPointer);
  canvas.addEventListener('pointercancel', endCanvasPointer);

  function snapPos(v) { return Math.round(v / 5) * 5; }
  function snapAngle(a) {
    const step = 5 * DEG;
    let s = Math.round(a / step) * step;
    s = ((s + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    return Math.round(s * 1e6) / 1e6;
  }

  function removeObject(o, record) {
    if (!o || o.proxy) return;
    if (record) pushHistory();
    G.placed = G.placed.filter(p => p !== o && !(o.type === 'portal' && p.type === 'portal' && p.pair === o.pair));
    G.selected = null;
    G.drag = null;
    storeLayout(); updateUI();
  }

  // ============ Glisser depuis l'inventaire ============
  function trayDown(e, type, el) {
    if (G.mode !== 'edit') return;
    if (remaining(type) <= 0) { toast(`Plus de ${TYPES[type].label.toLowerCase()} disponible`); return; }
    e.preventDefault();
    hideTip();
    G.drag = { kind: 'new', type, pid: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, obj: null, touch: e.pointerType !== 'mouse' };
    el.setPointerCapture && el.setPointerCapture(e.pointerId);
    const move = ev => {
      if (ev.pointerId !== G.drag.pid) return;
      const d = G.drag;
      if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) > 8) d.moved = true;
      if (!d.moved) return;
      if (overStage(ev.clientX, ev.clientY) && !overTray(ev.clientX, ev.clientY)) {
        const [wx, wy] = toWorldPt(ev.clientX, ev.clientY - (d.touch ? 56 : 0));
        if (!d.obj) d.obj = newObject(type, wx, wy);
        d.obj.x = snapPos(wx); d.obj.y = snapPos(wy);
        d.obj._invalid = !isValid(d.obj);
      } else if (d.obj) {
        d.obj._hidden = true;
        return;
      }
      if (d.obj) d.obj._hidden = false;
    };
    const up = ev => {
      if (ev.pointerId !== G.drag.pid) return;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      const d = G.drag;
      G.drag = null;
      if (!d.moved) { tapPlace(type); return; }
      if (d.obj && !d.obj._hidden && !d.obj._invalid && ev.type === 'pointerup') {
        commitNew(d.obj);
      } else if (d.obj && d.obj._invalid) {
        toast('Emplacement impossible ici');
      }
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  function newObject(type, x, y) {
    const o = { id: G.nextId++, type, x: snapPos(x), y: snapPos(y), angle: 0 };
    if (type === 'ramp') o.angle = 20 * DEG;
    return o;
  }

  function freePairIndex() {
    const used = new Set();
    (G.level.fixed || []).forEach(o => { if (o.type === 'portal') used.add(o.pairIndex || 0); });
    G.placed.forEach(o => { if (o.type === 'portal') used.add(o.pairIndex || 0); });
    for (let i = 0; i < 9; i++) if (!used.has(i)) return i;
    return 0;
  }

  function commitNew(o) {
    pushHistory();
    delete o._invalid; delete o._hidden;
    if (o.type === 'portal') {
      const pair = 'p' + o.id;
      const pi = freePairIndex();
      Object.assign(o, { pair, side: 'A', pairIndex: pi });
      const twin = { id: G.nextId++, type: 'portal', x: o.x, y: o.y, angle: 0, pair, side: 'B', pairIndex: pi };
      const offs = [[160, 0], [-160, 0], [0, -140], [0, 140], [240, -100], [-240, -100], [120, 120], [-120, 120]];
      let ok = false;
      for (const of of offs) {
        twin.x = o.x + of[0]; twin.y = o.y + of[1];
        if (isValid(twin)) { ok = true; break; }
      }
      if (!ok) { twin.x = Math.min(PHYS.W - 60, Math.max(60, o.x + 160)); twin.y = o.y; }
      G.placed.push(o, twin);
      toast('Deux portails posés : déplace chacun à sa place');
    } else {
      G.placed.push(o);
    }
    G.selected = o;
    storeLayout();
    updateUI();
  }

  function tapPlace(type) {
    // Pose au centre de la zone visible, à la première place libre
    const cands = [];
    for (let r = 0; r < 6; r++) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      cands.push([600 + Math.cos(a) * r * 70, 380 + Math.sin(a) * r * 60]);
    }
    const o = newObject(type, 600, 380);
    for (const c of cands) {
      o.x = snapPos(c[0]); o.y = snapPos(c[1]);
      if (isValid(o) && !G.placed.some(p => Math.hypot(p.x - o.x, p.y - o.y) < 100)) { commitNew(o); return; }
    }
    toast('Fais glisser l’objet dans le décor');
  }


  // ============ Simulation ============
  function startSim() {
    if (G.mode === 'sim') return;
    G.selected = null;
    G.mode = 'sim';
    hideTip();
    G.sim = new T.Sim(G.level, clonePlaced(G.placed));
    G.anims = new Map();
    G.particles = [];
    G.endHandled = false;
    updateUI();
  }
  function stopSim() {
    if (G.mode !== 'sim') return;
    if (G.sim) G.lastTrail = G.sim.trail;
    G.mode = 'edit';
    G.sim = null;
    G.particles = [];
    $('#modal-win').hidden = true;
    $('#toast').classList.remove('show');
    updateUI();
  }
  function restartSim() {
    if (G.mode !== 'sim') return;
    G.lastTrail = G.sim ? G.sim.trail : G.lastTrail;
    G.mode = 'edit';
    startSim();
  }

  function handleEvents() {
    const s = G.sim;
    for (const ev of s.events) {
      switch (ev.type) {
        case 'spring':
          G.anims.set(ev.obj, 1);
          burst(ev.x, ev.y, '#22c55e', 10, 160);
          break;
        case 'bump':
          if (ev.power > 380) burst(ev.x, ev.y, '#9aa3b2', 4, 70);
          break;
        case 'portal':
          ring(ev.x, ev.y, T.portalColor(ev.obj));
          break;
        case 'star':
          burst(ev.x, ev.y, '#f59e0b', 16, 220);
          ring(ev.x, ev.y, '#f59e0b');
          break;
        case 'goal':
          burst(ev.x, ev.y, '#22c55e', 26, 300);
          burst(ev.x, ev.y, '#f59e0b', 14, 260);
          break;
      }
    }
    s.events.length = 0;
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.65);
      G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.2, life: 0.6 + Math.random() * 0.4, age: 0, color, r: 2 + Math.random() * 2.5 });
    }
  }
  function ring(x, y, color) { G.particles.push({ ring: true, x, y, life: 0.45, age: 0, color }); }

  function onSimEnd() {
    const s = G.sim;
    if (s.status === 'won') {
      if (G.sandbox) {
        toast(`Arrivée atteinte en ${s.time.toFixed(1)} s !`);
        return;
      }
      const lv = G.level;
      const used = T.countUsed(G.placed);
      const stars = T.rateStars(lv, used);
      const rec = save.levels[lv.id] || { stars: 0, bonus: [], best: Infinity };
      const prevStars = rec.stars;
      const got = [...s.collected].filter(id => typeof id === 'number');
      rec.stars = Math.max(rec.stars, stars);
      rec.best = Math.min(rec.best == null ? Infinity : rec.best, used);
      rec.bonus = [...new Set([...(rec.bonus || []), ...got])].sort();
      save.levels[lv.id] = rec;
      persist(true);
      setTimeout(() => showWin(stars, used, got.length, rec, prevStars), 750);
    } else {
      toast(s.reason + ' Touche « Modifier » pour ajuster.', 3400);
    }
  }

  function showWin(stars, used, gotBonus, rec, prevStars) {
    if (G.mode !== 'sim') return;
    const lv = G.level;
    $('#win-title').textContent = stars === 3 ? 'Parfait !' : 'Bravo !';
    $('#win-stars').innerHTML = [0, 1, 2].map(k => `<span class="${k < stars ? 'on' : ''}">★</span>`).join('');
    $('#win-detail').textContent = `${used} objet${used > 1 ? 's' : ''} utilisé${used > 1 ? 's' : ''}` +
      (prevStars && prevStars > stars ? ` · record : ${prevStars} ★` : '');
    const nb = (lv.stars || []).length;
    $('#win-bonus').textContent = nb ? `✦ Étoiles bonus : ${gotBonus} / ${nb} cette fois (${rec.bonus.length} / ${nb} au total)` : '';
    let advice = '';
    if (stars < 3) advice = `Astuce : réussis avec ${lv.par[0]} objet${lv.par[0] > 1 ? 's' : ''} ou moins pour 3 étoiles.`;
    else if (nb && rec.bonus.length < nb) advice = 'Un autre parcours permettrait-il d’attraper les étoiles bonus ?';
    $('#win-advice').textContent = advice;
    const last = G.index >= LEVELS.length - 1;
    $('#win-next').textContent = last ? 'Terminer ›' : 'Suivant ›';
    $('#modal-win').hidden = false;
  }

  // ============ Rendu ============
  function frame(ts) {
    if (!running) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    G.time += dt;
    const sdt = dt * G.speed;
    if (G.sim && G.sim.status === 'running') {
      G.sim.advance(sdt);
      handleEvents();
      if (G.sim.status !== 'running' && !G.endHandled) { G.endHandled = true; onSimEnd(); }
    }
    for (const [k, v] of G.anims) { const nv = v - sdt * 4; if (nv <= 0) G.anims.delete(k); else G.anims.set(k, nv); }
    G.particles = G.particles.filter(p => {
      p.age += sdt;
      if (!p.ring) { p.vy += 500 * sdt; p.x += p.vx * sdt; p.y += p.vy * sdt; p.vx *= 0.98; }
      return p.age < p.life;
    });
    draw();
    requestAnimationFrame(frame);
  }

  function draw() {
    const v = G.view;
    ctx.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    ctx.fillStyle = '#ebe8e1';
    ctx.fillRect(0, 0, v.w, v.h);
    ctx.translate(v.ox, v.oy);
    ctx.scale(v.scale, v.scale);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, PHYS.W, PHYS.H); ctx.clip();

    const lv = G.level;
    const edit = G.mode === 'edit';
    const t = G.time;
    R.drawBackground(ctx, edit);
    if (edit) R.drawNoBuild(ctx, lv);

    const objs = edit
      ? (lv.fixed || []).map(o => Object.assign({ fixed: true }, o)).concat(G.placed)
      : G.sim.world.objects;
    const dragNew = G.drag && G.drag.kind === 'new' && G.drag.obj && !G.drag.obj._hidden ? G.drag.obj : null;
    const fieldObjs = dragNew ? objs.concat([dragNew]) : objs;

    // Champs
    fieldObjs.forEach(o => {
      const strong = o === G.selected || o === dragNew;
      if (o.type === 'fan') R.drawFanField(ctx, o, t, strong || !edit);
      if (o.type === 'magnet' && (edit || (G.sim && G.sim.ball.metal))) R.drawMagnetField(ctx, o, t, strong);
    });

    // Trajectoires
    if (edit && G.lastTrail) R.drawTrail(ctx, G.lastTrail, 'ghost');
    if (!edit && G.sim) R.drawTrail(ctx, G.sim.trail, 'live');

    // Indices
    if (edit && G.hints && lv.solution) {
      lv.solution.slice(0, G.hints).forEach(s => {
        const o = Object.assign({ angle: 0 }, s);
        if (o.type === 'portal') o.pairIndex = 2;
        R.drawObject(ctx, o, { ghost: true, time: t });
      });
    }

    R.drawWalls(ctx, lv);
    R.drawGoal(ctx, lv.goal, t);
    const stars = edit ? (lv.stars || []).map((s, i) => ({ x: s.x, y: s.y, id: i })).concat(G.placed.filter(o => o.type === 'star').map((s, i) => ({ x: s.x, y: s.y, id: 'p' + i })))
      : G.sim.world.stars;
    if (!edit || !G.sandbox) R.drawStars(ctx, stars, edit ? null : G.sim.collected, t);

    objs.forEach(o => {
      if (o.type === 'star' && !edit) return;
      R.drawObject(ctx, o, {
        selected: o === G.selected,
        invalid: o._invalid,
        anim: G.anims.get(o) || 0,
        time: t,
        running: !edit,
      });
    });
    if (dragNew) R.drawObject(ctx, dragNew, { invalid: dragNew._invalid, selected: true, time: t });

    if (edit) {
      R.drawStart(ctx, lv.ball);
      R.drawBallAt(ctx, lv.ball.x, lv.ball.y, 0, lv.ball.metal !== false);
      if (G.sandbox && G.selected && G.selected.proxy) {
        const s = G.selected;
        ctx.strokeStyle = 'rgba(37,99,235,0.6)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
        ctx.beginPath();
        if (s.proxy === 'ball') ctx.arc(s.x, s.y, 28, 0, Math.PI * 2);
        else { const g = lv.goal; R.rr(ctx, g.x - 6, g.y - 6, g.w + 12, g.h + 12, 14); }
        ctx.stroke(); ctx.setLineDash([]);
      }
    } else {
      const b = G.sim.ball;
      R.drawBallAt(ctx, b.x, b.y, b.rot, b.metal);
    }

    // Particules
    G.particles.forEach(p => {
      const k = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, k);
      if (p.ring) {
        ctx.strokeStyle = p.color; ctx.lineWidth = 3 * k + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, 14 + (1 - k) * 40, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + k * 0.5), 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // Poignées (taille constante à l'écran)
    if (edit && G.selected && !(G.drag && G.drag.kind === 'new')) drawHandles(G.selected);
  }

  function drawHandles(o) {
    const hs = handles(o);
    if (!hs) return;
    const s = G.view.scale;
    const r = 20 / s;
    if (hs.rot) {
      ctx.strokeStyle = 'rgba(37,99,235,0.5)';
      ctx.lineWidth = 2 / s;
      ctx.setLineDash([4 / s, 4 / s]);
      ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(hs.rot[0], hs.rot[1]); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#2563eb';
      ctx.beginPath(); ctx.arc(hs.rot[0], hs.rot[1], r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4 / s;
      ctx.beginPath(); ctx.arc(hs.rot[0], hs.rot[1], r * 0.5, -0.4, Math.PI * 1.3); ctx.stroke();
      const ax = hs.rot[0] + Math.cos(Math.PI * 1.3) * r * 0.5, ay = hs.rot[1] + Math.sin(Math.PI * 1.3) * r * 0.5;
      ctx.beginPath(); ctx.moveTo(ax - 4 / s, ay - 1 / s); ctx.lineTo(ax, ay + 4 / s); ctx.lineTo(ax + 4 / s, ay - 2 / s); ctx.stroke();
      if (G.drag && (G.drag.kind === 'rotate' || G.drag.kind === 'twist')) {
        let deg = Math.round((o.angle || 0) / DEG);
        ctx.font = `600 ${15 / s}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(43,49,60,0.85)';
        const lx = hs.rot[0], ly = hs.rot[1] - 34 / s;
        R.rr(ctx, lx - 28 / s, ly - 14 / s, 56 / s, 24 / s, 8 / s); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillText(deg + '°', lx, ly + 4 / s);
      }
    }
    if (hs.del) {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2 / s;
      ctx.beginPath(); ctx.arc(hs.del[0], hs.del[1], r * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3 / s; ctx.lineCap = 'round';
      const k = 6 / s;
      ctx.beginPath();
      ctx.moveTo(hs.del[0] - k, hs.del[1] - k); ctx.lineTo(hs.del[0] + k, hs.del[1] + k);
      ctx.moveTo(hs.del[0] + k, hs.del[1] - k); ctx.lineTo(hs.del[0] - k, hs.del[1] + k);
      ctx.stroke();
    }
  }

  // ============ Boutons ============
  $('#btn-play').addEventListener('click', () => { buildLevelList(); show('screen-levels'); scrollToCurrent(); });
  $('#btn-sandbox').addEventListener('click', openSandbox);
  $('#btn-levels-back').addEventListener('click', () => show('screen-menu'));
  $('#btn-game-back').addEventListener('click', () => {
    stopSim();
    if (G.sandbox) show('screen-menu');
    else { buildLevelList(); show('screen-levels'); }
  });
  $('#btn-test').addEventListener('click', () => { if (G.mode === 'edit') startSim(); else stopSim(); });
  $('#btn-restart').addEventListener('click', () => { $('#modal-win').hidden = true; restartSim(); });
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-reset').addEventListener('click', resetLayout);
  $('#btn-speed').addEventListener('click', () => {
    G.speed = G.speed === 1 ? 0.5 : G.speed === 0.5 ? 0.25 : 1;
    save.speed = G.speed; persist();
    updateUI();
    toast(G.speed === 1 ? 'Vitesse normale' : `Ralenti ×${G.speed === 0.5 ? '½' : '¼'}`, 1200);
  });
  $('#btn-hint').addEventListener('click', () => {
    const sol = G.level.solution || [];
    if (G.mode === 'sim') stopSim();
    // Une paire de portails compte comme un seul indice
    let n = G.hints, shown = 0;
    while (n < sol.length && shown < 1) {
      n++;
      if (!(sol[n - 1].type === 'portal' && sol[n] && sol[n].type === 'portal' && sol[n].pair === sol[n - 1].pair)) shown++;
    }
    G.hints = n;
    toast(G.hints >= sol.length ? 'Une solution complète est affichée en transparence' : 'Un objet de solution apparaît en transparence', 2200);
  });
  $('#btn-ball').addEventListener('click', () => {
    if (G.mode !== 'edit') return;
    pushHistory();
    G.level.ball.metal = G.level.ball.metal === false;
    updateBallBtn();
    storeLayout(); updateUI();
  });
  function updateBallBtn() { $('#btn-ball').textContent = G.level.ball.metal === false ? 'Bille : bois' : 'Bille : métal'; }

  $('#win-retry').addEventListener('click', () => { $('#modal-win').hidden = true; stopSim(); });
  $('#win-levels').addEventListener('click', () => { $('#modal-win').hidden = true; stopSim(); buildLevelList(); show('screen-levels'); });
  $('#win-next').addEventListener('click', () => {
    $('#modal-win').hidden = true;
    stopSim();
    if (G.index < LEVELS.length - 1) openLevel(G.index + 1);
    else { buildLevelList(); show('screen-levels'); }
  });
  $('#btn-erase').addEventListener('click', () => confirmBox('Effacer toute la progression et les constructions ?', () => {
    save = freshSave(); persist(true); drawMenu();
  }));

  function scrollToCurrent() {
    let i = 0;
    while (i < LEVELS.length - 1 && levelRecord(LEVELS[i].id)) i++;
    const tiles = document.querySelectorAll('.level-tile');
    if (tiles[i] && i > 5) tiles[i].scrollIntoView({ block: 'center' });
  }

  // Raccourcis clavier (iPad avec clavier, ordinateur)
  window.addEventListener('keydown', e => {
    if (!running) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#btn-test').click(); }
    else if ((e.key === 'z' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); undo(); }
    else if ((e.key === 'Backspace' || e.key === 'Delete') && G.selected) removeObject(G.selected, true);
    else if ((e.key === 'q' || e.key === 'e') && G.selected && !G.selected.proxy && G.mode === 'edit') {
      pushHistory();
      G.selected.angle = snapAngle((G.selected.angle || 0) + (e.key === 'e' ? 15 : -15) * DEG);
      storeLayout();
    }
  });
  // Empêcher le zoom par pincement de Safari
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('dblclick', e => e.preventDefault());

  // ============ Démarrage ============
  window.TrajectoiresDebug = { G, openLevel, startSim, stopSim, save: () => save };
  const params = new URLSearchParams(location.search);
  if (params.has('level')) {
    const i = Math.max(0, Math.min(LEVELS.length - 1, parseInt(params.get('level'), 10) - 1));
    openLevel(i);
    if (params.has('solution')) {
      G.placed = clonePlaced(LEVELS[i].solution || []);
      if (params.get('solution') === 'run') startSim();
    }
  } else if (params.has('sandbox')) {
    openSandbox();
  } else {
    show('screen-menu');
  }
})();
