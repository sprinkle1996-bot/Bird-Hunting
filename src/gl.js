/* Small WebGL2 toolkit: maths, mesh building, and an SDF mesher for organic shapes. */
'use strict';
(function () {
  const V = BH.V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]),
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  };
  BH.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  BH.mix = (a, b, t) => a + (b - a) * t;
  BH.smooth = (a, b, x) => { x = BH.clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  BH.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  BH.wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
  BH.rng = function (s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hc = new Map();
  BH.hex = h => { if (hc.has(h)) return hc.get(h); let s = h.slice(1); if (s.length === 3) s = s.replace(/./g, '$&$&'); const n = parseInt(s, 16), f = v => Math.pow(v / 255, 2.2), r = [f(n >> 16), f(n >> 8 & 255), f(n & 255)]; hc.set(h, r); return r; };
  const col = c => typeof c === 'string' ? BH.hex(c) : c;

  /* value noise shared by terrain and placement */
  const h2 = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  BH.noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
  BH.fbm = (x, y, o) => { let s = 0, a = .5; for (let i = 0; i < (o || 4); i++) { s += a * BH.noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 31; a *= .5; } return s; };

  /* ---- mat4 (column major) ---- */
  const M = BH.M = {
    id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
    persp(fy, asp, n, f) { const t = 1 / Math.tan(fy / 2), o = new Float32Array(16); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
    ortho(s, n, f) { const o = M.id(); o[0] = 1 / s; o[5] = 1 / s; o[10] = -2 / (f - n); o[14] = -(f + n) / (f - n); return o; },
    basis(r, u, f, p, s) { s = s || 1; return new Float32Array([r[0] * s, r[1] * s, r[2] * s, 0, u[0] * s, u[1] * s, u[2] * s, 0, -f[0] * s, -f[1] * s, -f[2] * s, 0, p[0], p[1], p[2], 1]); },
    view(eye, f, up) { const r = V.norm(V.cross(f, up)), u = V.cross(r, f); return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -V.dot(r, eye), -V.dot(u, eye), V.dot(f, eye), 1]); },
    trans: (x, y, z) => { const o = M.id(); o[12] = x; o[13] = y; o[14] = z; return o; },
    rot(ax, a) { const o = M.id(), c = Math.cos(a), s = Math.sin(a); if (ax === 0) { o[5] = c; o[6] = s; o[9] = -s; o[10] = c; } else if (ax === 1) { o[0] = c; o[2] = -s; o[8] = s; o[10] = c; } else { o[0] = c; o[1] = s; o[4] = -s; o[5] = c; } return o; },
    /* rotation about a pivot point */
    about(p, rx, ry, rz) { let m = M.trans(p[0], p[1], p[2]); if (ry) m = M.mul(m, M.rot(1, ry)); if (rx) m = M.mul(m, M.rot(0, rx)); if (rz) m = M.mul(m, M.rot(2, rz)); return M.mul(m, M.trans(-p[0], -p[1], -p[2])); },
    pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
    dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]]
  };
  /* forward (-Z) and up to full orientation */
  BH.orient = (f, upHint) => { f = V.norm(f); let r = V.cross(f, upHint || [0, 1, 0]); if (V.len(r) < 1e-4) r = [1, 0, 0]; r = V.norm(r); return [r, V.cross(r, f), f]; };

  /* ---- mesh builder ---- */
  class MB {
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.w = []; }
    get count() { return this.p.length / 3; }
    v(p, n, c, sway, mat) { const k = this.count; this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2], mat || 0); this.c.push(c[0], c[1], c[2], sway || 0); return k; }
    tri(a, b, c) { this.i.push(a, b, c); }
    quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    /* tapered tube through points; colour may be a function(t, angle) */
    tube(pts, rad, sides, color, o) {
      o = o || {}; let prev = null, ref = null; const sw = o.sway || (() => 0), base = typeof color === 'function' ? color : (() => col(color));
      for (let k = 0; k < pts.length; k++) {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], f = V.norm(V.sub(b, a));
        if (!ref) ref = Math.abs(f[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
        const r = V.norm(V.cross(f, ref)), u = V.cross(r, f); ref = u;
        const ring = [], t = k / (pts.length - 1), R = typeof rad === 'function' ? rad(t) : rad[k] === undefined ? rad : rad[k];
        for (let s = 0; s < sides; s++) {
          const an = s / sides * Math.PI * 2, e = o.sq ? 1 / Math.pow(Math.pow(Math.abs(Math.cos(an)), o.sq) + Math.pow(Math.abs(Math.sin(an)), o.sq), 1 / o.sq) : 1;
          const rx = (Array.isArray(R) ? R[0] : R) * e, ry = (Array.isArray(R) ? R[1] : R) * e, nx = Math.cos(an) / (rx || 1e-4), ny = Math.sin(an) / (ry || 1e-4);
          ring.push(this.v(V.mad(V.mad(pts[k], r, Math.cos(an) * rx), u, Math.sin(an) * ry), V.norm(V.add(V.mul(r, nx), V.mul(u, ny))), base(t, an), sw(t), o.mat));
        }
        if (prev) for (let s = 0; s < sides; s++) this.quad(prev[s], prev[(s + 1) % sides], ring[(s + 1) % sides], ring[s]);
        if (o.cap && (k === 0 || k === pts.length - 1)) { const nn = k ? f : V.mul(f, -1), c0 = this.v(pts[k], nn, base(t, 0), sw(t), o.mat), rr = ring.map(q => this.v(this.p.slice(q * 3, q * 3 + 3), nn, base(t, 0), sw(t), o.mat)); for (let s = 0; s < sides; s++) this.tri(c0, rr[s], rr[(s + 1) % sides]); }
        prev = ring;
      }
    }
    /* pointed leaf card, lit as if part of a round canopy */
    leaf(p, dir, side, len, wid, nrm, c, sway) { const a = this.v(p, nrm, c, sway, 1), m = V.mad(p, dir, len * .45), b = this.v(V.mad(m, side, wid), nrm, c, sway, 1), d = this.v(V.mad(m, side, -wid), nrm, c, sway, 1), e = this.v(V.mad(p, dir, len), nrm, [c[0] * 1.12, c[1] * 1.12, c[2] * 1.12], sway, 1); this.quad(a, b, e, d); }
    box(c, h, color) { const q = col(color); for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[ax] = s; const u = [0, 0, 0], v = [0, 0, 0]; u[(ax + 1) % 3] = h[(ax + 1) % 3]; v[(ax + 2) % 3] = h[(ax + 2) % 3]; const o = V.add(c, V.mul(n, h[ax])); this.quad(this.v(V.sub(V.sub(o, u), v), n, q), this.v(V.sub(V.add(o, u), v), n, q), this.v(V.add(V.add(o, u), v), n, q), this.v(V.add(V.sub(o, u), v), n, q)); } }
    append(m, xf) { const b = this.count; for (let k = 0; k < m.p.length; k += 3) { const p = xf ? M.pt(xf, m.p.slice(k, k + 3)) : m.p.slice(k, k + 3), j = k / 3 * 4, n = xf ? V.norm(M.dir(xf, m.n.slice(j, j + 3))) : m.n.slice(j, j + 3); this.p.push(...p); this.n.push(...n, m.n[j + 3]); this.c.push(m.c[j], m.c[j + 1], m.c[j + 2], m.c[j + 3]); } for (const q of m.i) this.i.push(q + b); return this; }
  }
  BH.MB = MB;

  /* ---- SDF mesher (surface nets). Prims are rounded cones, blended smoothly, each tied to a bone. ---- */
  BH.sdfMesh = function (prims, o) {
    const res = o.res, K = o.k || .03;
    const seg = prims.map(q => { const b = q.b || q.a, ab = V.sub(b, q.a), s = q.s || [1, 1, 1]; return { a: q.a, ab, l2: V.dot(ab, ab) || 1e-9, ra: q.r, rb: q.r2 === undefined ? q.r : q.r2, s, ms: Math.min(s[0], s[1], s[2]), bone: q.bone || 0, col: col(q.c || '#888'), k: q.k === undefined ? K : q.k, cw: q.cw || 1 }; });
    const one = (q, x, y, z) => { const m = .5; const cx = q.a[0] + q.ab[0] * m, cy = q.a[1] + q.ab[1] * m, cz = q.a[2] + q.ab[2] * m; x = (x - cx) / q.s[0] + cx - q.a[0]; y = (y - cy) / q.s[1] + cy - q.a[1]; z = (z - cz) / q.s[2] + cz - q.a[2]; let h = (x * q.ab[0] + y * q.ab[1] + z * q.ab[2]) / q.l2; h = h < 0 ? 0 : h > 1 ? 1 : h; x -= q.ab[0] * h; y -= q.ab[1] * h; z -= q.ab[2] * h; return (Math.sqrt(x * x + y * y + z * z) - (q.ra + (q.rb - q.ra) * h)) * q.ms; };
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const q of seg) for (const e of [q.a, V.add(q.a, q.ab)]) for (let i = 0; i < 3; i++) { const r = Math.max(q.ra, q.rb) * Math.max(...q.s) + res * 2; lo[i] = Math.min(lo[i], e[i] - r); hi[i] = Math.max(hi[i], e[i] + r); }
    const nx = Math.ceil((hi[0] - lo[0]) / res) + 1, ny = Math.ceil((hi[1] - lo[1]) / res) + 1, nz = Math.ceil((hi[2] - lo[2]) / res) + 1;
    const g = new Float32Array(nx * ny * nz).fill(9), at = (i, j, k) => i + nx * (j + ny * k);
    // each prim only touches the grid near itself, which keeps meshing quick on phones
    for (const q of seg) {
      const m = q.k + res * 3.2, l = [0, 1, 2].map(i => { const r = Math.max(q.ra, q.rb) * q.s[i], c = q.a[i] + q.ab[i] / 2, h = Math.abs(q.ab[i]) / 2 * q.s[i]; return [Math.max(0, Math.floor((c - h - r - m - lo[i]) / res)), Math.min([nx, ny, nz][i] - 1, Math.ceil((c + h + r + m - lo[i]) / res))]; });
      const K1 = q.k;
      for (let k = l[2][0]; k <= l[2][1]; k++) for (let j = l[1][0]; j <= l[1][1]; j++) { let o = at(l[0][0], j, k); for (let i = l[0][0]; i <= l[0][1]; i++, o++) { const e = one(q, lo[0] + i * res, lo[1] + j * res, lo[2] + k * res), d = g[o], t = Math.abs(d - e); g[o] = t < K1 ? Math.min(d, e) - (K1 - t) * (K1 - t) / K1 * .25 : e < d ? e : d; } }
    }
    const vid = new Int32Array(nx * ny * nz).fill(-1), P = [], idx = [];
    const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v8 = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0; for (let c = 0; c < 8; c++) { v8[c] = g[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v8[c] < 0) mask |= 1 << c; }
      if (!mask || mask === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of E) { if ((v8[a] < 0) === (v8[b] < 0)) continue; const t = v8[a] / (v8[a] - v8[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      vid[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * res, lo[1] + (j + y / n) * res, lo[2] + (k + z / n) * res);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = g[at(i, j, k)] < 0;
      if (s !== (g[at(i + 1, j, k)] < 0)) { const a = vid[at(i, j, k)], b = vid[at(i, j - 1, k)], c = vid[at(i, j - 1, k - 1)], d = vid[at(i, j, k - 1)]; idx.push(a, b, c, a, c, d); }
      if (s !== (g[at(i, j + 1, k)] < 0)) { const a = vid[at(i, j, k)], b = vid[at(i - 1, j, k)], c = vid[at(i - 1, j, k - 1)], d = vid[at(i, j, k - 1)]; idx.push(a, b, c, a, c, d); }
      if (s !== (g[at(i, j, k + 1)] < 0)) { const a = vid[at(i, j, k)], b = vid[at(i - 1, j, k)], c = vid[at(i - 1, j - 1, k)], d = vid[at(i, j - 1, k)]; idx.push(a, b, c, a, c, d); }
    }
    const mb = new MB(), soft = o.soft || .02, csoft = o.csoft || .006, ds = new Float32Array(seg.length); mb.b = [];
    const cd = (i, j, k, s) => g[at(i, j, k) + s] - g[at(i, j, k) - s];
    for (let q = 0; q < P.length; q += 3) {
      const x = P[q], y = P[q + 1], z = P[q + 2], gx = (x - lo[0]) / res, gy = (y - lo[1]) / res, gz = (z - lo[2]) / res;
      const i = BH.clamp(gx | 0, 1, nx - 3), j = BH.clamp(gy | 0, 1, ny - 3), k = BH.clamp(gz | 0, 1, nz - 3), u = gx - i, v = gy - j, w = gz - k, gr = [0, 0, 0];
      for (let c = 0; c < 8; c++) { const a = c & 1, b = c >> 1 & 1, e = c >> 2, W = (a ? u : 1 - u) * (b ? v : 1 - v) * (e ? w : 1 - w); gr[0] += W * cd(i + a, j + b, k + e, 1); gr[1] += W * cd(i + a, j + b, k + e, nx); gr[2] += W * cd(i + a, j + b, k + e, nx * ny); }
      const n = V.norm(gr); let mn = 1e9; for (let m = 0; m < seg.length; m++) { ds[m] = one(seg[m], x, y, z); if (ds[m] < mn) mn = ds[m]; }
      const bw = {}; let c = [0, 0, 0], cw = 0;
      seg.forEach((s, m) => { if (ds[m] - mn > .15) return; const w = Math.exp(-(ds[m] - mn) / soft); bw[s.bone] = Math.max(bw[s.bone] || 0, w); const u = Math.exp(-(ds[m] - mn) / csoft) * s.cw; c = V.mad(c, s.col, u); cw += u; });
      c = V.mul(c, 1 / cw); if (o.paint) c = o.paint([x, y, z], n, c);
      mb.v([x, y, z], n, c, 0, o.mat || 0);
      const top = Object.entries(bw).sort((a, b) => b[1] - a[1]).slice(0, 2), t1 = top[1] ? top[1][1] : 0, tot = top[0][1] + t1;
      mb.b.push(+top[0][0], top[1] ? +top[1][0] : 0); mb.w.push(top[0][1] / tot, t1 / tot);
    }
    mb.i = idx; return mb;
  };

  /* ---- GPU wrappers ---- */
  BH.GL = class {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
      if (!gl) throw new Error('webgl2');
      gl.getExtension('EXT_color_buffer_float');
    }
    program(vs, fs, pre) {
      const gl = this.gl, head = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n' + (pre || '');
      const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, head + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o) + '\n' + s.split('\n').slice(0, 3).join('\n')); return o; };
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
      ['aPos', 'aNrm', 'aCol', 'aI0', 'aI1', 'aI2', 'aI3', 'aBone', 'aWt'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); u[nm] = { l: gl.getUniformLocation(p, a.name), t: a.type, s: a.size }; }
      return { p, u };
    }
    use(pr) { this.gl.useProgram(pr.p); this.cur = pr; return pr; }
    set(name, v) { const q = this.cur.u[name]; if (!q) return; const gl = this.gl, l = q.l; switch (q.t) { case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break; default: gl.uniform1i(l, v); } }
    buf(data, target, usage) { const gl = this.gl, b = gl.createBuffer(); target = target || gl.ARRAY_BUFFER; gl.bindBuffer(target, b); gl.bufferData(target, data, usage || gl.STATIC_DRAW); return b; }
    /* mesh: static vertex data + optional per-instance float layout such as [4,2] */
    mesh(mb, inst) {
      const gl = this.gl, vao = gl.createVertexArray(), m = { vao, n: mb.i.length, bufs: [] }; gl.bindVertexArray(vao);
      const at = (loc, d, sz, ty, nrm) => { m.bufs.push(this.buf(d)); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, sz, ty, nrm, 0, 0); };
      at(0, new Float32Array(mb.p), 3, gl.FLOAT, false);
      at(1, new Int8Array(mb.n.map(x => Math.round(BH.clamp(x, -1, 1) * 127))), 4, gl.BYTE, true);
      at(2, new Uint8Array(mb.c.map(x => Math.round(BH.clamp(Math.pow(Math.max(x, 0), .5), 0, 1) * 255))), 4, gl.UNSIGNED_BYTE, true);
      if (mb.b) { const q = []; for (let i = 0; i < mb.b.length; i += 2) q.push(mb.b[i], mb.b[i + 1], mb.w[i] * 255 | 0, mb.w[i + 1] * 255 | 0); at(7, new Uint8Array(q), 4, gl.UNSIGNED_BYTE, false); }
      if (inst) { m.stride = inst.reduce((a, b) => a + b, 0); m.ib = gl.createBuffer(); m.bufs.push(m.ib); gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); let o = 0; inst.forEach((s, i) => { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, s, gl.FLOAT, false, m.stride * 4, o); gl.vertexAttribDivisor(3 + i, 1); o += s * 4; }); }
      const big = mb.count > 65535; m.it = big ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; m.bufs.push(this.buf(big ? new Uint32Array(mb.i) : new Uint16Array(mb.i), gl.ELEMENT_ARRAY_BUFFER));
      gl.bindVertexArray(null); return m;
    }
    inst(m, data, n) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.ib); gl.bufferData(gl.ARRAY_BUFFER, n === undefined ? data : data.subarray(0, n * m.stride), gl.DYNAMIC_DRAW); m.count = n === undefined ? data.length / m.stride : n; }
    draw(m, count, frac) { const gl = this.gl; gl.bindVertexArray(m.vao); const n = frac ? Math.floor(m.n * frac / 6) * 6 : m.n; if (m.stride) { const c = count === undefined ? m.count : count; if (c) gl.drawElementsInstanced(gl.TRIANGLES, n, m.it, 0, c); } else gl.drawElements(gl.TRIANGLES, n, m.it, 0); }
    free(m) { if (!m) return; this.gl.deleteVertexArray(m.vao); m.bufs.forEach(b => this.gl.deleteBuffer(b)); }
    tex(unit, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
  };
})();
