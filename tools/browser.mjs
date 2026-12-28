// Drives a headless Chrome over the DevTools protocol, with no npm dependencies.
// Usage from a script:
//   import { open } from './browser.mjs';
//   const b = await open({ size: [1600, 900] });
//   await b.goto('game/index.html?dev=1');
//   await b.eval('FL.ready');            // awaits promises, returns JSON values
//   await b.shot('shots/a.png');
//   console.log(b.logs()); await b.close();
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync, mkdirSync, openSync, closeSync, unlinkSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);

export function serve(root = ROOT, port = 0) {
  const s = createServer(async (q, r) => {
    const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(root)) { r.writeHead(403).end(); return; }
    try { const d = await readFile(p.endsWith(path.sep) ? p + 'index.html' : p); r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); } catch { r.writeHead(404).end('not found'); }
  });
  return new Promise(ok => s.listen(port, '127.0.0.1', () => ok({ port: s.address().port, close: () => s.close() })));
}

// Reuse browser profiles so compiled shaders stay cached; each running browser holds its own.
function profile() {
  for (let i = 0; i < 40; i++) {
    const dir = path.join(tmpdir(), 'farlantern-chrome-' + i), lock = dir + '.lock'; mkdirSync(dir, { recursive: true });
    try { if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > 6e5) unlinkSync(lock); closeSync(openSync(lock, 'wx')); return { dir, release: () => { try { unlinkSync(lock); } catch { /* gone */ } } }; } catch { /* in use */ }
  }
  throw new Error('no free browser profile');
}

// Machine-wide limit, shared by every script: the game starts many terrain workers, the studio none.
// kind 'game': 2 at once. kind 'studio': 3 at once. Others wait their turn.
const LIMIT = { game: 2, studio: 3 };
async function slot(kind) {
  const n = LIMIT[kind] || 2, t0 = Date.now(); for (;;) {
    for (let i = 0; i < n; i++) { const f = path.join(tmpdir(), `farlantern-slot-${kind}-${i}`); try { if (existsSync(f) && Date.now() - statSync(f).mtimeMs > 3e5) unlinkSync(f); closeSync(openSync(f, 'wx')); return () => { try { unlinkSync(f); } catch { /* gone */ } }; } catch { /* taken */ } }
    if (Date.now() - t0 > 5.5e5) throw new Error('no free browser slot'); await new Promise(r => setTimeout(r, 250 + Math.random() * 250));
  }
}
export async function open({ size = [1600, 900], gpu = 'high', kind = 'game' } = {}) {
  const exe = CHROME.find(existsSync); if (!exe) throw new Error('Chrome not found; set CHROME');
  const free = await slot(kind), { dir, release: rel } = profile(), srv = await serve(), release = () => { rel(); free(); }; process.once('exit', release);
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required', `--window-size=${size[0]},${size[1]}`, 'about:blank'];
  if (gpu === 'high') args.unshift('--force_high_performance_gpu'); if (gpu === 'low') args.unshift('--force_low_power_gpu');
  const ch = spawn(exe, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((ok, no) => { let b = ''; const t = setTimeout(() => { ch.kill(); srv.close(); release(); no(new Error('Chrome did not start')); }, 60000); ch.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) { clearTimeout(t); ok(m[0]); } }); });
  const ws = new WebSocket(wsUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const wait = new Map(), log = []; let sid = null;
  ws.onmessage = e => {
    const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); if (w) m.error ? w[1](new Error(m.error.message)) : w[0](m.result); return; }
    if (m.method === 'Runtime.consoleAPICalled') log.push(`[${m.params.type}] ` + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
    if (m.method === 'Runtime.exceptionThrown') { const x = m.params.exceptionDetails; log.push('[exception] ' + (x.exception?.description || x.text)); }
    if (m.method === 'Log.entryAdded') log.push(`[${m.params.entry.level}] ${m.params.entry.text} ${m.params.entry.url || ''}`);
  };
  const send = (method, params = {}, s = sid) => new Promise((ok, no) => { const k = ++id; wait.set(k, [ok, no]); ws.send(JSON.stringify({ id: k, method, params, ...(s ? { sessionId: s } : {}) })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }, null); sid = (await send('Target.attachToTarget', { targetId, flatten: true }, null)).sessionId;
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); const resize = (w, h, mobile = false) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile }); await resize(...size);
  const api = {
    send, resize, port: srv.port,
    goto: async p => { await send('Page.navigate', { url: /^https?:/.test(p) ? p : `http://127.0.0.1:${srv.port}/${p}` }); await api.wait('document.readyState!=="loading"', 15000); },
    eval: async (expr, timeout = 120000) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    wait: async (expr, ms = 60000) => { const t = Date.now(); for (;;) { try { if (await api.eval(`!!(${expr})`)) return true; } catch { /* page not ready */ } if (Date.now() - t > ms) throw new Error('timed out waiting for ' + expr + '\n' + log.slice(-12).join('\n')); await new Promise(r => setTimeout(r, 80)); } },
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    shot: async (file, clip) => { const r = await send('Page.captureScreenshot', { format: file.endsWith('.jpg') ? 'jpeg' : 'png', ...(file.endsWith('.jpg') ? { quality: 88 } : {}), ...(clip ? { clip: { ...clip, scale: 1 } } : {}) }); const f = path.resolve(ROOT, file); await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, Buffer.from(r.data, 'base64')); return f; },
    key: async (key, down = true, code = key.length === 1 ? 'Key' + key.toUpperCase() : key) => send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', key, code }),
    mouse: (type, x, y, o = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...o }),
    logs: () => [...log],
    close: async () => { try { await send('Browser.close', {}, null); } catch { /* closing */ } srv.close(); ws.close(); await new Promise(r => setTimeout(r, 300)); ch.kill(); release(); }
  };
  return api;
}
