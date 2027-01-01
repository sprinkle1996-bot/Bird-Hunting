/* Menus, HUD, input and boot. */
'use strict';
(function () {
  const $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.textContent = h; return e; }, KEY = 'birdhunting.v1', { clamp, wrap } = BH;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const touchDev = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window && navigator.maxTouchPoints > 0;
  let save = {}; try { save = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* storage may be blocked */ }
  const cfg = Object.assign({ quality: 'auto', vol: .8, sens: 1, invert: false }, save.cfg), log = save.log || {}, best = save.best || {}, names = save.names || {};
  const set = Object.assign({ region: 'dakota', time: 'dawn', level: touchDev ? 'relaxed' : 'field', gun: 'pump', dog: 'gsp', ammo: { gauge: '12', load: 1, shot: 'lead', size: '5', choke: 'mod' } }, save.set);
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ cfg, log, best, names, set })); } catch (e) { /* play on without saving */ } };
  const region = () => BH.REGIONS.find(r => r.id === set.region), gun = () => BH.GUNS.find(g => g.id === set.gun);

  const ui = BH.ui = { cfg, last: {} }; let game, rend, step = 'region', touch = touchDev;
  const STEPS = [['region', 'Region'], ['gun', 'Gun'], ['ammo', 'Ammo'], ['dog', 'Dog']];

  /* ---------- keeping a setup legal and sensible ---------- */
  function applyDefaults(r) { const d = r.def; set.gun = d.gun; set.ammo = { gauge: d.gauge, load: Math.min(1, BH.GAUGES[d.gauge].loads.length - 1), shot: d.shot, size: d.size, choke: r.mode === 'decoy' ? 'mod' : ['pines', 'northwoods'].includes(r.id) ? 'ic' : 'mod' }; set.dog = r.dogs[0]; }
  function validate() { const r = region(), g = gun(); if (!g.gauges.includes(set.ammo.gauge)) set.ammo.gauge = g.gauges.includes('12') ? '12' : g.gauges[0]; set.ammo.load = Math.min(set.ammo.load, BH.GAUGES[set.ammo.gauge].loads.length - 1); if (r.nontoxic && !BH.SHOT[set.ammo.shot].nontoxic) { set.ammo.shot = 'steel'; set.ammo.size = r.def.size; } if (!r.dogs.includes(set.dog)) set.dog = r.dogs[0]; }

  /* ---------- menu ---------- */
  const chips = (arr, cur, on, o) => { const d = el('div', 'chips'); for (const [id, name, x] of arr) { const b = el('button', 'chip'); if (x && x.hull) { const e = el('em'); e.style.background = x.hull; b.append(e); } b.append(name); b.setAttribute('aria-pressed', String(id === cur)); if (x && x.off) { b.disabled = true; b.title = x.off; } b.onclick = () => { BH.audio.tick(); on(id); }; d.append(b); } return d; };
  const h3 = (t, s) => { const h = el('h3', '', t); if (s) h.append(el('small', '', s)); return h; };
  function renderMenu(keep) {
    validate(); const p = $('#panel'), y = keep ? p.scrollTop : 0; p.textContent = ''; $('#tabs').textContent = '';
    for (const [id, n] of STEPS) { const b = el('button', '', n); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(id === step)); b.onclick = () => go(id); $('#tabs').append(b); }
    const r = region(), g = gun(), A = set.ammo; ({ region: pRegion, gun: pGun, ammo: pAmmo, dog: pDog })[step](p, r, g, A); p.scrollTop = y;
    const s = BH.SHOT[A.shot].name.toLowerCase(), sm = $('#summary'); sm.textContent = ''; sm.append(el('b', '', r.name + ', ' + BH.LEVELS[set.level].name.toLowerCase()), BH.GAUGES[A.gauge].name + ' ' + g.action.toLowerCase() + ', #'.replace('#', A.size === 'BB' ? '' : '#') + A.size + ' ' + s); store();
  }
  function go(id) { BH.audio.tick(); step = id; game.menu.step = id; if (id === 'dog') { game.setMenuDog(set.dog); } game.menu.cut = true; if (id === 'gun' || id === 'ammo') game.setGun(set.gun, set.ammo.gauge); renderMenu(); }
  const css = a => 'rgb(' + a.map(x => Math.round(clamp(x, 0, 1) * 255)).join(',') + ')';
  function pRegion(p, r) {
    p.append(el('h2', '', r.hunt), el('p', 'lede', r.line)); const L = el('div', 'list');
    for (const q of BH.REGIONS) { const b = el('button', 'opt'), i = el('i'); i.style.background = `linear-gradient(${css(q.zen)}, ${css(q.hor)} 56%, ${q.grass.heather ? q.grass.c1 : q.water !== undefined ? '#6c6a6c' : q.soil[1]} 57%, ${q.water !== undefined ? '#3e4344' : q.grass.c0})`; const d = el('div'); d.append(el('b', '', q.name), el('span', '', q.place + '. ' + q.birds.map(x => BH.SPECIES[x[0]].short).join(', '))); b.append(i, d); b.setAttribute('aria-pressed', String(q.id === r.id)); b.onclick = () => { if (q.id === set.region) return; BH.audio.tick(); set.region = q.id; applyDefaults(q); load(); renderMenu(true); }; L.append(b); }
    p.append(L, h3('Light'), chips(BH.TIMES.map(t => [t.id, t.name]), set.time, v => { set.time = v; load(); renderMenu(true); }), h3('Difficulty', BH.LEVELS[set.level].line), chips(Object.entries(BH.LEVELS).map(([k, v]) => [k, v.name]), set.level, v => { set.level = v; renderMenu(true); }));
  }
  function pGun(p, r, g, A) {
    p.append(el('h2', '', g.name), el('p', 'lede', g.blurb), h3('Gauge', 'Bore ' + BH.GAUGES[A.gauge].bore.toFixed(3).replace(/^0/, '') + ' in'), chips(g.gauges.map(k => [k, BH.GAUGES[k].name, { hull: BH.GAUGES[k].hull }]), A.gauge, v => { A.gauge = v; A.load = Math.min(1, BH.GAUGES[v].loads.length - 1); game.setGun(set.gun, v); renderMenu(true); }));
    const L = el('div', 'list'); for (const q of BH.GUNS) { const b = el('button', 'opt plain'), d = el('div'), cap = Math.min(q.cap, r.plug || 9); d.append(el('b', '', q.action), el('span', '', q.name + '. ' + (cap === 1 ? '1 shell' : cap + ' shells') + ', ' + (q.kg * 2.205).toFixed(1) + ' lb')); b.append(d); b.setAttribute('aria-pressed', String(q.id === g.id)); b.onclick = () => { BH.audio.rack(); set.gun = q.id; validate(); game.setGun(q.id, A.gauge); renderMenu(true); }; L.append(b); }
    p.append(h3('Action', r.plug ? 'Repeaters are plugged to ' + r.plug + ' here' : ''), L);
  }
  function pAmmo(p, r, g, A) {
    const G = BH.GAUGES[A.gauge], L = BH.makeLoad(g, A), main = BH.SPECIES[r.birds[0][0]], rc = L.recoil; p.append(el('h2', '', G.name + ' ' + BH.SHOT[A.shot].name.toLowerCase() + ', ' + (A.size === 'BB' ? 'BB' : '#' + A.size)));
    const bd = el('div', 'board'), cv = el('canvas'), dl = el('dl'); cv.width = cv.height = 340; bd.style.marginTop = '12px'; for (const [a, b] of [['Pellets', L.n], ['Velocity', L.fps + ' fps'], ['Shot', L.oz.toFixed(2).replace(/0$/, '') + ' oz'], ['Energy at 40 yd', L.energy(36.6).toFixed(1) + ' ft-lb'], ['Recoil', (rc < 15 ? 'Soft' : rc < 24 ? 'Mild' : rc < 36 ? 'Stout' : 'Heavy') + ', ' + Math.round(rc) + ' ft-lb']]) dl.append(el('dt', '', a), el('dd', '', String(b))); bd.append(cv, dl); p.append(bd); board(cv, L, main);
    const v = el('p', 'verdict'); for (const q of r.birds) { const S = BH.SPECIES[q[0]], yd = Math.round(BH.toYd(BH.reach(L, S))); const s = el('span', yd < 25 ? 'warn' : ''); s.append(el('b', '', S.short), yd < 9 ? ': too light to take one cleanly. ' : yd < 25 ? ': only good to ' + yd + ' yards. ' : ': good to ' + yd + ' yards. '); v.append(s); } p.append(v);
    p.append(h3('Shell'), chips(G.loads.map((l, i) => [i, l.n]), A.load, x => { A.load = x; renderMenu(true); }), h3('Shot', r.nontoxic ? 'Lead is not allowed for waterfowl' : BH.SHOT[A.shot].note), chips(Object.entries(BH.SHOT).map(([k, s]) => [k, s.name, r.nontoxic && !s.nontoxic ? { off: 'Not legal for waterfowl' } : null]), A.shot, x => { A.shot = x; renderMenu(true); }), h3('Pellet size', 'Bigger hits harder, smaller fills the pattern'), chips(BH.SIZES.map(z => [z[0], z[0] === 'BB' ? 'BB' : '#' + z[0]]), A.size, x => { A.size = x; renderMenu(true); }), h3('Choke', 'Tighter reaches further'), chips(BH.CHOKES.map(c => [c.id, c.name]), A.choke, x => { A.choke = x; renderMenu(true); }));
  }
  /* pattern board: one simulated shot at 30 yards on a 30 inch circle */
  function board(cv, L, S) { const x = cv.getContext('2d'), W = cv.width, c = W / 2, ppi = W / 40, r = BH.rng(L.n + L.fps), sg = L.sigmaPerM * 27.4 / .0254; x.fillStyle = '#e9e2d2'; x.fillRect(0, 0, W, W); x.fillStyle = 'rgba(70,58,40,.22)'; x.save(); x.translate(c, c); x.scale(ppi, ppi); const k = S.len / .0254, h = S.r / .0254; x.beginPath(); x.ellipse(0, 0, k * .42, h, -.15, 0, 7); x.fill(); x.beginPath(); x.ellipse(k * .45, -h * .9, h * .62, h * .42, -.5, 0, 7); x.fill(); x.beginPath(); x.moveTo(-k * .1, -h * .4); x.quadraticCurveTo(-k * .5, -h * 3.4, -k * .75, -h * 3.2); x.quadraticCurveTo(-k * .4, -h * .6, -k * .35, 0); x.fill(); x.beginPath(); x.moveTo(-k * .35, -h * .4); x.lineTo(-k * .45 - S.tail / .0254 * .8, h * .5); x.lineTo(-k * .35, h * .5); x.fill(); x.restore(); x.strokeStyle = 'rgba(40,40,30,.45)'; x.lineWidth = 2; x.beginPath(); x.arc(c, c, 15 * ppi, 0, 7); x.stroke(); x.fillStyle = '#181511'; const d = Math.max(1.6, L.d / .0254 * ppi * .9); for (let i = 0; i < L.n; i++) { const q = Math.sqrt(-2 * Math.log(1 - r())) * sg, a = r() * 6.283; x.beginPath(); x.arc(c + Math.cos(a) * q * ppi, c + Math.sin(a) * q * ppi, d, 0, 7); x.fill(); } x.fillStyle = 'rgba(40,36,28,.8)'; x.font = '600 20px system-ui'; x.fillText('30 yards', 12, W - 14); }
  function pDog(p, r) {
    const D = BH.DOGS[set.dog], job = r.mode === 'decoy' ? 'Sits beside you, marks falls and retrieves.' : D.job === 'point' ? 'Finds birds and holds a point until you walk in.' : 'Hunts close, flushes birds inside gun range, then retrieves.';
    p.append(el('h2', '', names[set.dog] || D.name), el('p', 'lede', job)); const L = el('div', 'list'); for (const id of r.dogs) { const q = BH.DOGS[id], b = el('button', 'opt'), i = el('i'), d = el('div'), c = q.coat; i.style.background = c.tick || c.patch > .28 && c.base !== c.dark ? `radial-gradient(circle at 30% 35%, ${c.dark} 0 34%, transparent 36%), radial-gradient(circle at 78% 74%, ${c.dark} 0 26%, transparent 28%), ${c.base}` : c.base; d.append(el('b', '', q.breed), el('span', '', q.line)); b.append(i, d); b.setAttribute('aria-pressed', String(id === set.dog)); b.onclick = () => { set.dog = id; BH.audio.bark(); game.setMenuDog(id); renderMenu(true); }; L.append(b); } p.append(L);
    const f = el('input', 'field'); f.value = names[set.dog] || D.name; f.maxLength = 14; f.setAttribute('aria-label', 'Dog name'); f.autocomplete = 'off'; f.oninput = () => { const v = f.value.trim(); if (v && v !== D.name) names[set.dog] = v; else delete names[set.dog]; p.querySelector('h2').textContent = v || D.name; store(); }; p.append(h3('Name'), f);
  }
  function load() { game.setRegion(region(), set.time); validate(); game.setGun(set.gun, set.ammo.gauge); game.menu.dog = null; if (step === 'dog') game.setMenuDog(set.dog); game.menu.cut = true; }
  /* shifts the 3D view so its centre sits in the part of the screen the sheet leaves free */
  ui.safe = () => { const s = $('#sheet').getBoundingClientRect(), W = innerWidth, H = innerHeight; if (s.width >= W - 2) return [0, (H - s.top) / H]; return [s.right / W, 0]; };

  /* ---------- dialogs ---------- */
  function modal(build) { const m = $('#modal'), c = m.firstElementChild; c.textContent = ''; build(c); m.hidden = false; c.scrollTop = 0; const b = c.querySelector('.go'); if (b && !touch) b.focus(); }
  const closeModal = () => { $('#modal').hidden = true; };
  const acts = (...a) => { const d = el('div', 'acts'); for (const [t, f, main] of a) { const b = el('button', main ? 'go' : 'chip', t); b.onclick = f; d.append(b); } return d; };
  function settings(done) {
    modal(c => { c.append(el('h2', '', 'Settings')); const vol = el('input'), sen = el('input'); for (const [i, v, mn, mx] of [[vol, cfg.vol, 0, 1], [sen, cfg.sens, .3, 2.2]]) { i.type = 'range'; i.min = mn; i.max = mx; i.step = .05; i.value = v; } vol.setAttribute('aria-label', 'Sound volume'); sen.setAttribute('aria-label', 'Look sensitivity'); vol.oninput = () => { cfg.vol = +vol.value; BH.audio.setVol(cfg.vol); store(); }; sen.oninput = () => { cfg.sens = +sen.value; store(); };
      const q = el('div'), inv = el('div'), dq = () => { q.replaceChildren(chips([['auto', 'Automatic'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High']], cfg.quality, v => { cfg.quality = v; quality(); store(); dq(); })); inv.replaceChildren(chips([[false, 'Normal'], [true, 'Inverted']], cfg.invert, v => { cfg.invert = v; store(); dq(); })); }; dq();
      c.append(h3('Sound'), vol, h3('Look sensitivity'), sen, h3('Up and down look'), inv, h3('Graphics', 'Automatic lowers detail if the game runs slowly'), q, acts(['Done', () => (done || closeModal)(), true])); });
  }
  function logbook() { modal(c => { c.append(el('h2', '', 'Logbook'), el('p', '', Object.keys(log).length ? 'Every bird you have brought home.' : 'Nothing here yet. Birds you take will be listed with your longest shot.')); const t = el('table'); t.innerHTML = '<tr><th>Bird</th><th class="num" style="text-align:right">Taken</th><th>Longest</th></tr>'; for (const k in BH.SPECIES) { const S = BH.SPECIES[k]; if (S.protected) continue; const e = log[k], tr = el('tr', e ? '' : 'none'); tr.append(el('td', '', S.name), el('td', 'num', e ? String(e.n) : '–'), el('td', '', e ? Math.round(e.far) + ' yd' : '–')); t.append(tr); } c.append(t, acts(['Close', closeModal, true])); }); }
  ui.logKill = (sp, yd) => { const e = log[sp] = log[sp] || { n: 0, far: 0 }; e.n++; e.far = Math.max(e.far, yd); store(); };
  function pause() { if (game.state !== 'hunt') return; game.state = 'pause'; if (document.pointerLockElement) document.exitPointerLock(); BH.audio.suspend(); modal(c => { c.append(el('h2', '', 'Paused'), el('p', '', controls())); c.append(acts(['Keep hunting', resume, true], ['Settings', () => { BH.audio.resume(); settings(() => { game.state = 'hunt'; pause(); }); }], ['End hunt', () => { closeModal(); BH.audio.resume(); game.state = 'hunt'; game.finish(); }])); }); }
  function resume() { closeModal(); game.state = 'hunt'; clearInput(); BH.audio.resume(); lock(); }
  const controls = () => touch ? 'Left thumb walks. Drag the right side to look. You can keep dragging from the Fire button to swing through a bird.' : 'WASD to walk, Shift to hurry. Mouse to look, click to fire, right-click to focus. R reloads, F works the dog' + (game.R.mode === 'decoy' ? ', C calls.' : '.');
  ui.results = g => {
    if (document.pointerLockElement) document.exitPointerLock(); const s = g.stat, k = set.region, n = Object.values(s.bag).reduce((a, b) => a + b, 0), rec = s.score > (best[k] || 0); if (rec) best[k] = s.score; store(); $('#hud').hidden = true;
    modal(c => { c.append(el('h2', '', g.full ? 'Limit filled' : n ? 'Good day out' : 'Birds won today'), el('p', '', g.R.name + ', ' + g.R.place)); const t = el('div', 'total'); t.append(el('b', '', s.score.toLocaleString()), el('span', '', rec && s.score > 0 ? 'New best for this region' : 'Best here: ' + (best[k] || 0).toLocaleString())); c.append(t); const tb = el('table'), row = (a, b) => { const r = el('tr'); r.append(el('td', '', a), el('td', '', b)); tb.append(r); };
      for (const q of g.R.birds) row(BH.SPECIES[q[0]].name, s.bag[q[0]] + ' of ' + q[1]); row('Shots fired', String(s.shots)); row('Birds per shell', s.shots ? Math.round(s.hits / s.shots * 100) + '%' : '–'); row('Longest shot', s.far ? Math.round(s.far) + ' yd, ' + BH.SPECIES[s.farSp].short.toLowerCase() : '–'); row('Retrieved by ' + g.dog.D.nick, String(s.retr)); if (s.doubles) row('Doubles', String(s.doubles)); if (s.fines) row('Violations', String(s.fines)); c.append(tb, acts(['Hunt again', () => { closeModal(); start(); }, true], ['Change setup', toMenu])); });
  };
  function toMenu() { closeModal(); document.body.className = 'menu'; $('#hud').hidden = true; $('#menu').hidden = false; game.state = 'menu'; game.birds = []; game.coveys = []; game.flocks = []; game.decoys = []; game.parts = []; game.cases = []; game.time = 0; game.menu.b0 = 0; game.menu.dog = null; game.menu.step = step; if (step === 'dog') game.setMenuDog(set.dog); game.menu.cut = true; game.world && (game.stand = null); renderMenu(); BH.audio.ambience(null); }

  /* ---------- hud ---------- */
  let feedN = [], bT, hT;
  ui.huntStart = g => { document.body.className = touch ? 'touch' : ''; $('#menu').hidden = true; $('#hud').hidden = false; $('#feed').textContent = ''; feedN = []; ui.last = {}; $('#b-call').style.display = g.R.mode === 'decoy' ? '' : 'none'; $('#banner').className = ''; const h = $('#hint'); h.textContent = controls() + (g.R.mode === 'decoy' ? ' Call now and then while birds circle.' : ''); h.className = ''; clearTimeout(hT); hT = setTimeout(() => h.className = 'off', 7500); };
  ui.feed = (t, c, x) => { const f = $('#feed'); if (feedN.length && feedN[feedN.length - 1].t === t) return; const p = el('p', c || '', t); if (x) p.append(el('em', '', x)); f.append(p); const o = { t, p }; feedN.push(o); const kill = () => { feedN = feedN.filter(q => q !== o); p.remove(); }; setTimeout(() => { p.style.opacity = 0; setTimeout(kill, 420); }, 2700); while (feedN.length > 2) { feedN.shift().p.remove(); } };
  ui.banner = (a, b) => { const n = $('#banner'); for (const q of feedN.slice()) if (q.p.className === 'note') { feedN.splice(feedN.indexOf(q), 1); q.p.remove(); } n.children[0].textContent = a; n.children[1].textContent = b; n.className = 'on'; clearTimeout(bT); bT = setTimeout(() => n.className = '', 3200); };
  ui.pulse = () => { $('#banner').className = ''; };
  ui.hud = g => { const s = g.stat, B = $('#bag'); B.textContent = ''; for (const q of g.R.birds) { const d = el('div'), u = el('u'); for (let i = 0; i < q[1]; i++) u.append(el('s', i < s.bag[q[0]] ? 'on' : '')); d.append(el('span', '', BH.SPECIES[q[0]].short), u); B.append(d); } $('#score').textContent = s.score.toLocaleString() + ' pts'; const A = $('#ammo'); A.textContent = ''; for (let i = 0; i < g.cap; i++) { const e = el('i', i < g.gun.n ? '' : 'off'); e.style.background = g.load.hull; A.append(e); } };
  ui.frame = g => {
    const t = Math.max(0, Math.ceil(g.left)), L = ui.last; if (t !== L.t) { L.t = t; $('#left').textContent = (t / 60 | 0) + ':' + String(t % 60).padStart(2, '0'); }
    const pt = g.dog.state === 'point', db = $('#b-dog'), lab = pt ? 'Flush' : g.R.mode === 'decoy' ? 'Fetch' : 'Cast'; if (L.lab !== lab) { L.lab = lab; db.textContent = lab; db.classList.toggle('hot', pt); } const low = g.gun.n === 0; if (L.low !== low) { L.low = low; $('#b-rel').classList.toggle('hot', low); }
    $('#bead').style.opacity = g.gun.mount > .5 ? 1 : .45;
    const r = $('#leadring'); let on = false; if (g.level.marker) { const q = g.target(g.aimDir(), 15); if (q && q.r < 52) { const v = g.rd.vp, P = q.P; if (v) { const w = v[3] * P[0] + v[7] * P[1] + v[11] * P[2] + v[15]; if (w > 0) { on = true; const x = (v[0] * P[0] + v[4] * P[1] + v[8] * P[2] + v[12]) / w, y = (v[1] * P[0] + v[5] * P[1] + v[9] * P[2] + v[13]) / w, lk = q.a < .05; r.style.transform = `translate(${(x * .5 + .5) * innerWidth}px,${(.5 - y * .5) * innerHeight}px)`; r.className = lk ? 'on lock' : 'on'; } } } } if (!on && r.className) r.className = '';
    compass(g);
  };
  const cc = $('#compass'), cx = cc.getContext('2d');
  function compass(g) { const W = cc.width, H = cc.height, y = g.pl.yaw, half = 1.25, X = a => W / 2 + wrap(a - y) / half * W / 2; cx.clearRect(0, 0, W, H); cx.textAlign = 'center'; cx.shadowColor = 'rgba(0,0,0,.6)'; cx.shadowBlur = 5; cx.fillStyle = '#f1ecdf'; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, d = Math.abs(wrap(a - y)); if (d > half) continue; cx.globalAlpha = 1 - (d / half) ** 2; if (i % 6 === 0) { cx.font = '700 28px ' + getComputedStyle(document.body).getPropertyValue('--cond'); cx.fillText('NESW'[i / 6], X(a), 30); } else cx.fillRect(X(a) - 1, 14, 2, i % 3 ? 9 : 15); }
    const mark = (p, c, sh) => { const a = Math.atan2(p[0] - g.pl.p[0], -(p[2] - g.pl.p[2])), x = clamp(X(a), 12, W - 12); cx.globalAlpha = 1; cx.fillStyle = c; cx.beginPath(); if (sh) { cx.moveTo(x, 40); cx.lineTo(x - 9, 58); cx.lineTo(x + 9, 58); } else cx.arc(x, 50, 7, 0, 7); cx.fill(); };
    for (const b of g.birds) if (b.state === 'down') mark(b.p, '#f1ecdf'); mark(g.dog.p, '#ff5a12', 1); cx.globalAlpha = 1; }

  /* ---------- input ---------- */
  const keys = {}, I = () => game.in; let locked = false;
  const clearInput = () => { for (const k in keys) keys[k] = false; Object.assign(I(), { mx: 0, my: 0, lx: 0, ly: 0, fire: false, aim: false, run: false }); };
  const look = (dx, dy, k) => { I().lx += dx * k * cfg.sens; I().ly += dy * k * cfg.sens * (cfg.invert ? -1 : 1); };
  function lock() { if (touch) return; try { const p = $('#view').requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* embedded pages may refuse; dragging still works */ } }
  function bindInput() {
    const v = $('#view');
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = e.key.toLowerCase(); if (game.state === 'hunt') { if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault(); if (!e.repeat) { if (k === ' ') I().fire = true; if (k === 'r') game.reload(); if (k === 'f' || k === 'e') game.dog.command(); if (k === 'c') game.useCall(); if (k === 'escape' || k === 'p') { pause(); return; } } keys[k] = true; } else if (game.state === 'pause' && (k === 'escape' || k === 'p') && !e.repeat) resume(); });
    addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
    document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === v; if (was && !locked && game.state === 'hunt') pause(); });
    addEventListener('mousemove', e => { if (game.state !== 'hunt' || touch) return; if (locked) look(clamp(e.movementX, -180, 180), clamp(e.movementY, -180, 180), .0021); else if (ui.mouse) look(e.clientX - ui.mouse[0], e.clientY - ui.mouse[1], .0042); ui.mouse = [e.clientX, e.clientY]; });
    v.addEventListener('mousedown', e => { if (game.state !== 'hunt' || touch) return; if (e.button === 2) I().aim = true; else if (e.button === 0) { I().fire = true; if (!locked) lock(); } });
    addEventListener('mouseup', e => { if (e.button === 2 && game) I().aim = false; }); addEventListener('contextmenu', e => e.preventDefault());
    // touch: left side walks, right side looks, Fire also looks
    const st = $('#stick'), nub = st.firstElementChild; let walk = null; const looks = new Map();
    const begin = (t, fire) => { looks.set(t.identifier, [t.clientX, t.clientY, fire]); };
    const mv = e => { if (game.state === 'hunt') e.preventDefault(); for (const t of e.changedTouches) { if (walk && t.identifier === walk.id) { let dx = t.clientX - walk.x, dy = t.clientY - walk.y; const d = Math.hypot(dx, dy), m = 50; if (d > m) { dx *= m / d; dy *= m / d; } nub.style.transform = `translate(${dx}px,${dy}px)`; const q = Math.min(1, d / m), k = q < .14 ? 0 : 1; I().mx = dx / m * k; I().my = -dy / m * k; I().run = d > m * 1.5; } const l = looks.get(t.identifier); if (l) { look(t.clientX - l[0], t.clientY - l[1], 2.3 / Math.min(innerWidth, innerHeight) * .95); l[0] = t.clientX; l[1] = t.clientY; } } };
    const end = e => { for (const t of e.changedTouches) { if (walk && t.identifier === walk.id) { walk = null; I().mx = I().my = 0; I().run = false; st.className = ''; st.style.left = st.style.bottom = st.style.top = ''; nub.style.transform = ''; } looks.delete(t.identifier); } };
    v.addEventListener('touchstart', e => { if (game.state !== 'hunt') return; e.preventDefault(); setTouch(); for (const t of e.changedTouches) { if (!walk && t.clientX < innerWidth * .42 && t.clientY > innerHeight * .35) { walk = { id: t.identifier, x: t.clientX, y: t.clientY }; st.className = 'on'; st.style.left = t.clientX + 'px'; st.style.bottom = (innerHeight - t.clientY) + 'px'; } else begin(t); } }, { passive: false });
    for (const n of [v, $('#touch')]) { n.addEventListener('touchmove', mv, { passive: false }); n.addEventListener('touchend', end); n.addEventListener('touchcancel', end); }
    const press = (id, f, drag) => { const b = $(id); b.addEventListener('touchstart', e => { e.preventDefault(); b.classList.add('down'); if (drag) for (const t of e.changedTouches) begin(t); f(); }, { passive: false }); for (const k of ['touchend', 'touchcancel']) b.addEventListener(k, () => b.classList.remove('down')); b.addEventListener('click', e => { if (e.detail === 0 || !touch) f(); }); };
    press('#b-fire', () => { I().fire = true; }, true); press('#b-rel', () => game.reload(), true); press('#b-dog', () => game.dog.command(), true); press('#b-call', () => game.useCall(), true); $('#pause').onclick = pause;
    document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); BH.audio.suspend(); } else if (game.state === 'menu') BH.audio.resume(); }); addEventListener('blur', () => { if (game.state === 'hunt' && !touch) pause(); });
    for (const k of ['pointerdown', 'keydown', 'touchend']) addEventListener(k, () => { if (game.state !== 'pause') BH.audio.start(); }, { capture: true }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
  }
  function setTouch() { if (touch) return; touch = true; document.body.classList.add('touch'); }
  function pollKeys() { if (touch) return; const k = keys, i = I(); i.mx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0); i.my = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0); const l = Math.hypot(i.mx, i.my) || 1; i.mx /= l; i.my /= l; i.run = !!k.shift;
    // without pointer lock, holding the cursor near a screen edge keeps turning
    if (!locked && ui.mouse) { const x = ui.mouse[0] / innerWidth * 2 - 1, y = ui.mouse[1] / innerHeight * 2 - 1, e = (v, m) => Math.sign(v) * Math.max(0, Math.abs(v) - m) / (1 - m); look(e(x, .72) * 9, e(y, .8) * 5, .0042); } }

  /* ---------- boot ---------- */
  const quality = () => { rend.setQuality(cfg.quality === 'auto' ? (touchDev ? 'med' : 'high') : cfg.quality); };
  function start() { BH.audio.start(); validate(); store(); ui.mouse = null; const s = JSON.parse(JSON.stringify(set)); s.dogName = names[set.dog]; if (touchDev) touch = true; game.startHunt(s); clearInput(); lock(); }
  function fail(t, s) { const b = $('#boot'); b.className = ''; b.textContent = ''; b.append(el('p', '', t)); const p = el('p', '', s); p.style.cssText = 'font:15px/1.5 system-ui;color:#a9b6ab;margin-top:10px;max-width:36ch'; b.append(p); }
  function boot() {
    try { rend = new BH.Renderer($('#view')); } catch (e) { console.error(e); fail('This browser cannot run the game', 'Bird Hunting needs WebGL 2. Try the latest version of Safari, Chrome, Edge or Firefox, and check that hardware acceleration is on.'); return; }
    game = BH.game = new BH.Game(rend, ui); BH.audio.vol = cfg.vol; if (!BH.REGIONS.some(r => r.id === set.region)) set.region = 'dakota'; if (!gun()) applyDefaults(region()); quality(); load(); $('#menu').hidden = false; renderMenu(); bindInput(); $('#go').onclick = start; $('[data-act=log]').onclick = logbook; $('[data-act=settings]').onclick = () => settings();
    $('#view').addEventListener('webglcontextlost', e => { e.preventDefault(); fail('The graphics were interrupted', 'Reload the page to carry on. Your logbook is saved.'); });
    let last = performance.now(); const loop = t => { requestAnimationFrame(loop); const ms = t - last; last = t; const dt = clamp(ms / 1000, .001, .05); if (document.hidden) return; if (game.state === 'hunt') { pollKeys(); game.update(dt); } else if (game.state === 'menu') game.updateMenu(dt); if (game.state !== 'pause' || ui.pausedDrawn !== innerWidth + innerHeight * 1e4) { game.draw(); ui.pausedDrawn = game.state === 'pause' ? innerWidth + innerHeight * 1e4 : 0; } if (ms < 250) game.pace(ms); };
    requestAnimationFrame(t => { last = t; loop(t); $('#boot').classList.add('off'); setTimeout(() => $('#boot').hidden = true, 700); });
  }
  setTimeout(boot, 30);
})();
