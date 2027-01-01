/* World generation: terrain height map, habitat map and plant placement for one region. */
'use strict';
(function () {
  const N = 257; BH.CELL = 2.5;
  const BIG = { birch: 2, oak: 2, cottonwood: 2, longleaf: 2, spruce: 2, saguaro: 3, rock: 2, paloverde: 2 }, SMALL = { brush: 1, palmetto: 1, pricklypear: 1, corn: 1, rock: 1 };
  const TRUNK = { birch: .16, oak: .42, cottonwood: .36, longleaf: .30, spruce: .25, snag: .34, saguaro: .3, bale: .95, paloverde: .25 };
  BH.World = class {
    constructor(R, seed) {
      this.R = R; this.map = new Float32Array(N * N * 4); const r = BH.rng(seed), T = R.terrain, ox = r() * 500, oz = r() * 500, m = this.map, sp = this.strips = [];
      if (R.flora.some(f => f[0] === 'corn')) for (let i = 0; i < 4; i++) { const a = .7 + i * 1.55 + r() * .4, d = 34 + r() * 26; sp.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, w: 9, l: 30 }); }
      const inStrip = this.inStrip = (x, z, pad) => sp.some(s => Math.abs(x - s.x) < s.w + pad && Math.abs(z - s.z) < s.l + pad);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = (i - 128) * BH.CELL, z = (j - 128) * BH.CELL, o = (j * N + i) * 4, d = Math.hypot(x, z);
        let h = (BH.fbm(x * T.freq + ox, z * T.freq + oz, 4) - .46) * T.amp * 3.2 + (BH.fbm(x * .07 + ox, z * .07, 2) - .37) * T.rough;
        if (R.mode === 'decoy') h *= .35 + .65 * BH.smooth(20, 90, d); if (R.water !== undefined) { h = T.base + (BH.fbm(x * .035 + ox, z * .035 + oz, 3) - .44) * 1.5 * BH.smooth(14, 40, d); h = Math.max(h, -.62); }
        if (R.id === 'sonoran') { const wash = Math.abs(BH.noise(x * .012 + ox, z * .012 + 7) - .5); h -= .9 * BH.smooth(.05, .0, wash); }
        const v = BH.clamp((BH.fbm(x * .045 + ox + 50, z * .045 + oz, 3) - .2) * 1.55, 0, 1);
        let g = R.grass.dens; if (R.grass.patch) g *= BH.smooth(.45, .7, v) * 3.2 * BH.smooth(11, 20, d); if (R.id === 'sonoran' || R.id === 'northwoods') g *= .45 + 1.1 * v; if (sp.length && inStrip(x, z, 0)) g *= .12;
        m[o] = h; m[o + 1] = BH.clamp(g, 0, 1); m[o + 2] = v; m[o + 3] = BH.clamp(BH.fbm(x * .03 + 90 + ox, z * .06 + oz, 4) * 1.06, 0, 1);
      }
      this.flora = []; this.solid = []; BH.FLORA.brushCols = { dakota: ['#8a5a35', '#7d6a3a', '#9a7a42'], sonoran: ['#8b8a55', '#9a935e', '#757a4a'], highlands: ['#4c5a30', '#5d6a38'], northwoods: ['#a8442a', '#c07a2c', '#7f7a36'], pines: ['#5d7038', '#6f7f3e', '#857c42'] }[R.id] || ['#6f7338', '#8a7f42']; BH.FLORA.rockCol = R.id === 'sonoran' ? '#8f6a4c' : '#77736b'; BH.FLORA.rockCol2 = R.id === 'sonoran' ? '#b98d65' : '#a7a796';
      for (const [kind, count, mode] of R.flora) {
        const nv = BIG[kind] || 1, v = []; for (let k = 0; k < nv; k++) v.push({ mb: BH.FLORA[kind](BH.rng(seed * 7 + k * 91 + kind.length)), pos: [] });
        let made = 0, tries = 0; const near = [];
        while (made < count && tries++ < count * 30) {
          let x, z, s = .82 + r() * .4, rot = r() * 6.283; const a = r() * 6.283, d = Math.sqrt(r()) * 215;
          if (mode === 'rows') { const st = sp[made % sp.length]; x = st.x - st.w + Math.floor(r() * 9) * (st.w / 4) + (r() - .5) * .12; z = st.z + (r() * 2 - 1) * st.l; }
          else if (mode === 'belt') { const side = made % 2; x = (made / count - .5) * 260 + (r() - .5) * 4; z = -92 + side * 7 + (r() - .5) * 3 + x * .12; if (made > count * .62) { x = 105 + (r() - .5) * 9; z = (r() - .5) * 220; } }
          else if (mode === 'hole') { const q = 25 + Math.pow(r(), .75) * 125; x = Math.cos(a) * q; z = Math.sin(a) * q; }
          else if (mode === 'far') { const q = 130 + r() * 90; x = Math.cos(a) * q; z = Math.sin(a) * q; }
          else { x = Math.cos(a) * d; z = Math.sin(a) * d; const open = BH.noise(x * .025 + ox, z * .025 + oz); if (!SMALL[kind] && open < .3) continue; if (Math.hypot(x, z) < (SMALL[kind] ? 3.5 : 7)) continue; if (Math.hypot(x, z + 4) < 3.6) continue; if (kind === 'bale' && Math.hypot(x, z) < 40) continue; }
          if (!SMALL[kind]) { const gap = mode === 'woods' ? 2.6 : mode === 'belt' ? 2.5 : 4.2; if (near.some(p => Math.hypot(p[0] - x, p[1] - z) < gap)) continue; near.push([x, z]); }
          const y = this.h(x, z), mv = v[made % nv]; if (kind === 'rock') s *= .35 + r() * r() * 2.2; if (kind === 'brush' && R.id === 'sonoran') s *= .8;
          mv.pos.push(x, y - .05, z, s, rot, r()); if (TRUNK[kind]) this.solid.push([x, z, TRUNK[kind] * s]); made++;
        }
        for (const q of v) q.pos = new Float32Array(q.pos); this.flora.push({ kind, small: !!SMALL[kind], v });
      }
    }
    h(x, z) { const q = x / BH.CELL + 128, w = z / BH.CELL + 128, i = BH.clamp(Math.floor(q), 0, N - 2), j = BH.clamp(Math.floor(w), 0, N - 2), f = BH.clamp(q - i, 0, 1), g = BH.clamp(w - j, 0, 1), m = this.map, o = (j * N + i) * 4; return (m[o] * (1 - f) + m[o + 4] * f) * (1 - g) + (m[o + N * 4] * (1 - f) + m[o + N * 4 + 4] * f) * g; }
    /* surface an animal stands or floats on */
    top(x, z, sink) { const h = this.h(x, z), w = this.R.water; return w === undefined ? h : Math.max(h, w - (sink || 0)); }
    push(p, rad) { for (const s of this.solid) { const dx = p[0] - s[0], dz = p[2] - s[1], d = Math.hypot(dx, dz), m = s[2] + rad; if (d < m && d > 1e-4) { p[0] = s[0] + dx / d * m; p[2] = s[1] + dz / d * m; } } }
  };
  BH.lightFor = function (R, time) {
    const pw = a => a.map(x => Math.pow(x, 1.9)), L = { sun: R.sun.slice(), sunCol: R.sunCol.slice(), zen: pw(R.zen), hor: pw(R.hor), amb: R.amb.slice(), gnd: R.ground.slice(), fog: R.fog };
    if (time === 'day') { L.sun = [L.sun[0], L.sun[1] + .62, L.sun[2] * .8]; L.sunCol = V3(L.sunCol, [2.05, 1.95, 1.78], .7); L.zen = V3(L.zen, [.05, .15, .42], .6); L.hor = V3(L.hor, [.52, .66, .82], .6); L.amb = V3(L.amb, [.45, .54, .66], .7); L.fog *= .72; }
    if (time === 'dusk') { L.sun = [-L.sun[0] * 1.1, L.sun[1] * .42, L.sun[2]]; L.sunCol = V3(L.sunCol, [2.2, .92, .38], .75); L.zen = V3(L.zen, [.05, .07, .22], .7); L.hor = V3(L.hor, [.95, .42, .25], .65); L.amb = V3(L.amb, [.34, .30, .42], .7); L.fog *= 1.15; }
    L.sun = BH.V.norm(L.sun); return L;
  };
  const V3 = (a, b, t) => BH.V.lerp(a, b, t);
})();
