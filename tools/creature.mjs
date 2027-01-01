// Contact sheet of one species, rendered in the studio.
//   node tools/creature.mjs strider shots/c/strider.jpg                 six standard views
//   node tools/creature.mjs strider out.jpg --set=night|walk|run|acts|ridden|lods|head
//   node tools/creature.mjs strider out.jpg --cells='[{"act":"run","az":90}]' --cols=1 --pal=lumen --seed=3
//   node tools/creature.mjs all --motion                             largest one-frame jumps of every species, no picture (or ids with commas; --trial=walk,rest; --js=<another game/js folder>; --long)
import { open } from './browser.mjs';
import { readdirSync } from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const [id, ...args] = process.argv.slice(2), out = args[0]?.startsWith("--") ? undefined : args[0], rest = args.filter(a => a.startsWith("--")), o = Object.fromEntries(rest.map(a => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || true]; }));
// ---- movement, without a picture. A jump is how far a joint strays in one frame from where its own motion was taking it.
// jump: cm (joint, second). snap: degrees a bone turns out of its own rhythm in one frame. off: cm a planted foot is held away from its spot. body: cm the body moves up, down or sideways in one frame.
const TRIALS = { // [seconds, speed (0, 'walk', 'run' or a share between them), moods, turn]
  walk: [[1.5, 0], [4, 'walk'], [2.5, 0]], run: [[1, 0], [2, 'walk'], [5, 'run'], [3.5, 0]], change: [[2, 'walk'], [3, 0.35], [3, 0.6], [3, 1], [3, 0.6], [3, 0.35], [3, 0.1], [2, 0]], turn: [[2, 'walk'], [3, 'walk', {}, 0.7], [3, 'walk', {}, -0.7], [2, 0, {}, 0.7], [2, 0]],
  ...Object.fromEntries(['rest', 'feed', 'alert', 'call', 'show'].map(m => [m, [[1, 0], [5, 0, { [m]: 1 }], [3, 0], [2.5, 0, { [m]: 1 }], [2, 'walk']]])), fear: [[1, 'walk'], [3, 'run', { fear: 1 }], [2, 'walk'], [2, 0, { fear: 1 }], [2, 0]], glide: [[2, 'walk'], [3, 'walk', { glide: 1 }], [2, 'walk']],
  ridden: [[2, 0, { ridden: 1 }], [2, 'walk', { ridden: 1 }], [3, 'run', { ridden: 1 }, 0.5], [2.5, 0, { ridden: 1 }], [2, 0]], hills: [[1, 0], [3, 'walk'], [3, 'run'], [2.5, 0]]
};
async function motion(ids, js) {
  const at = f => pathToFileURL(path.resolve(js, 'creatures', f)).href, { buildSpecies } = await import(at('kit.js')), { Animal } = await import(at('animal.js')), pal = new Proxy({}, { get: (t, k) => (k === 'kind' ? 'verdant' : k === 'glow' ? null : ['g', 'rock', 'leaf', 'sea'].includes(k) ? [[0.3, 0.4, 0.2], [0.5, 0.45, 0.3], [0.6, 0.4, 0.3]] : [0.5, 0.45, 0.35]) }), out = {};
  for (const id of ids) {
    const def = (await import(at(`species/${id}.js`))).default, kit = buildSpecies(def, 7, pal, 0, true), res = (out[id] = {}), only = o.trial ? String(o.trial).split(',') : Object.keys(TRIALS);
    for (const tr of only) {
      const w = (res[tr] = { jump: 0, snap: 0, off: 0, body: 0, at: '', sn: '' }); if (kit.legs.length === 0 && tr === 'hills') { delete res[tr]; continue; }
      for (const seed of [3, 11, 24]) {
        const a = new Animal({ def, kit }, seed), dt = 1 / 60, env = { wind: [1.2, 0, 0.4], ground: p => [p[0], tr === 'hills' ? 0.12 * (def.height || 2) * Math.sin(p[0] * 0.9) * Math.cos(p[2] * 0.7) : 0, p[2]] }, P = a.pose, G = a.gait; let p1 = null, p2 = null, r1 = null, r2 = null, hd = 0, t = 0; a.place([0, 0, 0], [0, 0, -1], [0, 1, 0]);
        for (const [sec, sp, want = {}, turn = 0] of TRIALS[tr]) {
          const pace = typeof sp === 'string' ? def[sp] || 1 : sp && sp !== 0 ? mix(def.walk || 1, def.run || 1, sp) : 0; for (const q in a.want) a.want[q] = want[q] || 0;
          for (let i = 0; i < sec / dt; i++, t += dt) {
            const up = (a.speed > (def.walk || 1) * 2.2 || want.fear ? def.run * 0.9 : (def.walk || 1) * 1.3) * dt, dn = Math.max((def.walk || 1) * 2.6, a.speed * 1.8) * dt; a.speed += Math.max(-dn, Math.min(up, pace - a.speed)); if (!pace && a.speed < 0.07 * a.scale) a.speed = 0; const ta = 5 * dt; a.turn += Math.max(-ta, Math.min(ta, turn - a.turn)); hd += a.turn * dt; // the same easing as the game
            const f = [-Math.sin(hd), 0, -Math.cos(hd)], q = [a.pos[0] + f[0] * a.speed * dt, 0, a.pos[2] + f[2] * a.speed * dt]; a.place(env.ground(q), f, [0, 1, 0]); a.step(dt, env); const p = P.P.map(x => [x[0] * a.scale, x[1] * a.scale, x[2] * a.scale]), r = P.R.map(x => x.slice());
            if (p2 && t > 0.4) for (let b = 0; b < P.n; b++) { if (P.S[b] < 0.05 || /^(drop|glim)/.test(P.b[b].name)) continue; // hidden parts, falling drops and switched lamps are meant to jump
             
              let d = 0, e = 0; for (let k = 0; k < 3; k++) d += (p[b][k] - 2 * p1[b][k] + p2[b][k]) ** 2; for (let k = 0; k < 9; k++) e += (r[b][k] - 2 * r1[b][k] + r2[b][k]) ** 2; d = Math.sqrt(d) * 100; e = Math.sqrt(e / 2) * 57.3;
              if (d > w.jump) { w.jump = d; w.at = P.b[b].name + ' ' + t.toFixed(2) + 's/' + seed; } if (e > w.snap) { w.snap = e; w.sn = P.b[b].name + ' ' + t.toFixed(2) + 's/' + seed; } if (!b) w.body = Math.max(w.body, 100 * Math.hypot(p[0][0] - p1[0][0], p[0][1] - p1[0][1]));
            }
            if (G && t > 0.4) for (const l of G.legs) if (l.sw === 0 && l.w) { const q = a.c.world(P.point(l.foot ?? l.lower, l.foot === undefined ? l.tip : P.b[P.id(l.foot)].at)), g = a.c.world(G.ankle(l, P, a.c)[0]), s = 100 * Math.hypot(q[0] - g[0], q[1] - g[1], q[2] - g[2]); if (s > w.off) w.off = s; }
            p2 = p1; p1 = p; r2 = r1; r1 = r;
          }
        }
      }
    }
  }
  return out;
}
const mix = (a, b, k) => a + (b - a) * k;
function report(all, long) {
  for (const id in all) { const R = all[id], top = k => Object.entries(R).reduce((a, b) => (b[1][k] > a[1][k] ? b : a)); if (long) for (const m in R) console.log('  ' + m.padEnd(8), 'jump', R[m].jump.toFixed(1).padStart(6), 'cm', R[m].at.padEnd(20), 'snap', R[m].snap.toFixed(1).padStart(6), 'deg', R[m].sn.padEnd(20), 'off', R[m].off.toFixed(1).padStart(6), 'cm  body', R[m].body.toFixed(1).padStart(5), 'cm'); else { const f = (k, u) => { const [m, r] = top(k); return `${r[k].toFixed(1).padStart(6)} ${u} ${(m + ' ' + (k === 'snap' ? r.sn : k === 'jump' ? r.at : '')).trim().padEnd(k === 'off' || k === 'body' ? 7 : 28)}`; }; console.log(id.padEnd(12), 'jump', f('jump', 'cm'), 'snap', f('snap', 'deg'), 'off', f('off', 'cm'), 'body', f('body', 'cm')); } }
}
const JS = o.js || fileURLToPath(new URL('../game/js', import.meta.url));
if (o.motion) { for (const one of id === 'all' ? readdirSync(path.join(JS, 'creatures/species')).filter(f => f !== 'index.js').map(f => f.slice(0, -3)) : id.split(',')) try { report(await motion([one], JS), o.long); } catch (e) { console.log(one.padEnd(12), 'FAILED', String(e.stack || e).slice(0, 400)); } process.exit(); }
const SETS = {
  main: [{ az: 35, el: 6 }, { az: 90, el: 4, act: 'walk' }, { az: 8, el: 4 }, { at: 'head', az: 50, el: 4, look: 'cam' }, { az: 150, el: 22 }, { az: 60, el: 5, act: 'run' }],
  night: [{ az: 35, el: 6, night: 1 }, { az: 90, el: 4, act: 'show', night: 1 }, { at: 'head', az: 40, night: 1, look: 'cam' }],
  walk: [0, 1, 2, 3, 4, 5].map(i => ({ act: 'walk', az: 90, el: 3, t: 4 + i * 0.22 })),
  run: [0, 1, 2, 3, 4, 5].map(i => ({ act: 'run', az: 90, el: 3, t: 4 + i * 0.11 })),
  acts: ['rest', 'feed', 'call', 'show', 'alert', 'turn'].map(act => ({ act, az: 55, el: 8 })),
  ridden: [{ act: 'ridden', az: 90, el: 4, t: 0 }, { act: 'ridden', az: 90, el: 4 }, { act: 'ridden', az: 150, el: 18 }],
  lods: [0, 1, 2, 3].map(lod => ({ lod, az: 60, el: 6 })),
  head: [{ at: 'head', az: 10 }, { at: 'head', az: 55, look: 'cam' }, { at: 'head', az: 90 }]
};
const cells = o.cells ? JSON.parse(o.cells) : SETS[o.set || 'main'], cols = +(o.cols || Math.min(3, cells.length)), rows = Math.ceil(cells.length / cols), b = await open({ size: [cols * 640, rows * 560], kind: 'studio' });
try {
  await b.goto(`game/studio.html?sp=${id}${o.pal ? '&pal=' + o.pal : ''}${o.seed ? '&seed=' + o.seed : ''}`); await b.wait('window.ST&&(ST.ready||ST.error)', 40000); const e = await b.eval('ST.error||""'); if (e) throw new Error(e);
  console.log(JSON.stringify(await b.eval(`ST.sheet(${JSON.stringify(cells)},${cols})`))); await b.shot(out || `shots/c/${id}.jpg`); console.log(JSON.stringify(await b.eval('ST.info()')));
  if (!o.fast) report(await motion([id], JS), true);
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 2500)); process.exitCode = 1; }
const bad = [...new Set(b.logs())].filter(x => !/favicon/.test(x)); if (bad.length) console.log(bad.slice(0, 8).join('\n').slice(0, 2500)); await b.close(); process.exit();
