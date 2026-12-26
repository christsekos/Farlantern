import { makeTerrain } from './terrain.js';
const planets = new Map();
onmessage = e => {
  const m = e.data;
  if (m.t === 'planet') { planets.set(m.id, makeTerrain(m.T)); return; }
  if (m.t === 'clear') { planets.clear(); return; }
  const P = planets.get(m.id);
  if (!P) { postMessage({ t: 'miss', key: m.key }); return; }
  if (m.t === 'patch') {
    const r = P.patch(m.f, m.l, m.x, m.y);
    postMessage({ t: 'patch', key: m.key, gen: m.gen, ...r }, [r.pos.buffer, r.nrm.buffer, r.msk.buffer]);
  } else if (m.t === 'scatter') {
    const r = P.scatter(m.f, m.l, m.x, m.y, m.rules, m.count);
    postMessage({ t: 'scatter', key: m.key, gen: m.gen, ...r }, r.lists.map(a => a.buffer));
  }
};
postMessage({ t: 'ready' });
