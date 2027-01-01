import { play } from './play-kit.mjs';
const b = await play({ size: [1600, 900] }), say = async (m, e) => console.log(m, await b.eval(e));
const where = `FL.G.W.sys.name+' | visited '+JSON.stringify(FL.G.s.visited)+' | light '+Math.floor(FL.G.s.light)`;
const jump = async pick => { await b.eval(`(()=>{const G=FL.G;G.s.light=300;G.map();return 1})()`); await b.sleep(1200); const name = await b.eval(`(()=>{const G=FL.G,p=G.ui.top,s=p.chart.sys.find(${pick});s.b.focus();return s.name})()`); await b.sleep(1300); await b.shot('shots/play/home-' + name + '.jpg'); await b.eval(`(()=>{FL.G.ui.top.go.click();return 1})()`); const t = Date.now(); while (Date.now() - t < 25000) { await b.sleep(400); if (await b.eval(`!FL.G.warping`) === true && Date.now() - t > 4000) break; } await say('travelled to ' + name + ':', where); };
await say('start:', where); await b.eval(`(()=>{const L=FL.G.body.lanterns[0];FL.K.light(2);return 1})()`); await say('lit at home:', `FL.G.body.lanterns.filter(l=>l.lit).length`);
await jump(`s=>s.i===3`); await jump(`s=>s.i===5`); await jump(`s=>s.first`); await b.sleep(800);
await say('lit after coming home:', `FL.G.W.sys.bodies[1].lanterns.filter(l=>l.lit).length`); await say('error', `String(FL.error||'none')`); await b.end();
