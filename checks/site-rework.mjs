// Site rework proof legs (Darren's order 2026-12-08, ORDER.md in Fieldstrip-Reports/site-rework-2026-12-08). Run from the site folder:
//   node checks/site-rework.mjs [--shots <folder>]        serves this folder itself and checks the home page in headless Chrome
//   node checks/site-rework.mjs https://fieldstripapp.com  the page legs against the live address (the file legs still read this folder)
//   FS_PLANT=<name> node checks/site-rework.mjs           serves a deliberately broken copy (local only); names in PLANTS below
// Legs:
//   covered.  The "Is my gun covered?" box: a match reads "Yes, <maker model> is in Fieldstrip" with both store buttons beside
//             it; case, spaces and punctuation do not matter; a search name alone finds its row; never more than 8 shown, with
//             the rest counted; no match reads "Not yet. Request it free" and the link lands on the request form; Enter does
//             not leave the page; 30 catalog rows, spread through the list, each found by typing its own maker and model.
//   silent.   Every request the browser makes is watched from the first key to the last: typing and submitting send none,
//             and no request at any time carries anything typed.
//   hosts.    The outside hosts the page asks for things (scripts, styles, fonts, pictures, video) did not grow: the set
//             written in the page is compared with the page as it was (git BEFORE), and the hosts Chrome actually asked are
//             only the site itself and the two font hosts. Hosts only linked to (store pages, YouTube) are listed apart.
//   render.   At 390x844 and 1440x900: nothing scrolls sideways, no element pokes out of the screen, every picture loads.
//   stores.   Every link to a store is one of the two addresses spelled exactly, and they come in pairs, Apple's first.
//   same.     privacy.html, terms.html, support.html and get.html are byte for byte as at BEFORE, and so are the request form
//             (form, copy fallback and its fine line) and the request form's script inside index.html.
// No dependencies: Node 22+, git and the installed Chrome. The check removes its own scratch Chrome folder.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';

const BEFORE = '76b8ee6';   // main as it stood when the rework began (the live site, 2026-12-08)
const APPLE = 'https://apps.apple.com/app/id6823353340';
const GOOGLE = 'https://play.google.com/store/apps/details?id=com.fieldstripllc.fieldstrip';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const SAME_FILES = ['privacy.html', 'terms.html', 'support.html', 'get.html'];
const PLANTS = {   // each breaks one promise; the check must go red for that reason
  beacon: h => h.replace("q.addEventListener('input', show);", "q.addEventListener('input', function(){ show(); try{ fetch('/q?'+encodeURIComponent(q.value)); }catch(e){} });"),
  caseful: h => h.replace("return String(v||'').toLowerCase().normalize", "return String(v||'').normalize"),
  max: h => h.replace('var MAX=8;', 'var MAX=20;'),
  none: h => h.replace('<p class="covnone" id="cov-none" hidden>Not yet. <a href="#request">Request it free</a></p>', '<p class="covnone" id="cov-none" hidden>No match.</p>'),
  host: h => h.replace('</head>', '<script src="https://cdn.example.com/x.js"></script>\n</head>'),
  wide: h => h.replace('<ul class="shots"', '<div style="width:640px;height:4px"></div>\n  <ul class="shots"'),
  store: h => h.replace(/(<div class="stores storesafter">\s*<a class="storebtn" href=")https:\/\/apps\.apple\.com\/app\/id6823353340/, '$1https://apps.apple.com/us/app/id6823353340'),
  form: h => h.replace('placeholder="e.g. LCP MAX"', 'placeholder="e.g. LCP Max"'),
  privacy: null,   // served privacy.html gets one changed byte (handled where the files are read)
};
const PLANT = process.env.FS_PLANT || '';
if (PLANT && !(PLANT in PLANTS)) { console.error(`REFUSED: FS_PLANT=${PLANT} is not one of ${Object.keys(PLANTS).join(', ')}`); process.exit(2); }
const argv = process.argv.slice(2);
const shotsAt = argv.includes('--shots') ? resolve(argv[argv.indexOf('--shots') + 1]) : null;
let base = argv.find(a => /^https?:/.test(a));
if (PLANT && base) { console.error('REFUSED: a planted fault is served only from this folder, never checked against an address'); process.exit(2); }
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => existsSync(p));
const root = resolve('.');
if (!existsSync(join(root, 'index.html')) || !existsSync(join(root, 'assets', 'covered-list.js'))) { console.error(`REFUSED: ${root} is not the site folder (no index.html or assets/covered-list.js)`); process.exit(2); }
const disk = f => readFileSync(join(root, f));
let html = disk('index.html').toString('utf8');
const files = Object.fromEntries(SAME_FILES.map(f => [f, disk(f)]));
if (PLANT === 'privacy') files['privacy.html'] = Buffer.concat([files['privacy.html'], Buffer.from(' ')]);
else if (PLANT) { const h2 = PLANTS[PLANT](html); if (h2 === html) { console.error(`REFUSED: FS_PLANT=${PLANT} changed nothing`); process.exit(2); } html = h2; }
if (PLANT) console.log(`PLANTED  ${PLANT}`);
let failed = 0, passed = 0;
const ok = (cond, what, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`); if (cond) passed++; else failed++; };
const git = args => execFileSync('git', args, { cwd: root, maxBuffer: 64 * 1024 * 1024 });
let beforeHtml;
try { beforeHtml = git(['show', `${BEFORE}:index.html`]).toString('utf8'); } catch { console.error(`REFUSED: ${BEFORE} is not in this repository`); process.exit(2); }

// same. Byte for byte as at BEFORE. Git hands back the committed bytes; the files on disk may carry CRLF from a checkout,
// so both sides are compared with line endings as committed (LF) and the count of differing bytes is reported.
const lf = b => Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
for (const f of SAME_FILES) {
  const was = git(['show', `${BEFORE}:${f}`]), now = lf(files[f]);
  ok(was.equals(now), `same. ${f} is byte for byte as at ${BEFORE}`, `${now.length} bytes${was.equals(now) ? '' : `, was ${was.length}`}`);
}
const reqBlock = h => { const a = h.indexOf('<form id="reqform"'), b = h.indexOf('</details>', a); const fine = (h.match(/<p class="fine">In the app, requests are free[\s\S]*?<\/p>/) || [''])[0]; return a < 0 || b < 0 ? null : h.slice(a, b + 10) + '\n' + fine; };
const reqScript = h => { const a = h.indexOf('/* Request form'); return a < 0 ? null : h.slice(a, h.indexOf('</script>', a)); };
const nowLF = html.replace(/\r\n/g, '\n');
ok(reqBlock(beforeHtml) && reqBlock(beforeHtml) === reqBlock(nowLF), 'same. the request form, its copy fallback and its fine line are byte for byte as they were', `${(reqBlock(nowLF) || '').length} characters`);
ok(reqScript(beforeHtml) && reqScript(beforeHtml) === reqScript(nowLF), "same. the request form's script is byte for byte as it was", `${(reqScript(nowLF) || '').length} characters`);

// hosts. What the page names as a resource (things the browser fetches by itself), before and now.
const resHosts = h => {
  const urls = [...h.matchAll(/<(?:script|img|video|audio|source|iframe|embed|object|track)\b[^>]*\s(?:src|poster|data)="([^"]+)"/gi), ...h.matchAll(/<link\b[^>]*\shref="([^"]+)"/gi),
    ...h.matchAll(/url\(\s*['"]?([^'")]+)/gi), ...h.matchAll(/@import\s+['"]([^'"]+)/gi), ...h.matchAll(/\s(?:srcset)="([^"]+)"/gi)].map(m => m[1]);
  return [...new Set(urls.filter(u => /^(https?:)?\/\//i.test(u)).map(u => new URL(u, 'https://fieldstripapp.com/').hostname))].sort();
};
const linkHosts = h => [...new Set([...h.matchAll(/<a\b[^>]*\shref="(https?:\/\/[^"]+)"/gi)].map(m => new URL(m[1]).hostname))].sort();
const hb = resHosts(beforeHtml), hn = resHosts(html), grew = hn.filter(x => !hb.includes(x));
ok(!grew.length, 'hosts. the outside hosts the page fetches from did not grow', `before: ${hb.join(', ')}; now: ${hn.join(', ')}${grew.length ? '; NEW: ' + grew.join(', ') : ''}`);
console.log(`      (hosts only linked to, never fetched by the page itself — before: ${linkHosts(beforeHtml).join(', ')}; now: ${linkHosts(html).join(', ')})`);

// stores. Every store link, spelled exactly, in pairs, Apple's first.
{
  const hrefs = [...html.matchAll(/href="([^"]*(?:apple\.com|play\.google\.com)[^"]*)"/gi)].map(m => m[1]);
  const pairs = []; for (let i = 0; i < hrefs.length; i += 2) pairs.push(hrefs.slice(i, i + 2));
  ok(hrefs.length > 0 && hrefs.length % 2 === 0 && pairs.every(p => p[0] === APPLE && p[1] === GOOGLE), 'stores. every store link is one of the two addresses, spelled exactly, in pairs with Apple first',
    `${pairs.length} pairs; ${[...new Set(hrefs)].join(' , ')}`);
}

// The covered list, read here on its own terms (not with the page's matcher) to know what the page should answer.
global.window = {};
new Function(readFileSync(join(root, 'assets', 'covered-list.js'), 'utf8')).call(global);
const LIST = global.window.FS_COVERED;
ok(LIST && Array.isArray(LIST.rows) && LIST.rows.length > 1000 && LIST.rows.length === LIST.n, 'covered. the list loads and carries the whole catalog', LIST ? `${LIST.rows.length} rows from fieldstrip-app ${LIST.src}` : 'no list');
ok(LIST && LIST.rows.every(r => r.length >= 2 && r.length <= 3 && typeof r[0] === 'string' && typeof r[1] === 'string' && (r.length === 2 || (Array.isArray(r[2]) && r[2].every(x => typeof x === 'string')))),
  'covered. the list holds maker, model and search names only (no ids, no other fields)');
const squash = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const nameOf = r => `${r[0]} ${r[1]}`;
const aliasRow = LIST.rows.find(r => r[2] && r[2].some(a => squash(a).length >= 6 && !LIST.rows.some(o => squash(o[0] + o[1]).includes(squash(a)))));
const aliasName = aliasRow && aliasRow[2].find(a => squash(a).length >= 6 && !LIST.rows.some(o => squash(o[0] + o[1]).includes(squash(a))));
const aliasHits = aliasName ? LIST.rows.filter(r => [r[0] + r[1], r[1], ...(r[2] || []), ...(r[2] || []).map(a => r[0] + a)].some(x => squash(x).includes(squash(aliasName)))).length : 0;
const bigMaker = Object.entries(LIST.rows.reduce((m, r) => (m[r[0]] = (m[r[0]] || 0) + 1, m), {})).filter(([, n]) => n > 12).sort((a, b) => a[1] - b[1])[0];
const bigCount = bigMaker ? LIST.rows.filter(r => [r[0] + r[1], r[1], ...(r[2] || []), ...(r[2] || []).map(a => r[0] + a)].some(x => squash(x).includes(squash(bigMaker[0])))).length : 0;
const sample = LIST.rows.filter((r, i) => i % Math.floor(LIST.rows.length / 30) === 7).slice(0, 30);

// The page legs.
let server;
const asked = [];
if (!base) {
  const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp' };
  server = createServer((req, res) => {
    const p = join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!p.startsWith(root) || !existsSync(p) || statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    const data = p === join(root, 'index.html') ? Buffer.from(html) : readFileSync(p);
    res.writeHead(200, { 'Content-Type': types[extname(p)] || 'application/octet-stream', 'Content-Length': data.length });
    res.end(data);
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
}
base = base.replace(/\/$/, '');
const baseHost = new URL(base).hostname;
if (!CHROME) { ok(false, 'a Chrome to render the page'); }
else {
  const profile = mkdtempSync(join(tmpdir(), 'fs-check-'));
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const clear = () => { for (let i = 0; i < 25; i++) { try { rmSync(profile, { recursive: true, force: true }); return true; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); } } return false; };
  process.on('exit', () => { try { chrome.kill(); } catch {} if (!clear()) console.log(`      (could not remove the scratch folder ${profile})`); });
  const port = await new Promise((res, rej) => { let b = ''; chrome.stderr.on('data', d => { b += d; const m = b.match(/127\.0\.0\.1:(\d+)/); if (m) res(+m[1]); }); setTimeout(() => rej(new Error('Chrome did not start')), 20000); });
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0; const pending = new Map(), waiters = [];
  const send = (method, params = {}) => new Promise(res => { pending.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const cb = pending.get(m.id); pending.delete(m.id); if (cb) cb(m); return; }
    if (m.method === 'Fetch.requestPaused') {   // every request, from every frame: recorded, and only the site and the fonts may leave
      const { url, method, postData } = m.params.request; let host = ''; try { host = new URL(url).hostname; } catch {}
      asked.push({ url, method, postData: postData || '', host, at: Date.now() });
      if (!/^https?:/.test(url) || host === baseHost || FONT_HOSTS.includes(host)) send('Fetch.continueRequest', { requestId: m.params.requestId });
      else send('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' });
    }
    waiters.forEach(w => w(m));
  };
  const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await send('Page.enable'); await send('Network.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  const typed = [];
  const typeInto = async (text, { clear = true } = {}) => {
    await evaluate(`(() => { const q = document.getElementById('cov-q'); q.focus(); ${clear ? "q.value=''; q.dispatchEvent(new Event('input'));" : ''} })()`);
    typed.push(text);
    for (const ch of text) { await send('Input.insertText', { text: ch }); await sleep(8); }
    await sleep(60);
  };
  const enter = async () => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) }); await sleep(150); };
  const read = () => evaluate(`(() => {
    const vis = el => !!el && !el.closest('[hidden]') && el.getBoundingClientRect().height > 0;
    const hit = document.getElementById('cov-hit'), none = document.getElementById('cov-none'), more = document.getElementById('cov-more');
    const st = hit ? [...hit.querySelectorAll('.stores a')].map(a => ({ href: a.getAttribute('href'), shown: vis(a), box: (r => [r.left, r.top, r.right, r.bottom])(a.getBoundingClientRect()) })) : [];
    const lb = (r => [r.left, r.top, r.right, r.bottom])(document.getElementById('cov-list').getBoundingClientRect());
    return { items: [...document.querySelectorAll('#cov-list li')].filter(vis).map(li => li.textContent), more: vis(more) ? more.textContent : '',
      none: vis(none) ? none.textContent : '', noneHref: none && none.querySelector('a') ? none.querySelector('a').getAttribute('href') : null,
      stores: st, listBox: lb, url: location.href };
  })()`);
  for (const [name, w, h] of [['phone 390x844', 390, 844], ['desktop 1440x900', 1440, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    const loaded = new Promise(r => waiters.push(m => { if (m.method === 'Page.loadEventFired') r(); }));
    asked.length = 0;
    await send('Page.navigate', { url: `${base}/?check=${Date.now()}` });
    await loaded; await sleep(1200);
    // render. scroll the page through so every lazy picture loads, then measure
    const r = await evaluate(`(async () => {
      await document.fonts.ready;
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
      const imgs = [...document.images]; await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 4000); })));
      scrollTo(0, 0);
      const cw = document.documentElement.clientWidth;
      const out = [...document.querySelectorAll('body *')].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && (b.right > cw + 0.5 || b.left < -0.5) && !el.closest('[hidden]'); }).map(el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''));
      return { sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - cw, out: out.slice(0, 6), imgs: imgs.length, broken: imgs.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')),
        title: document.title, h1: [...document.querySelector('h1').childNodes].map(n => n.nodeName === 'BR' ? ' ' : n.textContent).join(''), height: document.documentElement.scrollHeight };
    })()`);
    ok(r && r.sideways <= 0 && !r.out.length, `render. ${name}: nothing scrolls sideways and nothing pokes out of the screen`, r ? (r.out.length ? 'out: ' + r.out.join(', ') : `${r.sideways}px over`) : 'page not read');
    ok(r && r.imgs >= 4 && !r.broken.length, `render. ${name}: every picture loads`, r ? `${r.imgs} pictures${r.broken.length ? ', broken: ' + r.broken.join(', ') : ''}` : '');
    ok(r && r.title === 'Fieldstrip: Gun Cleaning and Field Strip Guides for 1,300+ Guns' && r.h1 === 'Step-by-step cleaning guides for 1,300+ guns and growing.', `render. ${name}: the new title and headline`, r && `${r.title} / ${r.h1}`);
    if (shotsAt) {
      mkdirSync(shotsAt, { recursive: true });
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: r.height, scale: 1 } });
      if (shot.result) writeFileSync(join(shotsAt, `page-${w}.png`), Buffer.from(shot.result.data, 'base64'));
    }
    const atLoad = asked.slice();
    ok(atLoad.every(q => q.host === baseHost || FONT_HOSTS.includes(q.host)), `hosts. ${name}: Chrome asked only the site and the two font hosts while loading and scrolling the page`,
      [...new Set(atLoad.map(q => q.host))].join(', ') + `; ${atLoad.length} requests`);
    ok(atLoad.filter(q => /covered-list\.js/.test(q.url)).length === 1, `covered. ${name}: the list arrives once, with the page, from the site itself`);

    // covered. from here every request is a failure: typing and submitting send nothing.
    const quiet = asked.length;
    await evaluate(`document.getElementById('covered').scrollIntoView({block:'start'})`);
    await typeInto('glock 19');
    let s = await read();
    ok(s.items.length >= 1 && s.items.length <= 8 && s.items[0] === 'Yes, Glock 19 (Gen 3-6) is in Fieldstrip', `covered. ${name}: "glock 19" answers "Yes, Glock 19 (Gen 3-6) is in Fieldstrip" first`, s.items.slice(0, 3).join(' | '));
    const sb = s.stores;
    const beside = sb.length === 2 && sb.every(x => x.shown) && (w >= 760 ? sb.every(x => x.box[0] >= s.listBox[2] - 1) : sb.every(x => x.box[1] >= s.listBox[1]));
    ok(sb.length === 2 && sb[0].href === APPLE && sb[1].href === GOOGLE && beside, `covered. ${name}: both store buttons show beside the match${w >= 760 ? ' (to its right)' : ' (under it, on a phone)'}`, sb.map(x => x.href + (x.shown ? '' : ' hidden')).join(' , '));
    const want = s.items.join('|');
    for (const v of ['GLOCK 19', 'glock-19', 'Glock19', '  glock   19  ', 'G.L.O.C.K 19']) { await typeInto(v); s = await read(); ok(s.items.join('|') === want, `covered. ${name}: "${v}" gives the same answer (case, spaces and punctuation ignored)`, s.items[0] || s.none); }
    if (aliasName) { await typeInto(aliasName); s = await read(); ok(s.items.some(t => t === `Yes, ${nameOf(aliasRow)} is in Fieldstrip`), `covered. ${name}: a search name alone ("${aliasName}") finds its row (${nameOf(aliasRow)})`, `${s.items.length} shown`); }
    else ok(false, `covered. ${name}: a search name to try (none found in the list)`);
    if (aliasName && aliasHits > 8) ok(false, 'covered. the search-name probe is too broad to judge');
    await typeInto(bigMaker[0]); s = await read();
    const m = (s.more.match(/And (\d+) more/) || [])[1];
    ok(s.items.length === 8 && m && 8 + +m === bigCount, `covered. ${name}: "${bigMaker[0]}" shows 8 and counts the rest (${bigCount} in the list)`, `${s.items.length} shown; "${s.more}"`);
    await typeInto('zzqx no such gun'); s = await read();
    ok(s.items.length === 0 && s.none === 'Not yet. Request it free' && s.noneHref === '#request' && s.stores.every(x => !x.shown), `covered. ${name}: no match reads "Not yet. Request it free", linking to the request form`, s.none || s.items[0]);
    await enter(); s = await read();
    ok(s.url.split('#')[0] === `${base}/?check=` + s.url.split('?check=')[1].split('#')[0] && s.none === 'Not yet. Request it free', `covered. ${name}: Enter submits nothing and stays on the page`, s.url);
    await evaluate(`document.querySelector('#cov-none a').click()`); await sleep(900);
    const land = await evaluate(`(() => { const f = document.getElementById('reqform').getBoundingClientRect(); return { hash: location.hash, top: Math.round(document.getElementById('request').getBoundingClientRect().top), formTop: Math.round(f.top), h: innerHeight }; })()`);
    ok(land.hash === '#request' && land.top < land.h && land.formTop < land.h, `covered. ${name}: "Request it free" lands on the request form`, `section top ${land.top}px, form top ${land.formTop}px of ${land.h}px`);
    let found = 0; const missed = [];
    for (const row of sample) { await typeInto(nameOf(row)); await enter(); s = await read(); if (s.items.includes(`Yes, ${nameOf(row)} is in Fieldstrip`)) found++; else missed.push(nameOf(row)); }
    ok(found === sample.length, `covered. ${name}: ${sample.length} catalog rows from across the list, each found by typing its maker and model, then Enter`, missed.length ? 'missed: ' + missed.slice(0, 5).join(', ') : `${found} of ${sample.length}`);
    const loud = asked.slice(quiet);
    ok(!loud.length, `silent. ${name}: typing and submitting (${typed.length} searches, ${typed.reduce((n, t) => n + t.length, 0)} keys) sent no request`, loud.length ? loud.slice(0, 3).map(q => q.method + ' ' + q.url).join(' , ') : '0 requests');
    // A marker typed into the box that appears nowhere in the site: no request, at any time (page load included), may carry it.
    // (Catalog names are no marker: the clip's own poster file is named for the Glock 19 and loads with the page.)
    const MARK = 'zzqx no such gun';
    if (!typed.includes(MARK) || squash(html).includes(squash(MARK))) ok(false, `silent. ${name}: the marker was typed and is not in the page`);
    const carried = asked.filter(q => [q.url, decodeURIComponent(q.url), q.postData].some(x => squash(x).includes('zzqx') || squash(x).includes(squash(MARK))));
    ok(!carried.length, `silent. ${name}: no request at any time carried the typed marker "${MARK}"`, carried.length ? carried.slice(0, 2).map(q => q.url.slice(0, 120)).join(' , ') : `${asked.length} requests in all`);
    typed.length = 0;
  }
  ws.close(); chrome.kill();
  await new Promise(r => { chrome.once('exit', r); setTimeout(r, 5000); });
  clear();
}
if (server) server.close();
console.log(failed ? `\n${failed} check(s) FAILED, ${passed} passed` : `\nAll ${passed} site rework checks passed`);
process.exit(failed ? 1 : 0);
