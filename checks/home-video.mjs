// Home page video check. Run from the site folder:
//   node checks/home-video.mjs                           serves this folder itself and checks the page in headless Chrome
//   node checks/home-video.mjs https://fieldstripapp.com  the same checks against the live address
//   FS_PLANT=<name> node checks/home-video.mjs           serves a deliberately broken copy of the page (local only), to
//                                                         prove the check goes red for that fault; names are in PLANTS below
// Rewritten 2026-12-08 for the site rework (Darren's order, item 9). The three-minute embed (ordered 2026-11-21/22) is
// gone: the page carries ONE short clip of one guide followed start to finish — muted with no sound track, H.264, a few
// MB, tap to play (no autoplay), a poster first, placed near the top after the screenshots — and the three-minute video
// is a plain link, "Watch the full walkthrough", to the YouTube page, not an embed. This check proves: the attributes;
// the file is H.264 with no sound track and under 5 MB; the poster loads at the clip's own size; the portrait box has area
// before the file loads and keeps its size; nothing plays until tapped, a tap plays it, and it runs 20-30 seconds; the
// clip sits after the screenshots and before the rating block and the first section; the link is there, once, as a link;
// nothing scrolls sideways. Sideways is measured against clientWidth (see the 2026-11-24 note in store-links.mjs).
// The check removes its own scratch Chrome folder when it finishes, pass or fail. No dependencies: Node 22+ and Chrome.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdtempSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const CLIP = 'assets/fieldstrip-guide-glock19.mp4', POSTER = 'assets/fieldstrip-guide-glock19-poster.jpg', W = 540, H = 1168;
const WALK = 'https://youtu.be/HC2XqY0Y1TY', WALK_TEXT = 'Watch the full walkthrough', MAX_BYTES = 5e6;
const PLANTS = {   // each breaks exactly one promise; the check must go red on it, for that reason
  autoplay: h => h.replace('<video controls muted', '<video autoplay controls muted'),
  unmuted: h => h.replace('<video controls muted playsinline', '<video controls playsinline'),
  embed: h => h.replace(`<p class="walklink"><a href="${WALK}">${WALK_TEXT}</a></p>`, `<iframe src="https://www.youtube.com/embed/HC2XqY0Y1TY"></iframe>`),
  order: h => { const c = h.match(/  <figure class="clip">[\s\S]*?<\/figure>\n/)[0]; return h.replace(c, '').replace('  <section id="capability">', c + '  <section id="capability">'); },
};
const PLANT = process.env.FS_PLANT || '';
if (PLANT && !PLANTS[PLANT]) { console.error(`REFUSED: FS_PLANT=${PLANT} is not one of ${Object.keys(PLANTS).join(', ')}`); process.exit(2); }
if (PLANT && process.argv[2]) { console.error('REFUSED: a planted fault is served only from this folder, never checked against an address'); process.exit(2); }
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => existsSync(p));
const root = resolve('.');
const html = PLANT ? PLANTS[PLANT](readFileSync(join(root, 'index.html'), 'utf8')) : readFileSync(join(root, 'index.html'), 'utf8');
if (PLANT) { if (html === readFileSync(join(root, 'index.html'), 'utf8')) { console.error(`REFUSED: FS_PLANT=${PLANT} changed nothing`); process.exit(2); } console.log(`PLANTED  ${PLANT}`); }
let failed = 0;
const ok = (cond, what, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`);
  if (!cond) failed++;
};

// 1. The page carries one video element, with the ordered attributes, and the file is what was ordered.
const tags = html.match(/<video[^>]*>/g) || [];
const tag = tags[0] || '';
ok(tags.length === 1, 'index.html has one video element', `${tags.length} found`);
for (const a of ['muted', 'playsinline', 'controls']) ok(new RegExp(`\\s${a}[\\s>]`).test(tag), `video has ${a}`);
ok(!/\sautoplay[\s>]/.test(tag), 'video does not autoplay (tap to play)');
ok(/preload="none"/.test(tag), 'video preloads nothing until tapped');
ok(!/\sloop[\s>]/.test(tag), 'video does not loop');
const poster = (tag.match(/poster="([^"]+)"/) || [])[1];
const src = (tag.match(/src="([^"]+)"/) || [])[1];
ok(poster === POSTER && existsSync(join(root, poster)), 'poster file is in the repository', poster);
ok(src === CLIP && existsSync(join(root, src)), 'clip file is in the repository', src);
if (src && existsSync(join(root, src))) {
  const mp4 = readFileSync(join(root, src));
  ok(mp4.length < MAX_BYTES, 'the clip is a few MB at most (under 5 MB)', `${(mp4.length / 1e6).toFixed(2)} MB`);
  const handlers = [...mp4.toString('latin1').matchAll(/hdlr\0{4}\0{4}(vide|soun)/g)].map(m => m[1]);
  ok(handlers.includes('vide') && !handlers.includes('soun'), 'the clip has a picture track and no sound track', handlers.join(', ') || 'no track handlers found');
  ok(mp4.includes('avc1'), 'the picture is H.264 (avc1)');
}
const walks = [...html.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].filter(m => m[2].trim() === WALK_TEXT);
ok(walks.length === 1 && walks[0][1] === WALK, `"${WALK_TEXT}" is one plain link to ${WALK}`, walks.map(m => m[1]).join(', ') || 'no such link');
ok(!/<iframe|youtube\.com\/embed|youtube-nocookie/i.test(html), 'no video is embedded from YouTube (no iframe)');

// 2. Serve this folder (or use the given address) and confirm both files load over HTTP.
let base = process.argv[2];
let server;
if (!base) {
  const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' };
  server = createServer((req, res) => {
    const p = join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!p.startsWith(root) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    const data = p === join(root, 'index.html') ? Buffer.from(html) : readFileSync(p);
    const size = data.length;
    const type = types[extname(p)] || 'application/octet-stream';
    const range = req.headers.range && req.headers.range.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const s = +range[1] || 0, e = range[2] ? Math.min(+range[2], size - 1) : size - 1;
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 });
      return res.end(data.subarray(s, e + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
    res.end(data);
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
}
base = base.replace(/\/$/, '');
for (const [what, path, type] of [['poster', poster, 'image/'], ['clip file', src, 'video/mp4']]) {
  const r = await fetch(`${base}/${path}`, { headers: { Range: 'bytes=0-1023' } }).catch(e => ({ status: String(e) }));
  const ctype = r.headers ? (r.headers.get('content-type') || '') : '';
  ok(r.status === 206 || r.status === 200, `${what} loads from ${base}`, `HTTP ${r.status}, ${ctype}`);
  if (r.headers) ok(ctype.startsWith(type), `${what} is served as ${type}`);
}

// 3. Render the page in headless Chrome at a phone size and a desktop size.
if (!CHROME) {
  console.log('FAIL  no Chrome found for the render check');
  failed++;
} else {
  const profile = mkdtempSync(join(tmpdir(), 'fs-check-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--autoplay-policy=user-gesture-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  // On every way out, pass or fail or stopped early: stop the one Chrome this check started, and remove its scratch folder.
  const clear = () => { for (let i = 0; i < 25; i++) { try { rmSync(profile, { recursive: true, force: true }); return true; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); } } return false; };
  process.on('exit', () => { try { chrome.kill(); } catch {} if (!clear()) console.log(`      (could not remove the scratch folder ${profile})`); });
  const port = await new Promise((res, rej) => {
    let b = '';
    chrome.stderr.on('data', d => { b += d; const m = b.match(/127\.0\.0\.1:(\d+)/); if (m) res(+m[1]); });
    setTimeout(() => rej(new Error('Chrome did not start')), 20000);
  });
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const cb = pending.get(m.id); pending.delete(m.id); if (cb) cb(m); } else waiters.forEach(w => w(m));
  };
  const send = (method, params = {}) => new Promise(res => { pending.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await send('Page.enable');
  for (const [name, w, h] of [['phone 390x844', 390, 844], ['desktop 1440x900', 1440, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    const loaded = new Promise(r => waiters.push(m => { if (m.method === 'Page.loadEventFired') r(); }));
    await send('Page.navigate', { url: `${base}/index.html?check=${Date.now()}` });
    await loaded;
    await sleep(1500);
    const v = await evaluate(`(async () => {
      const v = document.querySelector('.clip video'); if (!v) return null;
      const r0 = v.getBoundingClientRect();
      const posterOk = await new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null); i.src = v.poster; });
      const el = s => document.querySelector(s), before = (a, b) => !!(a && b) && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const clip = v.closest('.clip');
      return { box0: [Math.round(r0.width), Math.round(r0.height)], posterOk, pausedAtLoad: v.paused, timeAtLoad: v.currentTime, muted: v.muted,
        order: before(el('.shots'), clip) && before(clip, el('.proof')) && before(clip, el('#product')) && before(el('#covered'), clip),
        sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth };
    })()`);
    ok(v, `${name}: the clip is on the page`);
    if (!v) continue;
    ok(v.box0[0] > 0 && v.box0[1] > 0 && Math.abs(v.box0[0] / v.box0[1] - W / H) < 0.02, `${name}: the clip's portrait box has area before the file loads`, `${v.box0[0]}x${v.box0[1]}`);
    ok(v.posterOk && v.posterOk[0] === W && v.posterOk[1] === H, `${name}: the poster shows (loads at ${W}x${H})`, String(v.posterOk));
    ok(v.pausedAtLoad && v.timeAtLoad === 0, `${name}: nothing plays before it is tapped`, `paused ${v.pausedAtLoad}, at ${v.timeAtLoad}s`);
    ok(v.muted, `${name}: the sound is off`);
    ok(v.order, `${name}: the clip sits after the covered box and the screenshots, before the rating block and the first section`);
    ok(v.sideways <= 0, `${name}: nothing scrolls sideways`, v.sideways > 0 ? `${v.sideways}px wider than the screen` : '');
    // the tap: headless Chrome draws no native video controls to press, so the tap is a user gesture (Runtime.evaluate
    // userGesture) that starts the clip the way the play control does. Chrome runs with --autoplay-policy=user-gesture-
    // required, so the clip could not start without one; "nothing plays before it is tapped" above is the other half.
    const g = await send('Runtime.evaluate', { expression: `document.querySelector('.clip video').play().then(() => 'ok', e => String(e))`, awaitPromise: true, userGesture: true, returnByValue: true });
    const p = await evaluate(`(async () => {
      const v = document.querySelector('.clip video');
      for (let i = 0; i < 100 && (v.paused || v.readyState < 2); i++) await new Promise(r => setTimeout(r, 100));
      const r = v.getBoundingClientRect();
      const out = { paused: v.paused, readyState: v.readyState, size: [v.videoWidth, v.videoHeight], duration: v.duration, error: v.error && v.error.code, box: [Math.round(r.width), Math.round(r.height)] };
      v.pause();
      return out;
    })()`);
    const gv = g && g.result && g.result.result ? g.result.result.value : '?';
    ok(gv === 'ok' && p && !p.paused && p.readyState >= 2 && !p.error, `${name}: a tap plays it`, p && `play() ${gv}, paused ${p.paused}, readyState ${p.readyState}${p.error ? ', error ' + p.error : ''}`);
    ok(p && p.size[0] === W && p.size[1] === H, `${name}: the file loads at ${W}x${H}`, p && p.size.join('x'));
    ok(p && p.duration >= 20 && p.duration <= 30, `${name}: the clip runs 20 to 30 seconds`, p && `${(+p.duration).toFixed(2)} s`);
    ok(p && Math.abs(p.box[0] - v.box0[0]) <= 1 && Math.abs(p.box[1] - v.box0[1]) <= 1, `${name}: the box keeps its size when the file loads`, p && p.box.join('x'));
  }
  ws.close();
  chrome.kill();
  await new Promise(r => { chrome.once('exit', r); setTimeout(r, 5000); });
  clear();
}
if (server) server.close();
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll home video checks passed');
process.exit(failed ? 1 : 0);
