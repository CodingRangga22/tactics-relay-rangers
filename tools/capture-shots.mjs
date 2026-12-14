// Screenshot capture: serves game/, opens each shots.json scene in headless Chrome over the DevTools protocol, waits
// for window.__shotReady and saves a 1280x800 JPEG (quality stepped down until it fits 256 KiB). Also renders the
// judge-style contact sheet (cover 768x480 + small cells) and a 300 px preview strip for review.
//   node tools/capture-shots.mjs [outDir] [--sheet sheet.png]
//   node tools/capture-shots.mjs outDir --play   (autoplays every mission in Chrome: outcome, page errors, a round-3 frame)
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const repo = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const args = process.argv.slice(2);
const outDir = resolve(args.find((a) => !a.startsWith('--')) ?? join(repo, 'screenshots'));
const sheetIdx = args.indexOf('--sheet');
const sheetPath = sheetIdx >= 0 ? resolve(args[sheetIdx + 1]) : null;
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MAX = 230 * 1024; // under the 256 KiB gate, leaving the dossier headroom

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const root = join(repo, 'game');
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = p.startsWith('/__shots/') ? join(outDir, p.slice(9)) : join(root, p);
  if (!existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const profile = join(tmpdir(), `rr-chrome-${process.pid}`);
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1280,800', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => {
  let buf = '';
  chrome.stderr.on('data', (d) => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) res(m[1]);
  });
  setTimeout(() => rej(new Error('chrome did not start')), 15000);
});

const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let nextId = 1;
const pending = new Map();
const pageErrors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.method === 'Runtime.exceptionThrown') pageErrors.push(msg.params.exceptionDetails?.exception?.description ?? msg.params.exceptionDetails?.text);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
function send(method, params = {}, sessionId) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params, sessionId }));
  return new Promise((r) => pending.set(id, r));
}
const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false }, sessionId);
await send('Runtime.enable', {}, sessionId);

async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, sessionId);
  return r.result?.result?.value;
}

async function open(url, readyExpr) {
  await send('Page.navigate', { url }, sessionId);
  for (let i = 0; i < 200; i += 1) {
    await new Promise((r) => setTimeout(r, 100));
    if (await evaluate(readyExpr)) return true;
  }
  throw new Error(`timeout ${url}`);
}

async function capture(format, quality, clip) {
  const r = await send('Page.captureScreenshot', { format, quality, clip: clip ?? { x: 0, y: 0, width: 1280, height: 800, scale: 1 } }, sessionId);
  return Buffer.from(r.result.data, 'base64');
}

mkdirSync(outDir, { recursive: true });
if (args.includes('--play')) {
  for (let m = 0; m < 6; m += 1) {
    await open(`http://127.0.0.1:${port}/index.html?autoplay=1&mission=${m}&seed=4`, 'typeof window.__autoplay === "function"');
    let state = null;
    let framed = false;
    for (let t = 0; t < 1800; t += 1) {
      await new Promise((r) => setTimeout(r, 100));
      state = await evaluate('window.__autoplay()');
      if (!framed && state.round >= 3) {
        writeFileSync(join(outDir, `play-${m}.jpg`), await capture('jpeg', 80));
        framed = true;
      }
      if (state.screen === 'result') break;
    }
    console.log(`mission ${m}: ${state.screen} round ${state.round} ${JSON.stringify(state.outcome)} errors ${pageErrors.length}`);
  }
  if (pageErrors.length) console.log('PAGE ERRORS', JSON.stringify(pageErrors));
  ws.close();
  chrome.kill();
  server.close();
  process.exit(0);
}
const shots = JSON.parse(readFileSync(join(repo, 'shots.json'), 'utf8'));
const errors = [];
for (const s of shots) {
  if (only && !s.name.includes(only)) continue;
  await open(`http://127.0.0.1:${port}/index.html${s.query}`, 'window.__shotReady === true');
  const errs = await evaluate('window.__errors || null');
  if (errs) errors.push(errs);
  let q = 92;
  let img = await capture('jpeg', q);
  while (img.length > MAX && q > 40) {
    q -= 4;
    img = await capture('jpeg', q);
  }
  writeFileSync(join(outDir, s.name), img);
  console.log(`${s.name}: ${img.length} bytes, q${q}`);
}

if (sheetPath) {
  // The judge's view: cover fitted in 768x480 on top, the rest in a row of small cells beneath; plus 300 px previews.
  const names = shots.map((s) => s.name);
  const cells = names.slice(1).map((n) => `<img src="/__shots/${n}" style="width:250px;border:1px solid #888">`).join('');
  const small = names.map((n) => `<img src="/__shots/${n}" style="width:300px;border:1px solid #888">`).join('');
  const html = `<html><body style="margin:0;background:#fff;font:12px sans-serif"><div style="width:1240px;padding:8px">
    <img src="/__shots/${names[0]}" style="width:768px;height:480px;display:block;border:1px solid #888">
    <div style="display:flex;gap:6px;margin-top:6px">${cells}</div>
    <div style="margin-top:10px">300 px:</div><div style="display:flex;gap:6px;flex-wrap:wrap">${small}</div></div>
    <script>window.__ready=true</script></body></html>`;
  writeFileSync(join(outDir, '__sheet.html'), html);
  await send('Emulation.setDeviceMetricsOverride', { width: 1260, height: 1000, deviceScaleFactor: 1, mobile: false }, sessionId);
  await open(`http://127.0.0.1:${port}/__shots/__sheet.html`, 'window.__ready === true && [...document.images].every(i => i.complete)');
  writeFileSync(sheetPath, await capture('png', undefined, { x: 0, y: 0, width: 1260, height: 1000, scale: 1 }));
  rmSync(join(outDir, '__sheet.html'));
  console.log(`sheet: ${sheetPath}`);
}
if (errors.length || pageErrors.length) console.log('PAGE ERRORS', JSON.stringify([...errors, ...pageErrors]));
ws.close();
chrome.kill();
server.close();
try { rmSync(profile, { recursive: true, force: true }); } catch {}
