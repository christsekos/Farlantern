// The warden of the verdant worlds: node tools/test-warden-verdant.mjs
import { warden } from './warden-kit.mjs'; import { volley } from '../game/js/wardens/verdant.js'; import { COMMON } from '../game/js/wardens/common.js';
const { ok, head, duel, done, M, K } = await warden('verdant'), { rotAxis } = M;
head('Its roots');
{
  // a volley whose middle line passes m metres beside the traveller, who stands still
  const off = (m, stage = 0, hover = 0) => { const D = duel(14, stage), { p, A, e } = D; A.list.length = 1; A.list[0] = e; e.state = 'rest'; e.dissolve = 0; A.mercy = 0; volley(A, e, rotAxis(D.to(), p.up, Math.asin(m / 14)), 0.8); p.log.length = 0; p.run(1.6, () => { if (e.state === 'rest') e.t = 0; A.queue.length = 0; return { hover }; }); return { hit: p.log.some(q => q.type === 'hit'), A, e, p, D }; };
  ok(off(0).hit && off(1).hit, 'strike whoever stays on their line'); ok(!off(2).hit && !off(-2.4).hit, 'two steps aside are enough'); ok(!off(3.2, 1).hit && !off(3.4, 2).hit, 'there is room between the lines at every stage'); ok(!off(0, 0, 3).hit, 'they pass under somebody well above the ground');
  const q = off(0); ok(!q.A.zones.length && q.e.lines.length === 3, 'a line is gone once it has broken out'); q.A.setting = 'light'; q.e.stage = 1; q.e.lines = null; volley(q.A, q.e, q.D.to(), 1); ok(q.A.zones.length === 3, 'fewer lines with danger on light');
  ok(duel(14, 1).try('roots').zones === 5 && duel(14, 2).try('roots').zones === 6, 'five lines at the second stage, two volleys of three at the last');
}
ok([K, COMMON].every(k => [0, 1, 2].map(stage => k.skirt({ stage })).join() === '5.6,6,4.2'), 'it and the common warden keep the traveller 5.6, 6 and 4.2 m away');
done();
