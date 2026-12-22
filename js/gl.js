'use strict';
/* Küçük WebGL2 motoru: MSAA HDR, 3 kademeli gölge, küp haritadan yansıma, SSAO, bloom, dürbün için ikinci görüntü. */
class Renderer {
  /* Programlar sayfa yüklenirken hep birlikte derlenmeye başlar (basla), sayfa donmadan beklenir (bekle), sonra kurulur. */
  static basla(cv) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!gl) throw new Error('WebGL2 yok');
    const ext = gl.getExtension('KHR_parallel_shader_compile'), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, st = (v, f) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, a, b }; };
    const H = GLSL.head, K = H + '#define SKIN\n', vs = H + GLSL.vert, vk = K + GLSL.vert, Z = GLSL.noise + GLSL.sky + GLSL.light, L = H + Z, F = z => H + 'const float uZ=' + z + ';\n' + GLSL.full;
    return Renderer.ilk = { cv, gl, ext, pr: {
      main: st(vs, L + GLSL.frag), skin: st(vk, K + Z + GLSL.frag), dep: st(vs, H + GLSL.noise + GLSL.depthFrag), depSkin: st(vk, H + GLSL.noise + GLSL.depthFrag), sky: st(F('1.'), H + GLSL.noise + GLSL.sky + GLSL.skyFrag),
      env: st(F('0.'), H + GLSL.noise + GLSL.sky + GLSL.envFrag), pre: st(F('0.'), H + GLSL.preFrag), part: st(H + GLSL.partVert, H + GLSL.noise + GLSL.sky + GLSL.partFrag), glass: st(vs, L + GLSL.glassFrag),
      ao: st(F('0.'), H + GLSL.aoFrag), aob: st(F('0.'), H + GLSL.aoBlur), comb: st(F('0.'), H + GLSL.combFrag), down: st(F('0.'), H + GLSL.downFrag), up: st(F('0.'), H + GLSL.upFrag), post: st(F('0.'), H + GLSL.postFrag)
    } };
  }
  static async bekle() { const q = Renderer.ilk; if (!q || !q.ext) return; const t0 = performance.now(); while (performance.now() - t0 < 60000 && !q.gl.isContextLost() && Object.values(q.pr).some(x => !q.gl.getProgramParameter(x.p, q.ext.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 30)); }
  constructor(cv) {
    const q = Renderer.ilk && Renderer.ilk.cv === cv ? Renderer.ilk : Renderer.basla(cv), gl = this.gl = q.gl; this.cv = cv;
    this.fx = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear'); const an = gl.getExtension('EXT_texture_filter_anisotropic'); this.aniso = an ? [an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT))] : null;
    this.units = { uTex: 0, uS0: 1, uS1: 2, uS2: 3, uEnv: 4, uIrr: 5, uNz: 6, uSrc: 7, uD: 8, uA: 9, uH: 10, uB: 11, uL: 12 };
    this.pr = {}; for (const k in q.pr) this.pr[k] = this.prog(q.pr[k]);
    this.empty = gl.createVertexArray(); this.white = this.tex2(1, 1, new Uint8Array([255, 255, 255, 255])); this.noise(); this.sunD = V.norm([-.60, .66, .55]); this.sunC = [3.55, 3.12, 2.55]; this.wind = [0, 0, 0]; this.time = 0; this.scale = 1; this.msaa = 4; this.exp = .92;
    this.sm = [0, 1, 2].map(() => this.shadowMap(2048)); this.smM = [M.id(), M.id(), M.id()]; this.flash = [0, 0, 0, 0];
    this.quad = this.geom((() => { const m = new Mesh(); m.face([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [0, 0, 1]); return m; })());
    gl.enable(gl.DEPTH_TEST); this.farDirty = true;
  }
  prog({ p, a, b }) {
    const gl = this.gl;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const e = (gl.getShaderInfoLog(a) || '') + (gl.getShaderInfoLog(b) || '') + gl.getProgramInfoLog(p); console.error(e); throw new Error('Shader: ' + e.slice(0, 600)); }
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); gl.useProgram(p); for (let i = 0; i < n; i++) { const q = gl.getActiveUniform(p, i), k = q.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, q.name), t: q.type }; if (k in this.units) gl.uniform1i(u[k].l, this.units[k]); } return { p, u };
  }
  use(p, o) { const gl = this.gl; if (this.cur !== p) { gl.useProgram(p.p); this.cur = p; } if (o) this.set(o); return p; }
  set(o) { const gl = this.gl, u = this.cur.u; for (const k in o) { const q = u[k]; if (!q) continue; const v = o[k]; switch (q.t) { case gl.FLOAT: gl.uniform1f(q.l, v); break; case gl.INT: case gl.BOOL: gl.uniform1i(q.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(q.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(q.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(q.l, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(q.l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(q.l, false, v); break; } } }
  bind(unit, tex, target) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + this.units[unit]); gl.bindTexture(target || gl.TEXTURE_2D, tex); }
  tex2(w, h, data, o = {}) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, o.i || gl.RGBA8, w, h, 0, o.f || gl.RGBA, o.t || gl.UNSIGNED_BYTE, data || null); const fl = o.fl || gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fl); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fl); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  canvasTex(c, old) { const gl = this.gl, t = old || gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); if (!old) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, ...this.aniso); } return t; }
  noise() { const gl = this.gl, d = new Uint8Array(64 * 64 * 64 * 4); srand(4242); for (let i = 0; i < d.length; i++) d[i] = rnd() * 256; const t = this.nz = gl.createTexture(); this.bind('uNz', t, gl.TEXTURE_3D); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 64, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  geom(m, skin) {
    const gl = this.gl, n = m.p.length / 3, B = new ArrayBuffer(n * 40), f = new Float32Array(B), b = new Uint8Array(B);
    for (let i = 0; i < n; i++) { const o = i * 10, k = i * 40 + 32; for (let j = 0; j < 3; j++) { f[o + j] = m.p[i * 3 + j]; f[o + 3 + j] = m.n[i * 3 + j]; } f[o + 6] = m.uv[i * 2]; f[o + 7] = m.uv[i * 2 + 1]; for (let j = 0; j < 4; j++) { b[k + j] = clamp(Math.round(m.c[i * 4 + j]), 0, 255); b[k + 4 + j] = clamp(Math.round(m.q[i * 4 + j]), 0, 255); } }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, B, gl.STATIC_DRAW);
    [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 2, gl.FLOAT, false, 24], [3, 4, gl.UNSIGNED_BYTE, true, 32], [4, 4, gl.UNSIGNED_BYTE, true, 36]].forEach(a => { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], a[2], a[3], 40, a[4]); });
    if (skin) { [[8, skin.b], [9, skin.w]].forEach(([l, d]) => { const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 0, 0); }); }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(m.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: m.i.length, vb, ib, bounds: m.bounds() };
  }
  /* örneklenmiş kopya: aynı köşe verisi + kopya başına konum/dönüş/renk */
  inst(m, max) { const gl = this.gl, g = m.vao ? null : this.geom(m); const o = g; gl.bindVertexArray(o.vao); o.ib2 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, o.ib2); gl.bufferData(gl.ARRAY_BUFFER, max * 48, gl.DYNAMIC_DRAW); [5, 6, 7].forEach((l, i) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null); o.data = new Float32Array(max * 12); o.max = max; o.count = 0; return o; }
  upInst(o, c) { const gl = this.gl; o.count = c; if (!c) return; gl.bindBuffer(gl.ARRAY_BUFFER, o.ib2); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.data, 0, c * 12); }
  shadowMap(s) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, s, s, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(a => gl.texParameteri(gl.TEXTURE_2D, a[0], a[1])); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t, f, s }; }
  colorT(w, h, i) { const gl = this.gl, k = i === 'r' ? { i: this.fx ? gl.RG16F : gl.RG8, f: gl.RG, t: this.fx ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE } : { i: this.fx ? gl.RGBA16F : gl.RGBA8, f: gl.RGBA, t: this.fx ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE }, t = this.tex2(w, h, null, k), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
  target(w, h, sm) {
    const gl = this.gl, o = this.colorT(w, h); o.d = this.tex2(w, h, null, { i: gl.DEPTH_COMPONENT24, f: gl.DEPTH_COMPONENT, t: gl.UNSIGNED_INT, fl: gl.NEAREST }); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, o.d, 0);
    o.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o.ms); const s = Math.min(sm, gl.getParameter(gl.MAX_SAMPLES)); o.rb = [[gl.COLOR_ATTACHMENT0, this.fx ? gl.RGBA16F : gl.RGBA8], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]].map(([a, f]) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; }); return o;
  }
  freeT(o) { if (!o) return; const gl = this.gl;[o.t, o.d].forEach(t => t && gl.deleteTexture(t));[o.f, o.ms].forEach(f => f && gl.deleteFramebuffer(f)); (o.rb || []).forEach(r => gl.deleteRenderbuffer(r)); }
  resolve(o) { const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, o.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, o.f); gl.blitFramebuffer(0, 0, o.w, o.h, 0, 0, o.w, o.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
  resize(force) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * this.scale, w = Math.max(320, Math.round(this.cv.clientWidth * dpr)), h = Math.max(200, Math.round(this.cv.clientHeight * dpr)); if (!force && w === this.w && h === this.h) return; this.w = this.cv.width = w; this.h = this.cv.height = h;
    this.freeT(this.main); this.freeT(this.ao1); this.freeT(this.ao2); this.freeT(this.comb); (this.bl || []).forEach(b => { this.freeT(b.a); this.freeT(b.b); });
    this.main = this.target(w, h, this.msaa); const hw = w >> 1, hh = h >> 1; this.ao1 = this.colorT(hw, hh, 'r'); this.ao2 = this.colorT(hw, hh, 'r'); this.comb = this.colorT(w, h); this.bl = []; let a = hw, b = hh; for (let i = 0; i < 6 && b > 6; i++) { this.bl.push({ a: this.colorT(a, b), b: this.colorT(a, b) }); a >>= 1; b >>= 1; }
    if (!this.scope) this.scope = this.target(1024, 1024, 4);
  }
  full(p, fb, w, h, o) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); this.use(p, o); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  buildEnv() {
    const gl = this.gl, FM = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
    const cube = (s, lv) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, lv, this.fx ? gl.RGBA16F : gl.RGBA8, s, s); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; }; const fb = gl.createFramebuffer();
    const draw = (t, l, s, p, o) => { for (let i = 0; i < 6; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, l); this.full(p, fb, s, s, { ...o, uF: FM[i] }); } };
    gl.disable(gl.DEPTH_TEST); const src = cube(256, 9); this.bind('uNz', this.nz, gl.TEXTURE_3D); draw(src, 0, 256, this.pr.env, { uSunD: this.sunD, uSunC: this.sunC, uTime: 40 }); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_CUBE_MAP, src); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    this.env = cube(256, 6); this.irr = cube(16, 1); this.bind('uSrc', src, gl.TEXTURE_CUBE_MAP); for (let l = 0; l < 6; l++) draw(this.env, l, 256 >> l, this.pr.pre, { uR: Math.max(.03, l / 5), uMode: 0 }); draw(this.irr, 0, 16, this.pr.pre, { uR: 1, uMode: 1 }); gl.deleteFramebuffer(fb); gl.enable(gl.DEPTH_TEST);
  }
  lightView(c, r, depth) { const f = this.sunD, x = V.norm(V.cross([0, 1, 0], f)), y = V.cross(f, x), tx = 2 * r / 2048, q = [Math.round(V.dot(c, x) / tx) * tx, Math.round(V.dot(c, y) / tx) * tx, V.dot(c, f)]; const v = [x[0], y[0], f[0], 0, x[1], y[1], f[1], 0, x[2], y[2], f[2], 0, -q[0], -q[1], -q[2], 1]; return M.mul(M.ortho(-r, r, -r, r, -depth, depth), v); }
  drawItems(list, sk, st) {
    const gl = this.gl; for (const it of list) {
      if (it.hide || (st && !(it.sh & st)) || (it.g.data && !it.g.count)) continue; const p = it.bones ? sk[1] : sk[0]; if (this.cur !== p) this.use(p, this.fr); this.set({ uM: it.m || M.idc }); if (it.bones) gl.uniformMatrix4fv(this.cur.u.uBn.l, false, it.bones); if (it.tex !== this.lt) { this.bind('uTex', it.tex || this.white); this.lt = it.tex; }
      gl.bindVertexArray(it.g.vao); if (it.g.data) gl.drawElementsInstanced(gl.TRIANGLES, it.g.n, gl.UNSIGNED_INT, 0, it.g.count); else { gl.vertexAttrib4f(5, 0, 0, 0, 1); gl.vertexAttrib4f(6, 0, 0, 0, 1); gl.vertexAttrib4f(7, 1, 1, 1, 1); gl.drawElements(gl.TRIANGLES, it.g.n, gl.UNSIGNED_INT, 0); }
    }
  }
  shadows(world, view, eye) {
    const gl = this.gl, bias = [.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]; gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2.5);
    const C = [[[eye[0], eye[1] - .45, eye[2] - .75], 1.9, 9], [[0, 1, -13], 21, 70], [[0, 2, -70], 95, 220]];
    for (let i = 0; i < 3; i++) { if (i === 2 && !this.farDirty) continue; const vp = this.lightView(...C[i]); this.smM[i] = M.mul(bias, vp); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sm[i].f); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); this.cur = null; this.fr = { uVP: vp, uT: this.time, uWind: this.wind }; this.lt = 0; this.drawItems(world, [this.pr.dep, this.pr.depSkin], 1 << i); if (i === 0) this.drawItems(view, [this.pr.dep, this.pr.depSkin], 1); }
    this.farDirty = false; gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  pass(fb, w, h, cam, lists, parts, glass) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); const vp = cam.vp; this.cur = null; this.lt = 0;
    this.fr = { uVP: vp, uEye: cam.eye, uSunD: this.sunD, uSunC: this.sunC, uS0m: this.smM[0], uS1m: this.smM[1], uS2m: this.smM[2], uFlash: this.flash, uTime: this.time, uT: this.time, uWind: this.wind, uFog: .0011 };
    ['uS0', 'uS1', 'uS2'].forEach((k, i) => this.bind(k, this.sm[i].t)); this.bind('uEnv', this.env, gl.TEXTURE_CUBE_MAP); this.bind('uIrr', this.irr, gl.TEXTURE_CUBE_MAP); this.bind('uNz', this.nz, gl.TEXTURE_3D);
    for (const l of lists) this.drawItems(l, [this.pr.main, this.pr.skin]);
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false); this.use(this.pr.sky, { ...this.fr, uIVP: cam.ivp }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (const it of glass) { if (it.hide) continue; if (it.mode === 2) { gl.disable(gl.BLEND); gl.depthMask(true); } this.use(this.pr.glass, this.fr); this.set({ uMode: it.mode, uM: it.m || M.idc, ...(it.u || {}) }); this.bind('uTex', it.tex || this.white); this.lt = -1; gl.bindVertexArray(it.g.vao); if (it.g.data) { if (it.g.count) gl.drawElementsInstanced(gl.TRIANGLES, it.g.n, gl.UNSIGNED_INT, 0, it.g.count); } else { gl.vertexAttrib4f(5, 0, 0, 0, 1); gl.vertexAttrib4f(6, 0, 0, 0, 1); gl.vertexAttrib4f(7, 1, 1, 1, 1); gl.drawElements(gl.TRIANGLES, it.g.n, gl.UNSIGNED_INT, 0); } if (it.mode === 2) { gl.enable(gl.BLEND); gl.depthMask(false); } }
    if (parts.count) { this.use(this.pr.part, this.fr); this.set({ uCx: [cam.v[0], cam.v[4], cam.v[8]], uCy: [cam.v[1], cam.v[5], cam.v[9]] }); gl.bindVertexArray(parts.vao); gl.drawElementsInstanced(gl.TRIANGLES, parts.n, gl.UNSIGNED_INT, 0, parts.count); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.bindVertexArray(null);
  }
  cam(m, fovy, asp, n = .02, f = 1600) { const v = M.invR(m), p = M.persp(fovy, asp, n, f), rot = v.slice(); rot[12] = rot[13] = rot[14] = 0; const t = Math.tan(fovy / 2), eye = M.pos(m); /* NDC → uzak düzlem noktası */ const w = 1 / f, inv = [m[0] * t * asp, m[1] * t * asp, m[2] * t * asp, 0, m[4] * t, m[5] * t, m[6] * t, 0, 0, 0, 0, 0, -m[8] + eye[0] * w, -m[9] + eye[1] * w, -m[10] + eye[2] * w, w]; return { m, v, p, vp: M.mul(p, v), ivp: inv, eye, fovy, asp, n, f }; }
  frame(s) {
    const gl = this.gl; this.resize(); this.shadows(s.world, s.view, s.cam.eye);
    if (s.scope) { this.pass(this.scope.ms, 1024, 1024, s.scope, [s.world], s.parts, s.wglass); this.resolve(this.scope); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, this.scope.t); }
    this.pass(this.main.ms, this.w, this.h, s.cam, [s.view, s.world], s.parts, [...s.wglass, ...s.vglass]); this.resolve(this.main);
    gl.disable(gl.DEPTH_TEST); const c = s.cam, t = Math.tan(c.fovy / 2), pr = [t * c.asp, t, (c.f + c.n) / (c.n - c.f), 2 * c.f * c.n / (c.n - c.f)], px = [1 / this.w, 1 / this.h], hp = [1 / this.ao1.w, 1 / this.ao1.h];
    this.bind('uD', this.main.d); this.full(this.pr.ao, this.ao1.f, this.ao1.w, this.ao1.h, { uPr: pr, uPx: px }); this.bind('uA', this.ao1.t); this.full(this.pr.aob, this.ao2.f, this.ao2.w, this.ao2.h, { uPx: hp });
    this.bind('uA', this.ao2.t); this.bind('uH', this.main.t); this.full(this.pr.comb, this.comb.f, this.w, this.h, { uPr: pr, uPx: px, uDof: [s.dof || 0, s.focus || .6, this.h * .013] });
    let src = this.comb.t, sw = this.w, sh = this.h; this.bl.forEach((b, i) => { this.bind('uH', src); this.full(this.pr.down, b.a.f, b.a.w, b.a.h, { uPx: [1 / sw, 1 / sh], uK: i ? 0 : 1 }); src = b.a.t; sw = b.a.w; sh = b.a.h; });
    let low = this.bl[this.bl.length - 1].a; for (let i = this.bl.length - 2; i >= 0; i--) { const b = this.bl[i]; this.bind('uH', b.a.t); this.bind('uL', low.t); this.full(this.pr.up, b.b.f, b.b.w, b.b.h, { uPx: [1 / low.w, 1 / low.h] }); low = b.b; }
    this.bind('uH', this.comb.t); this.bind('uB', low.t); this.full(this.pr.post, null, this.w, this.h, { uTime: this.time % 10, uExp: this.exp, uRes: [this.w, this.h], uSup: s.sup || 0 }); gl.enable(gl.DEPTH_TEST);
  }
}
M.idc = M.id();
try { Renderer.basla(document.getElementById('c')); } catch { /* hata Game kurulurken gösterilir */ }
