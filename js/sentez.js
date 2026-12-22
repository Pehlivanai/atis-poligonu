'use strict';
/* Ses sentezi. Ses bağlamına ihtiyaç duymaz: her fonksiyon 48 kHz örnek dizisi üretir. */
/* Tamamı tek fonksiyon içinde: aynı kaynak hem sayfada hem arka plan işçisinde çalışır. */
const SYN_F = function () {
const SYN = (() => {
  const SR = 48000, T2 = Math.PI * 2; let sd = 1; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, nz = () => rn() * 2 - 1, seed = s => { sd = (s * 7919 + 17) % 2147483646 + 1; };
  const mk = d => new Float32Array(Math.ceil(d * SR)), lpK = f => 1 - Math.exp(-T2 * f / SR);
  /* RBJ filtre */
  const bq = (type, f, q = .707, g = 0) => { const w = T2 * Math.min(f, SR * .46) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, g / 40); let b0, b1, b2, a0, a1, a2; if (type === 'lp') { b0 = b2 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; } let x1 = 0, x2 = 0, y1 = 0, y2 = 0; b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; return x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const run = (a, f) => { for (let i = 0; i < a.length; i++) a[i] = f(a[i]); return a; };
  const norm = (a, p) => { let m = 0; for (const c of [].concat(a)) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i])); if (m) for (const c of [].concat(a)) for (let i = 0; i < c.length; i++) c[i] *= p / m; return a; };
  const fade = a => { const F = Math.min(a.length, 480); for (let i = 0; i < F; i++) a[a.length - 1 - i] *= i / F; return a; };

  /* ---- mekanik: mikro darbeler + parçanın kendi titreşim kipleri ----
     kip listesi parçanın malzemesinden doğar: f taban, n kip, sp yayılım, dc sönüm, br parlaklık */
  const MAT = {
    polimer: { f: 480, n: 9, sp: 1.42, dc: .0045, br: .55, lp: 3800 }, celik: { f: 1450, n: 14, sp: 1.23, dc: .012, br: .85, lp: 9000 }, sac: { f: 760, n: 16, sp: 1.21, dc: .021, br: .80, lp: 7600 },
    alu: { f: 1150, n: 13, sp: 1.25, dc: .0085, br: .74, lp: 7000 }, agir: { f: 520, n: 15, sp: 1.25, dc: .017, br: .74, lp: 6200 }, ince: { f: 2300, n: 11, sp: 1.22, dc: .010, br: .9, lp: 12000 }, ahsap: { f: 260, n: 8, sp: 1.44, dc: .010, br: .5, lp: 2600 }
  };
  const modesOf = (m, p) => { const o = []; let f = m.f * p; for (let i = 0; i < m.n && f < 15000; i++) { o.push([f * (1 + nz() * .05), Math.pow(m.br, i) * (.6 + rn() * .8), m.dc * Math.pow(f / 1000 / p, -.45) * (.7 + rn() * .6)]); f *= m.sp * (1 + nz() * .06); } return o; };
  /* darbe: t0, malzeme, güç, {p perde, w yayılma sn, k mikro darbe sayısı, th gövde vuruşu Hz} */
  function hit(a, t0, mat, g = 1, o = {}) {
    const m = MAT[mat], M = modesOf(m, o.p || 1), k = o.k || 4, w = o.w === undefined ? .004 : o.w, r = o.r || 1; let hits = []; for (let i = 0; i < k; i++) hits.push([t0 + (i ? Math.pow(rn(), 1.6) * w : 0), i ? (.25 + rn() * .5) * Math.pow(.8, i) : 1]);
    for (const [t, q] of hits) { const s = Math.floor(t * SR); for (const [f, A, d] of M) { const ph = rn() * T2, dw = T2 * f / SR, dd = Math.exp(-1 / (d * r * SR)), n = Math.min(a.length - s, Math.ceil(d * r * SR * 7)); let e = A * q * g * .32 * (.7 + rn() * .6); for (let i = 0; i < n; i++) { a[s + i] += e * Math.sin(ph + dw * i) * Math.min(1, i / 6); e *= dd; } }
      const kk = lpK(m.lp), n = Math.min(a.length - s, SR * .010 | 0); let l = 0, h = 0, e = q * g * .9; for (let i = 0; i < n; i++) { l += (nz() - l) * kk; h += (l - h) * .10; a[s + i] += (l - h) * e; e *= .985; } }
    if (o.th) { const s = Math.floor(t0 * SR), n = Math.min(a.length - s, SR * .05 | 0); for (let i = 0; i < n; i++) { const t = i / SR; a[s + i] += g * (o.tg || .5) * Math.sin(T2 * (o.th * t + .0008 * o.th * (1 - Math.exp(-t / .004)))) * Math.exp(-t / .011) * Math.min(1, t * 1500); } }
    return a;
  }
  /* sürtünme: ray üzerinde kayan parça. Hız zarfı + tutuklu-kaygan pürüz */
  function rub(a, t0, d, g, f, o = {}) { const s = Math.floor(t0 * SR), n = Math.floor(d * SR), b1 = bq('bp', f, o.q || .8), b2 = bq('bp', f * 2.3, 1.1); let gr = 0, tg = 0; for (let i = 0; i < n && s + i < a.length; i++) { const u = i / n, v = Math.pow(Math.sin(Math.PI * Math.min(1, u * (o.sk || 1))), .7); if (rn() < (o.gr || .012)) tg = .3 + rn() * 1.4; gr += (tg - gr) * .06; const x = nz(); a[s + i] += (b1(x) * 2.2 + b2(x) * 1.1) * v * gr * g; } return a; }
  /* yay: AR tampon yayı, pompalı şarjör yayı */
  function spring(a, t0, d, g, f) { const s = Math.floor(t0 * SR); for (let j = 0; j < 7; j++) { const ff = f * (1 + j * .93 + nz() * .05), A = g * Math.pow(.72, j), ph = rn() * T2; for (let i = 0; i < d * SR * 4 && s + i < a.length; i++) { const t = i / SR; a[s + i] += A * Math.sin(T2 * ff * t * (1 + .010 * Math.sin(T2 * 31 * t)) + ph) * Math.exp(-t / d) * Math.min(1, t * 400) * (.6 + .4 * Math.sin(T2 * (19 + j * 3) * t)); } } return a; }

  /* ---- atış ----
     1 namlu patlaması: tek dik basınç dalgası + ilk 3 ms içindeki gaz darbeleri ("çat")
     2 gaz jeti: pozitif sivri tepeli çıtırtı gürültüsü, tizden pese kapanır ("gövde")
     3 atış kabini: beton zemin, tezgâh, sundurma çatısı, bölmeler ve arka duvardan görüntü kaynağı yansımaları
     4 göğse vuran alçak basınç   5 ses üstü merminin çatlaması   6 kayıt zinciri: mikrofon doygunluğu   7 mekanizma */
  const WALL = { y0: [.94, 11000], y1: [.60, 5200], x: [.58, 4200], z: [.55, 3600] }, BANDS = [11000, 5600, 3200, 1700];
  function room(refl) { // [gecikme sn, kazanç, bant, yön]
    const o = [], S = [.05, 1.5, -.75], E = [0, 1.62, 0], H = 2.75, W = 3.7, d0 = Math.hypot(S[0], S[1] - E[1], S[2]);
    for (let i = -3; i <= 3; i++) for (let j = -4; j <= 4; j++) for (let k = 0; k < 2; k++) { const n = Math.abs(i) + Math.abs(j) + k; if (!n || n > 5) continue; const x = i * 2 * W + (i % 2 ? -S[0] : S[0]), y = j % 2 ? (j > 0 ? (j + 1) * H - S[1] : (j + 1) * H - S[1]) : j * H + S[1], z = k ? 5.2 - S[2] : S[2]; const nf = j > 0 ? Math.floor(j / 2) : Math.ceil(-j / 2), nc = Math.abs(j) - nf; const g = Math.pow(WALL.y0[0], nf) * Math.pow(WALL.y1[0], nc) * Math.pow(WALL.x[0], Math.abs(i)) * (k ? WALL.z[0] : 1), f = Math.min(nf ? WALL.y0[1] : 2e4, nc ? WALL.y1[1] : 2e4, i ? WALL.x[1] : 2e4, k ? WALL.z[1] : 2e4) * Math.pow(.86, n - 1), r = Math.hypot(x - E[0], y - E[1], z - E[2]); let bi = 0; while (bi < 3 && BANDS[bi] > f * 1.15) bi++; const m = n > 1 ? 3 : 1; for (let q = 0; q < m; q++) o.push([(r - d0) / 343 * (1 + nz() * .02) + (q ? rn() * .0011 * n : 0), g * d0 / r * refl * (q ? nz() * .8 : 1), bi, (x - E[0]) / r]); }
    o.push([.0019, .42 * refl, 0, 0], [.0031, .20 * refl, 1, -.3], [.0036, .18 * refl, 1, .3]); return o;
  }
  const clip = (x, n) => { const a = Math.abs(x); return a < 1e-9 ? x : x / Math.pow(1 + Math.pow(a, n), 1 / n); };
  function shot(p, v = 0, last = false) {
    seed(p.sd * 31 + v * 7 + (last ? 3 : 0)); const D = p.dur, N = Math.ceil(D * SR), src = new Float32Array(N), tp = p.tp * 1e-3 * (1 + nz() * .06), pre = Math.floor((p.pre || .0004) * SR);
    // 1
    const pul = [[0, 1, tp]]; for (let i = 0; i < p.pn; i++) pul.push([.00025 + Math.pow(rn(), 1.4) * p.pw, (.30 + rn() * .55) * Math.pow(.86, i) * (rn() < .78 ? 1 : -.7), tp * (.35 + rn() * .5)]);
    if (p.pg) pul.push([-pre / SR, p.pg, tp * .4]);
    for (const [t0, g, w] of pul) { const s = pre + Math.round(t0 * SR); for (let i = 0; i < w * 9 * SR && s + i < N; i++) { const t = i / SR / w; src[s + i] += g * p.blast * (1 - t) * Math.exp(-t * .95); } }
    // 2
    { const J = p.jet, kh = lpK(J.lo); let l1 = 0, l2 = 0, h = 0, am = 1, at = 1; for (let i = pre; i < N; i++) { const t = (i - pre) / SR, fc = J.end + (J.hi - J.end) * Math.exp(-t / J.ft), k = lpK(fc), x = nz() * 1.7; l1 += (x - l1) * k; l2 += (l1 - l2) * k; h += (l2 - h) * kh; let y = (l2 - h) * Math.pow(11000 / (fc + 500), .62) * 1.7; y = y > 0 ? y * (1 + y * J.sk) : y * .74; if (rn() < .010) at = .55 + rn() * J.rough; am += (at - am) * .09; const e = Math.exp(-Math.pow(t / J.d, .82)) + J.s * Math.exp(-t / (J.d * 5)); src[i] += y * am * e * J.g * Math.min(1, t * 6000 + .15); } }
    // 3
    const L = new Float32Array(N), R = new Float32Array(N), bd = BANDS.map(f => { const q = bq('lp', f, .6), o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = q(src[i]); return o; }), M0 = Math.min(N, .22 * SR | 0); for (let i = 0; i < N; i++) L[i] = R[i] = src[i];
    for (const [t, g, b, pan] of room(p.refl)) { const n0 = Math.round(t * SR), gl = g * (1 - pan * .75), gr = g * (1 + pan * .75), oL = Math.max(0, Math.round(pan * 13)), oR = Math.max(0, Math.round(-pan * 13)), B = bd[b], m = Math.min(M0, N - n0 - 14); for (let i = 0; i < m; i++) { const x = B[i]; L[i + n0 + oL] += x * gl; R[i + n0 + oR] += x * gr; } }
    // 4
    { const B = p.boom; let ph = 0, l = 0, l2 = 0; const k = lpK(B.f1 * 2.4); for (let i = 0; i < N; i++) { const t = i / SR; ph += T2 * (B.f1 + (B.f0 - B.f1) * Math.exp(-t / B.ft)) / SR; l += (nz() - l) * k; l2 += (l - l2) * k; const x = B.g * (Math.sin(ph) * Math.exp(-Math.pow(t / B.d, 1.2)) + l2 * 6 * B.n * Math.exp(-t / (B.d * 2.4))) * Math.min(1, t * 900); L[i] += x; R[i] += x; } }
    // 5
    if (p.crack) { const C = p.crack; for (let q = 0; q < C.n; q++) { const t = C.t + Math.pow(rn(), 1.6) * C.w, g = C.g * Math.exp(-t / (C.w * .5)) * (.4 + rn()), s = Math.floor(t * SR), W = Math.max(5, Math.floor((.00016 + rn() * .00016) * SR)), pn = nz() * .7; for (let i = 0; i < W * 2 && s + i < N; i++) { const x = g * (1 - i / W); L[s + i] += x * (1 - pn); R[s + i] += x * (1 + pn); } } const h1 = bq('bp', C.f, .7), h2 = bq('bp', C.f, .7); for (let i = Math.floor(C.t * SR); i < N; i++) { const t = i / SR - C.t, e = C.h * Math.exp(-t / C.w) * Math.min(1, t * 700); if (e < 1e-4) break; L[i] += h1(nz()) * e; R[i] += h2(nz()) * e; } }
    // 6: iki kademeli doygunluk. İlk kademe tizleri öne alıp kırpar, ikinci kademe toplamı sıkıştırır; vuruşun ucu sivri kalır
    for (const c of [L, R]) { const hp = bq('hp', p.hp || 40, .7), pe = bq('pk', p.pf || 3200, .6, 7), de = bq('pk', p.pf || 3200, .6, -5.5), eq = (p.eq || []).map(q => bq('pk', q[0], q[2] || .9, q[1])), dc = bq('hp', 28, .7); for (let i = 0; i < N; i++) { let x = de(clip(pe(hp(c[i])) * p.drive, 1.9)); for (const f of eq) x = f(x); c[i] = dc(clip(x * p.d2, 3)); } }
    norm([L, R], 1);
    // 7: mekanizma doygunluktan sonra, kendi seviyesinde
    if (p.mech) { const m = mk(D); p.mech(m, last); norm(m, p.mg); for (let i = 0; i < N; i++) { L[i] += m[i] * 1.05; R[i] += m[i] * .95; } }
    fade(L); fade(R); return norm([L, R], .98);
  }
  return { SR, seed, rn, nz, mk, bq, run, norm, fade, hit, rub, spring, shot, MAT, lpK };
})();

/* Silah başına ses tarifi. mech: mekanizma sesleri, oyundaki sürgü zamanlarıyla aynı anda. */
(function () {
  const { hit, rub, spring } = SYN, J = (hi, end, ft, d, s, g, lo, rough = .6, sk = .55) => ({ hi, end, ft, d, s, g, lo, rough, sk });
  SYN.GUN = {
    // sd tohum · dur süre · tp patlama dalgası ms · pn/pw gaz darbeleri · jet gövde · boom göğüs · crack mermi çatlaması · drive/d2 kayıt doygunluğu
    glock: { sd: 1, dur: .60, tp: .30, pn: 5, pw: .0022, pg: .2, blast: 4.2, jet: J(11500, 900, .012, 0.0098, .10, 1.4, 300), boom: { f0: 280, f1: 135, ft: .010, d: 0.024, g: 0.8, n: .35 }, crack: { t: .004, w: .030, n: 8, g: .3, f: 5200, h: .06 }, refl: 0.74, pf: 2900, eq: [[2700, 3.5], [1200, 2], [300, 1.5]], hp: 85, drive: 0.95, d2: 1.15, mg: .20, mech(a, l) { hit(a, .014, 'ince', .7, { p: .8, k: 4 }); if (l) hit(a, .018, 'celik', .7, { p: 1.1, k: 3 }); else { rub(a, .018, .032, .12, 3600); hit(a, .052, 'celik', 1, { p: 1.05, k: 5 }); } } },
    python: { sd: 2, dur: .85, tp: .42, pn: 7, pw: .0030, pg: .5, pre: .0010, blast: 5.6, jet: J(13000, 1300, .016, 0.0125, .13, 1.9, 280, .9), boom: { f0: 240, f1: 98, ft: .012, d: 0.036, g: 1.2, n: .4 }, crack: { t: .003, w: .045, n: 14, g: .5, f: 6600, h: .14 }, refl: 0.58, pf: 3600, eq: [[3300, 3.5], [170, 2.5], [650, -2]], hp: 62, drive: 0.85, d2: 1.2 },
    mp5: { sd: 3, dur: .55, tp: .27, pn: 4, pw: .0018, pg: .12, blast: 3.6, jet: J(7600, 700, .010, 0.0088, .09, 1.2, 340), boom: { f0: 240, f1: 145, ft: .010, d: 0.021, g: 0.65, n: .3 }, crack: { t: .005, w: .030, n: 7, g: .2, f: 3900, h: .05 }, refl: 0.7, pf: 2200, eq: [[1900, 4], [760, 3], [6500, -3]], hp: 105, drive: 0.95, d2: 1.15, mg: .30, mech(a) { hit(a, .021, 'sac', 1, { p: 1.5, k: 5, th: 190 }); rub(a, .024, .036, .16, 2600); hit(a, .063, 'sac', .95, { p: 1.75, k: 5 }); } },
    m4: { sd: 4, dur: .80, tp: .28, pn: 8, pw: .0024, pg: .2, blast: 5.4, jet: J(15000, 1900, .013, 0.0108, .12, 2, 520, 1.0), boom: { f0: 280, f1: 128, ft: .010, d: 0.026, g: 0.95, n: .3 }, crack: { t: .002, w: .070, n: 26, g: .5, f: 7000, h: .20 }, refl: 0.58, pf: 4200, eq: [[3900, 3.5], [420, -3], [160, 2]], hp: 82, drive: 0.8, d2: 1.2, mg: .20, mech(a, l) { hit(a, .022, 'alu', 1, { p: 1.0, k: 4, th: 240 }); spring(a, .024, .085, .16, 410); if (l) hit(a, .030, 'celik', .8, { p: .9, k: 3 }); else hit(a, .066, 'celik', 1, { p: 1.0, k: 5 }); } },
    ak: { sd: 5, dur: .95, tp: .50, pn: 7, pw: .0034, pg: .3, blast: 5.2, jet: J(7600, 760, .016, 0.014, .14, 1.75, 190, .8), boom: { f0: 225, f1: 88, ft: .014, d: 0.038, g: 1.35, n: .5 }, crack: { t: .003, w: .060, n: 16, g: .36, f: 3800, h: .12 }, refl: 0.62, pf: 2500, eq: [[330, 3], [1700, 3], [6000, -3]], hp: 50, drive: 0.85, d2: 1.2, mg: .30, mech(a) { hit(a, .034, 'sac', 1, { p: .95, k: 6, w: .006, r: 1.4, th: 150 }); rub(a, .038, .045, .16, 1900); hit(a, .087, 'sac', 1, { p: .82, k: 6, w: .007, r: 1.5, th: 170 }); } },
    r870: { sd: 6, dur: 1.35, tp: .85, pn: 9, pw: .0060, pg: .15, blast: 5.2, jet: J(5600, 480, .022, 0.021, .18, 1.7, 100, .6), boom: { f0: 170, f1: 54, ft: .020, d: 0.06, g: 1.7, n: .6 }, crack: { t: .004, w: .040, n: 6, g: .2, f: 3200, h: .05 }, refl: 0.62, pf: 1900, eq: [[110, 3], [1500, 2], [5000, -4]], hp: 32, drive: 0.9, d2: 1.2 },
    r700: { sd: 7, dur: 1.40, tp: .62, pn: 9, pw: .0040, pg: .2, blast: 6, jet: J(12500, 900, .018, 0.0155, .16, 2, 150, .8), boom: { f0: 170, f1: 58, ft: .016, d: 0.05, g: 1.6, n: .55 }, crack: { t: .002, w: .100, n: 32, g: .5, f: 5900, h: .20 }, refl: 0.56, pf: 3000, eq: [[2700, 3], [95, 3], [520, -3.5]], hp: 36, drive: 0.9, d2: 1.2 }
  };
})();

/* Silaha özel mekanizma sesleri. Anahtar: olay_silah. Her ses gerçek parçanın malzemesinden kurulur. */
(function () {
  const { hit, rub, spring, mk } = SYN, S = {}, d = (k, len, pk, f, n = 2) => { S[k] = { len, pk, f, n }; };
  // Glock: polimer gövde, ince çelik sürgü
  d('magout_glock', .26, .40, a => { hit(a, 0, 'ince', .35, { p: .9, k: 2 }); rub(a, .012, .10, .20, 2100); hit(a, .03, 'polimer', .35, { p: 1.3, k: 3, w: .03 }); });
  d('magin_glock', .30, .62, a => { hit(a, 0, 'polimer', .35, { p: 1.4, k: 3, w: .012 }); rub(a, .006, .075, .22, 1900); hit(a, .084, 'polimer', 1, { p: .95, k: 5, th: 150, tg: .8 }); hit(a, .087, 'ince', .5, { p: .7, k: 3 }); });
  d('slidef_glock', .26, .74, a => { hit(a, 0, 'ince', .4, { p: 1.1, k: 2 }); rub(a, .003, .022, .5, 3400); hit(a, .027, 'celik', 1, { p: 1.12, k: 6, w: .005, th: 260, tg: .5 }); spring(a, .027, .030, .05, 980); });
  d('dry_glock', .14, .40, a => { hit(a, 0, 'polimer', .3, { p: 2, k: 2 }); hit(a, .006, 'ince', .9, { p: 1.1, k: 3, w: .002 }); });
  // Python: büyük çelik parçalar, uzun çınlama
  d('cylo_python', .28, .48, a => { hit(a, 0, 'celik', .6, { p: 1.35, k: 2 }); rub(a, .02, .06, .10, 3000); hit(a, .085, 'celik', .9, { p: .92, k: 4, r: 1.5 }); });
  d('rod_python', .34, .50, a => { rub(a, 0, .045, .25, 2400); hit(a, .045, 'celik', .8, { p: .85, k: 4, r: 1.3 }); hit(a, .05, 'ince', .6, { p: 1.2, k: 6, w: .05 }); rub(a, .11, .05, .12, 2800); });
  d('magin_python', .30, .55, a => { hit(a, 0, 'ince', .5, { p: 1, k: 6, w: .025 }); rub(a, .01, .06, .22, 2000); hit(a, .075, 'celik', .8, { p: 1, k: 5, w: .010 }); hit(a, .13, 'polimer', .5, { p: 1.5, k: 2 }); });
  d('cylc_python', .30, .78, a => { hit(a, 0, 'celik', 1, { p: .78, k: 5, w: .004, r: 1.6, th: 210 }); hit(a, .010, 'ince', .5, { p: .9, k: 2 }); });
  d('cock_python', .16, .34, a => { hit(a, 0, 'ince', .6, { p: 1.05, k: 2 }); rub(a, .005, .035, .08, 3600); hit(a, .046, 'celik', .7, { p: 1.5, k: 2 }); });
  d('dry_python', .20, .55, a => { hit(a, 0, 'celik', 1, { p: 1.25, k: 3, w: .002, r: 1.2, th: 320, tg: .3 }); });
  // MP5: preslenmiş sac gövde, kurma kolu tokadı
  d('magout_mp5', .28, .46, a => { hit(a, 0, 'ince', .4, { p: .8, k: 2 }); rub(a, .015, .09, .28, 2500); hit(a, .02, 'sac', .4, { p: 1.7, k: 4, w: .05 }); });
  d('magin_mp5', .32, .66, a => { hit(a, 0, 'sac', .35, { p: 1.8, k: 3, w: .02 }); rub(a, .01, .075, .28, 2300); hit(a, .090, 'sac', 1, { p: 1.35, k: 5, th: 200, tg: .6 }); hit(a, .098, 'ince', .5, { p: .85, k: 2 }); });
  d('boltb_mp5', .34, .68, a => { hit(a, 0, 'sac', .45, { p: 1.7, k: 3 }); rub(a, .006, .12, .55, 2700); hit(a, .128, 'sac', .9, { p: 1.45, k: 4 }); hit(a, .150, 'ince', .6, { p: .75, k: 2 }); });
  d('boltf_mp5', .34, .88, a => { hit(a, 0, 'polimer', .4, { p: 1.6, k: 2, th: 160 }); rub(a, .004, .030, .6, 3000); hit(a, .036, 'sac', 1, { p: 1.25, k: 7, w: .008, r: 1.4, th: 230, tg: .6 }); spring(a, .036, .040, .06, 720); });
  d('dry_mp5', .16, .44, a => { hit(a, 0, 'celik', .9, { p: 1.45, k: 3 }); hit(a, .002, 'sac', .35, { p: 2, k: 2 }); });
  // M4: alüminyum gövde, tampon yayı
  d('magout_m4', .26, .42, a => { hit(a, 0, 'alu', .45, { p: 1.6, k: 2 }); rub(a, .010, .085, .20, 2000); hit(a, .02, 'alu', .3, { p: 1.3, k: 4, w: .05 }); });
  d('magin_m4', .32, .66, a => { hit(a, 0, 'alu', .35, { p: 1.5, k: 3, w: .015 }); rub(a, .008, .07, .22, 1900); hit(a, .083, 'alu', 1, { p: .92, k: 5, th: 175, tg: .8 }); hit(a, .089, 'ince', .6, { p: .8, k: 2 }); });
  d('slidef_m4', .50, .82, a => { hit(a, 0, 'alu', .5, { p: 1.4, k: 2 }); rub(a, .004, .034, .4, 2600); hit(a, .040, 'celik', 1, { p: .82, k: 6, w: .006, th: 210, tg: .7 }); hit(a, .042, 'alu', .6, { p: 1, k: 3 }); spring(a, .010, .11, .16, 405); });
  d('dry_m4', .18, .44, a => { hit(a, 0, 'celik', .9, { p: 1.3, k: 3 }); hit(a, .003, 'alu', .5, { p: 1.4, k: 2 }); spring(a, .004, .05, .04, 900); });
  // AKM: kalın sac, ağır sürgü taşıyıcı, tok ve kaba
  d('magout_ak', .32, .55, a => { hit(a, 0, 'sac', .7, { p: 1.0, k: 3, w: .008 }); rub(a, .02, .07, .20, 1700); hit(a, .055, 'sac', .5, { p: 1.2, k: 4, w: .04 }); });
  d('magin_ak', .36, .82, a => { hit(a, 0, 'sac', .7, { p: 1.05, k: 3, w: .006, th: 170 }); rub(a, .01, .06, .18, 1600); hit(a, .098, 'sac', 1, { p: .78, k: 6, w: .006, r: 1.3, th: 140, tg: .9 }); hit(a, .104, 'celik', .5, { p: 1, k: 2 }); });
  d('boltb_ak', .36, .80, a => { hit(a, 0, 'celik', .5, { p: .85, k: 3 }); rub(a, .006, .095, .60, 1900, { gr: .02 }); hit(a, .105, 'sac', 1, { p: .85, k: 6, w: .008, r: 1.4, th: 130, tg: .6 }); });
  d('boltf_ak', .40, .95, a => { rub(a, 0, .045, .55, 2100, { gr: .02 }); hit(a, .050, 'agir', 1, { p: 1.1, k: 6, w: .006, r: 1.2, th: 160, tg: .9 }); hit(a, .052, 'sac', .9, { p: .80, k: 7, w: .012, r: 1.7 }); });
  d('sel_ak', .16, .60, a => { rub(a, 0, .04, .35, 2600); hit(a, .042, 'sac', 1, { p: 1.5, k: 4, r: 1.2 }); });
  d('dry_ak', .20, .55, a => { hit(a, 0, 'celik', .9, { p: .95, k: 3, th: 260, tg: .3 }); hit(a, .002, 'sac', .7, { p: 1.3, k: 4 }); });
  // 870: çift eylem çubukları, çelik gövde: şak-şuk
  d('pumpb_r870', .34, .92, a => { hit(a, 0, 'agir', .5, { p: 1.5, k: 3 }); rub(a, .004, .095, .75, 1500, { gr: .022 }); hit(a, .10, 'agir', 1, { p: .95, k: 7, w: .010, r: 1.2, th: 125, tg: .9 }); hit(a, .108, 'celik', .5, { p: .9, k: 4, w: .012 }); });
  d('pumpf_r870', .36, .98, a => { rub(a, 0, .085, .75, 1850, { gr: .022 }); hit(a, .055, 'polimer', .35, { p: 1.4, k: 3, w: .02 }); hit(a, .090, 'agir', 1, { p: 1.18, k: 7, w: .007, r: 1.25, th: 150, tg: .9 }); hit(a, .101, 'celik', .75, { p: 1.05, k: 4 }); });
  d('shell_r870', .30, .60, a => { hit(a, 0, 'polimer', .5, { p: 1.1, k: 3, w: .01 }); rub(a, .01, .075, .30, 1300); spring(a, .02, .035, .05, 520); hit(a, .098, 'celik', .85, { p: 1.1, k: 4, w: .005 }); });
  d('dry_r870', .20, .52, a => { hit(a, 0, 'celik', .9, { p: 1, k: 3, th: 230, tg: .4 }); });
  // R700: yağlı, sıkı toleranslı sürgü
  d('boltup_r700', .20, .52, a => { rub(a, 0, .05, .12, 3400); hit(a, .028, 'celik', .8, { p: 1.0, k: 3, r: .8 }); hit(a, .052, 'ince', .4, { p: 1, k: 2 }); });
  d('boltdn_r700', .22, .62, a => { rub(a, 0, .05, .14, 3000); hit(a, .050, 'celik', 1, { p: .80, k: 4, r: .9, th: 190, tg: .5 }); });
  d('boltb_r700', .30, .66, a => { rub(a, 0, .13, .55, 3600, { gr: .006, q: 1.2 }); hit(a, .132, 'celik', .9, { p: .86, k: 4, th: 180, tg: .4 }); });
  d('boltf_r700', .30, .62, a => { rub(a, 0, .14, .50, 3900, { gr: .006, q: 1.2 }); hit(a, .06, 'ince', .4, { p: .9, k: 3, w: .02 }); hit(a, .142, 'celik', .7, { p: .95, k: 3 }); });
  d('magout_r700', .28, .46, a => { hit(a, 0, 'celik', .5, { p: 1.2, k: 2 }); rub(a, .012, .085, .2, 2000); });
  d('magin_r700', .32, .66, a => { rub(a, 0, .07, .22, 1800); hit(a, .080, 'celik', 1, { p: .75, k: 5, th: 165, tg: .7 }); hit(a, .09, 'ince', .4, { p: .9, k: 2 }); });
  d('dry_r700', .16, .46, a => { hit(a, 0, 'celik', 1, { p: 1.5, k: 2, r: .6, th: 300, tg: .2 }); });
  // ortak
  d('sel', .10, .34, a => { hit(a, 0, 'ince', .8, { p: .95, k: 2, w: .003 }); hit(a, .004, 'alu', .4, { p: 1.6, k: 2 }); });
  d('trig', .08, .20, a => hit(a, 0, 'ince', 1, { p: 1.4, k: 2, w: .002 }));
  d('magdrop', .36, .58, a => { hit(a, 0, 'sac', .8, { p: 1.15, k: 5, w: .010, th: 180, tg: .5 }); hit(a, .075, 'sac', .4, { p: 1.35, k: 4, w: .02 }); }, 3);
  d('magdropp', .34, .50, a => { hit(a, 0, 'polimer', 1, { p: 1.2, k: 5, w: .010, th: 170, tg: .6 }); hit(a, .07, 'polimer', .4, { p: 1.5, k: 3, w: .02 }); }, 3);
  // yakın kovan: tek vuruş (sekmeleri fizik sayar)
  const cas = (k, f, dc, g) => d(k, .20, g, a => { const M = [[1, 1], [1.58, .7], [2.37, .5], [2.92, .35], [3.9, .22]]; const q = f * (.92 + SYN.rn() * .16); for (const [m, A] of M) { const w = Math.PI * 2 * q * m / SYN.SR, ph = SYN.rn() * 6; if (q * m > 17000) continue; for (let i = 0; i < a.length; i++) { const e = Math.exp(-i / (dc / Math.sqrt(m) * SYN.SR)); if (e < 1e-3) break; a[i] += A * e * Math.sin(w * i + ph) * Math.min(1, i / 8) * (.8 + .2 * Math.sin(i * .004 * m)); } } hit(a, 0, 'ince', .5, { p: 1.3, k: 3, w: .004, r: .5 }); }, 5);
  cas('brass_c9', 5200, .022, .34); cas('brass_c357', 4300, .026, .36); cas('brass_c556', 4650, .032, .36); cas('brass_c762', 3700, .024, .36); cas('brass_c308', 3150, .040, .40); d('brass_c12', .16, .34, a => { hit(a, 0, 'polimer', .9, { p: 1.3, k: 4, w: .008 }); hit(a, .001, 'ince', .35, { p: .8, k: 2 }); }, 4);
  SYN.FX = S; SYN.fx = (k, v) => { const q = S[k]; let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 100003; SYN.seed(h + v * 101); const a = mk(q.len); q.f(a); return SYN.fade(SYN.norm(a, q.pk)); };
})();
return SYN;
};
const SYN = SYN_F();
