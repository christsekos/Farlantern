// Worker: grows creature meshes away from the main thread.
import { SPECIES } from './species/index.js';
import { buildSpecies } from './kit.js';
onmessage = e => { const { job, id, seed, pal, lod } = e.data; try { const m = buildSpecies(SPECIES.find(s => s.id === id), seed, pal, lod).mesh(); postMessage({ job, id, mesh: m }, [m.vtx, m.idx.buffer]); } catch (err) { postMessage({ job, id, error: String(err.stack || err) }); } };
