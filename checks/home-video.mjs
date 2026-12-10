// Home page video check. Run from the site folder:
//   node checks/home-video.mjs                           serves this folder itself and checks the page in headless Chrome
//   node checks/home-video.mjs https://fieldstripapp.com  the same checks against the live address
//   FS_PLANT=<name> node checks/home-video.mjs           serves a deliberately broken copy of the page (local only), to
//                                                         prove the check goes red for that fault; names are in PLANTS below
// Rewritten 2026-12-10 (Darren's word 04:18/04:19, ORDER.md in Fieldstrip-Reports/site-video-back-2026-12-10): the promo
// video is back at the top of the home page as it was before the 2026-12-08 rework (76b8ee6) — the same file, the same
// poster, the same .reel box and player — directly under the headline and its store buttons, above the screenshots. By the
// order's own words it plays only when the visitor taps it: nothing plays by itself (76b8ee6 carried autoplay; that one
// attribute is gone). No outside embed, no outside host. The 28-second Glock 19 clip, its poster, its caption and the
// "Watch the full walkthrough" link are gone from the page, and the clip's two files are not served.
// This check proves: one video element, its tag exactly 76b8ee6's with autoplay taken out; the file and the poster byte for
// byte as at 76b8ee6, H.264, served from the site itself; no iframe, embed or outside video address; the clip, its files and
// the link are gone (the files answer 404); in Chrome at a phone size and a desktop size, with autoplay ALLOWED so that
// anything able to play by itself would, nothing plays in the first three seconds; a tap plays it at 1280x720, about three
// minutes long; the 16:9 box has area before the file loads and keeps its size; the video sits directly under the
// headline's store buttons and before the screenshots, the rating block and the first section; at 1440x900 the headline's
// store buttons and the top of the video are on the first screen; nothing scrolls sideways. Sideways is measured against
// clientWidth (see the 2026-11-24 note in store-links.mjs). The check removes its own scratch Chrome folder when it
// finishes, pass or fail. No dependencies: Node 22+, git and Chrome.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdtempSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const BEFORE = '76b8ee6';    // main before the 2026-12-08 rework: the page that carried the promo video
const REWORK = 'c1a521f';    // main after the rework: the page that carried the 28-second clip
const VIDEO = 'assets/fieldstrip-home-3min.mp4', POSTER = 'assets/fieldstrip-home-poster.jpg', W = 1280, H = 720;
const CLIP_FILES = ['assets/fieldstrip-guide-glock19.mp4', 'assets/fieldstrip-guide-glock19-poster.jpg'];
const WALK_TEXT = 'Watch the full walkthrough';
const git = args => execFileSync('git', args, { cwd: resolve('.'), maxBuffer: 64 * 1024 * 1024 });
const at = (ref, path) => { try { return git(['show', `${ref}:${path}`]); } catch { return null; } };
const clipFigure = () => { const h = (at(REWORK, 'index.html') || Buffer.alloc(0)).toString('utf8').replace(/\r\n/g, '\n'); return (h.match(/  <figure class="clip">[\s\S]*?<\/figure>\n\n/) || [''])[0]; };
const PLANTS = {   // each breaks exactly one promise; the check must go red on it, for that reason
  autoplay: h => h.replace('<video muted playsinline', '<video autoplay muted playsinline'),
  embed: h => h.replace(/<video [^>]*><\/video>/, '<iframe src="https://www.youtube.com/embed/HC2XqY0Y1TY" title="Fieldstrip" allowfullscreen></iframe>'),
  clip: h => { const c = clipFigure(); return c ? h.replace('  <div class="proof">', c + '  <div class="proof">') : h; },
  below: h => { const r = (h.match(/  <div class="reel">[\s\S]*?<\/div>\r?\n\r?\n/) || [''])[0]; return r ? h.replace(r, '').replace('  <div class="proof">', r + '  <div class="proof">') : h; },
};
const PLANT = process.env.FS_PLANT || '';
if (PLANT && !PLANTS[PLANT]) { console.error(`REFUSED: FS_PLANT=${PLANT} is not one of ${Object.keys(PLANTS).join(', ')}`); process.exit(2); }
if (PLANT && process.argv[2]) { console.error('REFUSED: a planted fault is served only from this folder, never checked against an address'); process.exit(2); }
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => existsSync(p));
const root = resolve('.');
if (!existsSync(join(root, 'index.html')) || !at(BEFORE, 'index.html')) { console.error(`REFUSED: ${root} is not the site folder (no index.html, or ${BEFORE} is not in its history)`); process.exit(2); }
const onDisk = readFileSync(join(root, 'index.html'), 'utf8');
const html = PLANT ? PLANTS[PLANT](onDisk) : onDisk;
if (PLANT) { if (html === onDisk) { console.error(`REFUSED: FS_PLANT=${PLANT} changed nothing`); process.exit(2); } console.log(`PLANTED  ${PLANT}`); }
// With the clip planted back, its two files are served too (from the rework commit), so the plant is the clip truly back.
const extra = PLANT === 'clip' ? Object.fromEntries(CLIP_FILES.map(f => [join(root, f), at(REWORK, f)])) : {};
let failed = 0;
const ok = (cond, what, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`);
  if (!cond) failed++;
};

// 1. The page carries one video element: the promo, as at 76b8ee6 with autoplay taken out; the files are the same bytes.
const tags = html.match(/<video[^>]*>/g) || [];
const tag = tags[0] || '';
const beforeTag = ((at(BEFORE, 'index.html') || '').toString('utf8').match(/<video[^>]*>/) || [''])[0];
ok(tags.length === 1, 'index.html has one video element', `${tags.length} found`);
ok(!!beforeTag && tag === beforeTag.replace(' autoplay', ''), `the video tag is ${BEFORE}'s word for word, with autoplay taken out`, tag || 'no video tag');
ok(!/\sautoplay[\s>=]/i.test(html), 'nothing on the page is set to play by itself (no autoplay attribute anywhere)');
for (const a of ['muted', 'playsinline', 'controls']) ok(new RegExp(`\\s${a}[\\s>]`).test(tag), `video has ${a}`);
ok(!/\sloop[\s>]/.test(tag), 'video does not loop');
ok(!/<script[^>]*>[^<]*\.play\(/.test(html), 'no script on the page starts the video');
const poster = (tag.match(/poster="([^"]+)"/) || [])[1];
const src = (tag.match(/src="([^"]+)"/) || [])[1];
for (const [what, path, want] of [['the poster', poster, POSTER], ['the video file', src, VIDEO]]) {
  const was = at(BEFORE, want), now = path && existsSync(join(root, path)) ? readFileSync(join(root, path)) : null;
  ok(path === want && !!now && !!was && was.equals(now), `${what} is ${want}, byte for byte as at ${BEFORE}`, `${path}${now ? ', ' + now.length + ' bytes' : ', not in the folder'}`);
}
if (src && existsSync(join(root, src))) ok(readFileSync(join(root, src)).includes('avc1'), 'the picture is H.264 (avc1)');
const outside = [...html.matchAll(/<(?:video|source|iframe|embed|object|audio|track)\b[^>]*\s(?:src|data|poster)="([^"]+)"/gi)].map(m => m[1]).filter(u => /^(https?:)?\/\//i.test(u));
ok(!/<iframe|<embed|<object|youtube\.com\/embed|youtube-nocookie|player\.vimeo/i.test(html) && !outside.length, 'no outside embed and no video from an outside host (no iframe, embed or object)', outside.join(', '));
ok(!/fieldstrip-guide-glock19/.test(html) && !/<figure class="clip"/.test(html), 'the 28-second clip, its poster and its caption are not on the page');
ok(!html.includes(WALK_TEXT) && !/youtu\.?be/i.test(html), `"${WALK_TEXT}" and its YouTube link are not on the page`);
ok(CLIP_FILES.every(f => !existsSync(join(root, f))), "the clip's two files are not in the site folder", CLIP_FILES.filter(f => existsSync(join(root, f))).join(', '));

// 2. Serve this folder (or use the given address): the video and poster load from the site; the clip's files do not.
let base = process.argv[2];
let server;
if (!base) {
  const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' };
  server = createServer((req, res) => {
    const p = join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    const planted = extra[p];
    if (!planted && (!p.startsWith(root) || !existsSync(p) || statSync(p).isDirectory())) { res.writeHead(404); return res.end(); }
    const data = planted || (p === join(root, 'index.html') ? Buffer.from(html) : readFileSync(p));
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
for (const [what, path, type] of [['poster', poster, 'image/'], ['video file', src, 'video/mp4']]) {
  const r = await fetch(`${base}/${path}`, { headers: { Range: 'bytes=0-1023' } }).catch(e => ({ status: String(e) }));
  const ctype = r.headers ? (r.headers.get('content-type') || '') : '';
  ok(r.status === 206 || r.status === 200, `${what} loads from ${base}`, `HTTP ${r.status}, ${ctype}`);
  if (r.headers) ok(ctype.startsWith(type), `${what} is served as ${type}`);
}
for (const f of CLIP_FILES) {
  const r = await fetch(`${base}/${f}?check=${Date.now()}`, { headers: { Range: 'bytes=0-15' } }).catch(e => ({ status: String(e) }));
  ok(r.status === 404, `the clip's ${f.split('/').pop()} is not served`, `HTTP ${r.status}`);
}

// 3. Render the page in headless Chrome at a phone size and a desktop size. Autoplay is ALLOWED in this Chrome, so the
// three-second wait proves the page itself starts nothing; a planted autoplay plays here and goes red.
if (!CHROME) {
  console.log('FAIL  no Chrome found for the render check');
  failed++;
} else {
  const profile = mkdtempSync(join(tmpdir(), 'fs-check-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  for (const [name, w, h] of [['phone 390x844', 390, 844], ['desktop 1440x900', 1440, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    const loaded = new Promise(r => waiters.push(m => { if (m.method === 'Page.loadEventFired') r(); }));
    await send('Page.navigate', { url: `${base}/index.html?check=${Date.now()}` });
    await loaded;
    await sleep(3000);
    const v = await evaluate(`(async () => {
      await document.fonts.ready;
      const vids = [...document.querySelectorAll('video')];
      const v = document.querySelector('.reel video'); if (!v) return { none: true, playing: vids.filter(x => !x.paused || x.currentTime > 0).length };
      const r0 = v.getBoundingClientRect();
      const posterOk = await new Promise(res => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null); i.src = v.poster; });
      const el = s => document.querySelector(s), before = (a, b) => !!(a && b) && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const reel = v.closest('.reel'), row = el('main .stores'), hero = el('main .hero');
      const rb = row ? row.getBoundingClientRect() : null;
      return { box0: [Math.round(r0.width), Math.round(r0.height)], posterOk, pausedAtLoad: v.paused, timeAtLoad: v.currentTime, muted: v.muted,
        playing: vids.filter(x => !x.paused || x.currentTime > 0).length,
        under: !!row && !!hero && row.previousElementSibling === hero && reel.previousElementSibling === row,
        order: before(reel, el('.shots')) && before(reel, el('.proof')) && before(reel, el('#product')),
        firstScreen: scrollY === 0 && !!rb && rb.top >= 0 && rb.bottom <= innerHeight && r0.top >= rb.bottom && r0.top < innerHeight - 40,
        where: rb ? 'buttons ' + Math.round(rb.top) + '-' + Math.round(rb.bottom) + 'px, video top ' + Math.round(r0.top) + 'px of ' + innerHeight + 'px' : 'no top buttons',
        sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth };
    })()`);
    ok(v && !v.none, `${name}: the promo video is on the page`);
    if (!v || v.none) { ok(!v || !v.playing, `${name}: nothing plays by itself (autoplay allowed, 3 s after load)`, v ? `${v.playing} playing` : ''); continue; }
    ok(v.box0[0] > 0 && v.box0[1] > 0 && Math.abs(v.box0[0] / v.box0[1] - W / H) < 0.02, `${name}: the video's 16:9 box has area before the file loads`, `${v.box0[0]}x${v.box0[1]}`);
    ok(v.posterOk && v.posterOk[0] === W && v.posterOk[1] === H, `${name}: the poster shows (loads at ${W}x${H})`, String(v.posterOk));
    ok(v.pausedAtLoad && v.timeAtLoad === 0 && v.playing === 0, `${name}: nothing plays by itself (autoplay allowed, 3 s after load)`, `paused ${v.pausedAtLoad}, at ${v.timeAtLoad}s, ${v.playing} playing`);
    ok(v.muted, `${name}: the sound is off until the visitor turns it on`);
    ok(v.under && v.order, `${name}: the video sits directly under the headline and its store buttons, before the screenshots, the rating block and the first section`, `under ${v.under}, before the rest ${v.order}`);
    if (w >= 1000) ok(v.firstScreen, `${name}: the headline's store buttons and the top of the video are on the first screen`, v.where);
    else console.log(`      (${name}: ${v.where})`);
    ok(v.sideways <= 0, `${name}: nothing scrolls sideways`, v.sideways > 0 ? `${v.sideways}px wider than the screen` : '');
    // the tap: headless Chrome draws no native video controls to press, so the tap is a user gesture (Runtime.evaluate
    // userGesture) that starts the video the way the play control does.
    const g = await send('Runtime.evaluate', { expression: `document.querySelector('.reel video').play().then(() => 'ok', e => String(e))`, awaitPromise: true, userGesture: true, returnByValue: true });
    const p = await evaluate(`(async () => {
      const v = document.querySelector('.reel video');
      for (let i = 0; i < 150 && (v.paused || v.readyState < 2); i++) await new Promise(r => setTimeout(r, 100));
      const r = v.getBoundingClientRect();
      const out = { paused: v.paused, readyState: v.readyState, size: [v.videoWidth, v.videoHeight], duration: v.duration, error: v.error && v.error.code, box: [Math.round(r.width), Math.round(r.height)] };
      v.pause();
      return out;
    })()`);
    const gv = g && g.result && g.result.result ? g.result.result.value : '?';
    ok(gv === 'ok' && p && !p.paused && p.readyState >= 2 && !p.error, `${name}: a tap plays it`, p && `play() ${gv}, paused ${p.paused}, readyState ${p.readyState}${p.error ? ', error ' + p.error : ''}`);
    ok(p && p.size[0] === W && p.size[1] === H, `${name}: the file plays at ${W}x${H}`, p && p.size.join('x'));
    ok(p && p.duration >= 180 && p.duration <= 190, `${name}: it is the three-minute promo (180 to 190 seconds)`, p && `${(+p.duration).toFixed(2)} s`);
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
