// Site rework proof legs. Begun with Darren's order of 2026-12-08 (Fieldstrip-Reports/site-rework-2026-12-08); brought in
// line 2026-12-10 with his word of 04:18/04:19 (Fieldstrip-Reports/site-video-back-2026-12-10): the "Is my gun covered?"
// checker is gone, the promo video is back at the top (its own check is home-video.mjs), the 28-second clip and the
// "Watch the full walkthrough" link are gone, and nothing else on the page changed. Run from the site folder:
//   node checks/site-rework.mjs [--shots <folder>]        serves this folder itself and checks the home page in headless Chrome
//   node checks/site-rework.mjs https://fieldstripapp.com  the page legs against the live address (the file legs still read this folder)
//   FS_PLANT=<name> node checks/site-rework.mjs           serves a deliberately broken copy (local only); names in PLANTS below
// Legs:
//   gone.      The checker is gone: no box, no form, no search field, nothing named for it, no words of it, no link to it;
//              no script file at all on the page and one inline script (the request form's); the covered list and its
//              generator are not in the folder, and the site answers 404 for both; in Chrome the page asks for neither and
//              holds no covered list.
//   unchanged. Everything outside the page's styles is byte for byte as at REWORK (c1a521f), once the three things the
//              order takes out (the checker box and its two scripts, the 28-second clip, the walkthrough link) are cut
//              from REWORK and the one thing it puts back (the promo video's box) is cut from now: the title, headline,
//              screenshots and captions, rating and review, price line, section names and words, the other store pairs,
//              the nav and the footer all fall under it. The styles: every rule as at REWORK, less the checker's, the
//              clip's and the link's, plus the video box's two.
//   hosts.     The outside hosts the page asks for things (scripts, styles, fonts, pictures, video) did not grow, against
//              BEFORE and against REWORK; the hosts Chrome actually asked are only the site itself and the two font hosts.
//   render.    At 390x844 and 1440x900: nothing scrolls sideways, no element pokes out of the screen, no block of the page
//              sits on another, every picture loads, the title and headline; at 1440x900 the headline's store buttons and
//              the top of the video are on the first screen. --shots saves one picture of the whole page at each size.
//   stores.    Every link to a store is one of the two addresses spelled exactly, and they come in pairs, Apple's first.
//   same.      privacy.html, terms.html, support.html and get.html are byte for byte as at BEFORE and as at REWORK, and so
//              are the request form (form, copy fallback and its fine line) and its script inside index.html.
// No dependencies: Node 22+, git and the installed Chrome. The check removes its own scratch Chrome folder.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { forward, effectiveOf, block, TRACK, CSS } from './lib/captions-20261228.mjs';   // = legal-20261219.mjs's edits, then site-price-line-2026-12-27's, then site-film-captions-2026-12-28's (REWORK's page has no film, so it carries only the first two; the film's box, its captions track and the transcript fold-out are cut from now exactly, below)

const BEFORE = '76b8ee6';   // main as it stood when the 2026-12-08 rework began
const REWORK = 'c1a521f';   // main after the rework, live 2026-12-09 10:33: the page this order changes
const APPLE = 'https://apps.apple.com/app/id6823353340';
const GOOGLE = 'https://play.google.com/store/apps/details?id=com.fieldstripllc.fieldstrip';
// brought in line 2026-12-11 (site-links-fonts-2026-12-11): the fonts are on the site itself, so no outside font host is
// allowed, and the one change those pages may carry is the three Google lines in the head becoming the one local line
const FONT_HOSTS = [];
const FONT_OLD = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">\n';
const FONT_NEW = '<link href="assets/fonts/fonts.css" rel="stylesheet">\n';
const fontSwap = s => s.split(FONT_OLD).length === 2 ? s.replace(FONT_OLD, () => FONT_NEW) : null;   // exactly once, or nothing to compare
// the home page's Popular guides section (2026-12-11), exactly as the generator writes it, comes out before comparing
const POPULAR = / {2}<section id="popular">\n {4}<h2>Popular guides<\/h2>\n {4}<div class="rule"><\/div>\n {4}<ul class="poplist">\n(?: {6}<li><a href="guides\/[a-z0-9-]+\/">[^<\n]+<\/a><\/li>\n){12} {4}<\/ul>\n {4}<p class="popall"><a href="guides\/">All guides<\/a><\/p>\n {2}<\/section>\n\n/g;
const SAME_FILES = ['privacy.html', 'terms.html', 'support.html', 'get.html'];
const CHECKER_FILES = ['assets/covered-list.js', 'build/covered-list.mjs'];
const TITLE = 'Fieldstrip: Gun Cleaning and Field Strip Guides for 1,300+ Guns', HEADLINE = 'Step-by-step cleaning guides for 1,300+ guns and growing.';
const git = args => execFileSync('git', args, { cwd: resolve('.'), maxBuffer: 64 * 1024 * 1024 });
const at = (ref, path) => { try { return git(['show', `${ref}:${path}`]); } catch { return null; } };
const LF = s => s.replace(/\r\n/g, '\n');
const reworkHtml = LF((at(REWORK, 'index.html') || Buffer.alloc(0)).toString('utf8'));
const between = (h, a, b) => { const i = h.indexOf(a), j = i < 0 ? -1 : h.indexOf(b, i); return i < 0 || j < 0 ? '' : h.slice(i, j); };
const PLANTS = {   // each breaks one promise; the check must go red for that reason
  box: h => h.replace('  <div class="reel">', between(reworkHtml, '  <div class="covered" id="covered">', '  <ul class="shots"') + '  <div class="reel">'),
  script: h => h.replace('</body>', '<script src="assets/covered-list.js"></script>\n</body>'),
  list: null,      // the site serves the covered list again (from REWORK), as a server left holding the old file would
  word: h => h.replace('<figcaption>The logbook: rounds fired and cleanings, per gun.</figcaption>', '<figcaption>The logbook: rounds fired and cleanings, for each gun.</figcaption>'),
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
if (!existsSync(join(root, 'index.html')) || !existsSync(join(root, 'privacy.html'))) { console.error(`REFUSED: ${root} is not the site folder (no index.html or privacy.html)`); process.exit(2); }
if (!reworkHtml || !at(BEFORE, 'index.html')) { console.error(`REFUSED: ${BEFORE} or ${REWORK} is not in this repository`); process.exit(2); }
const disk = f => readFileSync(join(root, f));
let html = disk('index.html').toString('utf8');
const files = Object.fromEntries(SAME_FILES.map(f => [f, disk(f)]));
const served = {};   // extra files the local server answers with (the "list" plant)
if (PLANT === 'privacy') files['privacy.html'] = Buffer.concat([files['privacy.html'], Buffer.from(' ')]);
else if (PLANT === 'list') served[join(root, 'assets', 'covered-list.js')] = at(REWORK, 'assets/covered-list.js');
else if (PLANT) { const h2 = PLANTS[PLANT](html); if (h2 === html) { console.error(`REFUSED: FS_PLANT=${PLANT} changed nothing`); process.exit(2); } html = h2; }
if (PLANT) console.log(`PLANTED  ${PLANT}`);
let failed = 0, passed = 0;
const ok = (cond, what, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`); if (cond) passed++; else failed++; };
const beforeHtml = LF(at(BEFORE, 'index.html').toString('utf8'));
const nowLF = LF(html);

// same. Byte for byte as at BEFORE and at REWORK. Git hands back the committed bytes; the files on disk may carry CRLF from a
// checkout, so both sides are compared with line endings as committed (LF) and the count of differing bytes is reported.
const lf = b => Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
// Brought in line 2026-12-19 (Darren's order site-legal-fixes-2026-12-19): these four pages take that order's edits (the
// footer's not-affiliated line on all four; privacy's, terms' and support's ordered sentences), so the old bytes are carried
// forward through exactly those edits (checks/lib/legal-20261219.mjs, typed from the order) before they must match. The
// privacy page's new effective date is read off the page and must be a day on or after 2026-12-19.
const eff = effectiveOf(LF(files['privacy.html'].toString('utf8')));
for (const f of SAME_FILES) {
  const sw = b => Buffer.from(forward(f, fontSwap(LF(b.toString('utf8'))) ?? '\u0000', eff && eff.text), 'utf8');
  const was = sw(at(BEFORE, f)), then = sw(at(REWORK, f)), now = lf(files[f]);
  ok(was.equals(now) && then.equals(now), `same. ${f} is byte for byte as at ${BEFORE} and ${REWORK}, but for the font lines now on the site and the site-legal-fixes edits`, `${now.length} bytes${was.equals(now) && then.equals(now) ? '' : `, was ${was.length} / ${then.length}`}`);
}
const reqBlock = h => { const a = h.indexOf('<form id="reqform"'), b = h.indexOf('</details>', a); const fine = (h.match(/<p class="fine">In the app, requests are free[\s\S]*?<\/p>/) || [''])[0]; return a < 0 || b < 0 ? null : h.slice(a, b + 10) + '\n' + fine; };
const reqScript = h => { const a = h.indexOf('/* Request form'); return a < 0 ? null : h.slice(a, h.indexOf('</script>', a)); };
ok(reqBlock(beforeHtml) && reqBlock(beforeHtml) === reqBlock(nowLF) && reqBlock(reworkHtml) === reqBlock(nowLF), 'same. the request form, its copy fallback and its fine line are byte for byte as they were', `${(reqBlock(nowLF) || '').length} characters`);
ok(reqScript(beforeHtml) && reqScript(beforeHtml) === reqScript(nowLF) && reqScript(reworkHtml) === reqScript(nowLF), "same. the request form's script is byte for byte as it was", `${(reqScript(nowLF) || '').length} characters`);

// gone. The checker, in the page and in the folder.
{
  const marks = ['id="covered"', 'class="covered"', 'covform', 'cov-q', 'cov-out', 'cov-hit', 'cov-list', 'cov-none', 'cov-more', 'covered-list', 'FS_COVERED', 'Is my gun covered', '#covered'];
  const found = marks.filter(m => nowLF.includes(m));
  ok(!found.length, 'gone. the "Is my gun covered?" box, its form, its script and every pointer to it are off the page', found.length ? 'still there: ' + found.join(', ') : `${marks.length} marks looked for`);
  const srcScripts = [...nowLF.matchAll(/<script\b[^>]*\ssrc=/gi)].length, inline = [...nowLF.matchAll(/<script>/g)].length;
  ok(srcScripts === 0 && inline === 1 && reqScript(nowLF), "gone. the page loads no script file, and its one script is the request form's", `${srcScripts} script files, ${inline} inline scripts`);
  const words = s => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&rsquo;/g, '’').replace(/\s+/g, ' ');
  const left = ['Type a maker or model', 'Request it free', 'is in Fieldstrip', 'Not yet.'].filter(t => words(nowLF).includes(t));
  ok(!left.length, "gone. none of the checker's words are on the page", left.join(', '));
  ok(CHECKER_FILES.every(f => !existsSync(join(root, f))) && !existsSync(join(root, 'build')), 'gone. the covered list and its generator are not in the site folder (no build/ folder)', CHECKER_FILES.filter(f => existsSync(join(root, f))).join(', '));
}

// unchanged. Cut what the order takes out (from REWORK) and what it puts back (from now); the rest must match byte for byte.
{
  const cut = (h, a, b) => { const i = h.indexOf(a), j = i < 0 ? -1 : h.indexOf(b, i); return i < 0 || j < 0 ? null : h.slice(0, i) + h.slice(j); };
  const noStyle = h => h && h.replace(/<style>[\s\S]*?<\/style>/, '<style></style>');
  // (2026-12-19) carried forward through the site-legal-fixes edits too: the footer's not-affiliated line, the RECALL NOTICES card, the placeholder rule
  let was = forward('index.html', fontSwap(reworkHtml), null);
  for (const [a, b] of [['  <div class="covered" id="covered">', '  <ul class="shots"'], ['  <figure class="clip">', '  <div class="proof">'],
    ['    <p class="walklink">', '  </section>'], ['<script src="assets/covered-list.js"></script>', '</body>']]) was = was && cut(was, a, b);
  // the video's box alone, exactly: anything slipped in beside it stays in the comparison
  // (2026-12-28, site-film-captions-2026-12-28) the box now holds the captions track, exactly the order's, and is followed by the
  // transcript fold-out, exactly the transcript file's (checks/lib/captions-20261228.mjs): both come out with it, and nothing else
  const escRe = x => x.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  const capBlock = block();
  const reelBox = capBlock ? (nowLF.match(new RegExp(' {2}<div class="reel">\\n {4}<video [^>\\n]*>' + escRe(TRACK) + '<\\/video>\\n {2}<\\/div>\\n\\n' + escRe(capBlock) + '\\n', 'g')) || []) : [];
  // brought in line 2026-12-10 (guide-pages-2026-12-10, section 4): the footer's one Guides link, exactly, comes out as well
  const GUIDES_LINK = '    <a href="guides/">GUIDES</a>\n';
  const pop = nowLF.match(POPULAR) || [];
  const now = reelBox.length === 1 && nowLF.split(GUIDES_LINK).length === 2 && pop.length === 1 ? nowLF.replace(reelBox[0], () => '').replace(GUIDES_LINK, () => '').replace(pop[0], () => '') : null;
  const A = noStyle(was), B = noStyle(now);
  let d = -1; if (A && B && A !== B) { d = 0; while (A[d] === B[d]) d++; }
  ok(!!A && !!B && A === B, `unchanged. outside the styles, the page is ${REWORK}'s byte for byte, less the checker, the clip and the walkthrough link, plus the video's box, the Guides link, the font line and the Popular guides section`,
    !A || !B ? `a cut marker is missing (${!A ? REWORK : 'now'})` : d >= 0 ? `first difference at character ${d}: now "${B.slice(d, d + 60)}", was "${A.slice(d, d + 60)}"` : `${B.length} characters`);
  const rules = (h, drop) => ((h.match(/<style>([\s\S]*?)<\/style>/) || [, ''])[1]).replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(s => s.trim()).filter(s => s && !drop.test(s));
  const r0 = rules(forward('index.html', reworkHtml, null), /^(?:@media\(min-width:760px\)\{)?\.(?:covered|covh|covlab|covrow|covout|covhit|covlist|covmore|covnone|clip|walklink)\b/);
  const r1 = rules(nowLF, /^\.(?:reel|poplist|popall|transcript)\b/), added = rules(nowLF, /^(?!\.reel\b)/), addedPop = rules(nowLF, /^(?!\.(?:poplist|popall)\b)/);
  // (2026-12-28) the video box's two rules are now four: its two, then the captions' two (a size floor, and the lift above the
  // player's controls); the transcript's three follow; all six new lines exactly the order's (checks/lib/captions-20261228.mjs)
  const addedCap = rules(nowLF, /^(?!\.transcript\b)/);
  const capOk = added.length === 4 && added.slice(2).join('\n') === CSS.slice(0, 2).join('\n') && addedCap.join('\n') === CSS.slice(2).join('\n');
  const missing = r0.filter(x => !r1.includes(x)), extra = r1.filter(x => !r0.includes(x));
  ok(!missing.length && !extra.length && r0.join('\n') === r1.join('\n') && capOk && addedPop.length === 3, `unchanged. the styles are ${REWORK}'s, less the checker's, the clip's and the link's, plus the video box's two rules, the captions' two and the transcript's three (the order's lines), and the Popular guides' three`,
    missing.length || extra.length ? `missing: ${missing.slice(0, 2).join(' ; ')} | new: ${extra.slice(0, 2).join(' ; ')}` : capOk ? `${r1.length} rules kept, ${added.length} + ${addedCap.length} + ${addedPop.length} added` : `the film's and the transcript's added lines are not the order's: ${added.slice(2).concat(addedCap).join(' ; ').slice(0, 200)}`);
}

// hosts. What the page names as a resource (things the browser fetches by itself), before and now.
const resHosts = h => {
  const urls = [...h.matchAll(/<(?:script|img|video|audio|source|iframe|embed|object|track)\b[^>]*\s(?:src|poster|data)="([^"]+)"/gi), ...h.matchAll(/<link\b[^>]*\shref="([^"]+)"/gi),
    ...h.matchAll(/url\(\s*['"]?([^'")]+)/gi), ...h.matchAll(/@import\s+['"]([^'"]+)/gi), ...h.matchAll(/\s(?:srcset)="([^"]+)"/gi)].map(m => m[1]);
  return [...new Set(urls.filter(u => /^(https?:)?\/\//i.test(u)).map(u => new URL(u, 'https://fieldstripapp.com/').hostname))].sort();
};
const linkHosts = h => [...new Set([...h.matchAll(/<a\b[^>]*\shref="(https?:\/\/[^"]+)"/gi)].map(m => new URL(m[1]).hostname))].sort();
{
  const hb = resHosts(beforeHtml), hr = resHosts(reworkHtml), hn = resHosts(html), grew = hn.filter(x => !hb.includes(x) || !hr.includes(x));
  ok(!grew.length, 'hosts. the outside hosts the page fetches from did not grow', `${BEFORE}: ${hb.join(', ')}; ${REWORK}: ${hr.join(', ')}; now: ${hn.join(', ')}${grew.length ? '; NEW: ' + grew.join(', ') : ''}`);
  console.log(`      (hosts only linked to, never fetched by the page itself — ${REWORK}: ${linkHosts(reworkHtml).join(', ')}; now: ${linkHosts(html).join(', ')})`);
}

// stores. Every store link, spelled exactly, in pairs, Apple's first.
{
  const hrefs = [...html.matchAll(/href="([^"]*(?:apple\.com|play\.google\.com)[^"]*)"/gi)].map(m => m[1]);
  const pairs = []; for (let i = 0; i < hrefs.length; i += 2) pairs.push(hrefs.slice(i, i + 2));
  ok(hrefs.length > 0 && hrefs.length % 2 === 0 && pairs.every(p => p[0] === APPLE && p[1] === GOOGLE), 'stores. every store link is one of the two addresses, spelled exactly, in pairs with Apple first',
    `${pairs.length} pairs; ${[...new Set(hrefs)].join(' , ')}`);
}

// The page legs.
let server;
const asked = [];
if (!base) {
  const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  server = createServer((req, res) => {
    const p = join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    const extra = served[p];
    if (!extra && (!p.startsWith(root) || !existsSync(p) || statSync(p).isDirectory())) { res.writeHead(404); return res.end(); }
    const data = extra || (p === join(root, 'index.html') ? Buffer.from(html) : SAME_FILES.some(f => p === join(root, f)) ? files[SAME_FILES.find(f => p === join(root, f))] : readFileSync(p));
    const type = types[extname(p)] || 'application/octet-stream';
    const range = req.headers.range && req.headers.range.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const s = +range[1] || 0, e = range[2] ? Math.min(+range[2], data.length - 1) : data.length - 1;
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e}/${data.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 });
      return res.end(data.subarray(s, e + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Accept-Ranges': 'bytes' });
    res.end(data);
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
}
base = base.replace(/\/$/, '');
const baseHost = new URL(base).hostname;
// gone, as served. Both of the checker's files answer 404.
for (const f of CHECKER_FILES) {
  const r = await fetch(`${base}/${f}?check=${Date.now()}`).catch(e => ({ status: String(e) }));
  ok(r.status === 404, `gone. the site does not serve ${f}`, `HTTP ${r.status}`);
}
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
    if (m.method === 'Fetch.requestPaused') {   // every request, from every frame: recorded, and only the site may be asked (the fonts are on it since 2026-12-11)
      const { url, method } = m.params.request; let host = ''; try { host = new URL(url).hostname; } catch {}
      asked.push({ url, method, host });
      if (!/^https?:/.test(url) || host === baseHost || FONT_HOSTS.includes(host)) send('Fetch.continueRequest', { requestId: m.params.requestId });
      else send('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' });
    }
    waiters.forEach(w => w(m));
  };
  const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  await send('Page.enable'); await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });   // the live host sends max-age=600; every viewport asks afresh
  await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  for (const [name, w, h] of [['phone 390x844', 390, 844], ['desktop 1440x900', 1440, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    const loaded = new Promise(r => waiters.push(m => { if (m.method === 'Page.loadEventFired') r(); }));
    asked.length = 0;
    await send('Page.navigate', { url: `${base}/?check=${Date.now()}` });
    await loaded; await sleep(1200);
    // render. the first screen as it loads; then scroll the page through so every lazy picture loads, and measure
    const r = await evaluate(`(async () => {
      await document.fonts.ready;
      const row = document.querySelector('main .stores'), reel = document.querySelector('main .reel');
      const rb = row && row.getBoundingClientRect(), vb = reel && reel.getBoundingClientRect();
      const first = { ok: scrollY === 0 && !!rb && !!vb && rb.top >= 0 && rb.bottom <= innerHeight && vb.top >= rb.bottom && vb.top < innerHeight - 40,
        where: rb && vb ? 'buttons ' + Math.round(rb.top) + '-' + Math.round(rb.bottom) + 'px, video top ' + Math.round(vb.top) + 'px of ' + innerHeight + 'px' : 'buttons or video missing' };
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
      const imgs = [...document.images]; await Promise.all(imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 4000); })));
      scrollTo(0, 0);
      const cw = document.documentElement.clientWidth;
      const out = [...document.querySelectorAll('body *')].filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && (b.right > cw + 0.5 || b.left < -0.5) && !el.closest('[hidden]'); }).map(el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''));
      const blocks = [document.querySelector('header'), ...document.querySelector('main').children, document.querySelector('footer')].filter(el => el && el.getBoundingClientRect().height > 0);
      const nm = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '');
      const on = []; for (let i = 0; i < blocks.length; i++) for (let j = i + 1; j < blocks.length; j++) { const a = blocks[i].getBoundingClientRect(), b = blocks[j].getBoundingClientRect(); if (a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5) on.push(nm(blocks[i]) + ' / ' + nm(blocks[j])); }
      return { sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - cw, out: out.slice(0, 6), imgs: imgs.length, broken: imgs.filter(i => !i.naturalWidth).map(i => i.getAttribute('src')),
        blocks: blocks.length, on, first, covered: typeof window.FS_COVERED !== 'undefined' || !!document.getElementById('covered'),
        title: document.title, h1: [...document.querySelector('h1').childNodes].map(n => n.nodeName === 'BR' ? ' ' : n.textContent).join(''), height: document.documentElement.scrollHeight };
    })()`);
    ok(r && r.sideways <= 0 && !r.out.length, `render. ${name}: nothing scrolls sideways and nothing pokes out of the screen`, r ? (r.out.length ? 'out: ' + r.out.join(', ') : `${r.sideways}px over`) : 'page not read');
    ok(r && r.blocks > 10 && !r.on.length, `render. ${name}: no block of the page sits on another`, r ? (r.on.length ? r.on.slice(0, 3).join(' ; ') : `${r.blocks} blocks`) : '');
    ok(r && r.imgs >= 4 && !r.broken.length, `render. ${name}: every picture loads`, r ? `${r.imgs} pictures${r.broken.length ? ', broken: ' + r.broken.join(', ') : ''}` : '');
    ok(r && r.title === TITLE && r.h1 === HEADLINE, `render. ${name}: the title and headline as they were`, r && `${r.title} / ${r.h1}`);
    if (w >= 1000) ok(r && r.first.ok, `render. ${name}: the headline's store buttons and the top of the video are on the first screen`, r && r.first.where);
    else if (r) console.log(`      (${name}: ${r.first.where})`);
    ok(r && !r.covered, `gone. ${name}: the page in Chrome holds no checker box and no covered list`);
    if (shotsAt && r) {
      mkdirSync(shotsAt, { recursive: true });
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: r.height, scale: 1 } });
      if (shot.result) { writeFileSync(join(shotsAt, `page-${w}x${h}.png`), Buffer.from(shot.result.data, 'base64')); console.log(`      (picture: ${join(shotsAt, `page-${w}x${h}.png`)}, ${w}x${r.height})`); }
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    }
    const atLoad = asked.slice();
    ok(atLoad.every(q => q.host === baseHost || FONT_HOSTS.includes(q.host)), `hosts. ${name}: Chrome asked only the site while loading and scrolling the page`,
      [...new Set(atLoad.map(q => q.host))].join(', ') + `; ${atLoad.length} requests`);
    ok(!atLoad.some(q => /covered-list|glock19/.test(q.url)), `gone. ${name}: the page asks for neither the covered list nor the 28-second clip`, atLoad.filter(q => /covered-list|glock19/.test(q.url)).map(q => q.url).join(', '));
  }
  ws.close(); chrome.kill();
  await new Promise(r => { chrome.once('exit', r); setTimeout(r, 5000); });
  clear();
}
if (server) server.close();
console.log(failed ? `\n${failed} check(s) FAILED, ${passed} passed` : `\nAll ${passed} site rework checks passed`);
process.exit(failed ? 1 : 0);
