'use strict';
/* Matematik ve geometri üreticileri. Hiçbir model dosyası yok: her yüzey burada üretilir.
   Silah koordinatları: u = namlu yönü (−Z), v = yukarı (+Y), x = sağ. */
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

let _seed = 1337;
const srand = s => { _seed = s; };
const rnd = () => { _seed |= 0; _seed = _seed + 0x6D2B79F5 | 0; let t = Math.imul(_seed ^ _seed >>> 15, 1 | _seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * Math.random();
const gauss = () => { let u = 0; while (u === 0) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * Math.random()); };

const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
  dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
};

const M = {
  id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  chain: (...ms) => ms.reduce((a, b) => M.mul(a, b)),
  t: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  s: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
  rx(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
  ry(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
  rz(a) { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
  /* konum + derece cinsinden yaw(y) → pitch(x) → roll(z) */
  pose: (p, e) => M.chain(M.t(p[0], p[1], p[2]), M.ry(e[1] * D2R), M.rx(e[0] * D2R), M.rz(e[2] * D2R)),
  q(q, p = [0, 0, 0], s = 1) {
    const [x, y, z, w] = q;
    return [(1 - 2 * (y * y + z * z)) * s, 2 * (x * y + z * w) * s, 2 * (x * z - y * w) * s, 0, 2 * (x * y - z * w) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z + x * w) * s, 0, 2 * (x * z + y * w) * s, 2 * (y * z - x * w) * s, (1 - 2 * (x * x + y * y)) * s, 0, p[0], p[1], p[2], 1];
  },
  basis: (x, y, z, p) => [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1],
  pt: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]],
  dir: (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]],
  pos: m => [m[12], m[13], m[14]],
  /* yalnız dönme+taşıma (yansıma dahil) için ters */
  invR(m) { const p = [m[12], m[13], m[14]]; const o = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]; const q = M.dir(o, p); o[12] = -q[0]; o[13] = -q[1]; o[14] = -q[2]; return o; },
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; },
  ortho: (l, r, b, t, n, f) => [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]
};
const Q = {
  axis(a, t) { const s = Math.sin(t / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; },
  mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]],
  norm(q) { const l = Math.hypot(...q) || 1; return q.map(x => x / l); },
  rot(q, v) { const t = V.mul(V.cross(q, v), 2); return V.add(V.add(v, V.mul(t, q[3])), V.cross(q, t)); },
  spin(q, w, dt) { const d = Q.mul([w[0], w[1], w[2], 0], q); return Q.norm(q.map((x, i) => x + .5 * dt * d[i])); },
  between(a, b) { const c = V.cross(a, b), d = V.dot(a, b); return d < -.9999 ? [1, 0, 0, 0] : Q.norm([c[0], c[1], c[2], 1 + d]); },
  fromM(m) { const t = m[0] + m[5] + m[10]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(m[6] - m[9]) / s, (m[8] - m[2]) / s, (m[1] - m[4]) / s, s / 4]; } if (m[0] > m[5] && m[0] > m[10]) { const s = Math.sqrt(1 + m[0] - m[5] - m[10]) * 2; return [s / 4, (m[4] + m[1]) / s, (m[8] + m[2]) / s, (m[6] - m[9]) / s]; } if (m[5] > m[10]) { const s = Math.sqrt(1 + m[5] - m[0] - m[10]) * 2; return [(m[4] + m[1]) / s, s / 4, (m[9] + m[6]) / s, (m[8] - m[2]) / s]; } const s = Math.sqrt(1 + m[10] - m[0] - m[5]) * 2; return [(m[8] + m[2]) / s, (m[9] + m[6]) / s, s / 4, (m[1] - m[4]) / s]; }
};

/* CPU gürültüsü (arazi ve yerleşim için) */
const _perm = new Uint8Array(512); { srand(99); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) _perm[i] = p[i & 255]; }
function noise2(x, y) { const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y; const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), h = (a, b) => _perm[(_perm[a & 255] + b) & 255] / 255; return lerp(lerp(h(X, Y), h(X + 1, Y), u), lerp(h(X, Y + 1), h(X + 1, Y + 1), u), v); }
function fbm2(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise2(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s; }

/* ---------- 2B çokgen yardımcıları ---------- */
const area2 = p => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
/* [x,y,yarıçap] köşelerini yumuşatır; küçük yarıçaplı köşeler "kenar" (aşınma) olarak işaretlenir */
function roundPoly(pts) {
  const o = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], r = p[2] || 0; if (!r) { o.push([p[0], p[1], 0]); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    let d0 = [a[0] - p[0], a[1] - p[1]], d1 = [b[0] - p[0], b[1] - p[1]]; const l0 = Math.hypot(...d0), l1 = Math.hypot(...d1); d0 = [d0[0] / l0, d0[1] / l0]; d1 = [d1[0] / l1, d1[1] / l1];
    const ang = Math.acos(clamp(d0[0] * d1[0] + d0[1] * d1[1], -1, 1)); if (ang > 3.1) { o.push([p[0], p[1], 0]); continue; }
    const t = Math.min(r / Math.tan(ang / 2), l0 * .49, l1 * .49), R = t * Math.tan(ang / 2), bi = [d0[0] + d1[0], d0[1] + d1[1]], bl = Math.hypot(...bi), cd = R / Math.sin(ang / 2), c = [p[0] + bi[0] / bl * cd, p[1] + bi[1] / bl * cd];
    const s = [p[0] + d0[0] * t, p[1] + d0[1] * t], e = [p[0] + d1[0] * t, p[1] + d1[1] * t]; let a0 = Math.atan2(s[1] - c[1], s[0] - c[0]), a1 = Math.atan2(e[1] - c[1], e[0] - c[0]), da = a1 - a0; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
    const k = Math.max(2, Math.ceil(Math.abs(da) / .3)); for (let j = 0; j <= k; j++) { const q = a0 + da * j / k; o.push([c[0] + R * Math.cos(q), c[1] + R * Math.sin(q), R < 4.5 ? i + 1 : 0]); }
  } return o;
}
const circ = (x, y, r, n = 20) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * TAU), y + r * Math.sin(i / n * TAU)]);

function triangulate(outer, holes) {
  const P = outer.map(p => [p[0], p[1]]); let R = P.map((_, i) => i); const hs = [];
  for (const h of holes) { const b = P.length; h.forEach(p => P.push([p[0], p[1]])); let m = 0; h.forEach((p, i) => { if (p[0] > h[m][0]) m = i; }); hs.push({ b, n: h.length, m, x: h[m][0] }); }
  hs.sort((a, b) => b.x - a.x);
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
  const X = (a, b, c, d) => { if (same(a, c) || same(a, d) || same(b, c) || same(b, d)) return false; const s = cr(a, b, c), t = cr(a, b, d), u = cr(c, d, a), v = cr(c, d, b); return ((s > 0) !== (t > 0)) && ((u > 0) !== (v > 0)); };
  hs.forEach((h, hi) => {
    const H = P[h.b + h.m]; let best = -1, bd = 1e18; const segs = [];
    for (let k = 0; k < R.length; k++) segs.push([P[R[k]], P[R[(k + 1) % R.length]]]);
    for (let q = hi; q < hs.length; q++) for (let k = 0; k < hs[q].n; k++) segs.push([P[hs[q].b + k], P[hs[q].b + (k + 1) % hs[q].n]]);
    for (let k = 0; k < R.length; k++) {
      const v = P[R[k]], d = (v[0] - H[0]) ** 2 + (v[1] - H[1]) ** 2; if (d >= bd) continue;
      const a = P[R[(k + R.length - 1) % R.length]], c = P[R[(k + 1) % R.length]]; const cv = cr(a, v, c) >= 0, i1 = cr(a, v, H) > 0, i2 = cr(v, c, H) > 0; if (cv ? !(i1 && i2) : !(i1 || i2)) continue;
      if (segs.some(s => X(H, v, s[0], s[1]))) continue; bd = d; best = k;
    }
    if (best < 0) return; const seq = []; for (let k = 0; k <= h.n; k++) seq.push(h.b + (h.m + k) % h.n); R = [...R.slice(0, best + 1), ...seq, ...R.slice(best)];
  });
  const T = []; let guard = 0;
  while (R.length > 3 && guard++ < 5000) {
    let ok = false;
    for (let i = 0; i < R.length; i++) {
      const n = R.length, ia = R[(i + n - 1) % n], ib = R[i], ic = R[(i + 1) % n], a = P[ia], b = P[ib], c = P[ic], ar = cr(a, b, c);
      if (Math.abs(ar) < 1e-9) { R.splice(i, 1); ok = true; break; } if (ar < 0) continue; let inside = false;
      for (const j of R) { const p = P[j]; if (same(p, a) || same(p, b) || same(p, c)) continue; if (cr(a, b, p) >= -1e-10 && cr(b, c, p) >= -1e-10 && cr(c, a, p) >= -1e-10) { inside = true; break; } }
      if (!inside) { T.push(ia, ib, ic); R.splice(i, 1); ok = true; break; }
    } if (!ok) break;
  }
  if (R.length === 3) T.push(...R); return { P, T };
}

/* ---------- Örgü üretici ---------- */
class Mesh {
  constructor(scale = 1) { this.p = []; this.n = []; this.uv = []; this.c = []; this.q = []; this.i = []; this.st = [M.s(scale)]; this.sc = scale; this.mat({ c: [.5, .5, .5], r: .6, m: 0, p: 0 }); }
  mat(m) { this.mt = m; this.ao = m.ao === undefined ? 1 : m.ao; return this; }
  push(m) { this.st.push(M.mul(this.st[this.st.length - 1], m)); return this; }
  pop() { this.st.pop(); return this; }
  at(m, f) { this.push(m); f(this); return this.pop(); }
  vx(p, n, u = 0, v = 0, e = 0) {
    const m = this.st[this.st.length - 1], w = M.pt(m, p), k = V.norm(M.dir(m, n)), t = this.mt; this.p.push(...w); this.n.push(...k); this.uv.push(u, v);
    this.c.push(Math.sqrt(t.c[0]) * 255, Math.sqrt(t.c[1]) * 255, Math.sqrt(t.c[2]) * 255, t.r * 255); this.q.push(t.m * 255, t.p, e * 255, this.ao * 255); return this.p.length / 3 - 1;
  }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  face(a, b, c, d, n, uv = [0, 0, 1, 1], e = 0) { this.quad(this.vx(a, n, uv[0], uv[3], e), this.vx(b, n, uv[2], uv[3], e), this.vx(c, n, uv[2], uv[1], e), this.vx(d, n, uv[0], uv[1], e)); return this; }

  /* pahlı kutu: x0..x1, v0..v1, u0..u1 */
  box(x0, x1, v0, v1, u0, u1, b = 0) {
    const c = [(x0 + x1) / 2, (v0 + v1) / 2, -(u0 + u1) / 2], h = [Math.abs(x1 - x0) / 2, Math.abs(v1 - v0) / 2, Math.abs(u1 - u0) / 2]; b = Math.min(b, h[0] * .98, h[1] * .98, h[2] * .98);
    const P = (a, sa, k1, s1, k2, s2, i1, i2) => { const o = c.slice(); o[a] += sa * h[a]; o[k1] += s1 * (h[k1] - i1); o[k2] += s2 * (h[k2] - i2); return o; }, N = (a, s) => { const n = [0, 0, 0]; n[a] = s; return n; };
    for (let a = 0; a < 3; a++) { const j = (a + 1) % 3, k = (a + 2) % 3; for (const s of [-1, 1]) this.face(P(a, s, j, -1, k, -1, b, b), P(a, s, j, 1, k, -1, b, b), P(a, s, j, 1, k, 1, b, b), P(a, s, j, -1, k, 1, b, b), N(a, s)); }
    if (b > 0) {
      for (let a = 0; a < 3; a++) { const j = (a + 1) % 3, k = (a + 2) % 3; for (const sa of [-1, 1]) for (const sj of [-1, 1]) this.quad(this.vx(P(a, sa, j, sj, k, -1, b, b), N(a, sa), 0, 0, 1), this.vx(P(a, sa, j, sj, k, 1, b, b), N(a, sa), 0, 0, 1), this.vx(P(j, sj, a, sa, k, 1, b, b), N(j, sj), 0, 0, 1), this.vx(P(j, sj, a, sa, k, -1, b, b), N(j, sj), 0, 0, 1)); }
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) this.i.push(this.vx(P(0, sx, 1, sy, 2, sz, b, b), N(0, sx), 0, 0, 1), this.vx(P(1, sy, 2, sz, 0, sx, b, b), N(1, sy), 0, 0, 1), this.vx(P(2, sz, 0, sx, 1, sy, b, b), N(2, sz), 0, 0, 1));
    } return this;
  }

  /* 2B profili kalınlaştırır. pl:'s' yan görünüş (u,v)→x boyunca, 'f' ön görünüş (x,v)→u boyunca, 't' üst görünüş (x,u)→v boyunca */
  ext(poly, w0, w1, o = {}) {
    const pl = o.pl || 's', b = o.b === undefined ? 1 : o.b, seg = o.seg || 1, sm = Math.cos((o.sm || 40) * D2R), ed = o.e === undefined ? (seg > 2 ? 0 : 1) : o.e, en = o.ends || [1, 1];
    const map = pl === 's' ? (a, c, w) => [w, c, -a] : pl === 'f' ? (a, c, w) => [a, c, -w] : (a, c, w) => [a, w, -c];
    let O = roundPoly(poly); if (area2(O) < 0) O.reverse(); const Hs = (o.holes || []).map(h => { const r = roundPoly(h); if (area2(r) > 0) r.reverse(); return r; });
    const rings = [O, ...Hs].map(R => {
      const n = R.length, ne = R.map((p, i) => { const q = R[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
      const mi = R.map((_, i) => { const a = ne[(i + n - 1) % n], c = ne[i], d = Math.max(.25, 1 + a[0] * c[0] + a[1] * c[1]); return [(a[0] + c[0]) / d, (a[1] + c[1]) / d]; });
      const vn = R.map((_, i) => { const a = ne[(i + n - 1) % n], c = ne[i]; if (a[0] * c[0] + a[1] * c[1] < sm) return null; const x = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
      return { R, ne, mi, vn, n };
    });
    const ofs = (r, i, d) => [r.R[i][0] - r.mi[i][0] * d, r.R[i][1] - r.mi[i][1] * d];
    const b0 = b * (en[0] ? 1 : 0), b1 = b * (en[1] ? 1 : 0);
    for (const r of rings) for (let i = 0; i < r.n; i++) {
      const j = (i + 1) % r.n, na = r.vn[i] || r.ne[i], nb = r.vn[j] || r.ne[i], e = r.R[i][2] && r.R[i][2] === r.R[j][2] ? 1 : 0, A = r.R[i], B = r.R[j];
      const N = n => map(n[0], n[1], 0); this.quad(this.vx(map(A[0], A[1], w0 + b0), N(na), 0, 0, e), this.vx(map(B[0], B[1], w0 + b0), N(nb), 0, 0, e), this.vx(map(B[0], B[1], w1 - b1), N(nb), 0, 0, e), this.vx(map(A[0], A[1], w1 - b1), N(na), 0, 0, e));
      for (const s of [0, 1]) { const bb = s ? b1 : b0; if (!bb) continue; const cap = s ? 1 : -1; let pr = null;
        for (let k = 0; k <= seg; k++) { const t = k / seg * Math.PI / 2, d = bb * (1 - Math.cos(t)), w = s ? w1 - bb * (1 - Math.sin(t)) : w0 + bb * (1 - Math.sin(t)), c = Math.cos(t), q = Math.sin(t) * cap, a = ofs(r, i, d), z = ofs(r, j, d); const cur = [this.vx(map(a[0], a[1], w), map(na[0] * c, na[1] * c, q), 0, 0, ed), this.vx(map(z[0], z[1], w), map(nb[0] * c, nb[1] * c, q), 0, 0, ed)]; if (pr) this.quad(pr[0], pr[1], cur[1], cur[0]); pr = cur; } }
    }
    for (const s of [0, 1]) { const d = s ? b1 : b0, w = s ? w1 : w0, T = triangulate(rings[0].R.map((_, i) => ofs(rings[0], i, d)), rings.slice(1).map(r => r.R.map((_, i) => ofs(r, i, d)))); const n = map(0, 0, s ? 1 : -1), base = T.P.map(p => this.vx(map(p[0], p[1], w), n, p[0], p[1], 0)); T.T.forEach(t => this.i.push(base[t])); }
    return this;
  }

  /* döner yüzey: [r,u] profili, u ekseni etrafında; b = keskin köşelere otomatik pah */
  lathe(pf, o = {}) {
    const sg = o.seg || 28, b = o.b || 0, x = o.x || 0, y = o.v || 0; let P = pf.map(p => [p[0], p[1], 0]);
    if (b) { const N = []; P.forEach((p, i) => { if (!i || i === P.length - 1 || p[0] < 1e-6) return N.push(p); const a = P[i - 1], c = P[i + 1], d0 = [a[0] - p[0], a[1] - p[1]], d1 = [c[0] - p[0], c[1] - p[1]], l0 = Math.hypot(...d0), l1 = Math.hypot(...d1), co = (d0[0] * d1[0] + d0[1] * d1[1]) / (l0 * l1); if (co < -.8) return N.push(p); const t = Math.min(b, l0 * .45, l1 * .45); N.push([p[0] + d0[0] / l0 * t, p[1] + d0[1] / l0 * t, i + 1], [p[0] + d1[0] / l1 * t, p[1] + d1[1] / l1 * t, i + 1]); }); P = N; }
    const ns = []; for (let i = 0; i < P.length - 1; i++) { const dr = P[i + 1][0] - P[i][0], du = P[i + 1][1] - P[i][1], l = Math.hypot(dr, du) || 1; ns.push([du / l, -dr / l]); }
    const nv = (i, s) => { const a = ns[i - 1], c = ns[i], me = s ? ns[i] : ns[i - 1]; if (!a || !c) return me || a || c; const d = a[0] * c[0] + a[1] * c[1]; if (d < (b ? .62 : .8)) return me; const l = Math.hypot(a[0] + c[0], a[1] + c[1]) || 1; return [(a[0] + c[0]) / l, (a[1] + c[1]) / l]; };
    for (let i = 0; i < P.length - 1; i++) { const n0 = nv(i, 1), n1 = nv(i + 1, 0), e = P[i][2] && P[i][2] === P[i + 1][2] ? 1 : 0; let pr = null; for (let k = 0; k <= sg; k++) { const a = k / sg * TAU, c = Math.cos(a), s = Math.sin(a), cur = [this.vx([x + P[i][0] * c, y + P[i][0] * s, -P[i][1]], [n0[0] * c, n0[0] * s, -n0[1]], k / sg, i, e), this.vx([x + P[i + 1][0] * c, y + P[i + 1][0] * s, -P[i + 1][1]], [n1[0] * c, n1[0] * s, -n1[1]], k / sg, i + 1, e)]; if (pr) this.quad(pr[0], cur[0], cur[1], pr[1]); pr = cur; } }
    return this;
  }
  cyl(u0, u1, r, o = {}) { const r1 = o.r1 === undefined ? r : o.r1; return this.lathe([[0, u0], [r, u0], [r1, u1], [0, u1]], { b: .4, ...o }); }
  /* x ekseni boyunca pim / vida */
  pin(u, v, r, x0, x1, o = {}) { return this.at(M.mul(M.t(0, v, -u), M.ry(-Math.PI / 2)), m => m.lathe([[0, x0], [r, x0], [r, x1], [0, x1]], { seg: o.seg || 16, b: o.b === undefined ? .35 : o.b })); }
  vpin(x, u, r, v0, v1, o = {}) { return this.at(M.mul(M.t(x, 0, -u), M.rx(Math.PI / 2)), m => m.lathe([[0, v0], [r, v0], [r, v1], [0, v1]], { seg: o.seg || 16, b: o.b === undefined ? .35 : o.b })); }
  disc(x, v, u, r, back = 1, sg = 20) { const n = [0, 0, back], c = this.vx([x, v, -u], n); let p = -1; for (let i = 0; i <= sg; i++) { const a = i / sg * TAU, k = this.vx([x + r * Math.cos(a), v + r * Math.sin(a), -u], n, .5 + .5 * Math.cos(a), .5 + .5 * Math.sin(a)); if (p >= 0) this.i.push(c, p, k); p = k; } return this; }

  /* kesitler arası geçiş: {p:[u,v], a:kesit düzlem açısı°, h, w, n, x} — kabza ve dipçikler */
  loft(S, o = {}) {
    const sg = o.seg || 32, sub = o.sub || 5, L = []; const f = (k, i, d) => { const s = S[clamp(i, 0, S.length - 1)][k]; return s === undefined ? d : s; };
    const cr = (a, b, c, d, t) => { const v0 = (c - a) * .5, v1 = (d - b) * .5; return (2 * b - 2 * c + v0 + v1) * t * t * t + (-3 * b + 3 * c - 2 * v0 - v1) * t * t + v0 * t + b; };
    for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < sub + (i === S.length - 2 ? 1 : 0); k++) { const t = k / sub, g = (q, d) => o.lin ? lerp(f(q, i, d), f(q, i + 1, d), t) : cr(f(q, i - 1, d), f(q, i, d), f(q, i + 1, d), f(q, i + 2, d), t), gp = j => o.lin ? lerp(S[i].p[j], S[i + 1].p[j], t) : cr(S[Math.max(0, i - 1)].p[j], S[i].p[j], S[i + 1].p[j], S[Math.min(S.length - 1, i + 2)].p[j], t); L.push({ p: [gp(0), gp(1)], a: g('a', 90) * D2R, h: g('h', 1), w: g('w', 1), n: g('n', 2.4), x: g('x', 0) }); }
    const pw = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e), G = L.map(s => { const row = []; for (let k = 0; k <= sg; k++) { const t = k / sg * TAU, X = s.w * pw(Math.cos(t), 2 / s.n), Y = s.h * pw(Math.sin(t), 2 / s.n); row.push([s.x + X, s.p[1] + Y * Math.sin(s.a), -(s.p[0] + Y * Math.cos(s.a))]); } return row; });
    const ids = G.map((row, i) => row.map((p, k) => { const a = G[Math.max(0, i - 1)][k], b = G[Math.min(G.length - 1, i + 1)][k], c = row[(k + sg - 1) % sg], d = row[(k + 1) % sg]; let n = V.norm(V.cross(V.sub(b, a), V.sub(d, c))); const s = L[i], ce = [s.x, s.p[1], -s.p[0]]; if (V.dot(n, V.sub(p, ce)) < 0) n = V.mul(n, -1); return this.vx(p, n, k / sg, i / G.length, o.e || 0); }));
    for (let i = 0; i < G.length - 1; i++) for (let k = 0; k < sg; k++) this.quad(ids[i][k], ids[i + 1][k], ids[i + 1][k + 1], ids[i][k + 1]);
    for (const e of [0, G.length - 1]) { const s = L[e], ce = [s.x, s.p[1], -s.p[0]], q = L[e ? e - 1 : 1], n = V.norm(V.sub(ce, [q.x, q.p[1], -q.p[0]])), nn = V.norm(V.cross([1, 0, 0], [0, Math.sin(s.a), -Math.cos(s.a)])), N = V.dot(nn, n) < 0 ? V.mul(nn, -1) : nn, c = this.vx(ce, N), r = G[e].map(p => this.vx(p, N)); for (let k = 0; k < sg; k++) this.i.push(c, r[k], r[k + 1]); }
    return this;
  }
  /* boru: 3B noktalar */
  tube(P, r, o = {}) {
    const sg = o.seg || 10; let up = o.up || [0, 1, 0]; const rows = P.map((p, i) => { const d = V.norm(V.sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)])); let s = V.cross(d, up); if (V.len(s) < .01) s = V.cross(d, [1, 0, 0]); s = V.norm(s); up = V.norm(V.cross(s, d)); const R = Array.isArray(r) ? r[i] : r; return Array.from({ length: sg + 1 }, (_, k) => { const a = k / sg * TAU, n = V.add(V.mul(s, Math.cos(a)), V.mul(up, Math.sin(a) * (o.fl || 1))); return this.vx(V.mad(p, n, R), n, k / sg, i / P.length); }); });
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < sg; k++) this.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    for (const e of [0, P.length - 1]) { const d = V.norm(V.sub(P[e], P[e ? e - 1 : 1])), c = this.vx(P[e], d), R = Array.isArray(r) ? r[e] : r; void R; for (let k = 0; k < sg; k++) this.i.push(c, rows[e][k], rows[e][k + 1]); } return this;
  }
  sph(c, r, o = {}) { const n = o.seg || 16, m = n >> 1, s = o.s || [1, 1, 1], g = []; for (let j = 0; j <= m; j++) { const t = j / m * Math.PI, row = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, d = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)]; row.push(this.vx([c[0] + d[0] * r * s[0], c[1] + d[1] * r * s[1], c[2] + d[2] * r * s[2]], V.norm([d[0] / s[0], d[1] / s[1], d[2] / s[2]]), i / n, j / m)); } g.push(row); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) this.quad(g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]); return this; }
  bounds() { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < this.p.length; i += 3) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], this.p[i + k]); b[k] = Math.max(b[k], this.p[i + k]); } return [a, b]; }
}

/* Anahtar kare: [[t,deger|dizi],...] arasında yumuşak geçiş */
function kf(t, K) { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i], s = sstep(a[0], b[0], t); return Array.isArray(a[1]) ? V.lerp(a[1], b[1], s) : lerp(a[1], b[1], s); } return K[K.length - 1][1]; }
