/* All sound is synthesised with Web Audio, so there are no files to load. */
'use strict';
(function () {
  const A = BH.audio = { vol: .8, ctx: null };
  let c, out, rev, nb, amb;
  const now = () => c.currentTime;
  A.start = function () {
    if (c) { if (c.state !== 'running') c.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { c = A.ctx = new C(); } catch (e) { return; }
    out = c.createGain(); out.gain.value = A.vol; const lim = c.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 10; lim.attack.value = .002; out.connect(lim); lim.connect(c.destination);
    nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / c.sampleRate; lp += (Math.random() * 2 - 1 - lp) * (.5 * Math.exp(-t * 1.6) + .03); q[i] = lp * Math.exp(-t * 2.3) * (t < .05 ? t * 20 : 1) * (1 + .8 * Math.exp(-Math.pow((t - .42 - ch * .05) * 14, 2))); } }
    rev = c.createConvolver(); rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .8; rev.connect(rg); rg.connect(out);
  };
  A.setVol = v => { A.vol = v; if (out) out.gain.setTargetAtTime(v, now(), .05); };
  A.suspend = () => c && c.state === 'running' && c.suspend(); A.resume = () => c && c.state !== 'running' && c.resume();
  const gain = (v, dst) => { const g = c.createGain(); g.gain.value = v; g.connect(dst || out); return g; };
  function env(g, t, a, p, d) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  function noise(t, dur, type, f0, f1, q, peak, att, dst) { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); const g = c.createGain(); env(g, t, att, peak, dur); s.connect(f); f.connect(g); g.connect(dst || out); s.start(t, Math.random()); s.stop(t + dur + att + .05); return g; }
  function tone(t, dur, type, f0, f1, peak, att, dst) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = c.createGain(); env(g, t, att || .005, peak, dur); o.connect(g); g.connect(dst || out); o.start(t); o.stop(t + dur + .1); return o; }
  /* spatial bus: pan from listener yaw, fade with distance */
  function at(p, ref) { if (!p || !A.ear) return out; const dx = p[0] - A.ear.p[0], dz = p[2] - A.ear.p[2], d = Math.hypot(dx, dz) + .1, r = (dx * Math.cos(A.ear.yaw) + dz * Math.sin(A.ear.yaw)) / d; const g = gain(Math.min(1, (ref || 9) / (d + 3))); if (c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = r * .8; g.disconnect(); g.connect(s); s.connect(out); } return g; }
  const ok = f => (...a) => { if (c && c.state === 'running' && A.vol > 0) try { f(...a); } catch (e) { /* sound is optional */ } };

  A.shot = ok(power => { const t = now(), k = BH.clamp(power / 26, .5, 1.35), w = gain(.55, rev); noise(t, .10, 'highpass', 900, 300, .4, .9 * k, .001); noise(t, .34, 'lowpass', 2600 / k, 160, .6, 1.25 * k, .002); noise(t, .2, 'lowpass', 3000, 200, .5, 1.0 * k, .001, w); tone(t, .22, 'sine', 130 / k, 38, 1.1 * k, .002); });
  A.dry = ok(() => noise(now(), .03, 'bandpass', 2600, 1800, 3, .35, .001));
  A.rack = ok(() => { const t = now(); noise(t, .05, 'bandpass', 1500, 900, 2, .6, .002); noise(t + .03, .09, 'bandpass', 3200, 2200, 1, .14, .01); noise(t + .15, .05, 'bandpass', 1900, 1100, 2.4, .7, .001); tone(t + .15, .04, 'square', 240, 120, .09); });
  A.shell = ok(() => { const t = now(); noise(t, .04, 'bandpass', 2200, 1400, 3, .36, .002); noise(t + .06, .03, 'bandpass', 3400, 2600, 4, .25, .001); tone(t + .06, .03, 'triangle', 900, 500, .08); });
  A.open = ok(() => { const t = now(); noise(t, .05, 'bandpass', 2600, 1400, 3, .45, .001); noise(t + .08, .05, 'bandpass', 1200, 700, 2, .3, .002); });
  A.close = ok(() => { const t = now(); noise(t, .05, 'bandpass', 1700, 800, 2, .75, .001); tone(t, .06, 'triangle', 320, 140, .22); });
  A.step = ok((wet, vol) => { const t = now(); wet ? noise(t, .2, 'bandpass', 500, 1300, 1.2, .14 * vol, .04) : noise(t, .11, 'bandpass', 900 + Math.random() * 500, 500, .8, .07 * vol, .015); });
  A.splash = ok((p, k) => { const t = now(), d = at(p, 14); noise(t, .45 * k, 'bandpass', 1500, 420, .8, .8 * k, .01, d); noise(t + .08, .4, 'highpass', 2200, 3600, .5, .18 * k, .05, d); });
  A.thud = ok((p, k) => { const t = now(), d = at(p, 10); tone(t, .11, 'sine', 120, 50, .8 * k, .004, d); noise(t, .16, 'bandpass', 900, 400, .8, .35 * k, .008, d); });
  A.wings = ok((p, size) => { const t = now(), d = at(p, 12), hz = BH.clamp(26 - size * 32, 9, 24), g = c.createGain(), s = c.createBufferSource(), f = c.createBiquadFilter(), l = c.createOscillator(), lg = c.createGain(); s.buffer = nb; s.loop = true; f.type = 'bandpass'; f.frequency.value = 720 - size * 420; f.Q.value = .7; l.frequency.setValueAtTime(hz, t); l.frequency.linearRampToValueAtTime(hz * .72, t + 1.3); l.type = 'sine'; lg.gain.value = .5; g.gain.value = .5; const e = c.createGain(); e.gain.setValueAtTime(.001, t); e.gain.linearRampToValueAtTime(1.5, t + .06); e.gain.exponentialRampToValueAtTime(.001, t + 1.4); s.connect(f); f.connect(g); l.connect(lg); lg.connect(g.gain); g.connect(e); e.connect(d); s.start(t, Math.random()); l.start(t); s.stop(t + 1.5); l.stop(t + 1.5); });
  A.whistle = ok(() => { const t = now(); for (const k of [0, .2]) { const o = tone(t + k, .15, 'sine', 2350, 2500, .2, .02), l = c.createOscillator(), g = c.createGain(); l.frequency.value = 38; g.gain.value = 110; l.connect(g); g.connect(o.frequency); l.start(t + k); l.stop(t + k + .3); noise(t + k, .13, 'bandpass', 2450, 2450, 7, .1, .02); } });
  A.bark = ok(p => { const t = now(), d = at(p, 9); for (const k of [0, .24]) { tone(t + k, .12, 'sawtooth', 420, 190, .3, .008, d); noise(t + k, .11, 'bandpass', 900, 500, 1.4, .45, .006, d); } });
  A.tick = ok(() => noise(now(), .018, 'bandpass', 2400, 2000, 3, .12, .001));
  A.good = ok(() => { const t = now(); tone(t, .14, 'triangle', 523, 523, .09, .01); tone(t + .1, .22, 'triangle', 784, 784, .09, .01); });
  A.bad = ok(() => { const t = now(); tone(t, .2, 'triangle', 220, 165, .16, .01); });
  /* reedy voices: a buzzy oscillator through two formants */
  function reed(t, dur, f0, f1, fm, peak, dst) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = c.createGain(); env(g, t, .018, peak, dur); for (const [f, q, v] of fm) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const h = gain(v, g); o.connect(b); b.connect(h); } g.connect(dst); o.start(t); o.stop(t + dur + .1); }
  const V = {
    quack: (t, d) => { for (let i = 0; i < 5; i++) reed(t + i * .19, .13 - i * .012, 265 - i * 8, 195, [[1100, 4, 1.4], [2300, 5, .6]], .55 * (1 - i * .15), d); },
    peep: (t, d) => { for (let i = 0; i < 4; i++) tone(t + i * .2, .07, 'sine', 2300, 2000, .22, .01, d); },
    honk: (t, d) => { for (const k of [0, .62]) { reed(t + k, .15, 235, 320, [[760, 4, 1.4], [1500, 4, .7]], .7, d); reed(t + k + .15, .24, 420, 350, [[850, 4, 1.5], [1700, 4, .7]], .8, d); } },
    honkhigh: (t, d) => { for (let i = 0; i < 3; i++) reed(t + i * .32, .18, 520, 640, [[1200, 4, 1.4], [2400, 4, .6]], .55, d); },
    cackle: (t, d) => { reed(t, .11, 560, 720, [[1300, 3, 1.4], [2700, 4, .8]], .9, d); reed(t + .13, .2, 760, 470, [[1400, 3, 1.5], [2900, 4, .8]], 1, d); for (let i = 0; i < 4; i++) reed(t + .42 + i * .13, .08, 520, 400, [[1200, 3, 1.3]], .5 - i * .1, d); },
    cluck: (t, d) => { for (let i = 0; i < 4; i++) tone(t + i * .11, .05, 'triangle', 640, 380, .28, .004, d); },
    goback: (t, d) => { for (let i = 0; i < 7; i++) reed(t + i * .12 * (1 + i * .06), .07, 190, 150, [[620, 4, 1.5], [1300, 4, .8]], .7, d); },
    bobwhite: (t, d) => { tone(t, .12, 'sine', 1650, 1700, .14, .02, d); tone(t + .28, .32, 'sine', 1500, 2700, .26, .03, d); },
    gambel: (t, d) => { tone(t, .1, 'triangle', 900, 1000, .18, .02, d); tone(t + .15, .24, 'triangle', 1050, 1300, .24, .03, d); tone(t + .45, .12, 'triangle', 900, 780, .16, .02, d); },
    coo: (t, d) => { tone(t, .28, 'sine', 430, 560, .14, .06, d); for (let i = 0; i < 3; i++) tone(t + .5 + i * .5, .34, 'sine', 450, 420, .15, .06, d); },
    twitter: (t, d) => { for (let i = 0; i < 10; i++) tone(t + i * .055, .03, 'sine', 3300, 2900, .15, .005, d); }, none() {}
  };
  A.call = ok((name, p, ref) => (V[name] || V.none)(now(), at(p, ref || 14)));
  A.duckCall = ok(goose => { const t = now(), d = gain(.8); goose ? V.honk(t, d) : V.quack(t, d); });
  /* ambience: wind plus the odd local voice */
  A.ambience = ok(R => { A.quiet(); const g = gain(.0001); g.gain.setTargetAtTime(R ? .11 : .05, now(), 1.2); const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = R && R.id === 'highlands' ? 620 : 380; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .11; lg.gain.value = 170; l.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(g); s.start(); l.start(); amb = { g, s, l, R, next: now() + 3 }; });
  A.quiet = () => { if (!amb) return; const a = amb; amb = null; try { a.g.gain.setTargetAtTime(0, now(), .3); a.s.stop(now() + 1.5); a.l.stop(now() + 1.5); } catch (e) { /* already stopped */ } };
  A.tickAmb = ok(() => { if (!amb || !amb.R || now() < amb.next || !A.ear) return; amb.next = now() + 4 + Math.random() * 9; const a = Math.random() * 6.28, p = [A.ear.p[0] + Math.cos(a) * 40, 0, A.ear.p[2] + Math.sin(a) * 40], id = amb.R.id, d = at(p, 8), t = now(); if (id === 'pines') V.bobwhite(t, d); else if (id === 'sonoran') Math.random() < .5 ? V.gambel(t, d) : V.coo(t, d); else if (id === 'timber') V.quack(t, d); else if (id === 'saskatchewan') V.honk(t, d); else if (id === 'highlands') V.goback(t, d); else for (let i = 0; i < 4; i++) tone(t + i * .13, .07, 'sine', 3100 + Math.random() * 900, 2800, .08, .01, d); });
})();
