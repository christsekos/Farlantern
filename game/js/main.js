import { createGL } from './gl.js';
import { Renderer, QUALITY } from './renderer.js';
import { World, DAY } from './world.js';
import * as M from './math.js';

const { norm, sub, add, mul, mad, dot, cross, len, flat, frame, rotAxis } = M;
const canvas = document.getElementById('view'), dev = new URLSearchParams(location.search);
const FL = (window.FL = { M, dev: true });

async function boot() {
  const g = createGL(canvas); if (!g) throw new Error('This game needs WebGL2 with float textures.');
  const q = dev.get('q') || 'high', R = new Renderer(g, canvas, q); FL.R = R; FL.gpu = g.gpu; await R.init(p => (FL.progress = p)); const W = new World(R); FL.W = W; W.load(+(dev.get('seed') || 1));
  R.fade = 0; const cam = { pos: [0, 0, 0], f: frame([0, 0, 1], [0, 1, 0]), fov: 1.05 }; FL.cam = cam; let last = performance.now(); FL.frames = 0; FL.speed = 0;
  // Dev view: place the camera over a body. yaw is measured from north.
  FL.view = o => {
    let d = o.d, f0; if (o.start) { const s = FL.start || (FL.start = W.findStart(W.sys.bodies[1], W.sys.bodies[0], o.el ?? 19)); if (!FL.clouded) { FL.clouded = 1; R.pickClouds(W.sys.bodies[1], s.d, s.f); } d = s.d; f0 = s.f; } if (o.find) { o = { ...o, body: o.find }; const s = (FL.found ||= {})[o.find] ||= W.findStart(W.sys.bodies[o.find], W.sys.bodies[0], o.el ?? 24); d = s.d; f0 = s.f; } const b = W.sys.bodies[o.body ?? 1]; if (!d) { const la = (o.lat || 0) * M.TAU / 360, lo = (o.lon || 0) * M.TAU / 360; d = [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)]; }
    f0 = f0 || flat([0, 1, 0], d); const f1 = rotAxis(f0, d, -(o.yaw || 0) * M.TAU / 360), rt = norm(cross(f1, d)), f = rotAxis(f1, rt, (o.pitch || 0) * M.TAU / 360); cam.pos = W.at(b, d, o.abs ?? (W.surface(b, d) + (o.alt ?? 2))); cam.f = frame(f, d); cam.fov = o.fov || 1.05;
    if (o.sunEl !== undefined) { const az = rotAxis(f0, d, -(o.sunAz || 0) * M.TAU / 360), r2 = norm(cross(az, d)); W.setSun(rotAxis(az, r2, o.sunEl * M.TAU / 360), norm(add(mul(d, 0.35), r2))); } R.reset = 2; FL.frames = 0; return { h: W.surface(b, d), name: b.name, d };
  };
  FL.settled = (n = 40) => new Promise(ok => { const t0 = performance.now(); const k = () => { const s = R.surf; if ((s.stats.queue === 0 && FL.frames > n) || performance.now() - t0 > (FL.maxWait || 12000)) ok({ frames: FL.frames, patches: s.stats.patches, ms: performance.now() - t0 | 0, w: R.w, h: R.h }); else { if (s.stats.queue) FL.frames = Math.min(FL.frames, n - 12); setTimeout(k, 50); } }; k(); });
  FL.exposure = () => { const gl = g.gl, a = new Float32Array(4), f = R.expF[R.exp]; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, a); return +a[0].toFixed(4); };
  FL.step = dt => { const act = W.nearest(cam.pos), sun = W.sun(), up = W.dir(act, cam.pos), night = M.ss(0.05, -0.18, dot(up, sun)); R.render({ cam, act, sun, sunRot: W.sunRot(), sunCol: W.sunCol, night, ...W.shine(cam.pos, act), near: FL.near || 0.12, ...(FL.extra || {}) }, dt); FL.frames++; };
  const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; W.t += dt * FL.speed; try { FL.step(dt); } catch (e) { console.error(e.stack || e); return; } requestAnimationFrame(loop); }; requestAnimationFrame(loop); FL.booted = true;
}
// The game proper lives in game.js. ?dev=1 opens this bare viewer, which the screenshot tools drive.
(dev.get('dev') ? boot() : import('./game.js').then(m => m.start(canvas, FL, dev))).catch(e => { FL.error = String(e.stack || e); console.error(FL.error); });
