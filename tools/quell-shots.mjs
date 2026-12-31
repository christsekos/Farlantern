// Pictures and timings of the Quell and the traveller's light, in the real renderer.
//   node tools/quell-shots.mjs shades night            sets of shots, at one time of day (day | low | dusk | night)
//   node tools/quell-shots.mjs shades day --one=wind   only the named shots of a set
//   node tools/quell-shots.mjs warden day --world=ember  the same on another kind of world, with the warden of that world (sets warden, close, acts)
//   node tools/quell-shots.mjs acts day --world=ember    every move of that warden by the real rules, before and after the blow (--one=slam0-wind,...)
//   node tools/quell-shots.mjs perf                    graphics and processor time of a full fight
import { open } from './browser.mjs';
const SUN = { day: [45, 70], low: [10, 115], back: [12, 12], dusk: [-1, 25], night: [-22, 200] };
const SETS = {
  shades: {
    pack: { s: 'pack', t: 2.55, eye: [-1.2, 1.9, 2.8], look: [0.3, 1, 14], fov: 58 },
    side: { s: 'shade', t: 2, eye: [2.6, 1.3, 7.2], look: [0, 0.75, 12], fov: 42 },
    front: { s: 'shade', t: 2.4, eye: [-3.6, 1.2, 8.2], look: [0, 0.75, 12], fov: 42 },
    run: { s: 'run', t: 2.55, eye: [0, 1.7, 2.6], look: [0, 0.8, 9], fov: 50 },
    row: { s: 'row', t: 3.42, eye: [2.6, 2.0, 7], look: [2.6, 0.8, 14], fov: 62 },
    wind: { s: 'shadeAct', t: 1.84, eye: [-2.6, 1.5, 6.4], look: [0.8, 0.9, 12.5], fov: 50 },
    lunge: { s: 'shadeAct', t: 2.07, eye: [-3.6, 1.5, 5.4], look: [0, 0.9, 11], fov: 55 }
  },
  wisps: {
    three: { s: 'wisps', t: 3.2, eye: [0, 2, 1], look: [0, 4.4, 17], fov: 62 },
    one: { s: 'wisp', t: 4.1, eye: [0, 2.4, 5], look: [0, 3.6, 14], fov: 50 },
    wind: { s: 'wispAct', t: 1.84, eye: [-1, 2.2, 7], look: [4, 4.2, 16], fov: 50 },
    lunge: { s: 'wispAct', t: 2.08, eye: [-3, 2, 5], look: [0.5, 2.9, 12], fov: 58 }
  },
  warden: {
    s0: { s: 'warden', t: 5, set: { stage: 0, act: false }, eye: [0, 2.4, 0], look: [3.4, 10.5, 40], fov: 62 },
    s1: { s: 'warden', t: 5, set: { stage: 1, act: false }, eye: [0, 2.4, 0], look: [3.4, 10, 40], fov: 62 },
    s2: { s: 'warden', t: 5, set: { stage: 2, act: false }, eye: [0, 2.4, 0], look: [3.4, 11, 40], fov: 62 }
  },
  wardenSide: {
    slam1: { s: 'warden', t: 5.4, set: { stage: 0, act: true, move: 'slam' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 },
    slam2: { s: 'warden', t: 5.86, set: { stage: 0, act: true, move: 'slam' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 },
    slam3: { s: 'warden', t: 6.0, set: { stage: 0, act: true, move: 'slam' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 },
    slam4: { s: 'warden', t: 6.12, set: { stage: 0, act: true, move: 'slam' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 },
    slam5: { s: 'warden', t: 6.5, set: { stage: 0, act: true, move: 'slam' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 },
    low1: { s: 'warden', t: 5.86, set: { stage: 1, act: true, move: 'low' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 },
    low2: { s: 'warden', t: 6.1, set: { stage: 1, act: true, move: 'low' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 },
    rain2: { s: 'warden', t: 6.1, set: { stage: 2, act: true, move: 'rain' }, eye: [-30, 5, 34], look: [3, 9, 35], fov: 58 }
  },
  wardenActs: {
    slamW: { s: 'warden', t: 5.84, set: { stage: 0, act: true, move: 'slam' }, eye: [-6, 2.4, 6], look: [3, 9.5, 38], fov: 66 },
    slamS: { s: 'warden', t: 6.22, set: { stage: 0, act: true, move: 'slam' }, eye: [-6, 2.4, 6], look: [3, 8.5, 38], fov: 66 },
    lowW: { s: 'warden', t: 5.84, set: { stage: 1, act: true, move: 'low' }, eye: [-6, 2.4, 6], look: [3, 8.5, 38], fov: 66 },
    lowS: { s: 'warden', t: 6.22, set: { stage: 1, act: true, move: 'low' }, eye: [-6, 2.4, 6], look: [3, 8.5, 38], fov: 66 },
    rainW: { s: 'warden', t: 5.84, set: { stage: 2, act: true, move: 'rain' }, eye: [-6, 2.4, 6], look: [3, 9.5, 38], fov: 66 },
    morph: { s: 'wardenMorph', t: 2, eye: [0, 2.4, 0], look: [3.4, 10, 40], fov: 62 },
    end: { s: 'wardenEnd', t: 2.3, eye: [0, 2.4, 0], look: [3.4, 11, 40], fov: 62 }
  },
  close: { near: { s: 'warden', t: 5, set: { stage: 0, act: false, wz: 27 }, eye: [-3, 1.9, 9], look: [2.5, 6.5, 24], fov: 66 }, side: { s: 'warden', t: 5, set: { stage: 0, act: false }, eye: [-24, 3, 22], look: [4, 9.5, 39], fov: 50 }, far: { s: 'warden', t: 5, set: { stage: 0, act: false, wz: 90 }, eye: [0, 2.4, 0], look: [4, 9, 85], fov: 40 } },
  light: {
    sweep1: { s: 'sweep', t: 0.13, eye: [1.1, 2.3, 1.6], look: [0, 1.3, 9], fov: 60 },
    sweep2: { s: 'sweep', t: 0.8, eye: [1.1, 2.3, 1.6], look: [0, 1.3, 9], fov: 60 },
    sweep3: { s: 'sweep', t: 1.4, eye: [1.1, 2.3, 0.6], look: [0, 1.3, 9], fov: 60 },
    wave1: { s: 'wave', t: 0.16, eye: [1.1, 2.6, 0.6], look: [0, 1, 9], fov: 60 },
    wave2: { s: 'wave', t: 0.36, eye: [1.1, 2.6, 0.6], look: [0, 1, 12], fov: 60 },
    gather: { s: 'gather', t: 1.6, eye: [2.2, 2.2, 1.8], look: [0, 1.8, 9], fov: 60 },
    turn: { s: 'turn', t: 0.12, eye: [1.6, 2.1, 2.4], look: [0, 1.2, 8], fov: 60 },
    burst: { s: 'burst', t: 0.34, eye: [1.8, 2.4, -0.6], look: [0, 1.8, 7], fov: 60 }
  },
  hero: { fight: { s: 'fight', t: 2.62, eye: [1.3, 1.9, 1.9], look: [-0.2, 1.4, 9], fov: 62 }, fight2: { s: 'fight', t: 3.3, eye: [-1.6, 1.5, 2.2], look: [0.4, 1.5, 9], fov: 62 } }
};
const a = process.argv.slice(2), pos = a.filter(x => !x.startsWith('--')), o = Object.fromEntries(a.filter(x => x.startsWith('--')).map(x => x.slice(2).split('='))), set = pos[0] || 'shades', times = (pos[1] || 'day').split(','), b = await open({ size: [1600, 900], gpu: o.gpu || 'high' }), t0 = Date.now();
try {
  await b.goto(`game/quell-demo.html?ui=0&q=${o.q || 'high'}${o.body ? '&body=' + o.body : ''}${o.seed ? '&seed=' + o.seed : ''}${o.world ? '&world=' + o.world : ''}`); await b.wait('window.QD&&(QD.ready||QD.error)', 45000); const err = await b.eval('QD.error||""'); if (err) throw new Error(err);
  if (set === 'acts') { SETS.acts = {}; for (const [n, own] of await b.eval('QD.moves')) for (const stage of own ? [0, 1, 2] : [{ slam: 0, low: 1, rain: 2 }[n] ?? 0]) for (const [k, till] of [['wind', { wind: 0.75 }], ['hit', { after: +(o.after || 0.4) }]]) SETS.acts[n + stage + '-' + k] = { s: 'acts', t: 14, set: { stage, move: n, till }, eye: [-13, 6.5, 0], look: [2.5, 6.5, 26], fov: 66 }; }
  if (set === 'perf') {
    await b.eval(`QD.sun(20,80);Object.assign(QD.V,{eye:[1.3,2.2,1],look:[1,3.5,14],fov:62,az:0,zoom:1});QD.play('none')`); await b.eval('QD.settled(60)');
    // --one=0,1,2: only the warden, attacking, in these stages; --look=none measures the common one instead
    if (o.one) { await b.eval(`QD.look=${o.look ? JSON.stringify(o.look) : 'undefined'};QD.move='${o.move || 'slam'}';QD.wz=32;Object.assign(QD.V,{eye:[1.3,2.2,1],look:[3,7,26],fov:66})`); for (const s of o.one.split(',')) { await b.eval(`QD.stage=${s};QD.play('acts',1)`); await b.sleep(900); const p = []; for (let i = 0; i < 3; i++) p.push(await b.eval('QD.R.g.profile(80)')); p.sort((x, y) => x.total - y.total); console.log('stage', s, 'cpu', (await b.eval('QD.cpu')).toFixed(2), 'ms; gpu', JSON.stringify(p[1])); } }
    else for (const s of ['none', 'pack', 'full']) { await b.eval(`QD.play('${s}',1)`); await b.sleep(900); const p = await b.eval('QD.R.g.profile(60)'); await b.sleep(400); console.log(s.padEnd(6), 'cpu', (await b.eval('QD.cpu')).toFixed(2), 'ms; gpu', JSON.stringify(p), JSON.stringify(await b.eval('(()=>{const f=QD.quell.fx;return {glass:f.shards.n,smoke:f.smoke.n,ribbon:f.rib.n,spark:f.spark.n,pool:f.pool.n}})()'))); await b.shot(`shots/action/perf-${s}.jpg`); }
  } else for (const time of times) for (const [name, v] of Object.entries(SETS[set])) {
    if (o.one && !o.one.split(',').includes(name)) continue; const [el, az] = SUN[time], live = o.live !== undefined || v.live; await b.eval(`(()=>{QD.stage=0;QD.act=false;QD.move=undefined;QD.wz=undefined;QD.till=null;QD.look=${o.look ? JSON.stringify(o.look) : 'undefined'};QD.deep=${/warden|close|acts/.test(set)};Object.assign(QD,${JSON.stringify(v.set || {})});QD.sun(${el},${az});Object.assign(QD.V,${JSON.stringify({ eye: v.eye, look: v.look, fov: v.fov, az: 0, zoom: 1 })});QD.play('${v.s}',${v.t},${!live})})()`);
    await b.eval(`QD.settled(${live ? 14 : 24})`); const e = await b.eval('QD.error||""'); if (e) throw new Error(e); await b.shot(`shots/action/${o.tag || ''}${o.world ? o.world + '-' : ''}${set}-${name}-${time}.jpg`); console.log(name, time, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  }
} catch (e) { console.log('FAILED', String(e.stack || e).slice(0, 2500)); process.exitCode = 1; }
const bad = [...new Set(b.logs())].filter(x => !/favicon/.test(x)); if (bad.length) console.log(bad.slice(0, 8).join('\n').slice(0, 3000)); await b.close(); process.exit();
