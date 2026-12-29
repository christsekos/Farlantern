import { tidy, fresh, load, store, loadSettings, DEFAULTS } from '../game/js/save.js';
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } };
ok(tidy(null) === null, 'null'); ok(tidy([]) === null, 'array'); ok(tidy({ v: 2 }) === null, 'version');
const s = tidy({ ...fresh(), light: 9999, seed: NaN, lit: [], place: { body: 1, d: [0, 1, null], f: [1, 0, 0] } }); ok(s.light === 300 && s.seed === 1 && !Array.isArray(s.lit) && s.place === null, 'repair');
const g = tidy({ ...fresh(), place: { body: 1, d: [0, 1, 0], f: [1, 0, 0] } }); ok(g.place.body === 1, 'place kept');
ok(load() === null, 'no storage'); ok(store(fresh()) === false, 'store without storage'); ok(JSON.stringify(loadSettings()) === JSON.stringify(DEFAULTS), 'settings'); console.log(process.exitCode ? 'failed' : 'save: all good');
{ const pal = i => ({ key: 'k' + i, body: '1:1', sp: '1:1/a', seed: i, young: false, pos: [i, 0, 0] }), q = tidy({ ...fresh(), pals: [...Array(205)].map((_, i) => pal(i)).concat([{ key: 'x' }, null]) }); if (q.pals.length !== 200 || q.pals[199].key !== 'k204') { console.log('FAIL friends kept, newest first to stay'); process.exitCode = 1; } }
