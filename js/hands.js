'use strict';
/* Yazı atlası: tabelalar, silah üzeri işaretler */
class Atlas {
  constructor(s = 2048) { this.c = document.createElement('canvas'); this.c.width = this.c.height = this.s = s; this.g = this.c.getContext('2d'); this.x = this.y = 4; this.h = 0; this.r = {}; }
  add(k, w, h, f) { if (this.x + w + 6 > this.s) { this.x = 4; this.y += this.h + 6; this.h = 0; } const x = this.x, y = this.y, g = this.g; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(g, w, h); g.restore(); this.x += w + 6; this.h = Math.max(this.h, h); this.r[k] = [(x + .5) / this.s, 1 - (y + h - .5) / this.s, (x + w - .5) / this.s, 1 - (y + .5) / this.s]; return this; }
  text(k, s, o = {}) { const f = (o.w || 600) + ' ' + (o.px || 48) + 'px Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", sans-serif'; this.g.font = f; const w = Math.ceil(this.g.measureText(s).width) + 12, h = Math.ceil((o.px || 48) * 1.25); this.add(k, w, h, g => { g.font = f; g.fillStyle = o.c || '#ddd'; g.textBaseline = 'middle'; g.fillText(s, 6, h / 2); }); this.r[k].asp = w / h; return this; }
}
const ATL = new Atlas();
const MTXT = { c: [1, 1, 1], r: .6, m: 0, p: 12 };
/* yüzeye yazı: merkez c, sağ yön X, yukarı yön Y, yükseklik h */
Mesh.prototype.decal = function (k, c, X, Y, h, w) { const r = ATL.r[k]; w = w || h * r.asp; const n = V.cross(X, Y), a = V.mul(X, w / 2), b = V.mul(Y, h / 2), t = this.mt; this.mat(MTXT); this.face(V.sub(V.sub(c, a), b), V.sub(V.add(c, a), b), V.add(V.add(c, a), b), V.add(V.sub(c, a), b), n, [r[0], r[3], r[2], r[1]]); return this.mat(t); };

/* ---------- Eldivenli el: SDF → yüzey ağı → 17 kemikli deri ----------
   Dinlenme: bilek orijinde, parmaklar −Z, avuç −Y, başparmak −X (sağ el). Sol el aynalanır. 16. kemik ön kol. */
const HAND = (() => {
  const F = [
    { b: [-.0265, .001, -.090], L: [.0455, .0270, .0225], r: [.0101, .0091, .0085, .0076], s: 7 },
    { b: [-.0040, .003, -.094], L: [.0500, .0315, .0235], r: [.0104, .0094, .0087, .0078], s: 1 },
    { b: [.0175, .001, -.089], L: [.0465, .0295, .0230], r: [.0100, .0091, .0084, .0075], s: -5 },
    { b: [.0370, -.004, -.079], L: [.0370, .0215, .0205], r: [.0090, .0082, .0075, .0068], s: -13 }];
  const T = { b: [-.0245, -.010, -.027], L: [.046, .034, .0265], r: [.0140, .0116, .0108, .0090] }, restT = { d: V.norm([-.62, -.12, -.72]), p: [.6, -.7, -.3] };
  const thumbM = (d, p) => { const z = V.mul(V.norm(d), -1); let y = V.mul(p, -1); y = V.norm(V.sub(y, V.mul(z, V.dot(y, z)))); return M.basis(V.cross(y, z), y, z, T.b); };
  function bones(P) {
    const o = [M.id()]; for (let i = 0; i < 4; i++) { const f = F[i], q = P.f[i]; let m = M.chain(M.t(...f.b), M.ry(q[0] * D2R), M.rx(-q[1] * D2R)); o.push(m); m = M.chain(m, M.t(0, 0, -f.L[0]), M.rx(-q[2] * D2R)); o.push(m); o.push(M.chain(m, M.t(0, 0, -f.L[1]), M.rx(-q[3] * D2R))); }
    let m = thumbM(P.d, P.p); o.push(m); m = M.chain(m, M.t(0, 0, -T.L[0]), M.rx(-P.t[0] * D2R)); o.push(m); o.push(M.chain(m, M.t(0, 0, -T.L[1]), M.rx(-P.t[1] * D2R))); return o;
  }
  const rest = { f: F.map(f => [f.s, 0, 0, 0]), d: restT.d, p: restT.p, t: [0, 0] }, RB = bones(rest), RI = RB.map(M.invR);
  const caps = []; // {a,b,ra,rb,bone,grp}
  [F[0], F[1], F[2], F[3], T].forEach((f, i) => { for (let k = 0; k < 3; k++) { const m = RB[1 + i * 3 + k], a = M.pos(m), b = M.pt(m, [0, 0, -f.L[k]]); caps.push({ a, b, ra: f.r[k], rb: f.r[k + 1], bone: 1 + i * 3 + k, grp: i, L: f.L[k], k }); } });
  const C3 = (a, b, ra, rb) => ({ a, b, ra, rb }), palm = [...F.map((f, i) => C3([f.b[0] * .56, 0, -.006], [f.b[0], f.b[1] - .0025, f.b[2] + .006], .0140, [.0122, .0126, .0122, .0112][i])), C3([-.016, -.012, -.012], [-.035, -.0165, -.050], .0150, .0118), C3([.021, -.010, -.012], [.035, -.0095, -.062], .0140, .0112)];
  const wr = [C3([-.0115, 0, .062], [-.0110, 0, -.004], .0182, .0172), C3([.0115, 0, .062], [.0110, 0, -.004], .0182, .0172)], web = C3([-.044, -.0145, -.050], [-.027, -.003, -.078], .0072, .0066);
  const kn = F.map(f => [f.b[0] - .0004, f.b[1] + .0085, f.b[2] + .001]);
  const cd = (p, c) => { const bx = c.b[0] - c.a[0], by = c.b[1] - c.a[1], bz = c.b[2] - c.a[2], x = p[0] - c.a[0], y = p[1] - c.a[1], z = p[2] - c.a[2], h = clamp((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(x - bx * h, y - by * h, z - bz * h) - (c.ra + (c.rb - c.ra) * h); };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
  const sdf = p => {
    let d = 1; for (const c of palm) d = smin(d, cd(p, c), .010); let w = smin(cd(p, wr[0]), cd(p, wr[1]), .016); d = smin(d, w, .020); d = smax(d, -(Math.hypot(p[0] + .001, p[1] + .062, (p[2] + .058) * .8) - .0445), .012); d = smin(d, cd(p, web), .012);
    let g = 1; for (let i = 0; i < 5; i++) { let f = 1; for (let k = 0; k < 3; k++) { const c = caps[i * 3 + k]; f = smin(f, cd(p, c), .003); if (k) f = smin(f, Math.hypot(p[0] - c.a[0], p[1] - c.a[1] - .0012, p[2] - c.a[2]) - c.ra * 1.045, .004); } g = Math.min(g, smin(f, d, i === 4 ? .014 : .007)); } d = Math.min(d, g);
    for (const k of kn) d = smin(d, Math.hypot((p[0] - k[0]) * .92, (p[1] - k[1]) * 1.25, (p[2] - k[2]) * .80) - .0082, .0035); // boğum koruması
    const st = smax(w - .0021, Math.abs(p[2] - .0205) - .0115, .0016); d = Math.min(d, st); const hem = smax(w - .0014, Math.abs(p[2] - .046) - .0040, .002); return Math.min(d, hem);
  };
  function build() {
    const h = .0019, o = [-.1105, -.0415, -.2125], n = [94, 40, 145], id = (x, y, z) => x + n[0] * (y + n[1] * z), D = new Float32Array(n[0] * n[1] * n[2]).fill(1), S = 5, rad = S * h * .9 + .006;
    for (let Z = 0; Z < n[2]; Z += S) for (let Y = 0; Y < n[1]; Y += S) for (let X = 0; X < n[0]; X += S) { const q = sdf([o[0] + (X + S / 2) * h, o[1] + (Y + S / 2) * h, o[2] + (Z + S / 2) * h]); const far = Math.abs(q) > rad, sg = q < 0 ? -1 : 1; for (let z = Z; z < Math.min(n[2], Z + S); z++) for (let y = Y; y < Math.min(n[1], Y + S); y++) for (let x = X; x < Math.min(n[0], X + S); x++) D[id(x, y, z)] = far ? sg : sdf([o[0] + x * h, o[1] + y * h, o[2] + z * h]); }
    const m = new Mesh(), B = [], W = [], map = new Int32Array(D.length).fill(-1), E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float32Array(8);
    m.mat({ c: [.17, .135, .092], r: .86, m: 0, p: 21 });
    for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
      let s = 0; for (let i = 0; i < 8; i++) { v[i] = D[id(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2 & 1))]; if (v[i] < 0) s |= 1 << i; } if (!s || s === 255) continue;
      let c = [0, 0, 0], k = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); c[0] += (a & 1) + ((b & 1) - (a & 1)) * t; c[1] += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; c[2] += (a >> 2 & 1) + ((b >> 2 & 1) - (a >> 2 & 1)) * t; k++; }
      const p = [o[0] + (x + c[0] / k) * h, o[1] + (y + c[1] / k) * h, o[2] + (z + c[2] / k) * h], e = .0009, N = V.norm([sdf([p[0] + e, p[1], p[2]]) - sdf([p[0] - e, p[1], p[2]]), sdf([p[0], p[1] + e, p[2]]) - sdf([p[0], p[1] - e, p[2]]), sdf([p[0], p[1], p[2] + e]) - sdf([p[0], p[1], p[2] - e])]);
      const cav = sdf(V.mad(p, N, .007)) / .007; m.ao = clamp(.35 + .65 * cav, .4, 1);
      // en yakın kemik ve komşuyla karışım
      let bd = [...palm, ...wr].reduce((a, c) => Math.min(a, cd(p, c)), 1) + .0015, bb = 0, bc = null; for (const c of caps) { const d = cd(p, c); if (d < bd) { bd = d; bb = c.bone; bc = c; } }
      let bi = [bb, 0, 0, 0], bw = [1, 0, 0, 0]; if (bc) { const q = M.pt(RI[bb], p), t = -q[2], R = bc.ra * 1.05; if (t < R) { bi[1] = bc.k ? bb - 1 : 0; bw[1] = .5 - .5 * clamp(t / R, -1, 1); if (bw[1] > .98) bw[1] = 1; } else if (bc.k < 2 && bc.L - t < R) { bi[1] = bb + 1; bw[1] = .5 - .5 * clamp((bc.L - t) / R, -1, 1); } bw[0] = 1 - bw[1]; }
      else { let bestd = 1, bf = -1; for (const c of caps) if (!c.k) { const d = V.dist(p, c.a); if (d < bestd) { bestd = d; bf = c; } } if (bf) { const q = M.pt(RI[bf.bone], p), t = -q[2], R = bf.ra * (bf.grp === 4 ? 2 : 1.1); if (bestd < R * 2.2) { bi[1] = bf.bone; bw[1] = clamp(.5 + .5 * t / R, 0, .85) * clamp(2.2 - bestd / R, 0, 1); bw[0] = 1 - bw[1]; } } const fw = sstep(-.016, .026, p[2]); if (fw > 0) { bi[2] = 16; bw[2] = fw; bw[0] *= 1 - fw; bw[1] *= 1 - fw; } }
      map[id(x, y, z)] = m.vx(p, N, 0, 0, 0); B.push(...bi); W.push(...bw);
    }
    for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) { const a = D[id(x, y, z)] < 0; const q = (i, j, k, l) => { if (i >= 0 && j >= 0 && k >= 0 && l >= 0) m.quad(i, j, k, l); }; if (a !== D[id(x + 1, y, z)] < 0) q(map[id(x, y - 1, z - 1)], map[id(x, y, z - 1)], map[id(x, y, z)], map[id(x, y - 1, z)]); if (a !== D[id(x, y + 1, z)] < 0) q(map[id(x - 1, y, z - 1)], map[id(x, y, z - 1)], map[id(x, y, z)], map[id(x - 1, y, z)]); if (a !== D[id(x, y, z + 1)] < 0) q(map[id(x - 1, y - 1, z)], map[id(x, y - 1, z)], map[id(x, y, z)], map[id(x - 1, y, z)]); }
    return { m, B, W };
  }
  /* ceket kolu: bilekten dirseğe, kıvrımlı. +Z yönünde uzar, bileğin 4 cm gerisinde başlar */
  function arm() {
    const m = new Mesh(), nz = 84, na = 52, z0 = .034, z1 = .40, rows = []; m.mat({ c: [.052, .060, .062], r: .88, m: 0, p: 22 });
    const R = (a, z) => { const t = (z - z0) / (z1 - z0), base = lerp(.0305, .052, Math.pow(t, .8)), e = Math.exp(-Math.pow((t - .12) / .16, 2)) * 1.0 + Math.exp(-Math.pow((t - .75) / .3, 2)) * .9 + .35, w = Math.sin(z * 128 + 2.1 * Math.sin(a + 1.2) + 1.1 * Math.sin(a * 2 + z * 21)) * .55 + Math.sin(z * 71 - 1.7 * Math.sin(a - .6) + 2.2) * .8, fold = (Math.pow(Math.abs(w), .8) * Math.sign(w)) * .0017 * e * sstep(0, .06, t); return base + fold + (noise2(a * 1.6 + 9, z * 34) - .5) * .0030 * sstep(0, .05, t); };
    const P = (i, k) => { const a = k / na * TAU, z = lerp(z0, z1, i / nz), r = R(a, z); return [Math.cos(a) * r * 1.04, Math.sin(a) * r, z]; };
    for (let i = 0; i <= nz; i++) { const row = []; for (let k = 0; k <= na; k++) { const p = P(i, k), a = k / na * TAU, dz = V.sub(P(Math.min(nz, i + 1), k), P(Math.max(0, i - 1), k)), da = V.sub(P(i, k + 1), P(i, k - 1)); let n = V.norm(V.cross(da, dz)); if (n[0] * Math.cos(a) + n[1] * Math.sin(a) < 0) n = V.mul(n, -1); row.push(m.vx(p, n, k / na, i / nz, 0)); } rows.push(row); }
    for (let i = 0; i < nz; i++) for (let k = 0; k < na; k++) m.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
    // manşet ağzı: kalın kenar ve karanlık iç
    const ring = (r, z, n) => { const o = []; for (let k = 0; k <= na; k++) { const a = k / na * TAU; o.push(m.vx([Math.cos(a) * r * 1.04, Math.sin(a) * r, z], n(a), k / na, 0, 0)); } return o; }, join = (A, B) => { for (let k = 0; k < na; k++) m.quad(A[k], A[k + 1], B[k + 1], B[k]); };
    const r0 = .0305; join(ring(r0 - .0008, z0 - .0012, a => V.norm([Math.cos(a) * .6, Math.sin(a) * .6, -.8])), rows[0]); join(ring(r0 - .0034, z0 + .0002, a => [0, 0, -1]), ring(r0 - .0008, z0 - .0012, a => V.norm([Math.cos(a) * .3, Math.sin(a) * .3, -1]))); m.mat({ c: [.012, .013, .014], r: .95, m: 0, p: 0 }); join(ring(r0 - .0065, z0 + .030, a => [-Math.cos(a), -Math.sin(a), 0]), ring(r0 - .0034, z0 + .0002, a => [-Math.cos(a), -Math.sin(a), 0])); return m;
  }
  /* W: ön kolun ele göre dönüşü (el uzayında 4×4) */
  const skinM = (P, out, W) => { const b = bones(P); for (let i = 0; i < 16; i++) out.set(M.mul(b[i], RI[i]), i * 16); out.set(W || M.idc, 256); return out; };
  const mix = (a, b, t) => ({ f: a.f.map((q, i) => q.map((x, k) => lerp(x, b.f[i][k], t))), d: V.norm(V.lerp(a.d, b.d, t)), p: V.norm(V.lerp(a.p, b.p, t)), t: a.t.map((x, k) => lerp(x, b.t[k], t)) });
  return { build, arm, skinM, mix, bones, F, T, caps, RI, RB };
})();

/* El pozları: parmak başına [açılma, k1, k2, k3]°, başparmak yön/iç yüz/büküm */
const POSE = {
  grip: { f: [[4, 0, 34, 24], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.22, -.60, -.77], p: [.05, .95, -.2], t: [34, 8] },
  gripRev: { f: [[15, 2, 42, 30], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.20, -.60, -.77], p: [.05, .95, -.2], t: [34, 8] },
  stock: { f: [[5, 6, 50, 26], [2, 50, 70, 40], [-1, 54, 72, 40], [-5, 58, 70, 40]], d: [-.42, -.72, -.55], p: [.35, .65, -.35], t: [18, 24] },
  sup: { f: [[3, 58, 82, 36], [1, 62, 84, 36], [-2, 64, 82, 38], [-5, 66, 78, 38]], d: [-.16, .36, -.92], p: [.1, -.95, -.2], t: [5, 8] },
  fore: { f: [[6, 34, 52, 34], [2, 38, 54, 34], [-2, 40, 54, 34], [-7, 42, 52, 32]], d: [-.58, -.62, -.50], p: [.75, -.1, -.5], t: [12, 12] },
  mag: { f: [[4, 40, 48, 28], [1, 44, 50, 28], [-2, 48, 50, 28], [-6, 50, 48, 28]], d: [-.45, -.62, -.62], p: [.55, .5, -.4], t: [14, 14] },
  open: { f: [[7, 16, 22, 14], [1, 18, 24, 15], [-4, 22, 26, 16], [-10, 26, 28, 18]], d: [-.66, -.28, -.66], p: [.6, -.6, -.3], t: [10, 10] },
  pinch: { f: [[3, 46, 48, 26], [1, 56, 58, 30], [-2, 66, 66, 36], [-6, 72, 68, 38]], d: [-.20, -.62, -.75], p: [.3, .6, -.6], t: [14, 18] },
  fist: { f: [[3, 72, 86, 46], [1, 74, 88, 46], [-2, 76, 88, 46], [-6, 78, 84, 46]], d: [-.15, -.72, -.66], p: [.3, .75, -.3], t: [20, 30] },
  /* silaha özel tutuşlar: g_ sağ el, s_ destek eli, m_ şarjör. Parmak açıları silah yüzeyine değene kadar çözülerek bulundu */
  m_glock: { f: [[4, -11, 94, 60], [1, 33, 94, 60], [-2, 5, 94, 60], [-6, 80, 94, 60]], d: [-.07, -.85, -.52], p: [.55, .5, -.4], t: [47, 50] },
  s_mp5: { f: [[6, 9, 54, 35], [2, 25, 79, 52], [-2, 56, 63, 41], [-7, 63, 67, 44]], d: [.03, -.88, -.47], p: [.75, -.1, -.5], t: [13, 37] },
  m_mp5: { f: [[4, 13, 94, 60], [1, 12, 94, 60], [-2, -5, 94, 60], [-6, -12, 23, 60]], d: [-.85, -.3, -.42], p: [.55, .5, -.4], t: [2, 2] },
  s_m4: { f: [[6, 1, 38, 59], [2, 34, 71, 46], [-2, 58, 64, 43], [-7, 66, 69, 46]], d: [.03, -.88, -.47], p: [.75, -.1, -.5], t: [18, 62] },
  m_m4: { f: [[4, -8, 94, 60], [1, -5, 94, 60], [-2, -10, 94, 60], [-6, -12, 7, 60]], d: [-.85, -.3, -.42], p: [.55, .5, -.4], t: [2, 2] },
  s_ak: { f: [[6, 12, 58, 39], [2, 39, 54, 37], [-2, 51, 58, 39], [-7, 63, 67, 45]], d: [0, -.88, -.47], p: [.75, -.1, -.5], t: [2, 15] },
  m_ak: { f: [[4, 4, 94, 60], [1, -2, 94, 60], [-2, -10, 79, 53], [-6, -12, 5, 4]], d: [-.85, -.3, -.42], p: [.55, .5, -.4], t: [2, 2] },
  s_r870: { f: [[6, 1, 39, 51], [2, 24, 80, 54], [-2, 58, 63, 42], [-7, 62, 66, 44]], d: [.03, -.88, -.47], p: [.75, -.1, -.5], t: [18, 39] },
  s_r700: { f: [[6, 3, 16, 19], [2, 24, 70, 55], [-2, 53, 65, 44], [-7, 58, 64, 42]], d: [-.21, -.84, -.5], p: [.75, -.1, -.5], t: [2, 3] },
  m_r700: { f: [[4, -12, 88, 57], [1, -11, 94, 60], [-2, 80, 94, 60], [-6, 80, 94, 60]], d: [-.85, -.3, -.42], p: [.55, .5, -.4], t: [2, 2] },
  g_glock: { f: [[11, -14, 41, 60], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.22, -.6, -.77], p: [.05, .95, -.2], t: [34, 8] },
  g_python: { f: [[20, -14, 60, 60], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.2, -.6, -.77], p: [.05, .95, -.2], t: [34, 8] },
  g_mp5: { f: [[20, -14, 44, 60], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.22, -.6, -.77], p: [.05, .95, -.2], t: [34, 8] },
  g_m4: { f: [[20, -14, 62, 60], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.22, -.6, -.77], p: [.05, .95, -.2], t: [34, 8] },
  g_ak: { f: [[20, -14, 41, 60], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.22, -.6, -.77], p: [.05, .95, -.2], t: [34, 8] },
  g_r870: { f: [[11, 23, 26, 8], [2, 64, 83, 51], [-1, 74, 93, 66], [-5, 88, 102, 66]], d: [.131, -.79, -.588], p: [.868, -.192, -.263], t: [22, 26] },
  g_r700: { f: [[20, -11, 23, 40], [2, 44, 78, 42], [-1, 50, 78, 44], [-5, 56, 76, 44]], d: [-.22, -.6, -.77], p: [.05, .95, -.2], t: [34, 8] }
};
