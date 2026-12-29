// Captures named views of the running game, several browsers at a time.
//   node tools/views.mjs shots/set1 start orbit water        (names from VIEWS below)
//   node tools/views.mjs shots/set1 --q=medium --gpu=low --prof all
import { open } from './browser.mjs';
export const VIEWS = {
  start: { start: 1, alt: 2, sunEl: 14, sunAz: 80, pitch: 6 },
  noon: { start: 1, alt: 2, sunEl: 55, sunAz: 60, pitch: 2 },
  dusk: { start: 1, alt: 2, sunEl: 2.5, sunAz: 25, pitch: 8 },
  night: { start: 1, alt: 2, sunEl: -22, sunAz: 200, pitch: 10 },
  grass: { start: 1, alt: 1.2, sunEl: 20, sunAz: 40, pitch: -8, yaw: 70 },
  hill: { start: 1, alt: 60, sunEl: 25, sunAz: 100, pitch: -8, yaw: 200 },
  air: { start: 1, alt: 900, sunEl: 25, sunAz: 100, pitch: -10, yaw: 30 },
  high: { start: 1, alt: 9000, sunEl: 25, sunAz: 100, pitch: -22, yaw: 30 },
  edge: { start: 1, alt: 60000, sunEl: 20, sunAz: 60, pitch: -28 },
  orbit: { start: 1, alt: 520000, sunEl: 35, sunAz: 60, pitch: -62 },
  planet: { start: 1, alt: 1500000, sunEl: 40, sunAz: 70, pitch: -89.5 }
};
for (const [n, id] of [['barren', 2], ['glacial', 3], ['dune', 4], ['lumen', 5], ['ember', 6], ['tidal', 7]]) { VIEWS[n] = { find: id, alt: 2, sunEl: 22, sunAz: 70, pitch: 5 }; VIEWS[n + 'Dusk'] = { find: id, alt: 2, sunEl: 2.5, sunAz: 25, pitch: 6 }; VIEWS[n + 'Air'] = { find: id, alt: 700, sunEl: 28, sunAz: 70, pitch: -10 }; VIEWS[n + 'Night'] = { find: id, alt: 2, sunEl: -16, sunAz: 160, pitch: 8 }; }

// Sky and water views. 'seek' finds a spot near the body's landing place: shore, shallow (underwater) or open sea; yaw and sunAz then count from the sea.
Object.assign(VIEWS, {
  shore: { seek: 'shore', body: 1, alt: 1.7, sunEl: 32, sunAz: 100, pitch: -9, yaw: 30 },
  shoreDusk: { seek: 'shore', body: 1, alt: 1.7, sunEl: 3, sunAz: 12, pitch: 0 },
  shoreNight: { seek: 'shore', body: 1, alt: 1.7, sunEl: -20, sunAz: 180, pitch: 2, yaw: 20 },
  foam: { seek: 'shore', body: 7, alt: 1.3, sunEl: 40, sunAz: 120, pitch: -24, yaw: 55 },
  lagoon: { seek: 'shore', body: 7, alt: 14, sunEl: 48, sunAz: 110, pitch: -16, yaw: 40 },
  sea: { seek: 'sea', body: 1, abs: 3, sunEl: 24, sunAz: 40, pitch: -4 },
  sunset: { seek: 'sea', body: 1, abs: 4, sunEl: 1.2, sunAz: 8, pitch: 7 },
  twilight: { seek: 'sea', body: 1, abs: 4, sunEl: -4.5, sunAz: 8, pitch: 9 },
  under: { seek: 'under', body: 7, abs: -2.6, sunEl: 50, sunAz: 40, pitch: -6 },
  underUp: { seek: 'under', body: 7, abs: -4, sunEl: 55, sunAz: 25, pitch: 38 },
  lava: { seek: 'shore', body: 6, alt: 3, sunEl: 18, sunAz: 90, pitch: -8, yaw: 25 },
  lavaNight: { seek: 'shore', body: 6, alt: 3, sunEl: -18, sunAz: 160, pitch: -3, yaw: 25 },
  ice: { seek: 'shore', body: 3, alt: 1.8, sunEl: 20, sunAz: 40, pitch: -10, yaw: 15 },
  iceOn: { seek: 'under', body: 3, alt: 1.7, sunEl: 16, sunAz: 30, pitch: -12 },
  lavaOn: { seek: 'under', body: 6, alt: 3.5, sunEl: 14, sunAz: 60, pitch: -10 },
  halo: { find: 3, alt: 2, sunEl: 15, sunAz: 12, pitch: 13 },
  bow: { start: 1, alt: 30, sunEl: 13, sunAz: 178, pitch: 12 },
  inCloud: { cloud: 2500, body: 1, abs: 4300, sunEl: 25, sunAz: 50, pitch: 6 },
  cloudTop: { cloud: 15000, body: 1, abs: 7000, sunEl: 12, sunAz: 80, pitch: -9 },
  highDusk: { start: 1, abs: 12000, yaw: 60, sunEl: 1, sunAz: 80, pitch: -9 },
  terminator: { start: 1, alt: 420000, sunEl: 1, sunAz: 40, pitch: -55 },
  limb: { start: 1, alt: 160000, sunEl: -8, sunAz: 5, pitch: -28 },
  giant: { body: 0, lat: 12, lon: 40, alt: 3600000, sunEl: 35, sunAz: 70, pitch: -80 },
  giantLow: { body: 0, lat: 20, lon: 90, alt: 260000, sunEl: 22, sunAz: 60, pitch: -24 },
  giantClose: { body: 0, lat: -24, lon: 60, alt: 900000, sunEl: 30, sunAz: 80, pitch: -48 },
  ring: { ring: 1, h: 90000, sunEl: 30, sunAz: 40, pitch: -14 },
  farVerdant: { far: 1, k: 5.5, sunEl: 0, sunAz: 65 },
  farDune: { far: 4, k: 5.5, sunEl: 0, sunAz: 80 },
  farEmber: { far: 6, k: 5.5, sunEl: 0, sunAz: 115 },
  duneLow: { find: 4, alt: 60, sunEl: 30, sunAz: 70, pitch: -3 },
  galaxy: { start: 1, alt: 900000, sunEl: -50, sunAz: 180, pitch: 25 },
  band: { sky: 24, start: 1, body: 1, alt: 12, sunEl: -30, pitch: 18 },
  bandDune: { sky: 24, find: 4, body: 4, alt: 2, sunEl: -30, pitch: 18 }
});
export const SEEK = `(o => { const M = FL.M, W = FL.W, b = W.sys.bodies[o.body], g = W.sys.bodies[0];
  if (o.ring) { const n = g.ring.n, x = M.anyPerp(n), r = (g.ring.inner * 0.45 + g.ring.outer * 0.55), p = M.mad(M.mul(x, r), n, o.h), d = M.norm(p); return { ...o, body: 0, d, abs: M.len(p) - g.R, yaw: Math.atan2(M.dot(M.cross(n, x), M.cross(M.flat([0, 1, 0], d), d)), M.dot(M.cross(n, x), M.flat([0, 1, 0], d))) * 57.29578 + 20 }; }
  if (o.far) { const t = W.sys.bodies[o.far], near = W.sys.bodies.filter(x => x !== t && x !== g).sort((x, y) => M.len(M.sub(x.pos, t.pos)) - M.len(M.sub(y.pos, t.pos)))[0], out = M.norm(M.sub(near.pos, t.pos)), p = M.mad(t.pos, out, t.R * o.k), n = W.nearest(p); if (n === t) { const c = M.sub(p, t.pos), u = M.norm(c); const y = M.flat([0, 1, 0], u); return { ...o, body: o.far, d: u, abs: t.R * (o.k - 1), pitch: -89.5 }; } const c = M.sub(p, n.pos), d = M.norm(c), f = M.mul(out, -1), h = M.norm(M.flat(f, d)), y = M.flat([0, 1, 0], d), yw = -Math.atan2(M.dot(M.cross(y, h), d), M.dot(y, h)) * 57.29578; return { ...o, body: n.id, d, abs: M.len(c) - n.R, yaw: yw, pitch: Math.asin(M.dot(f, d)) * 57.29578, sunAz: o.sunAz + yw }; }
  if (o.sky) { const N = W.sys.neb[0], X = M.norm(M.cross(N, W.sys.neb[1])); let best = null, bs = 1e9; o = { ...o, d: FL.view(o).d, start: 0, find: 0 }; for (let az = 0; az < 360; az += 20) { FL.view({ ...o, sunAz: az }); const m = W.sunRot().m, c = [0, 1, 2].map(i => m[i] * X[0] + m[3 + i] * X[1] + m[6 + i] * X[2]), d = M.norm(M.sub(FL.cam.pos, b.pos)), e = Math.asin(M.dot(c, d)) * 57.29578, s = Math.abs(e - o.sky); if (s < bs) { bs = s; const f = M.norm(M.flat(c, d)), n = M.flat([0, 1, 0], d); best = { ...o, sunAz: az, yaw: -Math.atan2(M.dot(M.cross(n, f), d), M.dot(n, f)) * 57.29578 + 12 }; } } return best; }
  if (o.cloud) { const R = FL.R, gl = R.g.gl, F = {}, rot = R.cloudRot(b), s = (FL.found ||= {})[o.body] ||= W.findStart(b, g, 24), face = i => { if (F[i]) return F[i]; const f = R.g.fbo([{ tex: R.cubes[b.id], face: i }]), a = new Uint8Array(512 * 512 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.readPixels(0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.deleteFramebuffer(f); return F[i] = a; };
    const cov = d => { const v = [0, 1, 2].map(i => rot[i] * d[0] + rot[3 + i] * d[1] + rot[6 + i] * d[2]), a = v.map(Math.abs), k = a[0] >= a[1] && a[0] >= a[2] ? 0 : a[1] >= a[2] ? 1 : 2, m = a[k], n = v[k] < 0, [S, T] = k === 0 ? [n ? v[2] : -v[2], -v[1]] : k === 1 ? [v[0], n ? -v[2] : v[2]] : [n ? -v[0] : v[0], -v[1]], q = x => Math.min(511, Math.floor((x / m * 0.5 + 0.5) * 512)); const i = (q(T) * 512 + q(S)) * 4, f = face(k * 2 + n); return f[i] / 255 + 0.6 * f[i + 1] / 255; };
    const r = M.rng(5); let best = null, bs = -9; for (let i = 0; i < 4000; i++) { const w = M.norm(M.flat(M.norm(r.dir()), s.d)), a = Math.sqrt(r()) * 300000 / b.R, d = M.norm(M.add(M.mul(s.d, Math.cos(a)), M.mul(w, Math.sin(a)))), e = M.norm(M.flat(M.norm(r.dir()), d)), v = cov(d) - 1.2 * Math.max(0, cov(M.norm(M.mad(d, e, o.cloud / b.R))) - (o.cloud > 9000 ? 0.45 : 0.9)); if (v > bs) { bs = v; best = { d: M.norm(M.mad(d, e, o.cloud / b.R)), f: M.mul(e, -1) }; } }
    const n = M.flat([0, 1, 0], best.d), yw = -Math.atan2(M.dot(M.cross(n, best.f), best.d), M.dot(n, best.f)) * 57.29578; return { ...o, d: best.d, yaw: yw, sunAz: o.sunAz + yw }; }
  const H = d => b.terrain.height(d), r = M.rng(7), s = (FL.found ||= {})[o.body] ||= W.findStart(b, g, 24); let best = null, bs = -1e9;
  for (let i = 0; i < 9000; i++) { const t = M.norm(r.dir()), w = M.flat(t, s.d), a = Math.pow(r(), 1.5) * (i < 6000 ? 60000 : 400000) / b.R, d = M.norm(M.add(M.mul(s.d, Math.cos(a)), M.mul(w, Math.sin(a)))), h = H(d);
    if (o.seek === 'shore' ? h < 0.35 || h > 1.6 : o.seek === 'under' ? h > -5 || h < -9 : h > -60) continue; const e1 = M.anyPerp(d), e2 = M.cross(d, e1); let q = [0, 0], k = 0, lo = 0, hi = 0;
    for (const x of [18, 45, 110, 260, 700, 2500]) for (let j = 0; j < 12; j++) { const c = Math.cos(j * 0.5236), z = Math.sin(j * 0.5236), v = H(M.norm(M.mad(M.mad(d, e1, c * x / b.R), e2, z * x / b.R))); if (x < 300) { q[0] += c * (v < 0 ? 1 : -1); q[1] += z * (v < 0 ? 1 : -1); } if (v < 0) lo++; else hi++; if (v < -0.4 * Math.sqrt(x)) k++; if (v > 0.05 * x + 25) k--; }
    const sc = o.seek === 'sea' ? lo : o.seek === 'under' ? -Math.abs(hi - 14) - a * 20 : Math.hypot(...q) * 0.6 + k * 0.4 - Math.abs(lo - 34) * 0.7 - a * 10; if (sc > bs) { bs = sc; const f = M.norm(M.mad(M.mul(e1, q[0]), e2, q[1])); if (o.seek === 'shore') { const l = [0, 2, 4, 6, 9, 12, 16].map(x => H(M.norm(M.mad(d, f, x / b.R)))); if (l.some((v, i) => i && v > l[i - 1] - 0.02) || l[3] < -0.4 || l[5] > -0.1) { bs = -1e9; continue; } } best = { d, f }; } }
  if (!best) return o; const n = M.flat([0, 1, 0], best.d), yw = -Math.atan2(M.dot(M.cross(n, best.f), best.d), M.dot(n, best.f)) * 57.29578; return { ...o, seek: 0, d: best.d, yaw: (o.yaw || 0) + yw, sunAz: (o.sunAz || 0) + yw }; })`;

const [, me, ...argv] = process.argv;
if (import.meta.url.endsWith(me?.split(/[\\/]/).pop() || '\0')) {
  const opt = Object.fromEntries(argv.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; })), pos = argv.filter(a => !a.startsWith('--')), dir = pos.shift(), names = pos[0] === 'all' ? Object.keys(VIEWS) : pos, t0 = Date.now();
  const size = (opt.size || '1600x900').split('x').map(Number), n = Math.min(+(opt.jobs || 2), names.length), queue = [...names];
  await Promise.all(Array.from({ length: n }, async () => {
    const b = await open({ size, gpu: opt.gpu || 'high' });
    try {
      await b.goto(`game/index.html?dev=1&q=${opt.q || 'high'}&seed=${opt.seed || 1}`); await b.wait('window.FL&&(FL.booted||FL.error)', 45000); const err = await b.eval('FL.error||""'); if (err) throw new Error(err);
      for (let v; (v = queue.shift());) { const o = VIEWS[v]; if (!o) { console.log('no view', v); continue; } await b.eval(o.seek || o.ring || o.cloud || o.far ? `FL.view(${SEEK}(${JSON.stringify(o)}))` : `FL.view(${JSON.stringify(o)})`); let s = await b.eval(`FL.settled(${opt.frames || 40})`); for (let k = 0, m = -1; k < 9 && (s.patches !== m || (o.alt < 20000 && s.patches < 90)); k++) { m = s.patches; await b.sleep(k ? 400 : 60); s = await b.eval('FL.settled(24)'); } await b.shot(`${dir}/${v}.jpg`); const p = opt.prof ? await b.eval('FL.R.g.profile(20)') : ''; console.log(v.padEnd(12), `${s.ms} ms to settle, ${s.patches} patches, ${s.w}x${s.h}, exposure ${await b.eval('FL.exposure()')}`, p ? JSON.stringify(p) : ''); }
    } catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 1500)); }
    const bad = [...new Set(b.logs())].filter(x => !/favicon/.test(x)); if (bad.length) console.log(bad.slice(0, 8).join('\n').slice(0, 2500)); await b.close();
  }));
  console.log(`total ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
