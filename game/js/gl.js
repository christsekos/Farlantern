// Thin WebGL2 layer: programs with reflected uniforms, textures, render targets.
export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float')) return null;
  gl.getExtension('OES_texture_float_linear'); const clip = gl.getExtension('EXT_clip_control');
  if (clip) clip.clipControlEXT(clip.LOWER_LEFT_EXT, clip.ZERO_TO_ONE_EXT);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic'), par = gl.getExtension('KHR_parallel_shader_compile');
  const g = { gl, z01: !!clip, aniso, common: {}, cur: null };
  const dbg = gl.getExtension('WEBGL_debug_renderer_info'); g.gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';

  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  g.waiting = new Set(); // programs asked for and not finished yet
  g.program = (name, vs, fs) => { const p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); const P = { name, p, v, f, src: [vs, fs], ready: false }; g.waiting.add(P); return P; };
  g.done = P => !par || gl.getProgramParameter(P.p, par.COMPLETION_STATUS_KHR);
  g.finish = P => { g.waiting.delete(P);
    if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { const m = [gl.getShaderInfoLog(P.v), gl.getShaderInfoLog(P.f), gl.getProgramInfoLog(P.p)].filter(Boolean).join('\n'); throw new Error(P.name + ': ' + m); }
    P.u = []; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(P.p);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i), nm = a.name.replace('[0]', ''), loc = gl.getUniformLocation(P.p, a.name), e = { nm, loc, type: a.type, size: a.size, unit: -1 }; if (TEX[a.type]) { e.unit = unit; gl.uniform1i(loc, unit++); } P.u.push(e); }
    P.ready = true;
  };
  const T2 = gl.TEXTURE_2D, T3 = gl.TEXTURE_3D, TA = gl.TEXTURE_2D_ARRAY, TC = gl.TEXTURE_CUBE_MAP;
  const TEX = { [gl.SAMPLER_2D]: T2, [gl.SAMPLER_3D]: T3, [gl.SAMPLER_CUBE]: TC, [gl.SAMPLER_2D_ARRAY]: TA, [gl.SAMPLER_2D_ARRAY_SHADOW]: TA, [gl.SAMPLER_2D_SHADOW]: T2 };
  // Uniform values come from the call first, then from g.common.
  g.use = (P, U = {}) => {
    gl.useProgram(P.p); g.cur = P; const C = g.common;
    for (const e of P.u) {
      const v = U[e.nm] !== undefined ? U[e.nm] : C[e.nm];
      if (v === null) continue; /* said on purpose: not used this time */ if (v === undefined) { if (!e.warned) { e.warned = 1; console.warn('unset uniform', P.name, e.nm); } continue; }
      if (e.unit >= 0) { gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(TEX[e.type], v.t || v); continue; }
      switch (e.type) {
        case gl.FLOAT: e.size > 1 ? gl.uniform1fv(e.loc, v) : gl.uniform1f(e.loc, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(e.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(e.loc, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(e.loc, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(e.loc, v); break;
        case gl.INT_VEC2: gl.uniform2iv(e.loc, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(e.loc, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e.loc, false, v); break;
      }
    }
  };
  const FMT = { rgba8: ['RGBA8', 'RGBA', 'UNSIGNED_BYTE'], rgb10: ['RGB10_A2', 'RGBA', 'UNSIGNED_INT_2_10_10_10_REV'], rgba16f: ['RGBA16F', 'RGBA', 'HALF_FLOAT'], rgba32f: ['RGBA32F', 'RGBA', 'FLOAT'], rg32f: ['RG32F', 'RG', 'FLOAT'], r32f: ['R32F', 'RED', 'FLOAT'], r8: ['R8', 'RED', 'UNSIGNED_BYTE'], d32: ['DEPTH_COMPONENT32F', 'DEPTH_COMPONENT', 'FLOAT'], d24: ['DEPTH_COMPONENT24', 'DEPTH_COMPONENT', 'UNSIGNED_INT'] };
  g.tex = (k, fmt, w, h, o = {}) => {
    const t = gl.createTexture(), tg = { '2d': T2, '3d': T3, arr: TA, cube: TC }[k], [a, b, c] = FMT[fmt]; gl.bindTexture(tg, t);
    const lv = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
    if (k === '3d' || k === 'arr') gl.texStorage3D(tg, lv, gl[a], w, h, o.d); else gl.texStorage2D(tg, lv, gl[a], w, h);
    const lin = o.near ? gl.NEAREST : gl.LINEAR; gl.texParameteri(tg, gl.TEXTURE_MAG_FILTER, lin); gl.texParameteri(tg, gl.TEXTURE_MIN_FILTER, o.mips ? gl.LINEAR_MIPMAP_LINEAR : lin);
    const wr = o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; for (const q of ['S', 'T', 'R']) gl.texParameteri(tg, gl['TEXTURE_WRAP_' + q], wr);
    if (o.cmp) { gl.texParameteri(tg, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(tg, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    if (o.aniso && aniso) gl.texParameterf(tg, aniso.TEXTURE_MAX_ANISOTROPY_EXT, o.aniso);
    return { t, tg, w, h, d: o.d, f: gl[b], ty: gl[c] };
  };
  g.fbo = (cols, depth, check = true) => { // checking waits for the graphics chip: skip it for a kind that was checked before
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    cols.forEach((c, i) => c.layer !== undefined ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, c.tex.t, 0, c.layer) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, c.face !== undefined ? gl.TEXTURE_CUBE_MAP_POSITIVE_X + c.face : T2, (c.tex || c).t, 0));
    if (depth) depth.layer !== undefined ? gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, depth.tex.t, 0, depth.layer) : gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, T2, depth.t, 0);
    gl.drawBuffers(cols.length ? cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]);
    if (!check) return f; const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer 0x' + st.toString(16));
    return f;
  };
  g.bind = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };
  const empty = gl.createVertexArray();
  g.fs = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  g.empty = empty;
  g.buf = (data, idx) => { const b = gl.createBuffer(), t = idx ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER; gl.bindBuffer(t, b); gl.bufferData(t, data, gl.STATIC_DRAW); return b; };
  // Standard model VAO, optionally with an instance stream (2 x vec4).
  g.model = (m, inst) => {
    const v = gl.createVertexArray(); gl.bindVertexArray(v); g.buf(new Uint8Array(m.vtx));
    [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.FLOAT, false, 12], [2, 4, gl.UNSIGNED_BYTE, true, 24], [3, 4, gl.UNSIGNED_BYTE, true, 28]].forEach(([l, n, t, nm, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, t, nm, 32, o); });
    g.buf(m.idx, true); const r = { v, n: m.n, it: m.idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    if (inst) { const f = new Float32Array(m.vtx.buffer || m.vtx, m.vtx.byteOffset || 0, (m.vtx.byteLength >> 5) * 8); let q = 0; for (let i = 0; i < f.length; i += 8) q = Math.max(q, f[i] * f[i] + f[i + 1] * f[i + 1] + f[i + 2] * f[i + 2]); r.rad = Math.sqrt(q); r.ib = gl.createBuffer(); r.cap = 0; r.cnt = 0; r.data = new Float32Array(64 * 8); gl.bindBuffer(gl.ARRAY_BUFFER, r.ib); for (const l of [4, 5]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l - 4) * 16); gl.vertexAttribDivisor(l, 1); } }
    gl.bindVertexArray(null); return r;
  };
  g.upload = r => { gl.bindBuffer(gl.ARRAY_BUFFER, r.ib); if (r.data.length * 4 > r.cap) { r.cap = r.data.length * 4; gl.bufferData(gl.ARRAY_BUFFER, r.cap, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, r.data, 0, r.cnt * 8); };
  // GPU timing per named pass. Off unless g.profile(frames) is called; resolves to milliseconds per pass.
  const tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'); let prof = null, open = null;
  g.mark = name => { if (!prof) return; if (open) { gl.endQuery(tq.TIME_ELAPSED_EXT); open = null; } if (name) { const q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); open = q; prof.q.push([name, q]); } else if (--prof.left <= 0) { const P = prof; prof = null; const poll = () => { if (P.q.some(([, q]) => !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))) return setTimeout(poll, 20); const o = {}; for (const [n, q] of P.q) { o[n] = (o[n] || 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 / P.n; gl.deleteQuery(q); } let t = 0; for (const k in o) { t += o[k]; o[k] = +o[k].toFixed(2); } P.ok({ ...o, total: +t.toFixed(2) }); }; setTimeout(poll, 50); } };
  g.profile = (n = 30) => new Promise(ok => { if (!tq) ok({ total: -1 }); else prof = { n, left: n, q: [], ok }; });
  g.free = r => { gl.deleteVertexArray(r.v); if (r.ib) gl.deleteBuffer(r.ib); };
  return g;
}
