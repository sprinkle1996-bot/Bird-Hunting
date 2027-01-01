/* Shotshell ballistics. Pellet mass, drag, pattern density and recoil are all
   worked out from the load, so every gauge/shot/choke choice really changes the hunt. */
'use strict';
(function () {
  const IN = .0254, YD = .9144, FPS = .3048;
  const cache = new Map();

  BH.makeLoad = function (gun, ammo) {
    const key = [gun.id, ammo.gauge, ammo.load, ammo.shot, ammo.size, ammo.choke].join('|');
    if (cache.has(key)) return cache.get(key);
    const g = BH.GAUGES[ammo.gauge], ld = g.loads[Math.min(ammo.load, g.loads.length - 1)], s = BH.SHOT[ammo.shot];
    const d = BH.SIZES.find(z => z[0] === ammo.size)[1] * IN;
    const vol = Math.PI / 6 * d ** 3, m = vol * s.rho * 1000;            // kg per pellet
    const oz = ld.oz * s.oz, n = Math.round(oz * .0283495 / m);
    const v0 = ld.fps * s.fps * FPS;
    // range table, 1 m steps: velocity, time, drop
    const A = Math.PI * d * d / 4, vT = [v0], tT = [0], dT = [0];
    let v = v0, t = 0, vy = 0, y = 0;
    for (let i = 1; i <= 140; i++) {
      const cd = v > 340 ? .82 : v > 270 ? .62 : .5;
      v *= Math.exp(-.5 * 1.225 * cd * A / m);
      const dt = 1 / v; t += dt; vy += 9.81 * dt; y += vy * dt;
      vT.push(v); tT.push(t); dT.push(y);
    }
    const ci = Math.min(3, BH.CHOKES.findIndex(c => c.id === ammo.choke) + s.tight);
    const p = Math.min(.78, BH.CHOKES[ci].p + (s.tight && ammo.choke === 'full' ? .05 : 0));
    // small bores string their shot and lose a little pattern quality
    const q = ammo.gauge === '410' ? .88 : ammo.gauge === '28' ? .97 : 1;
    const sigma40 = 15 * IN / Math.sqrt(-2 * Math.log(1 - p * q));
    const ejecta = oz * .0283495 * 1.12, J = ejecta * v0 * 1.18;
    const recoil = (J * J / (2 * gun.kg)) * .7376 * (gun.soft || 1);       // ft-lb
    const L = {
      n, oz, m, d, v0, fps: Math.round(ld.fps * s.fps), sigmaPerM: sigma40 / (40 * YD), recoil, hull: g.hull, gauge: g, shot: s, size: ammo.size, name: ld.n,
      at(tab, r) { r = Math.max(0, Math.min(139, r)); const i = r | 0, f = r - i; return tab[i] * (1 - f) + tab[i + 1] * f; },
      v(r) { return this.at(vT, r); }, t(r) { return this.at(tT, r); }, drop(r) { return this.at(dT, r); },
      energy(r) { const q = this.v(r); return .5 * m * q * q * .7376; },
      /* expected pellet strikes on a target of `vital` sq in, `off` metres from pattern centre */
      hits(r, off, vital) { const sg = Math.max(.07, this.sigmaPerM * r); return n * vital * IN * IN / (2 * Math.PI * sg * sg) * Math.exp(-off * off / (2 * sg * sg)); }
    };
    cache.set(key, L);
    return L;
  };
  /* Furthest range in metres at which a centred shot still kills cleanly. */
  BH.reach = function (load, sp) {
    let best = 0;
    for (let r = 8; r < 75; r++) if (load.energy(r) >= sp.energy && load.hits(r, 0, sp.vital) >= sp.hits * 1.35) best = r;
    return best;
  };
  BH.toYd = m => m / YD;
})();
