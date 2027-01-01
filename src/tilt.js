/* Tilt to aim. Reads how the phone is being turned and hands the game small look movements.
   It uses changes in orientation, not absolute angle, so any comfortable grip works and
   dragging still moves the aim point. */
'use strict';
(function () {
  const T = BH.tilt = { status: 'off', msg: '' };          // off | waiting | on | denied | none
  const RAD = Math.PI / 180; let prev = null, last = 0, hold = 0, px = 0, py = 0, timer = 0, onChange = null;

  /* device-to-world rotation from the W3C Z-X'-Y'' angles, row major */
  function matrix(a, b, g) { a *= RAD; b *= RAD; g *= RAD; const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g); return [ca * cg - sa * sb * sg, -cb * sa, ca * sg + cg * sa * sb, cg * sa + ca * sb * sg, ca * cb, sa * sg - ca * cg * sb, -cb * sg, sb, cb * cg]; }
  const screenAngle = () => { const o = screen.orientation; return (o && typeof o.angle === 'number' ? o.angle : window.orientation || 0) * RAD; };

  /* rotation between two poses as [aim right, aim up] in radians */
  function delta(A, B, ang) {
    const col = (M, i, N, j) => M[i] * N[j] + M[i + 3] * N[j + 3] + M[i + 6] * N[j + 6];   // (A' B)[i][j]
    let w = [(col(A, 2, B, 1) - col(A, 1, B, 2)) / 2, (col(A, 0, B, 2) - col(A, 2, B, 0)) / 2, (col(A, 1, B, 0) - col(A, 0, B, 1)) / 2];
    const s = Math.hypot(w[0], w[1], w[2]); if (s > .5) return null; if (s > 1e-6) { const k = Math.asin(s) / s; w = [w[0] * k, w[1] * k, w[2] * k]; }
    const c = Math.cos(ang), n = Math.sin(ang), right = w[0] * c - w[1] * n, up = w[0] * n + w[1] * c;
    // turn about gravity, boosted so a phone held leaning back still turns at full rate
    const turn = w[0] * B[6] + w[1] * B[7] + w[2] * B[8], yaw = Math.sign(turn) * Math.min(Math.abs(turn) * 2, Math.hypot(up, w[2]));
    return [-yaw, right];
  }
  T.delta = (a, b, ang) => delta(matrix(...a), matrix(...b), ang);

  function read(e) {
    if (e.beta === null || e.gamma === null || e.beta === undefined) return;
    if (T.status !== 'on') set('on', '');
    const M = matrix(e.alpha || 0, e.beta, e.gamma), t = performance.now();
    if (prev && t - last < 1500 && t > hold) { const d = delta(prev, M, screenAngle()); if (d) { px += d[0]; py += d[1]; } }
    prev = M; last = t;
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
      prev = null; px = py = 0; removeEventListener('deviceorientation', read); addEventListener('deviceorientation', read);
      clearTimeout(timer); timer = setTimeout(() => { if (T.status === 'waiting') { removeEventListener('deviceorientation', read); set('none', blocked); } }, 1500); return 'waiting';
    }, () => { if (T.status === 'waiting') set('none', blocked); return T.status; });
  };
  T.disable = () => { clearTimeout(timer); removeEventListener('deviceorientation', read); prev = null; px = py = 0; set('off', ''); };
  T.drop = () => { px = py = 0; prev = null; };
  /* movement to apply this frame; a short glide hides the sensor's rounding */
  T.take = dt => { const k = 1 - Math.exp(-dt * 24), x = px * k, y = py * k; px -= x; py -= y; return [x, y]; };
  const turned = () => { T.drop(); hold = performance.now() + 450; };
  addEventListener('orientationchange', turned); if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', turned);
})();
