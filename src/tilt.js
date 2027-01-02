/* Tilt to aim. Two ways to do it:
     tilt  - lean the right side down and the gun goes right, tip the top back and it goes up.
             Holding a lean keeps the gun turning, so you never run out of wrist.
     turn  - the phone is a window: point it where you want to shoot.
   Which way is "up" on the screen is read from gravity, never from the browser's orientation
   angle. On the iPhone Duo the inner screen sits a quarter turn from the motion sensors, so
   that angle is wrong there. */
'use strict';
(function () {
  const T = BH.tilt = { status: 'off', msg: '', mode: 'tilt' };          // status: off | waiting | on | denied | none
  const RAD = Math.PI / 180; let prev = null, last = 0, hold = 0, px = 0, py = 0, rate = 0, timer = 0, onChange = null, ax = null, home = null, pose = null;

  /* device-to-world rotation from the W3C Z-X'-Y'' angles, row major. The bottom row is "world up" seen from the phone. */
  function matrix(a, b, g) { a *= RAD; b *= RAD; g *= RAD; const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g); return [ca * cg - sa * sb * sg, -cb * sa, ca * sg + cg * sa * sb, cg * sa + ca * sb * sg, ca * cb, sa * sg - ca * cg * sb, -cb * sg, sb, cb * cg]; }
  const reported = () => { const o = screen.orientation; return (o && typeof o.angle === 'number' ? o.angle : window.orientation || 0) * RAD; };
  /* the screen's right and up directions in sensor axes: the edge nearest the sky is the top */
  function axes(M) { const x = M[6], y = M[7]; if (Math.hypot(x, y) < .28) return null; const u = Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]; return { r: [u[1], -u[0]], u }; }
  const fallback = () => { const a = reported(), c = Math.cos(a), s = Math.sin(a); return { r: [c, -s], u: [s, c] }; };

  /* movement between two poses as [aim right, aim up] in radians */
  function turnDelta(A, B, X) {
    const col = (M, i, N, j) => M[i] * N[j] + M[i + 3] * N[j + 3] + M[i + 6] * N[j + 6];
    let w = [(col(A, 2, B, 1) - col(A, 1, B, 2)) / 2, (col(A, 0, B, 2) - col(A, 2, B, 0)) / 2, (col(A, 1, B, 0) - col(A, 0, B, 1)) / 2];
    const s = Math.hypot(w[0], w[1], w[2]); if (s > .5) return null; if (s > 1e-6) { const k = Math.asin(s) / s; w = [w[0] * k, w[1] * k, w[2] * k]; }
    const right = w[0] * X.r[0] + w[1] * X.r[1], up = w[0] * X.u[0] + w[1] * X.u[1], t = w[0] * B[6] + w[1] * B[7] + w[2] * B[8];
    return [-Math.sign(t) * Math.min(Math.abs(t) * 2, Math.hypot(up, w[2])), right];
  }
  /* how the phone is leaning: side > 0 when the right edge is down, back = how upright it is */
  function lean(M, X) { const r = M[6] * X.r[0] + M[7] * X.r[1], u = M[6] * X.u[0] + M[7] * X.u[1]; return { side: -Math.asin(BH.clamp(r, -1, 1)), back: Math.hypot(u, M[8]) > .25 ? Math.atan2(u, M[8]) : null }; }
  T.math = { matrix, axes, turnDelta, lean };

  function read(e) {
    if (e.beta === null || e.gamma === null || e.beta === undefined) return; if (T.status !== 'on') set('on', '');
    const M = matrix(e.alpha || 0, e.beta, e.gamma), t = performance.now(); if (!ax || ax.guess) { const a = axes(M); if (a) { ax = a; home = null; prev = null; } else if (!ax) { ax = fallback(); ax.guess = true; } }
    const L = lean(M, ax); if (L.back === null) L.back = pose ? pose.back : 0;
    if (!home) home = { side: BH.clamp(L.side, -.35, .35) };
    if (prev && t - last < 1500 && t > hold) {
      if (T.mode === 'turn') { const d = turnDelta(prev.M, M, ax); if (d) { px += d[0]; py += d[1]; } }
      else { // fine aim near level, then the lean steers
        const near = v => BH.clamp(v - home.side, -.2, .2), ds = near(L.side) - near(prev.side), db = BH.wrap(L.back - prev.back); if (Math.abs(db) < .6) { px += ds * 1.15; py += db; } }
    }
    const off = L.side - home.side, over = Math.max(0, Math.abs(off) - .16); rate = T.mode === 'tilt' && t > hold ? Math.sign(off) * Math.min(1.5, over * 4.2) : 0;
    pose = L; prev = { M, side: L.side, back: L.back }; last = t; T.view = { side: off, back: L.back };
  }
  function set(s, m) { T.status = s; T.msg = m; if (onChange) onChange(s); }
  T.needed = () => T.status !== 'on' && T.status !== 'waiting';
  /* Call from a tap: iPhones only show the permission question then. */
  T.enable = function (cb) {
    onChange = cb || onChange; if (!T.needed()) return Promise.resolve(T.status);
    const blocked = self !== top ? 'Tilt is blocked inside this viewer. Open the game at its own web address to use it.' : !window.isSecureContext ? 'Tilt only works on an https address.' : 'No motion sensor found on this device.';
    if (!window.DeviceOrientationEvent) { set('none', blocked); return Promise.resolve('none'); }
    set('waiting', 'Checking the motion sensor'); let ask; const E = [window.DeviceOrientationEvent, window.DeviceMotionEvent].find(x => x && typeof x.requestPermission === 'function');
    try { ask = E ? E.requestPermission() : Promise.resolve('granted'); } catch (e) { ask = Promise.reject(e); }
    return Promise.resolve(ask).then(r => {
      if (T.status !== 'waiting') return T.status;
      if (r !== 'granted') { set('denied', 'Motion access was turned down. Close this tab, open the game again, then turn tilt on and choose Allow.'); return 'denied'; }
      T.drop(); removeEventListener('deviceorientation', read); addEventListener('deviceorientation', read);
      clearTimeout(timer); timer = setTimeout(() => { if (T.status === 'waiting') { removeEventListener('deviceorientation', read); set('none', blocked); } }, 1500); return 'waiting';
    }, () => { if (T.status === 'waiting') set('none', blocked); return T.status; });
  };
  T.disable = () => { clearTimeout(timer); removeEventListener('deviceorientation', read); T.drop(); set('off', ''); };
  /* forget the last pose; however the phone is held next becomes the resting position */
  T.drop = () => { px = py = rate = 0; prev = home = ax = null; };
  /* movement to apply this frame; a short glide hides the sensor's rounding */
  T.take = dt => { const k = 1 - Math.exp(-dt * 24), x = px * k, y = py * k; px -= x; py -= y; if (performance.now() - last > 400) rate = 0; return [x, y, rate * dt]; };
  const turned = () => { T.drop(); hold = performance.now() + 500; };
  addEventListener('orientationchange', turned); if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', turned);
  let wide = innerWidth > innerHeight; addEventListener('resize', () => { const w = innerWidth > innerHeight; if (w !== wide) { wide = w; turned(); } });
})();
