// Tiny Chrome DevTools Protocol driver: no dependencies (Node 22+ has WebSocket).
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export async function launch(chromePath) {
  const profile = mkdtempSync(join(tmpdir(), 'fs-cdp-'));
  const proc = spawn(chromePath, ['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',
    '--hide-scrollbars','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'], { stdio: ['ignore','ignore','pipe'] });
  const port = await new Promise((res, rej) => {
    let buf=''; proc.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) res(+m[1]); });
    proc.on('exit', c => rej(new Error('chrome exited '+c)));
    setTimeout(() => rej(new Error('chrome did not start')), 20000);
  });
  return {
    proc, port,
    async page(url) {
      const r = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url || 'about:blank')}`, { method: 'PUT' });
      const t = await r.json();
      return connect(t.webSocketDebuggerUrl);
    },
    close() { proc.kill(); }
  };
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0; const pending = new Map(); const listeners = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { const {res, rej} = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else if (m.method) listeners.forEach(l => l(m)); };
  const ready = new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (method, params={}) => new Promise((res, rej) => { pending.set(++id, {res, rej}); ws.send(JSON.stringify({id, method, params})); });
  const once = (method) => new Promise(res => { const l = m => { if (m.method === method) { listeners.splice(listeners.indexOf(l),1); res(m.params); } }; listeners.push(l); });
  return {
    ready, send, once,
    async emulate(width, height, mobile=true, dpr=1) { await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile }); },
    async goto(url) { await send('Page.enable'); const loaded = once('Page.loadEventFired'); await send('Page.navigate', { url }); await loaded; },
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + JSON.stringify(r.exceptionDetails.exception)); return r.result.value; },
    async screenshot() { const r = await send('Page.captureScreenshot', { format: 'png' }); return Buffer.from(r.data, 'base64'); },
    close() { ws.close(); }
  };
}
