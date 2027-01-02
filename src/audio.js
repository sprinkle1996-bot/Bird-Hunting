/* Sound: unlocking, loading, mixing, placing sounds in the world, and the living backdrop.
   The files are cut from field recordings by audio-src/build.py; sources are in CREDITS.md. */
'use strict';
(function () {
  const A = BH.audio = { vol: .8, silentOk: true, ctx: null, ear: null, failed: false };
  const SETS = { 'shot-big': 4, 'shot-mid': 2, 'shot-small': 2, pump: 3, 'shell-in': 3, hull: 3, bark: 2, bell: 3, crow: 4, 'step-grass': 5, 'step-dirt': 5, 'step-water': 4, 'step-leaves': 4, 'step-stubble': 4 };
  const core = 'lever auto drop-in hinge-open hinge-close dry tick thud splash-big splash-small quack quack-far honk honk-flock honk-high goose-call cackle cluck goback coo bobwhite twitter peep wings-big wings-grouse wings-small wings-duck wings-dove shake brush whistle'.split(' ');
  for (const k in SETS) for (let i = 1; i <= SETS[k]; i++) core.push(k + '-' + i);
  const raw = {}, buf = {}, pick = a => a[Math.random() * a.length | 0], rr = (a, b) => a + Math.random() * (b - a);
  let c = null, master, sfx, amb, life, far, touched = false, stale = false, checking = 0, held = false, here = null, hunting = false, loading = false, nextSpot = 0;
  const beds = { wind: null, life: null, dusk: null };

  /* ---- files ---- */
  const get = n => raw[n] || (raw[n] = fetch(n + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
  function decode(n) {                                       // file name -> ready buffer with its silent lead-in measured
    if (buf[n]) return Promise.resolve(buf[n]); const ctx = c;
    return get(n).then(b => ctx.decodeAudioData(b.slice(0))).then(b => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .004) i++; return buf[n] = { b, lead: n.startsWith('sounds/bed') ? 0 : Math.max(0, i / b.sampleRate - .001) }; });
  }
  A.preload = () => { for (const n of core) get('sounds/' + n).catch(() => { A.failed = true; }); };
  function loadAll() { if (loading || !c) return; loading = true; Promise.all(core.map(n => decode('sounds/' + n).catch(() => { A.failed = true; }))).then(() => { loading = false; }); }

  /* ---- waking the speaker ----
     iPhones mute web games when the silent switch is on unless the page says it is playback, will not
     make a sound before a finger has lifted, and can go quiet for good after the app is switched away. */
  const session = () => navigator.audioSession;
  A.canChooseSilent = () => !!session();
  A.applySession = () => { const s = session(); if (s) try { s.type = A.silentOk && A.vol > 0 ? 'playback' : 'ambient'; } catch (e) { /* older phone */ } };
  function build() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A.applySession(); try { c = A.ctx = new C(); } catch (e) { return; }
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .18; master = c.createGain(); master.gain.value = 1.45; master.connect(lim); lim.connect(c.destination);
    sfx = c.createGain(); amb = c.createGain(); life = c.createGain(); life.connect(amb); for (const g of [sfx, amb]) g.connect(master); far = openAir(); levels(true); BH.synth.attach(c, sfx); loadAll();
  }
  /* distant sounds reach you smeared by the ground and trees between */
  function openAir() { const n = c.sampleRate * 1.1 | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const k = i / n; l += (Math.random() * 2 - 1 - l) * (.5 - .4 * k); d[i] = l * Math.exp(-5.5 * k) * (i < 900 ? i / 900 : 1); } const v = c.createConvolver(), g = c.createGain(); v.buffer = b; g.gain.value = .5; v.connect(g); g.connect(sfx); return v; }
  const curve = v => v ** 1.6;
  function levels(now) { if (!c) return; const set = (g, v) => now ? (g.gain.value = v) : g.gain.setTargetAtTime(v, c.currentTime, .06); set(sfx, curve(A.vol) * 1.15); set(amb, curve(A.vol) * .85); }
  A.start = function () {
    touched = true; if (held) return;
    if (c && (stale || c.state === 'closed')) { const old = c; c = null; beds.wind = beds.life = beds.dusk = null; stale = false; build(); old.close && old.close().catch(() => {}); }
    else if (c && c.state === 'running') return;
    if (!c) build(); if (!c) return; if (c.state !== 'running') c.resume().catch(() => {});
    const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(); check();
  };
  /* is the clock really moving? if not, the next tap starts over */
  function check() { if (checking) return; checking = setTimeout(() => { const a = c, t = a ? a.currentTime : 0; checking = setTimeout(() => { checking = 0; if (!a || a !== c || held || document.hidden) return; if (!(a.state === 'running' && a.currentTime > t)) stale = true; }, 500); }, 700); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (c) { c.suspend().catch(() => {}); if (session()) stale = true; } } else { A.applySession(); if (touched && c && !held) c.resume().catch(() => {}); } });
  A.status = () => !c ? 'waiting' : c.state === 'running' ? 'ok' : c.state;
  A.setVol = v => { A.vol = v; A.applySession(); levels(); };
  A.setSilentOk = v => { A.silentOk = v; A.applySession(); };
  A.suspend = () => { held = true; if (c) c.suspend().catch(() => {}); }; A.resume = () => { held = false; if (touched) A.start(); };

  /* ---- playing ---- */
  const live = () => c && c.state === 'running' && A.vol > 0;
  function place(p, ref, g) { // fade, dull and pan by where it is
    const o = c.createGain(); if (!p || !A.ear) { o.gain.value = g; o.connect(sfx); return o; } const dx = p[0] - A.ear.p[0], dz = p[2] - A.ear.p[2], d = Math.hypot(dx, dz) + .1; o.gain.value = g * Math.min(1, ref / (d + ref * .4)); let n = o;
    if (d > 14) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(1100, 15000 / (1 + d * .05)); n.connect(f); n = f; }
    if (c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = .85 * (dx * Math.cos(A.ear.yaw) + dz * Math.sin(A.ear.yaw)) / d; n.connect(s); n = s; } n.connect(sfx); if (d > 35) n.connect(far); return o;
  }
  function play(n, g, p, ref, rate, at) { if (!live()) return false; const q = buf['sounds/' + n]; if (!q) return false; try { const s = c.createBufferSource(); s.buffer = q.b; s.playbackRate.value = rate || 1; s.connect(place(p, ref || 12, g === undefined ? 1 : g)); s.start(c.currentTime + (at || 0), q.lead); A.count = (A.count || 0) + 1; A.lastPlayed = n; return true; } catch (e) { return false; } }
  const any = n => n + '-' + (1 + (Math.random() * SETS[n] | 0));
  const or = (ok, f) => { if (!ok && live() && A.failed) f(BH.synth, BH.synth.ear = A.ear); };
  /* a shot drowns the wind for a moment and silences everything alive, which comes back bit by bit */
  function hush() { if (!live()) return; const t = c.currentTime, v = curve(A.vol) * .85; amb.gain.cancelScheduledValues(t); amb.gain.setTargetAtTime(v * .25, t, .015); amb.gain.setTargetAtTime(v, t + .9, .9); const g = life.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .08); g.setTargetAtTime(1, t + 7, 7); nextSpot = performance.now() + rr(14, 26) * 1000; }

  A.shot = (power, bore) => { const z = bore > .7 ? 'big' : bore > .58 ? 'mid' : 'small'; hush(); or(play(any('shot-' + z), z === 'big' ? 2.3 : z === 'mid' ? 1.8 : 1.35, null, 0, rr(.97, 1.03)), s => s.shot(power)); };
  A.dry = () => or(play('dry', .7), s => s.dry()); A.rack = id => or(play(id === 'lever' ? 'lever' : id === 'auto' ? 'auto' : any('pump'), id === 'auto' ? .55 : 1, null, 0, rr(.98, 1.03)), s => s.rack());
  A.shell = both => or(play(both ? 'drop-in' : any('shell-in'), .8, null, 0, rr(.97, 1.04)), s => s.shell()); A.open = () => or(play('hinge-open', .85), s => s.open()); A.close = () => or(play('hinge-close', 1), s => s.close()); A.hull = p => play(any('hull'), .6, p, 3, rr(.95, 1.06));
  const GROUND = { dakota: 'grass', pines: 'grass', highlands: 'grass', northwoods: 'leaves', sonoran: 'dirt', saskatchewan: 'stubble', timber: 'grass' };
  A.step = (wet, vol) => or(play(any('step-' + (wet ? 'water' : GROUND[here || 'dakota'])), .5 * (.55 + .45 * vol), null, 0, rr(.88, 1.12)), s => s.step(wet, vol));
  A.splash = (p, k) => or(play(k > .75 ? 'splash-big' : 'splash-small', Math.min(1.1, .5 + k * .5), p, 16, rr(.92, 1.1)), s => s.splash(p, k)); A.thud = (p, k) => or(play('thud', Math.min(1, .5 + k * .4), p, 12, rr(.9, 1.1)), s => s.thud(p, k));
  const WING = { bobwhite: 'small', gambel: 'small', woodcock: 'small', ruffed: 'grouse', sharptail: 'grouse', redgrouse: 'grouse', dove: 'dove', mallard: 'duck', teal: 'duck', canada: 'duck', snow: 'duck' };
  A.wings = (p, size, sp) => or(play('wings-' + (WING[sp] || 'big'), 1, p, 15, rr(.95, 1.06) * (size > .9 ? .74 : 1)), s => s.wings(p, size));
  const CALL = { honkhigh: ['honk-high'], gambel: ['cluck', 1.55] }; A.call = (n, p, ref) => { if (n === 'none') return; const q = CALL[n] || [n]; or(play(q[0], .8, p, ref || 14, (q[1] || 1) * rr(.96, 1.04)), s => s.call(n, p, ref)); };
  A.duckCall = goose => or(play(goose ? 'goose-call' : Math.random() < .5 ? 'quack' : 'quack-far', .7, null, 0, goose ? rr(.97, 1.03) : rr(.86, .92)), s => s.duckCall(goose));
  A.whistle = () => or(play('whistle', .5), s => s.whistle()); A.bark = p => or(play(any('bark'), .8, p, 10, rr(.95, 1.05)), s => s.bark(p));
  A.bell = (p, k) => play(any('bell'), .22 * k, p, 9, rr(.97, 1.03)); A.shake = p => play('shake', .6, p, 7); A.brush = p => play('brush', .5, p, 5, rr(.9, 1.15)); A.tick = () => or(play('tick', .6), s => s.tick());

  /* ---- the place itself: wind or water, the small life around you, and now and then something far off ---- */
  const LIFE = { timber: 'life-timber', pines: 'life-pines', northwoods: 'life-northwoods', sonoran: 'life-sonoran' }, NIGHT = { timber: 'life-dusk', pines: 'life-dusk', sonoran: 'life-dusk', dakota: 'life-dusk', northwoods: 'life-dusk-north' };
  const SPOTS = { dakota: [['crow', 3], ['honk-flock', 1], ['cackle', 1]], timber: [['quack', 3], ['quack-far', 3], ['crow', 2], ['honk-flock', 1]], pines: [['crow', 3], ['bobwhite', 2], ['coo', 1]], northwoods: [['crow', 4], ['honk-flock', 1]], sonoran: [['coo', 3], ['crow', 1]], saskatchewan: [['honk-flock', 4], ['honk', 2], ['honk-high', 2], ['crow', 1]], highlands: [['crow', 2], ['goback', 1]] };
  function endBed(k) { const b = beds[k]; if (!b) return; beds[k] = null; try { b.g.gain.cancelScheduledValues(c.currentTime); b.g.gain.setTargetAtTime(0, c.currentTime, .35); b.s.stop(c.currentTime + 2); } catch (e) { /* gone already */ } delete buf['sounds/bed-' + b.id]; }
  function startBed(k, id, out, vol) { // loops with the join hidden inside the file
    const old = beds[k]; if (old && old.id === id) { if (old.vol !== vol) { old.vol = vol; old.g.gain.setTargetAtTime(vol, c.currentTime, 3); } return; } endBed(k); if (!id) return; const ctx = c, me = beds[k] = { id, vol, s: { stop() {} }, g: c.createGain() };
    decode('sounds/bed-' + id).then(q => { if (beds[k] !== me || c !== ctx) return; const s = c.createBufferSource(), L = .2; s.buffer = q.b; s.loop = true; s.loopStart = L; s.loopEnd = Math.min(q.b.duration, L + 40); me.s = s; me.g.gain.value = 0; me.g.gain.setTargetAtTime(me.vol, c.currentTime, .9); s.connect(me.g); me.g.connect(out); s.start(0, L + Math.random() * 30); }).catch(() => {});
  }
  function spot() { const now = performance.now(); if (!nextSpot) nextSpot = now + rr(3, 9) * 1000; if (now < nextSpot) return; nextSpot = now + rr(9, 26) * 1000; const a = SPOTS[here]; let k = Math.random() * a.reduce((t, x) => t + x[1], 0), n = a[0][0]; for (const x of a) { if ((k -= x[1]) < 0) { n = x[0]; break; } } const e = A.ear ? A.ear.p : [0, 0, 0], h = Math.random() * 6.283, d = rr(70, 150), was = A.ear; if (!A.ear) A.ear = { p: e, yaw: 0 }; play(SETS[n] ? any(n) : n, .6, [e[0] + Math.sin(h) * d, e[1] + 5, e[2] - Math.cos(h) * d], 45, rr(.95, 1.05)); A.ear = was; }
  /* region: where you are. out: true while in the field */
  A.ambience = (region, out) => { const id = region ? region.id : null; if (id !== here || !hunting !== !out) nextSpot = 0; here = id; hunting = out; };
  A.quiet = () => { here = null; if (c) for (const k in beds) endBed(k); };
  /* late: 0 at the start of the hunt, 1 when the light is gone */
  A.tickAmb = late => { if (!c || c.state !== 'running' || !here || !(A.vol > 0)) return; const e = Math.max(0, Math.min(1, ((late || 0) - .55) / .35)); startBed('wind', here, amb, 1); startBed('life', LIFE[here], life, Math.round((1 - .75 * e) * 10) / 10); startBed('dusk', e > 0 ? NIGHT[here] : null, life, Math.round(e * 10) / 10); spot(); };
  A.debug = () => ({ state: A.status(), files: core.filter(n => buf['sounds/' + n]).length, of: core.length, bed: beds.wind && beds.wind.id, life: beds.life && beds.life.id, dusk: beds.dusk && beds.dusk.id, type: session() && session().type, sfx, lifeBus: life, master });
})();
