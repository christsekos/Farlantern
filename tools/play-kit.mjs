// Opens the real game for scripted play. The stand-in player presses real buttons and never touches the rules.
import { open } from './browser.mjs';
export async function play({ size = [1600, 900], q = 'high', start = true, gpu = 'high' } = {}) {
  const b = await open({ size, gpu });
  await b.goto(`game/index.html?play=new&q=${q}`); await b.wait('window.FL&&(FL.booted||FL.error)', 90000); if (start) { await b.wait('FL.G.mode==="foot"', 5000); await b.sleep(1200); await b.eval(KIT); }
  b.say = async x => { const v = await b.eval(x); console.log(typeof v === 'string' ? v : JSON.stringify(v)); return v; };
  b.end = async () => { console.log([...new Set(b.logs())].filter(x => !/favicon/.test(x)).slice(0, 8).join('\n').slice(0, 2500)); await b.close(); process.exit(); };
  return b;
}
// Helpers inside the page. The stand-in player presses the real buttons: it only touches G.input, never the rules.
const KIT = `(async()=>{ const M = await import('./js/math.js'), G = FL.G, P = G.player, A = G.action, I = G.input; I.enabled = true; const K = FL.K = { M, log: [], seen: {}, hits: [], cpu: [], drawn: [], ft: [], t0: performance.now() };
  const up = A.update.bind(A), dr = A.draw.bind(A); A.update = (dt, c) => { const t = performance.now(); up(dt, c); K.cpu.push(performance.now() - t); for (const e of A.events) { const n = e.type + (e.kind ? ':' + e.kind : ''); K.seen[n] = (K.seen[n] || 0) + 1; K.log.push([+(A.time).toFixed(1), n]); if (e.type === 'hit') { const q = K.near(e.from); K.hits.push({ t: +A.time.toFixed(1), n: e.n, kind: e.kind, d: +q.toFixed(1), off: Math.round(K.angle(e.from)) }); } } };
  A.draw = (c, dt) => { if (FL.skip) return; const t = performance.now(); dr(c, dt); K.drawn.push(performance.now() - t); }; let last = 0; const fr = n => { if (last) K.ft.push(n - last); last = n; requestAnimationFrame(fr); }; requestAnimationFrame(fr);
  K.near = p => M.dist(p, G.mode === 'ship' ? G.ship.pos : P.pos); K.angle = p => { const v = M.sub(p, G.cam.pos), x = M.dot(v, G.cam.f.r), z = M.dot(v, G.cam.f.f); return Math.atan2(x, z) * 57.3; };
  K.stats = a => { const s = [...a].sort((x, y) => x - y); return s.length ? { mid: +s[s.length >> 1].toFixed(2), p95: +s[Math.floor(s.length * .95)].toFixed(2), max: +s[s.length - 1].toFixed(2) } : null; };
  K.at = (L, r = 9, lit = 0) => { const b = G.body, d = M.norm(M.mad(L.d, L.f.f, -r / b.R)); P.place(b, d, L.f.f); return d; };
  // to a lantern on a world of this kind, by day; in another system if there is none here
  K.go = async kind => { if (G.body.kind !== kind) { const { makeSystem } = await import('./js/universe.js'), at = s => makeSystem(s).bodies.findIndex(b => b.kind === kind && !b.gas); let s = G.s.seed; while (at(s) < 0 && s < 500) s++; if (s !== G.s.seed) G.enter(s); const b = G.W.sys.bodies[at(s)], L = b.lanterns[0], d = M.norm(M.mad(L.d, L.f.f, -30 / b.R)); G.ship.place(b, M.norm(M.mad(L.d, L.f.f, -90 / b.R)), L.f.f, true); P.place(b, d, L.f.f); G.W.setSun(M.norm(M.mad(M.mul(L.d, .7), L.f.r, .6)), G.W.axis); FL.R.reset = 2; } return 1; };
  K.light = n => { for (let i = 1; i <= n; i++) { const L = G.body.lanterns[i]; L.lit = true; G.s.lit[L.id] = 1; } };
  // the flames of these worlds, or all of them
  K.flames = (...k) => { G.s.flames = k[0] === 'all' ? Object.keys(A.q) : k; };
  K.press = c => I.hit.add(c); K.hold = (c, on) => on ? (I.down.has(c) || (I.down.add(c), I.hit.add(c))) : I.down.delete(c); K.btn = (n, on) => on ? (I.btn.has(n) || (I.btn.add(n), I.hit.add('Mouse' + n))) : I.btn.delete(n);
  // turn the view with mouse movement, as a hand would: at most 6 radians a second, a little late
  K.face = (v, k = 1) => { const y = Math.atan2(M.dot(M.cross(P.head, M.flat(v, P.up)), P.up), M.dot(P.head, M.flat(v, P.up))); I.dx += Math.max(-0.1, Math.min(0.1, -y * 0.14 * k)) / (0.0021 * I.sens); return Math.abs(y); };
  K.foe = () => A.list.filter(e => e.state !== 'burn' && e.state !== 'flee' && e.state !== 'lurk').sort((x, y) => K.near(x.pos) + (x.kind === 'warden' ? 14 : 0) - K.near(y.pos) - (y.kind === 'warden' ? 14 : 0))[0];
  // skill: share of blows answered. Clicks at a human pace, gathers when nobody is near.
  K.bot = (o = {}) => { clearInterval(K.timer); if (o === null) { for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft', 'KeyE']) I.down.delete(k); I.btn.clear(); return; } const skill = o.skill ?? .6; let act = 0, plan = new Map(), up = 0; K.timer = setInterval(() => { if (A.down || G.mode === 'ship') return; const t = performance.now() / 1000 * (FL.rate ?? 1), T = performance.now() / 1000; K.hold('ShiftLeft', false); K.hold('KeyS', false); K.hold('KeyW', false); if (up && T > up) { K.btn(0, false); up = 0; }
      const lo = A.zones.find(z => z.low); if (lo && lo.T - lo.t < .24 && !lo.used) { lo.used = 1; if (Math.random() < skill) K.press('Space'); } for (const z of A.zones) { const q = z.escape && z.escape(P.pos, P.up, .7); if (!q) continue; if (!z.plan) z.plan = Math.random() < skill ? 1 : 2; if (z.plan !== 1) continue; if (q.jump) { if (z.T - z.t < .24 && !z.used) { z.used = 1; K.press('Space'); } continue; } K.face(q.go, 3); K.hold('KeyW', true); K.hold('ShiftLeft', true); return; } const z = A.zones.find(z => !z.low && !z.escape && M.dist(z.p, P.pos) < z.r + .6); if (z) { const v = M.sub(P.pos, z.p); K.face(M.len(v) > .4 ? v : P.head, 3); K.hold('KeyW', true); K.hold('ShiftLeft', true); if (z.T - z.t < .3 && !z.used) { z.used = 1; K.press('KeyC'); } return; }
      const e = K.foe(), L = A.hold && A.hold.L; if (!e) { if (L && K.near(L.p) > 16) { K.face(M.sub(L.p, P.pos)); K.hold('KeyW', true); } if (A.pulling) K.btn(0, false); return; } K.face(M.sub(e.pos, P.pos)); const d = K.near(e.pos);
      for (const q of A.list) if (q.state === 'lunge' && q.kind !== 'warden') { if (!plan.get(q)) { plan.set(q, 1); if (Math.random() < skill) setTimeout(() => Math.random() < .5 ? K.press('Mouse2') : K.press('KeyC'), q.kind === 'wisp' ? Math.max(0, q.long * 1000 - 470) : 90); } } else plan.delete(q);
      if (A.pulling) { if (A.pull > .65 || d < 3) { K.btn(0, false); act = T + .35; } return; } if (d > 6 + (e.kind === 'warden' ? 4 : 0) && (A.list.length > 2 || e.kind === 'wisp') && T > act) { if (!I.btn.has(0)) K.btn(0, true); return; } if (d > (e.kind === 'warden' ? 8 : 4)) K.hold('KeyW', true); if (T > act && d < (e.kind === 'warden' ? 10 : 5.5)) { K.btn(0, true); up = T + .07; act = T + .36 + Math.random() * .2; }
    }, 16); };
  return 1; })()`;
