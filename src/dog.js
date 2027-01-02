/* The dog: quartering, scenting, pointing, flushing, retrieving, and the skeleton that animates it. */
'use strict';
(function () {
  const V = BH.V, M = BH.M, J = BH.DOG_JOINTS, { clamp, damp, wrap } = BH;
  const mir = (p, s) => [p[0] * s, p[1], p[2]];
  BH.Dog = class {
    constructor(game, def) { this.g = game; this.D = def; this.p = [1.4, 0, -1.5]; this.yaw = 0; this.sp = 0; this.state = 'heel'; this.t = 0; this.ph = 0; this.side = 1; this.pose = { sit: 0, point: 0, swim: 0, carry: 0, look: 0 }; this.bones = new Float32Array(22 * 16); this.goal = null; this.wet = 0; this.job = game.R.mode === 'decoy' ? 'retrieve' : def.job === 'point' ? 'point' : 'flush'; }
    say(s) { this.g.note(s); }
    set(s) { if (this.state !== s) { this.state = s; this.t = 0; } }
    /* player pressed the dog button */
    command() {
      const g = this.g; if (this.state === 'point') { BH.audio.whistle(); this.set('rush'); return; } if (this.state === 'fetch' || this.state === 'return') return;
      BH.audio.whistle(); if (g.R.mode === 'decoy') { const d = this.nextDown(); if (d) this.sendFor(d); else this.set('heel'); return; }
      this.cast = { yaw: g.pl.yaw, t: 11 }; this.goal = null; this.set('hunt'); this.say(this.D.nick + ' is casting where you look');
    }
    nextDown() { let b = null, m = 1e9; for (const x of this.g.birds) if (x.state === 'down' && !x.claimed) { const d = V.dist(x.p, this.g.pl.p); if (d < m) { m = d; b = x; } } return b; }
    sendFor(b) { this.target = b; this.set('fetch'); }
    update(dt) {
      const g = this.g, P = g.pl.p, w = g.world; this.t += dt; let want = null, max = this.D.speed, look = 0, pose = this.pose, sit = 0, point = 0;
      const toP = Math.hypot(P[0] - this.p[0], P[2] - this.p[2]), blind = g.R.mode === 'decoy';
      const busy = g.birds.some(b => b.state === 'fly' && V.dist(b.p, P) < 32) && blind && !g.birds.some(b => b.state === 'down' && g.time - b.downAt > 5);
      if (!['fetch', 'return', 'point', 'rush', 'honor'].includes(this.state) && !busy) { const d = this.nextDown(); if (d && g.time - d.downAt > .8) this.sendFor(d); }
      if (this.state === 'fetch') {
        const b = this.target; if (!b || b.state !== 'down') this.set(blind ? 'heel' : 'hunt');
        else { want = b.p; if (Math.hypot(b.p[0] - this.p[0], b.p[2] - this.p[2]) < .5) { b.state = 'carried'; b.claimed = true; this.carry = b; this.set('return'); } }
      } else if (this.state === 'return') {
        max *= .82; want = P; if (toP < 2) { const b = this.carry; this.carry = null; b.state = 'bagged'; g.retrieved(b); if (this.wet > .5) BH.audio.shake(this.p); this.set(blind ? 'heel' : 'hunt'); this.goal = null; }
      } else if (this.state === 'heel') {
        const s = g.stand || [P[0] + Math.cos(g.pl.yaw) * 1.25 + Math.sin(g.pl.yaw) * 1.5, 0, P[2] + Math.sin(g.pl.yaw) * 1.25 - Math.cos(g.pl.yaw) * 1.5], d = Math.hypot(s[0] - this.p[0], s[2] - this.p[2]); if (d > (this.sitting ? 2.2 : .25) || (g.stand && d > .2)) { want = s; max = clamp(d * 2, 1, 6); this.sitting = false; } else { sit = 1; this.sitting = true; let b = null, m = 60; for (const x of g.birds) if (x.state === 'fly' || x.state === 'fall') { const e = V.dist(x.p, this.p); if (e < m) { m = e; b = x; } } const ty = b ? Math.atan2(b.p[0] - this.p[0], -(b.p[2] - this.p[2])) : g.pl.yaw + Math.sin(g.time * .3) * .5; look = clamp(wrap(ty - this.yaw), -1.2, 1.2); this.up = b ? clamp((b.p[1] - this.p[1]) / m, 0, .7) : 0; if (Math.abs(wrap(ty - this.yaw)) > 1.5) this.yaw += wrap(ty - this.yaw) * dt * 2; }
      } else if (this.state === 'hunt') {
        // quarter back and forth ahead of the gun
        if (this.cast) { this.cast.t -= dt; if (this.cast.t < 0) this.cast = null; }
        const base = this.cast ? this.cast.yaw : g.pl.heading, rg = this.D.range * (this.cast ? 1.25 : 1);
        if (!this.goal || Math.hypot(this.goal[0] - this.p[0], this.goal[2] - this.p[2]) < 2 || this.t > 6) { this.side *= -1; this.t = 0; const a = base + this.side * (.55 + Math.random() * .5), r = rg * (.6 + Math.random() * .5); this.goal = [P[0] + Math.sin(a) * r, 0, P[2] - Math.cos(a) * r]; const q = Math.hypot(this.goal[0], this.goal[2]); if (q > 134) { this.goal[0] *= 128 / q; this.goal[2] *= 128 / q; } }
        want = this.goal; max *= .78; if (toP > rg * 1.9) want = P;
        let best = null, m = this.D.nose; for (const c of g.coveys) if (c.state === 'hidden') { const d = Math.hypot(c.p[0] - this.p[0], c.p[2] - this.p[2]); if (d < m) { m = d; best = c; } }
        if (best) { this.covey = best; this.set('scent'); }
      } else if (this.state === 'scent') {
        const c = this.covey; if (!c || c.state !== 'hidden') this.set('hunt'); else {
          const d = Math.hypot(c.p[0] - this.p[0], c.p[2] - this.p[2]); want = [c.p[0] + Math.sin(this.t * 3) * Math.min(1.6, d * .2), 0, c.p[2] + Math.cos(this.t * 2.6) * Math.min(1.6, d * .2)]; max = clamp(d * .7, 1.5, 4.2);
          if (!this.told) { this.told = 1; this.say(this.D.nick + ' is getting birdy'); }
          if (this.job === 'point') { if (d < 4) { this.set('point'); this.told = 0; c.held = true; BH.audio.point(); g.banner(this.D.nick + ' is on point', 'Walk in, or tap Flush'); } }
          else if (toP > 24) { want = null; } else if (d < 1.1) { this.told = 0; BH.audio.bark(this.p); g.flush(c); this.set('mark'); }
        }
      } else if (this.state === 'point') {
        point = 1; const c = this.covey; this.yaw += wrap(Math.atan2(c.p[0] - this.p[0], -(c.p[2] - this.p[2])) - this.yaw) * Math.min(1, dt * 7); if (c.state !== 'hidden') this.set('mark'); else if (this.t > 45) { g.note('The birds ran out from under the point'); c.p = [c.p[0] + 20, 0, c.p[2] - 15]; g.seat(c); this.set('hunt'); }
      } else if (this.state === 'rush') { const c = this.covey; if (c.state !== 'hidden') this.set('mark'); else { want = c.p; if (Math.hypot(c.p[0] - this.p[0], c.p[2] - this.p[2]) < 1) g.flush(c); } }
      else if (this.state === 'mark') { point = .35; if (this.t > 1.6) { this.goal = null; this.set('hunt'); } }

      // steering
      const gy = w.h(this.p[0], this.p[2]), wl = g.R.water, deep = wl !== undefined ? wl - gy : -1, swim = deep > .40; if (swim) max *= .55; else if (deep > .1) max *= .75;
      let tgt = 0; if (want) { const dx = want[0] - this.p[0], dz = want[2] - this.p[2], d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz), da = wrap(a - this.yaw); const tr = clamp(da, -1, 1) * (this.sp > 4 ? 4.6 : 6.5) * dt * 1.6; this.yaw += Math.abs(tr) > Math.abs(da) ? da : tr; tgt = Math.min(max, d * 3 + .4) * clamp(1.25 - Math.abs(da) * .7, .15, 1); this.turn = damp(this.turn || 0, clamp(da, -1, 1), 6, dt); } else this.turn = damp(this.turn || 0, 0, 6, dt);
      if (tgt > 0 && this.pose.sit > .5) tgt = 0;
      this.sp = damp(this.sp, tgt, tgt > this.sp ? 4 : 8, dt); const ox = this.p[0], oz = this.p[2]; this.p[0] += Math.sin(this.yaw) * this.sp * dt; this.p[2] -= Math.cos(this.yaw) * this.sp * dt; w.push(this.p, .22);
      // a bell on the collar: you hear the dog work, and you hear it stop
      const stride = Math.floor(this.ph / Math.PI); if (stride !== this.stride) { this.stride = stride; if (this.job !== 'retrieve' && this.sp > 1) BH.audio.bell(this.p, clamp(this.sp / 6, .4, 1)); else if (swim && this.sp > .5 && stride % 3 === 0) BH.audio.splash(this.p, .2); }
      if (g.time > (this.voiceAt || 6)) { this.voiceAt = g.time + 9 + Math.random() * 12; if (toP < 5) { if (this.state === 'heel' && g.flocks.some(f => f.phase === 'circle' || f.phase === 'commit')) BH.audio.whine(this.p); else if (this.state !== 'point') BH.audio.pant(this.p); } }
      const onStand = g.stand && Math.hypot(this.p[0] - g.stand[0], this.p[2] - g.stand[2]) < .5; let y = gy; if (wl !== undefined) y = swim ? wl - .44 : gy; if (onStand) y = g.stand[1];
      this.p[1] = damp(this.p[1], y, 12, dt); this.wet = damp(this.wet, deep > .1 && !onStand ? 1 : 0, deep > .1 ? 4 : .05, dt); this.ph += Math.hypot(this.p[0] - ox, this.p[2] - oz) * (this.sp > 4.5 ? 2.5 : 4.6) + (swim ? dt * 7 : 0);
      if (this.sp > 3 && Math.random() < dt * 9 && !swim) g.kick(this.p, deep > 0); if (swim && this.sp > .5 && g.time - (this.rt || 0) > .45) { this.rt = g.time; g.ripple(this.p[0], this.p[2], .5); }
      pose.sit = damp(pose.sit, sit, 7, dt); pose.point = damp(pose.point, point, 9, dt); pose.swim = damp(pose.swim, swim && !onStand ? 1 : 0, 6, dt); pose.look = damp(pose.look, look, 6, dt); this.build();
    }
    build() {
      const B = this.bones, h = this.D.h, q = this.pose, s = this.sp, t = this.g.time, run = BH.smooth(3.4, 5.5, s) * (1 - q.swim), mv = clamp(s / 1.2, 0, 1), ph = this.ph;
      const A = BH.mix(.38, .78, run) * mv * (1 - q.sit) * (1 - q.point * .9), fl = BH.mix(.55, 1.15, run) * mv * (1 - q.sit) * (1 - q.point * .9), S = q.sit, Pt = q.point, breathe = Math.sin(t * 7) * .004 * (1 - Pt);
      const put = (i, m) => B.set(m, i * 16), sl = this.g.slope(this.p, this.yaw);
      const f = [Math.sin(this.yaw) * Math.cos(sl), Math.sin(sl), -Math.cos(this.yaw) * Math.cos(sl)], [r, u] = BH.orient(f); const ln = (this.turn || 0) * .22 * clamp(s / 5, 0, 1), r2 = V.add(V.mul(r, Math.cos(ln)), V.mul(u, -Math.sin(ln))), u2 = V.cross(r2, f);
      let root = M.basis(r2, u2, f, [this.p[0], this.p[1] + (Math.sin(ph * 2) * .018 * mv + run * Math.sin(ph) * .05 + breathe - S * .205) * h, this.p[2]], h);
      root = M.mul(root, M.about([0, .5, .2], S * .74 + run * Math.sin(ph + .6) * .11 + q.swim * .13 - Pt * .03, 0, 0)); put(0, root);
      const chest = M.mul(root, M.about(J.chest, -run * Math.sin(ph) * .16 - S * .10, 0, 0)); put(1, chest);
      const nk = -S * .28 - Pt * .42 + run * (-.35 + Math.sin(ph + 2) * .1) + q.swim * .28 + Math.sin(ph * 2) * .05 * mv * (1 - run) - (this.state === 'scent' || this.state === 'hunt' ? .42 * (1 - run) * mv : 0);
      const neck = M.mul(chest, M.about(J.neck, nk, -q.look * .45 * .6, 0)); put(2, neck); const head = M.mul(neck, M.about(J.head, -S * .30 + Pt * .40 + run * .3 + (this.up || 0) * .6 * S + Math.sin(t * .8) * .03, -q.look * .6, 0)); put(3, head);
      put(4, M.mul(head, M.about(J.jaw, this.carry ? -.38 : Pt > .5 ? 0 : -.10 - .07 * Math.sin(t * 9), 0, 0))); for (const e of [-1, 1]) put(e < 0 ? 5 : 6, M.mul(head, M.about(mir(J.ear, e), run * (.5 + .3 * Math.sin(ph * 2)) * -1, 0, e * (Pt * .1 + run * .5 * Math.abs(Math.sin(ph))))));
      const legs = [[7, -1, 0, 0], [10, 1, 0, 1], [13, -1, 1, 1], [16, 1, 1, 0]];
      for (const [i, e, hind, diag] of legs) {
        const tro = ph * 2 + (diag ? Math.PI : 0), gal = ph * 2 + (hind ? 2.5 : 0) + (e > 0 ? .55 : 0), a = BH.mix(tro, gal, run > .5 ? 1 : 0), sw = Math.sin(a) * A, fx = Math.max(0, Math.cos(a)) * fl, Jn = (hind ? J.hl : J.fl).map(p => mir(p, e)), par = hind ? root : chest;
        let a0, a1, a2; if (!hind) { a0 = sw - S * .62; a1 = fx * .75; a2 = -fx * 1.35; if (e < 0) { a0 += Pt * .42; a1 += Pt * .62; a2 -= Pt * 1.75; } else a0 += Pt * .06; } else { a0 = sw + S * .92; a1 = -fx * .9 - S * 1.72; a2 = fx * .95 + S * .20; a0 -= Pt * .10; }
        const m0 = M.mul(par, M.about(Jn[0], a0, 0, 0)), m1 = M.mul(m0, M.about(Jn[1], a1, 0, 0)); put(i, m0); put(i + 1, m1); put(i + 2, M.mul(m1, M.about(Jn[2], a2, 0, 0)));
      }
      const happy = (this.state === 'heel' || this.state === 'return' || this.state === 'hunt' || this.state === 'scent') ? 1 : 0, wag = Math.sin(t * (this.state === 'scent' ? 21 : 12)) * .5 * happy * (1 - Pt), lift = .15 + Pt * .25 - S * 1.0 - run * .2 - q.swim * .3;
      let m = root; J.tail.forEach((j, k) => { m = M.mul(m, M.about(j, -lift * (k ? .25 : 1), wag * (k ? .6 : 1), 0)); put(19 + k, m); });
      if (this.carry) { const mp = M.pt(head, [0, .672, -.565]), b = this.carry, side = M.dir(head, [1, -.25, 0]), up = M.dir(head, [0, 1, 0]); b.f = V.norm(side); b.u = V.norm(up); b.p = V.mad(V.mad(mp, b.f, -.03), b.u, -.03); b.fold = 1; }
    }
  };
})();
