/* Procedural models: plants, birds, dogs, guns, hands and decoys. No image or model files. */
'use strict';
(function () {
  const V = BH.V, MB = BH.MB, hex = BH.hex, TAU = Math.PI * 2;
  const pick = (r, a) => a[Math.floor(r() * a.length)], vary = (c, r, k) => { const f = 1 + (r() - .5) * 2 * k; return [c[0] * f, c[1] * f, c[2] * f]; };
  const ball = r => { let p; do p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; while (V.len(p) > 1); return p; };
  const barkFn = (a, b, seed, fx, fy) => (t, an) => { const n = BH.noise(an * (fx || 2) + seed, t * (fy || 20) + seed * 3); return V.lerp(a, b, n); };

  function leafCluster(m, r, at, rad, n, size, cols, centre, sw) {
    for (let i = 0; i < n; i++) {
      const o = ball(r), p = [at[0] + o[0] * rad, at[1] + o[1] * rad * .75, at[2] + o[2] * rad], nn = V.norm(V.add(V.norm(V.sub(p, centre)), V.mul(ball(r), .45)));
      const d = V.norm(V.add(ball(r), [0, -.25, 0])), s = V.norm(V.cross(d, ball(r))), L = size * (.7 + r() * .7);
      // darker toward the inside of the crown, which fakes self-shadowing
      const depth = BH.clamp(.55 + .5 * V.len(o) + o[1] * .18, .4, 1.1);
      m.L.push([p, d, s, L, L * .42, nn, V.mul(vary(hex(pick(r, cols)), r, .16), depth), sw || .5]);
    }
  }
  /* adds the leaves, plus a cheap far version: a fifth of the leaves at twice the size */
  function flushLeaves(m, r) { const L = m.L; const far = m.far = new MB(); far.append(m); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } for (const l of L) m.leaf(...l); const thin = L.length && L[0][4] / L[0][3] < .1; for (let i = 0; i < L.length; i += thin ? 3 : 5) { const l = L[i].slice(); l[3] *= thin ? 1.1 : 2; l[4] *= thin ? 1.9 : 2.3; far.leaf(...l); } }

  function broadleaf(r, o) {
    const m = new MB(); m.L = []; const h = o.h * (.85 + r() * .3), lean = (r() - .5) * .08 * h, pts = [], N = o.rings || 9;
    for (let i = 0; i <= N; i++) { const t = i / N; pts.push([lean * t * t + Math.sin(t * 5 + r()) * .04, h * t, (r() - .5) * .07 * (i ? 1 : 0)]); }
    const R = o.r; m.tube(pts, t => R * (1 - t * .86) * (1 + (o.flare || .35) * Math.exp(-t * 22)), o.sides || 8, o.bark(r() * 50), { sway: t => t * t * .14 });
    const centre = [lean * .6, h * (o.crownY || .7), 0];
    for (let b = 0; b < o.branches; b++) {
      const t = o.from + (1 - o.from) * (b + r() * .7) / o.branches, k = Math.min(N - 1, Math.floor(t * N)), base = V.lerp(pts[k], pts[k + 1], t * N - k), a = b * 2.4 + r(), up = o.up * (.6 + r() * .8), len = o.reach * (1.1 - Math.abs(t - .62) * .9) * (.7 + r() * .5);
      const d = V.norm([Math.cos(a), up, Math.sin(a)]), p1 = V.mad(base, d, len * .5), p2 = V.add(V.mad(base, d, len), [0, len * .12, 0]), br = R * (1 - t * .8) * .42;
      m.tube([base, p1, p2], [br, br * .6, br * .15], 5, o.bark(r() * 50), { sway: q => .05 + q * .22 });
      for (let q = 0; q < (o.twigs || 0); q++) { const s = V.lerp(p1, p2, r()), e = V.add(s, V.mul(V.norm([d[0] + (r() - .5) * 1.6, d[1] + r() * .8, d[2] + (r() - .5) * 1.6]), len * .4)); m.tube([s, e], [br * .35, br * .08], 3, o.bark(3), { sway: () => .25 }); if (o.leaves) leafCluster(m, r, e, o.cl * .7, o.leaves * .5 | 0, o.leaf, o.cols, centre); }
      if (o.leaves) { leafCluster(m, r, p2, o.cl, o.leaves, o.leaf, o.cols, centre); leafCluster(m, r, V.lerp(p1, p2, .45), o.cl * .8, o.leaves * .55 | 0, o.leaf, o.cols, centre); }
    }
    if (o.leaves) leafCluster(m, r, pts[N], o.cl, o.leaves, o.leaf, o.cols, centre);
    flushLeaves(m, r); return m;
  }

  const FL = BH.FLORA = {
    birch: r => broadleaf(r, { h: 11, r: .115, rings: 26, sides: 8, from: .38, branches: 13, up: .55, reach: 1.9, twigs: 2, leaves: 34, cl: .95, leaf: .24, cols: ['#d9a22b', '#e3b53c', '#c98a22', '#d8732a', '#b9a83a'], crownY: .7,
      bark: s => (t, a) => { const n = BH.noise(a * 1.1 + s, t * 60 + s), k = BH.noise(t * 9 + s, s); return n > .74 || (t < .05 && n > .4) ? [.03, .028, .026] : V.lerp([.72, .69, .63], [.5, .46, .40], k); } }),
    oak: r => broadleaf(r, { h: 16, r: .30, rings: 14, sides: 10, flare: 1.25, from: .36, branches: 12, up: .5, reach: 3.1, twigs: 3, leaves: 10, cl: 1.0, leaf: .2, cols: ['#8a5a30', '#7a4a2a', '#a06a35'], crownY: .7, bark: s => barkFn(hex('#3d352c'), hex('#7a6d5c'), s, 2.4, 26) }),
    cottonwood: r => broadleaf(r, { h: 11, r: .26, from: .24, branches: 13, up: .7, reach: 3, twigs: 1, leaves: 46, cl: 1.3, leaf: .30, cols: ['#c99a35', '#b98a2e', '#a58a3a', '#d2ab48'], crownY: .62, bark: s => barkFn(hex('#4d4438'), hex('#8a7d69'), s, 2.4, 22) }),
    paloverde: r => { const m = new MB(); m.L = []; const c = [0, 2.4, 0]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(), l = 1.6 + r() * .9, p1 = [Math.cos(a) * .5, .9, Math.sin(a) * .5], p2 = [Math.cos(a) * l, 2.3 + r() * .8, Math.sin(a) * l]; m.tube([[0, -.1, 0], p1, p2], [.085, .06, .018], 5, barkFn(hex('#6f7a34'), hex('#8d9444'), i), { sway: t => t * .25 }); leafCluster(m, r, p2, .85, 110, .10, ['#737f42', '#868c4c', '#66733a'], c); leafCluster(m, r, V.lerp(p1, p2, .6), .7, 70, .10, ['#737f42', '#66733a'], c); for (let q = 0; q < 3; q++) m.tube([V.lerp(p1, p2, .3 + q * .2), V.add(p2, V.mul(ball(r), .9))], [.022, .006], 3, hex('#7d8540'), { sway: t => .1 + t * .2 }); } flushLeaves(m, r); return m; },
    longleaf: r => {
      const m = new MB(); m.L = []; const h = 17 + r() * 4, pts = []; for (let i = 0; i <= 14; i++) pts.push([Math.sin(i * .4 + r()) * .05 + (i / 14) ** 2 * .5 * (r() * .4 + .8), h * i / 14, (r() - .5) * .05]);
      m.tube(pts, t => .22 * (1 - t * .8), 9, barkFn(hex('#5a3b28'), hex('#a47a5c'), r() * 40, 2.2, 34), { sway: t => t * t * .1 });
      const tuft = (at, out) => { const c = vary(hex(pick(r, ['#3f5526', '#4a622b', '#556b30', '#384d24'])), r, .15); for (let k = 0; k < 13; k++) { const d = V.norm(V.add(V.mul(out, .55), V.add(ball(r), [0, .22, 0]))), s = V.norm(V.cross(d, [r() - .5, r(), r() - .5])); m.L.push([at, d, s, .66 + r() * .28, .05, V.norm(V.add(d, [0, .7, 0])), V.mul(c, .75 + r() * .5), .55]); } };
      for (let b = 0; b < 21; b++) { const t = .52 + .46 * (b / 21), k = Math.min(13, Math.floor(t * 14)), base = V.lerp(pts[k], pts[k + 1], t * 14 - k), a = b * 2.4 + r(), len = (2.7 - Math.abs(t - .7) * 4) * (.7 + r() * .5), d = V.norm([Math.cos(a), .1 + (t - .5) * 1.4, Math.sin(a)]), e = V.add(V.mad(base, d, len), [0, len * .22, 0]); m.tube([base, V.mad(base, d, len * .5), e], [.06, .04, .018], 4, hex('#6d4c36'), { sway: q => .1 + q * .15 }); tuft(e, d); tuft(V.add(V.lerp(base, e, .72), [(r() - .5) * .5, .15, (r() - .5) * .5]), d); tuft(V.add(V.lerp(base, e, .9), [(r() - .5) * .9, .1, (r() - .5) * .9]), d); tuft(V.add(V.lerp(base, e, .5), [(r() - .5) * .6, .1, (r() - .5) * .6]), d); }
      tuft(pts[14], [0, 1, 0]); flushLeaves(m, r); return m; },
    spruce: r => {
      const m = new MB(); m.L = []; const h = 10 + r() * 3.5; m.tube([[0, 0, 0], [0, h * .5, 0], [0, h, 0]], [.16, .09, .01], 6, barkFn(hex('#3b3028'), hex('#5f5145'), 2), { sway: t => t * t * .1 });
      for (let k = 0; k < 24; k++) { const t = k / 24, y = h * (.07 + .93 * t), R = (1 - t) * 1.95 + .1, n = Math.round(12 - t * 5); for (let j = 0; j < n; j++) { const a = j / n * TAU + k * .7 + r() * .3, d = V.norm([Math.cos(a), -.32 - r() * .2, Math.sin(a)]), s = [-Math.sin(a), 0, Math.cos(a)], c = V.mul(vary(hex(pick(r, ['#2b4430', '#35513a', '#25402c'])), r, .18), .8 + t * .35); m.L.push([[0, y, 0], d, s, R * (.85 + r() * .3), R * .17 + .05, V.norm([Math.cos(a), .75, Math.sin(a)]), c, .25 + t * .2]); } }
      flushLeaves(m, r); return m; },
    snag: r => { const m = new MB(), h = 4 + r() * 5; m.tube([[0, 0, 0], [.1, h * .5, .05], [.25, h, 0]], [.28, .17, .07], 8, barkFn(hex('#4a4037'), hex('#8a7f70'), r() * 9, 2, 14)); for (let i = 0; i < 4; i++) { const a = r() * TAU, y = h * (.45 + r() * .5); m.tube([[.15, y, 0], [Math.cos(a) * 1.1, y + .6, Math.sin(a) * 1.1]], [.06, .015], 4, hex('#5d5347')); } return m; },
    saguaro: r => {
      const m = new MB(), h = 4 + r() * 2.6, g1 = hex('#4c6340'), g2 = hex('#8b9a63'), ribs = (t, a) => V.lerp(g1, g2, .5 + .5 * Math.cos(a * 11)), dome = (R, s) => t => R * (t > s ? Math.sqrt(Math.max(.01, 1 - ((t - s) / (1 - s)) ** 2)) : .88 + .12 * t / s);
      const line = []; for (let i = 0; i <= 16; i++) line.push([0, h * (i < 11 ? i / 11 * .94 : .94 + .06 * (i - 11) / 5), 0]); m.tube(line, t => dome(.21, .69)(t), 22, ribs);
      const n = 1 + Math.floor(r() * 4); for (let k = 0; k < n; k++) { const a = k * 2.2 + r(), y = h * (.36 + r() * .2), L = h * (.22 + r() * .25), p = []; for (let i = 0; i <= 5; i++) { const q = i / 5 * Math.PI / 2, R = .5; p.push([Math.cos(a) * (.12 + Math.sin(q) * R), y + (1 - Math.cos(q)) * R * .6, Math.sin(a) * (.12 + Math.sin(q) * R)]); } for (let i = 1; i <= 8; i++) { const e = p[5]; p.push([e[0], y + .3 + L * (i < 4 ? i / 4 * .9 : .9 + .1 * (i - 4) / 4), e[2]]); } m.tube(p, dome(.135, .7), 18, ribs); }
      return m; },
    pricklypear: r => { const m = new MB(), pad = (c, a, tilt, R) => { const u = V.norm([Math.cos(a) * tilt, 1, Math.sin(a) * tilt]), s = [-Math.sin(a), 0, Math.cos(a)], f = V.cross(s, u), cc = vary(hex('#7c8f54'), r, .18), g = []; for (let i = 0; i <= 5; i++) { const row = [], q = i / 5 * Math.PI; for (let j = 0; j < 9; j++) { const w = j / 9 * TAU, x = Math.sin(q) * Math.cos(w), z = Math.sin(q) * Math.sin(w), y = -Math.cos(q); row.push(m.v(V.add(c, V.add(V.add(V.mul(s, x * R), V.mul(u, y * R * 1.25)), V.mul(f, z * R * .2))), V.norm(V.add(V.add(V.mul(s, x * .5), V.mul(u, y * .4)), V.mul(f, z * 2))), V.mul(cc, .8 + .35 * (y * .5 + .5)))); } g.push(row); } for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) m.quad(g[i][j], g[i][(j + 1) % 9], g[i + 1][(j + 1) % 9], g[i + 1][j]); return V.mad(c, u, R * 1.15); }; for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(), R = .15 + r() * .05, t = pad([Math.cos(a) * .25, R, Math.sin(a) * .25], a, .5, R); for (let k = 0; k < 2; k++) pad(V.add(t, [(r() - .5) * .22, R * .6, (r() - .5) * .22]), a + r() * 2, .7, R * .8); } return m; },
    palmetto: r => { const m = new MB(); for (let k = 0; k < 7; k++) { const a = k * .9 + r(), L = .55 + r() * .35, top = [Math.cos(a) * L * .7, L, Math.sin(a) * L * .7]; m.tube([[0, 0, 0], top], [.012, .008], 3, hex('#6f7a3c'), { sway: t => t * .3 }); const f = V.norm([Math.cos(a), .35, Math.sin(a)]), s = [-Math.sin(a), 0, Math.cos(a)], c = vary(hex(pick(r, ['#5f7c3a', '#74904a', '#4e6a33'])), r, .15); for (let j = -5; j <= 5; j++) { const q = j * .24, d = V.norm(V.add(V.mul(f, Math.cos(q)), V.mul(s, Math.sin(q)))); m.leaf(top, d, V.norm(V.cross(d, [0, 1, 0])), .48, .03, V.norm(V.add(d, [0, 1.4, 0])), c, .45); } } return m; },
    brush: r => { const m = new MB(); m.L = []; for (let i = 0; i < 9; i++) { const a = r() * TAU, l = .35 + r() * .45, e = [Math.cos(a) * l, .5 + r() * .6, Math.sin(a) * l]; m.tube([[0, 0, 0], e], [.016, .005], 3, hex('#5d4a38'), { sway: t => t * .3 }); leafCluster(m, r, e, .32, 17, .13, FL.brushCols, [0, .3, 0], .4); } flushLeaves(m, r); return m; },
    brushCols: ['#6f7338', '#8a7f42', '#7d5f35'],
    corn: r => { const m = new MB(), h = 1.9 + r() * .5, c1 = hex('#c0a568'), c2 = hex('#9d8449'); m.tube([[0, 0, 0], [.02, h * .5, 0], [.06, h, .03]], [.016, .013, .005], 4, c2, { sway: t => t * .35 }); for (let i = 0; i < 9; i++) { const y = .25 + i * .19, a = i * 2.9 + r() * .8, d = [Math.cos(a), 0, Math.sin(a)], s = [-Math.sin(a), 0, Math.cos(a)], L = .38 + r() * .28, c = V.lerp(c1, c2, r()), p0 = [0, y, 0], p1 = V.add(V.mul(d, L * .45), [0, y + .17, 0]), p2 = V.add(V.mul(d, L), [0, y - .2 - r() * .2, 0]), n = [d[0] * .3, .9, d[2] * .3], w = .036, sw = .2 + y * .1; const a0 = m.v(V.mad(p0, s, w * .5), n, c, sw, 1), b0 = m.v(V.mad(p0, s, -w * .5), n, c, sw, 1), a1 = m.v(V.mad(p1, s, w), n, c, sw + .08, 1), b1 = m.v(V.mad(p1, s, -w), n, c, sw + .08, 1), e = m.v(p2, n, V.mul(c, 1.15), sw + .2, 1); m.quad(a0, b0, b1, a1); m.tri(a1, b1, e); } for (let k = 0; k < 5; k++) m.leaf([.06, h, .03], V.norm([r() - .5, 1, r() - .5]), [1, 0, 0], .26, .012, [0, 1, 0], c1, .5); return m; },
    rock: r => { const m = new MB(), s = r() * 99, g = [], c = hex(FL.rockCol), lich = hex(FL.rockCol2); for (let i = 0; i <= 8; i++) { const row = [], q = i / 8 * Math.PI; for (let j = 0; j < 13; j++) { const w = (j % 13) / 13 * TAU, d = [Math.sin(q) * Math.cos(w), Math.cos(q), Math.sin(q) * Math.sin(w)], R = .55 + .55 * BH.noise(d[0] * 1.6 + s + 9, d[2] * 1.6 + d[1] * 2 + 9); row.push(m.v([d[0] * R, d[1] * R * .68 + .12, d[2] * R * 1.15], V.norm([d[0], d[1] * 1.3, d[2]]), V.lerp(c, lich, BH.smooth(.45, .75, BH.noise(d[0] * 4 + s, d[2] * 4 + d[1] * 3))))); } g.push(row); } for (let i = 0; i < 8; i++) for (let j = 0; j < 13; j++) m.quad(g[i][j], g[i][(j + 1) % 13], g[i + 1][(j + 1) % 13], g[i + 1][j]); return m; },
    rockCol: '#7d7468', rockCol2: '#a69c88',
    bale: r => { const m = new MB(), c1 = hex('#a98a4a'), c2 = hex('#d6b873'); m.tube([[-.65, .72, 0], [-.6, .72, 0], [0, .72, 0], [.6, .72, 0], [.65, .72, 0]], [.66, .74, .76, .74, .66], 22, (t, a) => V.lerp(c1, c2, BH.noise(a * 9, t * 14)), { cap: 1 }); return m; }
  };

  /* ---------- birds ---------- */
  function feather(m, p, d, s, len, w, c0, c1, n, mat) { const e0 = m.v(V.mad(p, s, w * .5), n, c0, 0, mat), e1 = m.v(V.mad(p, s, -w * .5), n, c0, 0, mat), q = V.mad(p, d, len * .72), f0 = m.v(V.mad(q, s, w * .5), n, c1, 0, mat), f1 = m.v(V.mad(q, s, -w * .5), n, c1, 0, mat), t = m.v(V.mad(p, d, len), n, c1, 0, mat); m.quad(e0, e1, f1, f0); m.tri(f0, f1, t); }
  BH.birdMesh = function (S) {
    const c = S.c, L = S.len, R = S.r, hz = -L * .42, neck = [0, R * .55 + S.neck * .45, hz - S.neck * .78], up = S.neck > .25 ? .1 : .45;
    neck[1] = R * .3 + S.neck * up;
    const P = [
      { a: [0, 0, -L * .20], b: [0, 0, L * .10], r: R, r2: R * .86, c: c.breast, s: [.96, 1, 1] },
      { a: [0, R * .22, -L * .12], b: [0, R * .2, L * .28], r: R * .84, r2: R * .42, c: c.back, cw: 1.4 },
      { a: [0, -R * .16, L * .02], b: [0, R * .05, L * .34], r: R * .78, r2: R * .28, c: c.belly },
      { a: [0, R * .2, -L * .30], b: neck, r: R * .58, r2: S.head * .78, c: c.neck },
      { a: neck, b: [0, neck[1] + S.head * .12, neck[2] - S.head * .35], r: S.head, c: c.head, k: .012, cw: 2 },
      { a: [0, neck[1], neck[2] - S.head * .9], b: [0, neck[1] - S.head * .12, neck[2] - S.head * .8 - S.bill], r: S.head * .34, r2: S.head * .16, c: c.bill, k: .006, cw: 3 }
    ];
    if (c.ring) { const q = V.lerp([0, R * .2, -L * .30], neck, .5); P.push({ a: q, r: BH.mix(R * .58, S.head * .8, .5) * 1.04, c: c.ring, s: [1, 1, .36], k: .008, cw: 4 }); }
    if (c.face) for (const s of [-1, 1]) P.push({ a: [s * S.head * .55, neck[1], neck[2] - S.head * .2], r: S.head * .58, c: c.face, k: .008, cw: 4 });
    const m = BH.sdfMesh(P, { res: Math.max(.009, R * .17), k: R * .5, csoft: .004, soft: .02 });
    { const hd = S.head, y0 = neck[1] - hd * .02, z0 = neck[2] - hd * .95, duck = /mallard|teal|canada|snow/.test(S.call ? Object.keys(BH.SPECIES).find(k => BH.SPECIES[k] === S) : ''), bw = hd * (duck ? .42 : .26), bh = hd * (duck ? .3 : .3);
      m.tube([[0, y0, z0 + hd * .25], [0, y0 - hd * .05, z0 - S.bill * .35], [0, y0 - hd * .2, z0 - S.bill]], [[bw, bh * 1.2], [bw * .95, bh * .8], [bw * (duck ? .8 : .25), bh * .25]], 7, c.bill, { cap: 1 });
      for (const s of [-1, 1]) { const e = [s * hd * .84, neck[1] + hd * .22, neck[2] - hd * .42]; m.tube([V.mad(e, [s, 0, 0], -hd * .1), V.mad(e, [s, 0, 0], hd * .07), V.mad(e, [s, 0, 0], hd * .1)], [hd * .2, hd * .17, hd * .02], 7, '#0b0907'); } }
    if (S.plume) for (let i = 0; i < 2; i++) m.tube([[0, neck[1] + S.head * .8, neck[2]], [0, neck[1] + S.head * 2.2, neck[2] - .02], [0, neck[1] + S.head * 2.2, neck[2] - .05]], [.003, .007, .006], 4, '#15110f');
    const sh = R * .62, y = R * .42, half = S.span / 2 - sh, arm = half * .44, hand = half - arm, z0 = -L * .16, C = S.chord, prim = hex(c.prim), cov = hex(c.covert), und = hex(c.under), spec = c.spec ? hex(c.spec) : null, white = hex('#f0eee8');
    for (const s of [-1, 1]) for (const top of [1, 0]) {
      const Y = y + (top ? .004 : -.002), n = [0, top ? 1 : -1, 0], edge = t => t < .44 ? [s * (sh + half * t), Y, z0 - C * .34 * Math.sin(t / .44 * 1.57)] : [s * (sh + half * t), Y, z0 - C * .34 + C * .55 * ((t - .44) / .56) ** 1.7];
      const col1 = top ? prim : V.lerp(und, prim, .35), col0 = top ? cov : und;
      for (let i = 0; i < 8; i++) { const t = .01 + i / 8 * .47, p = edge(t), q = top && spec && i > 1 ? spec : col1; feather(m, p, [0, 0, 1], [s, 0, 0], C * (1.02 - .1 * Math.abs(i - 3) / 4), half * .075, col0, q, n, 1); if (top && spec && i > 1) feather(m, V.add(p, [0, .002, C * .78]), [0, 0, 1], [s, 0, 0], C * .17, half * .06, white, white, n, 1); }
      for (let i = 0; i < 10; i++) { const k = i / 9, t = .46 + k * .5, p = edge(t), a = .1 + k * 1.02, d = V.norm([s * Math.sin(a), 0, Math.cos(a)]), sd = V.norm(V.cross(d, [0, 1, 0])); feather(m, p, d, sd, C * (1.0 + .14 * Math.sin(k * 3)), half * .068, V.lerp(col0, col1, .35 + k * .6), col1, n, 1); }
      let prev = null; for (let i = 0; i <= 9; i++) { const t = i / 9 * .97, e = edge(t), w = C * (.4 - .28 * t), a = m.v([e[0], Y + (top ? .01 : -.004), e[2] - .006], n, col0, 0, 1), b = m.v([e[0], Y + (top ? .006 : -.003), e[2] + w], n, V.lerp(col0, col1, .2), 0, 1); if (prev) m.quad(prev[0], a, b, prev[1]); prev = [a, b]; }
    }
    const tz = L * .30, t1 = hex(c.tail), t2 = hex(c.tail2);
    if (S.tailShape === 'long') for (let i = 0; i < 7; i++) { const k = (i - 3) / 3, len = S.tail * (1 - .62 * Math.abs(k)), d = V.norm([k * .12, .06 - Math.abs(k) * .03, 1]), seg = 9; let p = null; for (let j = 0; j <= seg; j++) { const t = j / seg, q = V.mad([k * S.tailW * .35, R * .16 - Math.abs(k) * .006, tz], d, len * t), w = S.tailW * .34 * (1 - t * .85), cc = j % 2 ? t2 : t1, a = m.v([q[0] - w, q[1], q[2]], [0, 1, 0], cc), b = m.v([q[0] + w, q[1], q[2]], [0, 1, 0], cc); if (p) m.quad(p[0], p[1], b, a); p = [a, b]; } }
    else { const N = S.tailShape === 'fan' ? 11 : 7, spread = S.tailShape === 'fan' ? .62 : .24; for (let i = 0; i < N; i++) { const k = i / (N - 1) * 2 - 1, len = S.tail * (S.tailShape === 'point' ? 1 - .5 * Math.abs(k) : 1) + L * .1, a = k * spread, d = [Math.sin(a), .03, Math.cos(a)], sd = [Math.cos(a), 0, -Math.sin(a)], p = [k * R * .25, R * .12 + .002 * (i % 2), tz - L * .05]; feather(m, p, d, sd, len * .8, S.tail * (S.tailShape === 'fan' ? .2 : .22), t1, V.lerp(t1, t2, .2), [0, 1, 0], 0); feather(m, V.mad(p, d, len * .56), d, sd, len * .44, S.tail * .2, t2, S.tailShape === 'point' ? t2 : t1, [0, 1, 0], 0); } }
    delete m.b; m.shoulder = [sh, y, arm]; return m;
  };
  /* A floating or standing decoy is just the folded bird body on a keel. */

  /* ---------- dog ---------- */
  BH.DOG_JOINTS = { chest: [0, .50, 0], neck: [0, .57, -.27], head: [0, .71, -.40], jaw: [0, .705, -.47], ear: [.05, .77, -.42], fl: [[.075, .47, -.21], [.075, .35, -.20], [.075, .11, -.205]], hl: [[.075, .50, .19], [.08, .32, .15], [.08, .175, .272]], tail: [[0, .575, .29], [0, .62, .41], [0, .65, .52]] };
  BH.dogMesh = function (D) {
    const ct = D.coat, base = hex(ct.base), dark = hex(ct.dark), head = hex(ct.head), b = ct.base, k = 1 + (D.stocky ? .13 : 0), E = D.ear || 1, dock = D.tail === 'dock', ott = D.tail === 'otter' ? 1.55 : 1;
    const P = [
      { a: [0, .485, -.235], b: [0, .50, -.05], r: .122 * k, r2: .112 * k, s: [.84, 1.16, 1], bone: 1, c: b },
      { a: [0, .515, -.03], b: [0, .54, .17], r: .094 * k, r2: .078 * k, bone: 0, c: b }, { a: [0, .525, .17], b: [0, .515, .225], r: .09 * k, bone: 0, c: b },
      { a: [0, .55, -.27], b: [0, .695, -.395], r: .08 * k, r2: .056 * k, bone: 2, c: b },
      { a: [0, .742, -.425], b: [0, .742, -.465], r: .061 * (D.stocky ? 1.1 : 1), bone: 3, c: b, s: [.95, 1, 1] },
      { a: [0, .722, -.50], b: [0, .712, -.588], r: .037 * k, r2: .029 * k, bone: 3, c: b, k: .02 }, { a: [0, .722, -.613], r: .0155, bone: 3, c: '#15100f', k: .008, cw: 3 },
      { a: [0, .697, -.49], b: [0, .690, -.575], r: .020, r2: .015, bone: 4, c: b, k: .012 }
    ];
    for (const s of [-1, 1]) {
      const i = s < 0 ? 7 : 10, h = s < 0 ? 13 : 16, x = s * .075 * (1 + (k - 1) * .6), X = s * .08 * (1 + (k - 1) * .6);
      P.push({ a: [s * .05, .775, -.425], b: [s * .078, .745 - .06 * E, -.418], r: .017, r2: .030 * E, s: [.55, 1, 1], bone: s < 0 ? 5 : 6, c: b, k: .012 },
        { a: [s * .038, .762, -.492], r: .0105, bone: 3, c: '#120b07', k: .004, cw: 6 },
        { a: [x, .48, -.215], b: [x, .36, -.20], r: .056 * k, r2: .034, bone: i, c: b }, { a: [x, .345, -.20], b: [x, .12, -.205], r: .030, r2: .0195, bone: i + 1, c: b, k: .02 }, { a: [x, .105, -.208], b: [x, .035, -.232], r: .019, r2: .023, bone: i + 2, c: b, k: .015 }, { a: [x, .024, -.25], r: .024, s: [1.05, .8, 1.25], bone: i + 2, c: b, k: .015 },
        { a: [s * .066, .49, .19], b: [X, .335, .15], r: .080 * k, r2: .046, bone: h, c: b }, { a: [X, .32, .15], b: [X, .185, .265], r: .038, r2: .020, bone: h + 1, c: b, k: .02 }, { a: [X, .172, .272], b: [X, .035, .245], r: .018, r2: .019, bone: h + 2, c: b, k: .015 }, { a: [X, .024, .222], r: .024, s: [1.05, .8, 1.25], bone: h + 2, c: b, k: .015 });
    }
    P.push({ a: [0, .555, .26], b: [0, .615, .40], r: .030 * ott, r2: .019 * ott, bone: 19, c: b, k: .03 }); if (!dock) P.push({ a: [0, .62, .41], b: [0, .65, .52], r: .018 * ott, r2: .013 * ott, bone: 20, c: b, k: .01 }, { a: [0, .652, .53], b: [0, .66, .64], r: .012 * ott, r2: .007, bone: 21, c: b, k: .01 });
    const sd = D.breed.length * 7.3, solid = ct.tick === 0;
    const paint = (p, n, c) => {
      if (c[0] + c[1] + c[2] < .03 && V.dist(c, base) > .02) return c;         // nose and eyes keep their colour
      const N = BH.fbm(p[0] * 6 + sd, p[1] * 6 + p[2] * 7 + sd, 3) / .875, onHead = BH.smooth(.64, .69, p[1]) * BH.smooth(-.33, -.40, p[2]);
      let q = base; if (solid) q = V.lerp(base, dark, N * .9);
      else { const blaze = onHead * (1 - BH.smooth(.006, .018, Math.abs(p[0])) * 1) * (ct.patch > .25 && p[2] < -.44 ? 1 : 0); q = V.lerp(base, dark, BH.smooth(1 - ct.patch - .05, 1 - ct.patch + .05, N * 1.25 - .05)); const t = BH.noise(p[0] * 120 + sd, p[1] * 120 + p[2] * 130); if (t > 1 - ct.tick * .45) q = V.lerp(q, dark, .7); q = V.lerp(q, head, onHead * (1 - blaze)); }
      const belly = BH.smooth(.2, -.8, n[1]); return V.mul(q, (1 - belly * .25) * (.93 + .14 * BH.noise(p[0] * 60, p[2] * 60 + p[1] * 50)));
    };
    const m = BH.sdfMesh(P, { res: .0125, k: .05, soft: .016, csoft: .004, paint });
    const bone = (i, w) => { m.b.push(i, 0); m.w.push(1, 0); };
    const card = (p, d, len, w, c, bn) => { const s = V.norm(V.cross(d, [0, 0, 1])), n0 = m.count; m.leaf(p, d, V.len(s) ? s : [1, 0, 0], len, w, V.norm([p[0] * 6, .4, .2]), c, 0); for (let i = n0; i < m.count; i++) { m.n[i * 4 + 3] = 0; bone(bn); } };
    if (D.fluffy) { const r = BH.rng(5), F = D.fluffy, cc = () => paint([(r() - .5) * .2, r(), r()], [0, 1, 0], [.5, .5, .5]);
      for (let i = 0; i < 260 * F; i++) { const s = r() < .5 ? -1 : 1, t = r(); card([s * .06 * r(), .40 - .02 * r(), -.25 + t * .34], V.norm([(r() - .5) * .5, -1, .35]), .07 + .05 * F, .007, cc(), 1); card([s * .078, .33 - t * .2, -.185], V.norm([(r() - .5) * .4, -.8, .8]), .06 * F + .03, .006, cc(), s < 0 ? 8 : 11); card([s * .075, .42 - t * .14, .235], V.norm([s * .2, -.9, .7]), .08 * F + .03, .008, cc(), s < 0 ? 13 : 16); card([s * .082, .72 - t * .05 * E, -.418 + (r() - .5) * .03], V.norm([s * .25, -1, .15]), .06 * F + .025, .007, head, s < 0 ? 5 : 6); if (D.tail === 'feather') card(V.lerp([0, .60, .34], [0, .655, .62], t), V.norm([(r() - .5) * .3, -1, .45]), .15 * Math.sin(.5 + t * 2.3), .008, cc(), t < .25 ? 19 : t < .65 ? 20 : 21); } }
    // blaze collar
    const ax = V.norm(V.sub([0, .695, -.395], [0, .55, -.27])), cen = V.lerp([0, .55, -.27], [0, .695, -.395], .62), u = [1, 0, 0], w = V.cross(ax, u), nr = .0705 * k, n0 = m.count, ring = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU; ring.push(V.add(cen, V.add(V.mul(u, Math.cos(a) * nr), V.mul(w, Math.sin(a) * nr)))); } m.tube(ring, [.0045, .0125], 6, '#ff5a12'); for (let i = n0; i < m.count; i++) bone(2);
    return m;
  };

  /* ---------- guns: bore axis on -Z, origin at the back of the receiver ---------- */
  const WOOD = .34, METAL = 1, SYN = .67;
  BH.gunMesh = function (G, gauge) {
    const bore = BH.GAUGES[gauge].bore * .0254 / 2, br = bore + .0021, syn = G.finish === 'synthetic', engr = G.finish === 'engraved';
    const blue = hex('#15181d'), steel = engr ? hex('#86857f') : hex('#1b1e23'), wood = syn ? hex('#23262a') : engr ? hex('#6d3a1c') : hex('#7a4523'), wm = syn ? SYN : WOOD, sc = BH.clamp(.84 + bore * 17, .9, 1.05);
    const frame = new MB(), barrel = new MB(), slide = new MB(), lever = new MB(), ou = G.id === 'ou', sxs = !!G.side, hinge = ou || sxs || G.hinge, L = G.len, rl = hinge ? .075 : .205, rw = (sxs ? br * 2 + .002 : Math.max(.0165, br + .004)) * sc;
    const M2 = { mat: METAL }, t = (m, pts, rad, sides, c, o) => m.tube(pts, rad, sides, c, o);
    const tops = ou ? [[0, .0005], [0, -.0005 - br * 2.02]] : sxs ? [[-br * 1.01, 0], [br * 1.01, 0]] : [[0, 0]], low = ou ? -br * 2.02 : 0;
    for (const [x, y] of tops) { t(barrel, [[x, y, -rl + .005], [x, y, -rl - .1], [x, y, -rl - L]], [br * 1.28, br * 1.06, br], 16, blue, { mat: METAL }); t(barrel, [[x, y, -rl - L + .03], [x, y, -rl - L - .001]], [bore * .97, bore * .97], 14, [.002, .002, .002]); t(barrel, [[x, y, -rl - L], [x, y, -rl - L - .0005]], [br, bore], 16, hex('#3a3d42'), { mat: METAL }); }
    const ribY = (sxs ? br * .62 : br + .0052); barrel.box([0, ribY, -rl - L / 2], [sxs ? .0035 : .0038, .0011, L / 2], blue); if (!sxs) for (let i = 0; i < 14; i++) barrel.box([0, br + .002, -rl - .03 - i * (L - .05) / 13], [.0022, .0026, .003], blue);
    barrel.box([0, ribY + .0026, -rl - L + .006], [.0019, .0019, .0019], '#ff7a26');
    if (!hinge) { t(barrel, [[0, -br * 2.35, -rl + .01], [0, -br * 2.35, -rl - L * .58]], [br * .98, br * .98], 14, blue, { mat: METAL, cap: 1 }); barrel.box([0, -br * 1.1, -rl - L * .55], [.004, br * 1.6, .006], blue); }
    // receiver
    const rcy = hinge ? low / 2 - .006 : -.014, rh = hinge ? (ou ? br * 2.3 : .022) : .0275 * sc;
    t(frame, [[0, rcy, -rl - .002], [0, rcy, -rl + .006], [0, rcy, -.03], [0, rcy - .004, .004], [0, rcy - .008, .018]], [[rw, rh], [rw * 1.03, rh * 1.02], [rw * 1.03, rh], [rw * .95, rh * .86], [.0135, .019]], 20, steel, { sq: 4.5, mat: METAL, cap: 1 });
    if (hinge) { frame.box([0, rcy + rh + .001, -.006], [.0035, .002, .016], blue); }
    else { frame.box([rw * 1.0, .0005, -rl * .52], [.0012, .0085, .033], '#07080a'); if (G.id === 'auto' || G.id === 'pump') { slide.box([rw * 1.0, .0005, -rl * .52], [.0016, .0078, .031], '#8b8f94'); if (G.id === 'auto') slide.box([rw + .008, .001, -rl * .62], [.008, .003, .003], '#a5a9ad'); } }
    // trigger guard and trigger
    const gy = rcy - rh * .92, gz = hinge ? .005 : -.05; const gp = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; gp.push([0, gy - Math.sin(a) * .027, gz - Math.cos(a) * .035]); }
    if (G.id !== 'lever') t(frame, gp, [.0042, .0016], 6, blue, { mat: METAL }); t(frame, [[0, gy + .002, gz - .004], [0, gy - .010, gz - .002], [0, gy - .019, gz - .007]], [.0026, .0022, .0018], 6, '#b9a26a', { mat: METAL });
    if (G.id === 'lever') { const lp = []; for (let i = 0; i <= 18; i++) { const a = -.5 + i / 18 * (Math.PI + 1); lp.push([0, gy - .012 - Math.sin(a) * .030, gz + .045 - Math.cos(a) * .052]); } t(lever, lp, [.0052, .0026], 6, blue, { mat: METAL }); }
    // stock
    const sy = rcy - .010, drop = G.id === 'lever' ? .012 : 0;
    t(frame, [[0, sy, .004], [0, sy - .004, .035], [0, sy - .012, .075], [0, sy - .020, .115], [0, sy - .026 - drop, .165], [0, sy - .036 - drop, .25], [0, sy - .048 - drop, .345]], [[.0148, .0215], [.0135, .0180], [.0138, .0185], [.0155, .0235], [.0185, .0345], [.0205, .0475], [.0208, .0615]], 20, wood, { sq: 2.5, mat: wm });
    if (!sxs && G.id !== 'lever') t(frame, [[0, sy - .018, .07], [0, sy - .045, .088], [0, sy - .066, .098]], [[.0135, .019], [.0140, .0175], [.0145, .0165]], 14, wood, { sq: 2.4, mat: wm, cap: 1 });
    t(frame, [[0, sy - .048 - drop, .345], [0, sy - .050 - drop, .366]], [[.0208, .0615], [.0200, .0600]], 20, syn ? '#0f1011' : '#3a1d16', { sq: 2.5, mat: SYN, cap: 1 });
    // fore-end
    const pump = G.id === 'pump', f0 = pump ? -rl - .085 : -rl - .004, f1 = pump ? -rl - .255 : hinge ? -rl - .235 : -rl - .27, fy = hinge ? low - br * .75 : -br * 1.9, fr = pump ? .0235 : .0205, tgt = pump ? slide : barrel, fw = sxs ? br * 2.05 : fr;
    t(tgt, [[0, fy, f0], [0, fy, f0 - .01], [0, fy, (f0 + f1) / 2], [0, fy + (pump ? 0 : .003), f1 + .02], [0, fy + (pump ? 0 : .007), f1]], [[fw * .9, fr * .9], [fw, fr], [fw * 1.02, fr * (pump ? 1.02 : .96)], [fw * .94, fr * .84], [fw * .66, fr * .5]], 20, wood, { sq: 2.6, mat: wm, cap: 1 });
    if (pump) for (let i = 0; i < 9; i++) t(slide, [[0, fy, f0 - .03 - i * .014], [0, fy, f0 - .036 - i * .014]], [[fw * 1.05, fr * 1.05], [fw * 1.05, fr * 1.05]], 20, '#191b1e', { sq: 2.6, mat: SYN });
    return { frame, barrel, slide, lever, hinge, pivot: [0, rcy - rh * .6, -rl + .004], muzzle: [0, 0, -rl - L], breech: [0, 0, -rl], eject: [rw, 0, -rl * .5], sight: ribY, foreY: fy - fr, foreZ: (f0 + f1) / 2, foreW: fw, gripY: sy - .018, rl };
  };
  /* ---------- gloved hands ---------- */
  BH.handMesh = function (left, w) {
    const g = '#6b4a2b', gl2 = '#7d5935', sl = '#5a5a3a', P = [], sdf = (a, b, r, r2, c, k) => P.push({ a, b, r, r2, c, k: k || .012 });
    if (left) { // cradles the fore-end from below; origin at the fore-end's underside
      sdf([-.012, -.016, .035], [.012, -.016, -.030], .019, .019, g, .02); sdf([-.018, -.018, .03], [-.05, -.07, .15], .026, .030, g, .025);
      for (let i = 0; i < 4; i++) { const z = -.036 + i * .0195; sdf([.014, -.014, z], [w + .008, .008, z - .004], .0105, .0098, gl2); sdf([w + .008, .008, z - .004], [w + .002, .030, z - .006], .0098, .0088, g); }
      sdf([-.016, -.010, .030], [-w - .008, .012, .004], .013, .0115, gl2); sdf([-w - .008, .012, .004], [-w - .003, .031, -.022], .0115, .0095, g);
      sdf([-.054, -.078, .165], [-.17, -.27, .50], .043, .062, sl, .012);
    } else { // firing hand round the wrist of the stock
      sdf([.010, .002, .004], [.016, -.026, .040], .021, .023, g, .02); sdf([.004, .018, .006], [-.016, .016, -.012], .0115, .010, gl2);
      for (let i = 0; i < 3; i++) { const y = -.014 - i * .0185; sdf([.018, y, .004 + i * .006], [.006, y - .003, -.021 + i * .006], .0105, .010, gl2); sdf([.006, y - .003, -.021 + i * .006], [-.014, y - .001, -.010 + i * .006], .010, .009, g); }
      sdf([.016, .002, .0], [.014, -.004, -.040], .0098, .0088, gl2); sdf([.014, -.004, -.040], [.001, -.006, -.050], .0086, .0076, g);
      sdf([.018, -.028, .046], [.045, -.055, .105], .027, .032, g, .025); sdf([.050, -.060, .115], [.20, -.19, .42], .043, .064, sl, .012);
    }
    return BH.sdfMesh(P, { res: .0075, k: .014, csoft: .003, paint: (p, n, c) => V.mul(c, .8 + .4 * BH.noise(p[0] * 140, p[2] * 140 + p[1] * 90)) });
  };
})();
