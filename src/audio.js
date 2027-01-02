/* Sound: unlocking, loading, mixing, placing sounds in the world, backdrops and music.
   The files are made by audio-src/sfx.py and audio-src/compose.py. */
'use strict';
(function () {
  const A = BH.audio = { vol: .8, music: .5, silentOk: true, ctx: null, ear: null, failed: false };
  const core = 'shot-big-1 shot-big-2 shot-mid-1 shot-mid-2 shot-small-1 shot-small-2 tail-open tail-woods pump lever auto shell-in drop-in hinge-open hinge-close dry hull splash-big splash-small thud wings-small wings-grouse wings-big wings-duck wings-dove quack peep honk honk-high cackle cluck goback bobwhite gambel coo twitter duck-call goose-call bark-1 bark-2 whine pant shake bell-1 bell-2 bell-3 whistle tick good point bad'.split(' ');
  for (const k of ['grass', 'leaves', 'sand', 'stubble', 'water']) for (const i of [1, 2, 3]) core.push(`step-${k}-${i}`);
  const raw = {}, buf = {}, pick = a => a[Math.random() * a.length | 0], rr = (a, b) => a + Math.random() * (b - a);
  let c = null, master, sfx, amb, mus, touched = false, stale = false, checking = 0, held = false, bed = null, wantBed = null, song = null, wantSong = null, songAt = 0, R = null, loading = false;

  /* ---- files ---- */
  const get = n => raw[n] || (raw[n] = fetch(n + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
  function decode(n) {                                       // file name -> ready buffer with its silent lead-in measured
    if (buf[n]) return Promise.resolve(buf[n]); const ctx = c;
    return get(n).then(b => ctx.decodeAudioData(b.slice(0))).then(b => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .004) i++; return buf[n] = { b, lead: n.startsWith('sounds/bed') || n.startsWith('music') ? 0 : Math.max(0, i / b.sampleRate - .001) }; });
  }
  A.preload = () => { for (const n of core) get('sounds/' + n).catch(() => { A.failed = true; }); };
  function loadAll() { if (loading || !c) return; loading = true; Promise.all(core.map(n => decode('sounds/' + n).catch(() => { A.failed = true; }))).then(() => { loading = false; }); }

  /* ---- waking the speaker ----
     iPhones mute web games when the silent switch is on unless the page says it is playback, will not
     make a sound before a finger has lifted, and can go quiet for good after the app is switched away. */
  const session = () => navigator.audioSession;
  A.canChooseSilent = () => !!session();
  A.applySession = () => { const s = session(); if (s) try { s.type = A.silentOk && (A.vol > 0 || A.music > 0) ? 'playback' : 'ambient'; } catch (e) { /* older phone */ } };
  function build() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; A.applySession(); try { c = A.ctx = new C(); } catch (e) { return; }
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = .002; lim.release.value = .18; master = c.createGain(); master.gain.value = 1.45; master.connect(lim); lim.connect(c.destination);
    sfx = c.createGain(); amb = c.createGain(); mus = c.createGain(); for (const g of [sfx, amb, mus]) g.connect(master); levels(true); BH.synth.attach(c, sfx); loadAll();
  }
  const curve = v => v ** 1.6;
  function levels(now) { if (!c) return; const set = (g, v) => now ? (g.gain.value = v) : g.gain.setTargetAtTime(v, c.currentTime, .06); set(sfx, curve(A.vol) * 1.15); set(amb, curve(A.vol) * .85); set(mus, curve(A.music) * (R ? .95 : 1.45)); }
  A.start = function () {
    touched = true; if (held) return;
    if (c && (stale || c.state === 'closed')) { const old = c; c = null; bed = song = null; stale = false; build(); old.close && old.close().catch(() => {}); }
    else if (c && c.state === 'running') return;
    if (!c) build(); if (!c) return; if (c.state !== 'running') c.resume().catch(() => {});
    const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(); check();
  };
  /* is the clock really moving? if not, the next tap starts over */
  function check() { if (checking) return; checking = setTimeout(() => { const a = c, t = a ? a.currentTime : 0; checking = setTimeout(() => { checking = 0; if (!a || a !== c || held || document.hidden) return; if (!(a.state === 'running' && a.currentTime > t)) stale = true; }, 500); }, 700); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (c) { c.suspend().catch(() => {}); if (session()) stale = true; } } else { A.applySession(); if (touched && c && !held) c.resume().catch(() => {}); } });
  A.status = () => !c ? 'waiting' : c.state === 'running' ? 'ok' : c.state;
  A.setVol = v => { A.vol = v; A.applySession(); levels(); }; A.setMusic = v => { A.music = v; A.applySession(); levels(); if (!v) endSong(.3); };
  A.setSilentOk = v => { A.silentOk = v; A.applySession(); };
  A.suspend = () => { held = true; if (c) c.suspend().catch(() => {}); }; A.resume = () => { held = false; if (touched) A.start(); };

  /* ---- playing ---- */
  const live = () => c && c.state === 'running' && A.vol > 0;
  function place(p, ref, g) { // fade, dull and pan by where it is
    const o = c.createGain(); if (!p || !A.ear) { o.gain.value = g; o.connect(sfx); return o; } const dx = p[0] - A.ear.p[0], dz = p[2] - A.ear.p[2], d = Math.hypot(dx, dz) + .1; o.gain.value = g * Math.min(1, ref / (d + ref * .4)); let n = o;
    if (d > 14) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(1100, 15000 / (1 + d * .05)); n.connect(f); n = f; }
    if (c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = .85 * (dx * Math.cos(A.ear.yaw) + dz * Math.sin(A.ear.yaw)) / d; n.connect(s); n = s; } n.connect(sfx); return o;
  }
  function play(n, g, p, ref, rate, at) { if (!live()) return false; const q = buf['sounds/' + n]; if (!q) return false; try { const s = c.createBufferSource(); s.buffer = q.b; s.playbackRate.value = rate || 1; s.connect(place(p, ref || 12, g === undefined ? 1 : g)); s.start(c.currentTime + (at || 0), q.lead); A.count = (A.count || 0) + 1; A.lastPlayed = n; return true; } catch (e) { return false; } }
  const or = (ok, f) => { if (!ok && live() && A.failed) f(BH.synth, BH.synth.ear = A.ear); };
  function duck(k, s) { if (!live()) return; for (const [g, v] of [[amb, curve(A.vol) * .85], [mus, curve(A.music) * (R ? .95 : 1.45)]]) { const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v * k, t, .015); g.gain.setTargetAtTime(v, t + .25, s); } }

  A.shot = (power, bore) => { const z = bore > .7 ? 'big' : bore > .58 ? 'mid' : 'small', woods = R && ['northwoods', 'pines', 'timber'].includes(R.id); duck(.18, .9); const ok = play(`shot-${z}-${1 + (Math.random() * 2 | 0)}`, z === 'big' ? 2.3 : z === 'mid' ? 1.7 : 1.15, null, 0, rr(.96, 1.03)); play(woods ? 'tail-woods' : 'tail-open', z === 'big' ? .75 : z === 'mid' ? .6 : .45, null, 0, rr(.94, 1.04), .03); or(ok, s => s.shot(power)); };
  A.dry = () => or(play('dry', .6), s => s.dry()); A.rack = id => or(play(id === 'lever' ? 'lever' : id === 'auto' ? 'auto' : 'pump', id === 'auto' ? .55 : 1.1, null, 0, rr(.97, 1.03)), s => s.rack());
  A.shell = both => or(play(both ? 'drop-in' : 'shell-in', .95, null, 0, rr(.96, 1.05)), s => s.shell()); A.open = () => or(play('hinge-open', .95), s => s.open()); A.close = () => or(play('hinge-close', 1.1), s => s.close()); A.hull = p => play('hull', .3, p, 3, rr(.92, 1.1));
  const GROUND = { dakota: 'grass', pines: 'grass', highlands: 'grass', northwoods: 'leaves', sonoran: 'sand', saskatchewan: 'stubble', timber: 'grass' };
  A.step = (wet, vol) => or(play(`step-${wet ? 'water' : GROUND[R ? R.id : 'dakota']}-${1 + (Math.random() * 3 | 0)}`, (wet ? .42 : .34) * (.55 + .45 * vol), null, 0, rr(.88, 1.12)), s => s.step(wet, vol));
  A.splash = (p, k) => or(play(k > .75 ? 'splash-big' : 'splash-small', Math.min(1.1, .5 + k * .5), p, 16, rr(.92, 1.1)), s => s.splash(p, k)); A.thud = (p, k) => or(play('thud', Math.min(1, .5 + k * .4), p, 12, rr(.9, 1.1)), s => s.thud(p, k));
  const WING = { bobwhite: 'small', gambel: 'small', woodcock: 'small', ruffed: 'grouse', sharptail: 'grouse', redgrouse: 'grouse', dove: 'dove', mallard: 'duck', teal: 'duck', canada: 'duck', snow: 'duck' };
  A.wings = (p, size, sp) => or(play('wings-' + (WING[sp] || 'big'), 1, p, 15, rr(.93, 1.08) * (size > .9 ? .8 : 1)), s => s.wings(p, size));
  const CALL = { honkhigh: 'honk-high' }; A.call = (n, p, ref) => { if (n !== 'none') or(play(CALL[n] || n, .8, p, ref || 14, rr(.95, 1.05)), s => s.call(n, p, ref)); };
  A.duckCall = goose => or(play(goose ? 'goose-call' : 'duck-call', .65, null, 0, rr(.97, 1.03)), s => s.duckCall(goose));
  A.whistle = () => or(play('whistle', .5), s => s.whistle()); A.bark = p => or(play('bark-' + (1 + (Math.random() * 2 | 0)), .8, p, 10, rr(.94, 1.06)), s => s.bark(p));
  A.bell = (p, k) => play('bell-' + (1 + (Math.random() * 3 | 0)), .26 * k, p, 9, rr(.97, 1.03)); A.pant = p => play('pant', .28, p, 3); A.whine = p => play('whine', .3, p, 4, rr(.94, 1.08)); A.shake = p => play('shake', .5, p, 7);
  A.tick = () => or(play('tick', .35), s => s.tick()); A.good = () => or(play('good', .42), s => s.good()); A.bad = () => or(play('bad', .5), s => s.bad()); A.point = () => or(play('point', .4), s => s.good());

  /* ---- backdrop for the region ---- */
  function endBed() { if (!bed) return; const b = bed; bed = null; try { b.g.gain.setTargetAtTime(0, c.currentTime, .35); b.s.stop(c.currentTime + 2); } catch (e) { /* gone already */ } }
  function startBed() { const id = wantBed; if (!id || bed && bed.id === id) return; endBed(); const ctx = c; bed = { id, s: { stop() {} }, g: c.createGain() }; const me = bed; decode('sounds/bed-' + id).then(q => { if (bed !== me || c !== ctx) return; const s = c.createBufferSource(), L = .2; s.buffer = q.b; s.loop = true; s.loopStart = L; s.loopEnd = Math.min(q.b.duration, L + 26); me.s = s; me.g.gain.value = 0; me.g.gain.setTargetAtTime(1, c.currentTime, .7); s.connect(me.g); me.g.connect(amb); s.start(0, L + Math.random() * 20); }).catch(() => {}); }
  /* ---- music: one piece, then quiet, so the birds can be heard ---- */
  const PIECE = { dakota: 'tall-grass', pines: 'tall-grass', northwoods: 'tall-grass', timber: 'still-water', saskatchewan: 'still-water', sonoran: 'dry-wash', highlands: 'heather-hills' };
  function endSong(s) { if (!song) return; const o = song; song = null; try { o.g.gain.setTargetAtTime(0, c.currentTime, s || .5); o.s.stop(c.currentTime + (s || .5) * 5); } catch (e) { /* gone already */ } }
  function startSong(id) { const ctx = c, me = song = { id, s: { stop() {} }, g: c.createGain() }; decode('music/' + id).then(q => { if (song !== me || c !== ctx) return; const s = c.createBufferSource(); s.buffer = q.b; s.connect(me.g); me.g.connect(mus); me.s = s; s.onended = () => { if (song === me) { song = null; songAt = performance.now() + (R ? rr(45, 80) : 6) * 1000; } }; s.start(); }).catch(() => { if (song === me) { song = null; songAt = performance.now() + 2e4; } }); }
  /* region: which backdrop. hunting: true while in the field */
  A.ambience = (region, hunting) => { R = hunting ? region : null; wantBed = region ? region.id : null; const s = hunting ? PIECE[region.id] : 'first-light'; if (s !== wantSong) { wantSong = s; if (song) endSong(.7); songAt = performance.now() + (hunting ? 2500 : 300); } if (c) levels(); };
  A.quiet = () => { wantBed = null; if (c) endBed(); };
  A.tickAmb = () => { if (!c || c.state !== 'running') return; if (A.vol > 0) startBed(); if (wantSong && A.music > 0 && !song && performance.now() > songAt) startSong(wantSong); };
  A.debug = () => ({ state: A.status(), files: Object.keys(buf).length, bed: bed && bed.id, song: song && song.id, type: session() && session().type, sfx, master });
})();
