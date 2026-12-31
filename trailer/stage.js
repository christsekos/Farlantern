// Runs inside the real game page. Stops the game's own clock and steps it at a fixed rate, with a directed camera.
// Nothing in the picture is painted on: every frame is the game's own renderer.
(async () => {
  const M = await import('./js/math.js'), { SPECIES } = await import('./js/creatures/species/index.js'), { hash, rng } = M, G = FL.G, R = G.R, W = G.W, P = G.player, S = G.ship, A = G.action, F = G.fauna;
  const { norm, sub, add, mul, mad, dot, cross, len, dist, flat, frame, rotAxis, clamp, mix, ss, sat, TAU } = M, DEG = TAU / 360;
  G.halt = true; G.pace = () => {}; G.save = () => {}; G.hideHud = true; G.set.fov = 0; G.set.hints = false; G.set.danger = 'off'; G.calm = false; R.dyn = 1; R.fade = 0; G.fadeTo = 0;
  const idle = () => ({ move: [0, 0], look: [0, 0], up: 0, down: 0, roll: 0, run: false, jump: false, boost: false, pulse: false, brake: false });
  const T = (window.T = { M, G, R, W, P, S, A, F, inp: idle(), cam: null, t: 0, u: 0, shots: {}, SPECIES });
  G.input.read = () => ({ ...idle(), ...T.inp }); G.input.enabled = true; G.input.lock = () => {}; G.eye.update = () => {}; const shake = G.shake.bind(G); G.shake = dt => { if (T.useShake) shake(dt); };
  const camP = P.camera.bind(P), camS = S.camera.bind(S), direct = orig => (cam, dt, inp) => { if (T.camera) { G.blend = null; T.camera(cam, dt); } else orig(cam, dt, inp); }; P.camera = direct(camP); S.camera = direct(camS);
  const upS = S.update.bind(S); S.update = (dt, inp) => { if (T.fly) { T.fly(dt); S.events.length = 0; S.t += dt; } else upS(dt, inp); };
  const ren = R.render.bind(R); R.render = (s, dt) => { if (T.shot.cam && T.shot.cam.ground) s.push = [0, -0.6, 0, T.shot.part ?? 1.9]; if (T.tweak) T.tweak(s); ren(s, dt); };
  const drawP = P.draw.bind(P); P.draw = dt => { if (!T.shot.noMe) drawP(dt); };
  const tempo = G.tempo.bind(G); G.tempo = dt => (T.slow ? tempo(dt) : dt);
  // ---- stage coordinates: x right, y above the anchor's ground, z ahead
  const D = (x, z) => { const a = T.a; return norm(mad(mad(a.d, a.r, x / a.b.R), a.f, z / a.b.R)); };
  T.D = D; T.H = (x, z) => W.surface(T.a.b, D(x, z)); T.at = (x, y, z) => W.at(T.a.b, D(x, z), T.a.h + y); T.gr = (x, y, z) => { const d = D(x, z); return W.at(T.a.b, d, W.surface(T.a.b, d) + y); };
  T.anchor = (b, d, f) => { d = norm(d); f = flat(f, d); T.a = { b, d, f, r: norm(cross(f, d)), h: W.surface(b, d) }; };
  T.head = (dx, dz) => norm(add(mul(T.a.r, dx), mul(T.a.f, dz)));
  T.sun = (el, az) => { const u = T.a.d, a = rotAxis(T.a.f, u, -az * DEG), r = norm(cross(a, u)); W.setSun(rotAxis(a, r, el * DEG), norm(add(mul(u, 0.35), r))); };
  // Smooth curve through keys [[u, value], ...]; values are numbers or vectors.
  const curve = (T.curve = (K, u) => {
    if (typeof K === 'function') return K(u, T.t); if (!Array.isArray(K) || !Array.isArray(K[0])) return K; if (K.length === 1 || u <= K[0][0]) return K[0][1]; const n = K.length; if (u >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (u > K[i + 1][0]) i++; const [a, p1] = K[i], [b, p2] = K[i + 1], h = b - a, k = (u - a) / h, g = (j, q) => { const l = K[Math.max(0, j - 1)], r = K[Math.min(n - 1, j + 1)], w = r[0] - l[0]; return (q(r[1]) - q(l[1])) / w; }, f = q => { const x = q(p1), y = q(p2), m = g(i, q) * h, o = g(i + 1, q) * h, k2 = k * k, k3 = k2 * k; return x * (2 * k3 - 3 * k2 + 1) + m * (k3 - 2 * k2 + k) + y * (3 * k2 - 2 * k3) + o * (k3 - k2); };
    return Array.isArray(p1) ? p1.map((_, c) => f(v => v[c])) : f(v => v);
  });
  const noise = (t, k) => Math.sin(t * 1.7 + k * 1.3) * 0.5 + Math.sin(t * 3.1 + k * 4.7) * 0.3 + Math.sin(t * 6.3 + k * 2.9) * 0.2;
  // spec: {eye, look (stage or world), fov, roll, ground, hand, world}
  T.shoot = c => (cam, dt) => {
    const u = T.u, at = c.ground ? T.gr : T.at, pt = v => { const q = curve(v, u); return typeof v === 'function' || c.world ? q : at(...q); }; let e = pt(c.eye), l = pt(c.look), b = T.a.b, up = W.dir(b, e); if (!c.free) { const d = W.dir(b, e), h = W.surface(b, d) + (c.clear ?? 0.35), y = len(sub(e, b.pos)) - b.R; if (y < h) e = W.at(b, d, h); }
    const q = (c.hand ?? 0.4) * 0.006; let f = norm(sub(l, e)); const r = norm(cross(f, up)), uu = cross(r, f); f = norm(add(f, add(mul(r, noise(T.t * 1.1, 1) * q), mul(uu, noise(T.t * 1.1, 2) * q)))); if (T.jolt > 1e-3) { const j = T.jolt ** 2, s = k => Math.sin(T.t * 61 + k * 2.1) * 0.6 + Math.sin(T.t * 97 + k * 5.3) * 0.4; f = norm(add(f, add(mul(r, s(1) * 0.03 * j), mul(uu, s(2) * 0.03 * j)))); e = add(e, mul(uu, s(3) * 0.12 * j)); }
    const ro = (curve(c.roll ?? 0, u) + noise(T.t, 3) * q * 40) * DEG; cam.pos = e; cam.f = frame(f, rotAxis(up, f, ro)); cam.fov = curve(c.fov ?? 55, u) * DEG;
  };
  // ---- scenery and life
  T.put = (x, z, dx = 0, dz = 1) => { P.place(T.a.b, D(x, z), T.head(dx, dz)); P.head = P.f; };
  T.species = id => { const k = F.kinds.find(k => k.def.id === id); if (k) return k; const b = T.a.b, def = SPECIES.find(s => s.id === id), seed = hash(b.seed, ...[...id].map(c => c.charCodeAt(0))) % 999983, sp = R.zoo.add(def, seed, { ...b.pal, glow: b.pal.glow || null, kind: b.kind }), K = F.traits(def, sp, b, 40 + F.kinds.length, rng(seed)); F.posture(K); K.key = b.key + '/' + id; K.name = def.name; K.latin = ''; K.p = 0; F.kinds.push(K); return K; };
  // A herd of n placed by hand; returns its animals.
  T.herd = (id, n, x, z, o = {}) => {
    const K = T.species(id), d = D(x, z), out = [], g = o.gap ?? K.r * 2.6 + 0.8, h = { T: K, C: null, key: 'cast/' + id + Math.random(), cull: false, gone: false, home: F.at(d, F.floor(K, d)), centre: F.at(d, F.floor(K, d)), up: d, members: [], r: rng(o.seed ?? 5), mode: K.group === 'ground' ? 'graze' : K.kind === 'flyer' ? 'soar' : 'roam', t: 1e9, next: 0, goal: null, water: null, look: 99, watch: null, songT: 99, showT: o.show ?? 99, near: [], hunted: null, d: 0, spin: 1, dying: false, size: 0, wander: 0, altK: o.altK ?? 0.5, night: 2, friend: !!o.friend, born: F.time, gap: g, n, n0: n, kids: 0 };
    for (let i = 0; i < n; i++) { const a = i * 2.4 + 0.5, q = i ? g * Math.sqrt(i) : 0, p = o.at ? o.at(i) : [x + Math.cos(a) * q, z + Math.sin(a) * q], v = F.birth(K, (o.seed ?? 5) * 100 + i, !!(o.young && o.young(i)), D(...p), 0, h, i), hd = T.head(...(o.dir || [0, 1])); v.ai.hd = v.ai.dir = flat(hd, v.ai.up); v.fade = 1; if (o.y !== undefined) { v.y = v.ai.wantH = typeof o.y === 'function' ? o.y(i) : o.y; } v.place(F.at(v.ai.up, v.y), v.ai.hd, v.ai.up); v.ai.p0 = v.pos; if (o.speed) v.speed = o.speed; out.push(v); } F.herds.push(h); out.h = h; return out;
  };
  T.go = (a, x, z, pace, o) => F.command(a, T.gr(x, 0, z), pace, o);
  T.clearCast = () => { for (const h of F.herds) for (const a of [...h.members]) F.remove(a); F.herds.length = 0; F.list.length = 0; F.friends.clear(); };
  T.noWild = () => { F.scout = () => {}; F.todo.length = 0; F.nest.length = 0; F.cells.clear(); };
  // Take away trees, rocks or plants that stand in the picture. test(x, z, slot, size) in stage metres.
  T.prune = test => { T.pruner = () => { const a = T.a, o = W.at(a.b, a.d, a.h); for (const t of R.tiles || []) for (let k = 0; k < t.rules.length; k++) { const l = t.lists[k], sl = t.rules[k].slot; if (!l) continue; for (let i = 0; i < l.length; i += 6) { const p = [l[i] + t.c[0] + a.b.pos[0] - o[0], l[i + 1] + t.c[1] + a.b.pos[1] - o[1], l[i + 2] + t.c[2] + a.b.pos[2] - o[2]], x = dot(p, a.r), z = dot(p, a.f); if (Math.hypot(x, z) < 900 && test(x, z, sl, l[i + 3])) { let g = R.gone.get(t.key); if (!g) R.gone.set(t.key, (g = new Set())); g.add(k * 100000 + i); } } } }; };
  T.jump = b => { T.last = b; for (const n of R.surf.nodes || []) n.used = 0; };
  // ---- running
  const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }), nap = ms => new Promise(r => setTimeout(r, ms));
  const step = dt => { T.jolt = Math.max(0, (T.jolt || 0) - dt * 1.6); if (T.shot.tick) T.shot.tick(T.t, dt); if (T.pruner && (T.pn = (T.pn || 0) + 1) % 12 === 1) T.pruner(); for (const h of F.herds) if (/^cast/.test(h.key)) { h.dying = h.cull = false; for (const a of h.members) a.fade = 1; } FL.error = null; G.frame(dt); };
  T.reset = () => { T.camera = T.fly = T.tweak = T.pruner = null; T.inp = idle(); T.useShake = T.slow = false; T.jolt = 0; T.pn = 0; G.set.danger = 'off'; G.mode = 'foot'; G.rideA = null; P.riding = null; P.third = true; P.c.k = 1; G.show = G.blend = G.arrive = G.pulse = null; R.pulse = null; G.dim = 0; G.canvas.style.opacity = ''; R.warp = R.fade = R.hurt = 0; G.warping = null; G.trauma = G.stop = G.breath = 0; G.sprays.length = 0; R.gone.clear(); G.lift = {}; G.s.light = 260; if (A.body) A.reset(); A.list.length = 0; T.clearCast(); S.landed = true; S.cockpit = false; S.heat = 0; S.shake = 0; S.boost = S.throttle = S.pulse = 0; for (const q of W.sys.bodies) for (const L of q.lanterns) L.lit = false; };
  T.setup = async (name, o = {}) => {
    const s = (T.shot = T.shots[name]); if (!s) throw new Error('no shot ' + name); T.reset(); T.t = -1; T.u = 0; T.dur = s.dur; const sd = s.seed ?? 1; if (W.sys.seed !== sd) { F.setBody(null); G.enter(sd); G.home = null; await nap(50); }
    const b = W.sys.bodies[s.body ?? 1]; T.spots ||= {}; const key = sd + ':' + b.id + ':' + (s.el ?? 19); const q = b.gas ? { d: norm([0.3, 0.2, 1]), f: [0, 1, 0] } : (T.spots[key] ||= W.findStart(b, W.sys.bodies[0], s.el ?? 19)); if (!b.gas && !(T.cl ||= {})[key]) { T.cl[key] = 1; R.pickClouds(b, q.d, q.f); T.cl[key] = b.cloudPhase; } b.cloudPhase = T.cl[key] ?? b.cloudPhase;
    T.anchor(b, q.d, q.f); if (s.off) { const [x, z, a] = s.off, d = D(x, z), f = rotAxis(flat(T.a.f, d), d, -(a || 0) * DEG); T.anchor(b, d, f); } G.startAt = { b, d: T.a.d, f: T.a.f };
    P.place(b, T.a.d, T.a.f); S.place(b, D(3000, -3000), T.a.f, true); if (F.body !== b) { F.setBody(b); A.setBody(b); G.body = b; } if (s.wild === false || s.wild === undefined) { if (!T.scout0) T.scout0 = F.scout.bind(F); T.noWild(); } else { F.scout = T.scout0 || F.scout; }
    if (s.sun) T.sun(...s.sun); await s.init?.(T); if (s.cam) T.camera = T.shoot(s.cam); R.reset = 2; R.loading = true;
    // let the ground, the animals' models and the exposure arrive while the scene plays towards its first frame
    const pre = s.pre ?? 2.5, n = Math.round(pre * 30), t0 = performance.now(); T.pre = true; T.shot = { ...s, tick: s.pretick }; T.t = 0;
    for (let i = 0; i < 400; i++) { step(1e-4); await tick(); if (R.surf.stats.queue) await nap(4); if (i > 14 && !R.surf.stats.queue && !(R.zoo.jobs && R.zoo.jobs.size)) break; if (performance.now() - t0 > (s.wait ?? 25000)) break; }
    T.shot = s; for (let i = 0; i < n; i++) { T.t = (i - n) / 30; T.u = 0; step(1 / 30); await tick(); } for (let i = 0; i < 60 && R.surf.stats.queue; i++) { step(1e-4); await nap(8); }
    T.pre = false; T.t = 0; s.start?.(T); return { q: R.surf.stats.queue, ms: Math.round(performance.now() - t0), err: FL.error || null, animals: F.list.length };
  };
  // ---- the lens: averages sub-frames in linear light (motion blur), scales down, dithers
  const OW = +(FL.ow || 1920), OH = +(FL.oh || 1080), cv = document.createElement('canvas'); cv.width = OW; cv.height = OH; const gl = cv.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
  const VS = `#version 300 es\nout vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0,1);}`, prog = fs => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); return p; };
  const pA = prog(`#version 300 es\nprecision highp float;in vec2 v;out vec4 o;uniform sampler2D s;uniform vec2 px;uniform float w;vec3 L(vec2 q){return pow(texture(s,q).rgb,vec3(2.2));}void main(){vec2 q=vec2(v.x,v.y);o=vec4((L(q+px*vec2(-.25,-.25))+L(q+px*vec2(.25,-.25))+L(q+px*vec2(-.25,.25))+L(q+px*vec2(.25,.25)))*.25*w,w);}`);
  const pB = prog(`#version 300 es\nprecision highp float;in vec2 v;out vec4 o;uniform sampler2D s;uniform float f;float h(vec2 p){p=fract(p*vec2(.1031,.1030)+f*.0137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*91.7);}void main(){vec3 c=pow(max(texture(s,vec2(v.x,v.y)).rgb,0.),vec3(1./2.2));vec2 p=gl_FragCoord.xy;o=vec4(c+(h(p)+h(p+17.3)-1.)/255.,1);}`);
  const mk = (f, w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }, acc = mk(gl.RGBA16F, OW, OH), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, acc, 0); let src = null; gl.bindVertexArray(gl.createVertexArray()); gl.viewport(0, 0, OW, OH);
  const blend = (first, w) => { const c = G.canvas; if (!src || src.w !== c.width || src.h !== c.height) { src = { t: mk(gl.RGBA8, c.width, c.height), w: c.width, h: c.height }; } gl.bindTexture(gl.TEXTURE_2D, src.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); if (first) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(pA); gl.uniform2f(gl.getUniformLocation(pA, 'px'), 1 / OW, 1 / OH); gl.uniform1f(gl.getUniformLocation(pA, 'w'), w); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); };
  const buf = new Uint8Array(OW * OH * 4), develop = n => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, acc); gl.useProgram(pB); gl.uniform1f(gl.getUniformLocation(pB, 'f'), n % 977); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, OW, OH, gl.RGBA, gl.UNSIGNED_BYTE, buf); };
  // The picture arrives upside down twice (canvas upload, then read back), so rows are already top first.
  const send = (path, body) => fetch(FL.sink + path, { method: 'POST', mode: 'no-cors', body });
  T.look = async (name, us = [0.05, 0.5, 0.95]) => { const info = await T.setup(name), s = T.shot, fps = 30, n = Math.round(s.dur * fps); let k = 0; for (let i = 0; i <= n && k < us.length; i++) { T.t = i / fps; T.u = Math.min(1, i / n); for (let j = 0; j < 2; j++) { step(1 / fps / 2); if (T.u >= us[k] - 1e-6) blend(j === 0, 0.5); } if (T.u >= us[k] - 1e-6) { develop(i); await send(`/still?name=${name}&k=${k}`, buf.slice()); k++; } await tick(); for (let q = 0; q < (s.patient ? 60 : 1) && R.surf.stats.queue; q++) { await nap(6); R.surf.drain(40); } } return { ...info, err: FL.error || info.err }; };
  T.take = async (name, sub = 4) => {
    const info = await T.setup(name), s = T.shot, n = Math.round(s.dur * 60), m = s.sub ?? sub, rate = s.rate ?? 1, t0 = performance.now(); let pend = null, err = null; await send(`/open?name=${name}`, 'x');
    for (let i = 0; i < n; i++) { for (let j = 0; j < m; j++) { const r = typeof rate === 'function' ? rate((i + j / m) / n) : rate; T.t = (i + j / m) / 60; T.u = (i + j / m) / Math.max(1, n - 1); step(r / 60 / m); blend(j === 0, 1 / m); } err = err || FL.error; develop(i); if (pend) await pend; pend = send(`/frame?name=${name}`, buf.slice()); await tick(); for (let q = 0; q < (s.patient ? s.patient / 5 : 12) && R.surf.stats.queue > (s.patient ? 0 : 3); q++) { await nap(5); R.surf.drain(40); } }
    await pend; await send(`/close?name=${name}`, 'x'); return { ...info, frames: n, ms: Math.round(performance.now() - t0), err };
  };
  return Object.keys(T).length;
})()
