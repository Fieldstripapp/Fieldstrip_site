// site-legal.mjs — the five lines Darren's order site-legal-fixes-2026-12-19 (section 8) adds, each with one planted fault.
//   node checks/site-legal.mjs [--app ../fieldstrip-app] [--app-ref master]      every leg once
//   node checks/site-legal.mjs --prove [--app …]                                   each planted fault, red for its own reason
// The legs:
//   affil     every page of the site (the home page, /get, privacy, terms, support, the guide index and every guide page) carries
//             the app's gun-picker sentence, read out of the app's own page (<div class="catnote">), word for word, once, in its
//             footer, under the trademark line and drawn the same quiet way (a <p class="tmline"> in its own plate)
//   quotes    every maker quote on every guide page shows its source line: a boxed quote (blockquote.src) carries a non-empty
//             <cite>, and a maker warning (a p.warn in quotation marks) carries a <cite> or is on checks/site-legal-unsourced.json,
//             the listed exceptions; every listed exception is on its page, uncited (the list holds nothing stale)
//   fonts     the Google Fonts sentence is nowhere: no file of the site says "loaded from Google Fonts" or links Google's policy
//   terms     terms.html's five points are the app's own terms (TERMS_POINTS in the app's page) word for word, point 5 with the
//             website's refunds sentence naming both stores in the place the app splices its store in, under the app's version line
//   contrast  every example text (placeholder) on every root page draws at 4.5:1 or better against its field, measured in Chrome
//             at 390x844 and 1440x900
//   price     (Darren's order site-price-line-2026-12-27: "no dont change it", Pro stays $9.99) no text file of the site carries
//             "14.99" or "New Year" in any form, every dollar figure on the site is $9.99, and the home page's Free and Pro lead
//             opens, once, with the ordered sentence "Pro is a one-time purchase: $9.99. No subscription. Pay once."
// Exit 0 all green, 1 a red, 2 refused (not the site folder, or the app's page not readable).
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve, dirname, extname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const APP = resolve(SITE, arg('--app', '../fieldstrip-app')), APP_REF = arg('--app-ref', 'master');
const PROVE = process.argv.includes('--prove'), PLANT = process.env.FS_PLANT || '';
let appPage;
try { appPage = execFileSync('git', ['-C', APP, 'show', `${APP_REF}:www/index.html`], { maxBuffer: 1 << 30 }).toString('utf8'); }
catch { console.log(`REFUSED: ${APP} at ${APP_REF} has no www/index.html`); process.exit(2); }
if (!existsSync(join(SITE, 'index.html')) || !existsSync(join(SITE, 'guides', 'index.html'))) { console.log(`REFUSED: ${SITE} is not the site folder`); process.exit(2); }

// ---------------------------------------------------------------- the served copy, with the plants
const LF = s => s.replace(/\r\n/g, '\n');
const overlay = new Map();
const readB = p => overlay.has(p) ? overlay.get(p) : (existsSync(join(SITE, p)) && statSync(join(SITE, p)).isFile() ? readFileSync(join(SITE, p)) : null);
const read = p => { const b = readB(p); return b == null ? null : LF(b.toString('utf8')); };
const put = (p, s) => overlay.set(p, Buffer.from(s, 'utf8'));
const edit = (p, from, to) => { const t = read(p); if (t == null || t.split(from).length !== 2) throw new Error(`plant could not find its text once in ${p}: ${String(from).slice(0, 60)}`); put(p, t.replace(from, () => to)); };
const SKIP = new Set(['.git', 'node_modules', 'checks', 'guidegen', 'Claude outputs']);
const OWNER = 'google1da922187100eb8e.html';
const walk = (d = '') => readdirSync(join(SITE, d), { withFileTypes: true }).flatMap(e => e.name.startsWith('.') || SKIP.has(e.name) ? [] : e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name).replace(/\\/g, '/')]);
const FILES = walk();
const PAGES = FILES.filter(f => f.endsWith('.html') && f !== OWNER);
const GUIDE_PAGES = PAGES.filter(f => /^guides\/[^/]+\/index\.html$/.test(f));
const SHOW = l => l.length > 160 ? l.slice(0, 157) + '...' : l;

const PLANTS = {
  // a guide page's footer without the not-affiliated line
  affil: { red: ['affil'], why: /guides\/glock-19\/index\.html/, go: () => { const t = read('guides/glock-19/index.html'); const m = t.match(/ *<div class="plate"><p class="tmline">Manufacturer and model names[^<]*<\/p><\/div>\n/); edit('guides/glock-19/index.html', m[0], ''); } },
  // a sourced maker warning with its source line taken off
  quotes: { red: ['quotes'], why: /no source line and is not on the listed exceptions/, go: () => {
    const f = GUIDE_PAGES.find(p => /<p class="warn">\u201c[^<]*\u201d<cite>/.test(read(p))); const m = read(f).match(/<p class="warn">(\u201c[^<]*\u201d)(<cite>[^<]*<\/cite>)<\/p>/);
    edit(f, m[0], `<p class="warn">${m[1]}</p>`); } },
  // the Google Fonts sentence back in privacy section 7
  fonts: { red: ['fonts'], why: /privacy\.html/, go: () => edit('privacy.html', ' Fonts are served from this site.', ' Web fonts are loaded from Google Fonts, which may log requests per <a href="https://policies.google.com/privacy" rel="noopener">Google\'s privacy policy</a>. Fonts are served from this site.') },
  // one word of the terms changed
  terms: { red: ['terms'], why: /point 3/, go: () => edit('terms.html', 'included at no extra charge', 'included at no charge') },
  // the example text dimmed back below 4.5:1
  contrast: { red: ['contrast'], why: /^index\.html \d+x\d+: the example text of rf-/, go: () => edit('index.html', '.field input::placeholder,.field textarea::placeholder{color:var(--muted);opacity:1}', '.field input::placeholder,.field textarea::placeholder{color:#4a5058;opacity:1}') },
  // (a control on the order's premise) the page as it was before the order, the browser's own example-text colour: below 4.5:1
  contrastbefore: { red: ['contrast'], why: /^index\.html \d+x\d+: the example text of rf-/, go: () => edit('index.html', '.field input::placeholder,.field textarea::placeholder{color:var(--muted);opacity:1}\n', '') },
  // (site-price-line-2026-12-27) the home page's price sentence as it was before the order: $9.99 through New Year's Day, then $14.99
  price: { red: ['price'], why: /^index\.html: .*(14\.99|New Year)/, go: () => edit('index.html', 'Pro is a one-time purchase: $9.99. No subscription.', 'Pro is a one-time purchase: $9.99 through New Year&rsquo;s Day, then $14.99. No subscription.') },
  // "through New Year" alone, on a guide page, with no other figure: the New Year half of the leg on its own
  pricenewyear: { red: ['price'], why: /^guides\/glock-19\/index\.html: .*New Year/, go: () => edit('guides/glock-19/index.html', 'Pro is a one-time purchase, not a subscription.</p>', 'Pro is a one-time purchase, not a subscription, at its price through New Year&rsquo;s Day.</p>') },
};
if (PROVE) {
  let bad = 0;
  for (const [name, P] of Object.entries(PLANTS)) {
    let r;
    try { r = { code: 0, out: execFileSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2).filter(a => a !== '--prove')], { env: { ...process.env, FS_PLANT: name }, maxBuffer: 1 << 28 }).toString() }; }
    catch (e) { r = { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; }
    const fails = [...r.out.matchAll(/^FAIL (\w+): (.*)$/gm)];
    const reds = [...new Set(fails.map(m => m[1]))];
    const own = P.red.every(l => fails.some(m => m[1] === l && P.why.test(m[2]))) && reds.every(l => P.red.includes(l));
    const ok = r.code === 1 && own;
    if (!ok) bad++;
    console.log(`${ok ? 'RED FOR ITS OWN REASON' : 'NOT PROVEN'}  plant ${name}: exit ${r.code}, red legs [${reds.join(', ')}], expected [${P.red.join(', ')}] on ${P.why}`);
    for (const m of fails.slice(0, 2)) console.log(`    ${SHOW(m[0])}`);
  }
  console.log(bad ? `${bad} plant(s) NOT PROVEN` : `All ${Object.keys(PLANTS).length} plants red for their own reasons`);
  process.exit(bad ? 1 : 0);
}
if (PLANT) { if (!PLANTS[PLANT]) { console.log(`REFUSED: no plant ${PLANT}`); process.exit(2); } PLANTS[PLANT].go(); console.log(`PLANTED ${PLANT}`); }

let pass = 0, fail = 0;
const ok = (leg, cond, line) => { if (cond) pass++; else { fail++; console.log(`FAIL ${leg}: ${line}`); } return cond; };

// ---------------------------------------------------------------- affil
const cn = appPage.match(/<div class="catnote">([^<]*)<\/div>/g) || [];
if (cn.length !== 1) { console.log(`REFUSED: the app's catnote sentence is not on its page exactly once (${cn.length})`); process.exit(2); }
const AFFIL = cn[0].replace(/^<div class="catnote">/, '').replace(/<\/div>$/, '');
const TM_LINE = '<div class="plate"><p class="tmline">iPhone and iPad are trademarks of Apple Inc.';
const AFFIL_LINE = `<div class="plate"><p class="tmline">${AFFIL}</p></div>`;
{
  let n = 0;
  for (const p of PAGES) {
    const t = read(p); const foot = (t.match(/<footer>[\s\S]*<\/footer>/) || [''])[0];
    const tm = foot.indexOf(TM_LINE), af = foot.indexOf(AFFIL_LINE);
    const once = t.split(AFFIL).length === 2;
    if (ok('affil', once && af > tm && tm >= 0 && /<\/p><\/div>\n *$/.test(foot.slice(tm, af)) && foot.slice(tm, af).split('<div').length === 2,
      `${p}: its footer carries the app's not-affiliated sentence once, in its own quiet plate right under the trademark line${!once ? ` (the sentence is on the page ${t.split(AFFIL).length - 1} times)` : tm < 0 ? ' (no trademark line)' : af < 0 ? ' (not in the footer)' : ''}`)) n++;
  }
  console.log(`affil: ${n} of ${PAGES.length} pages carry the line (sentence read from the app's page at ${APP_REF}: ${SHOW(AFFIL)})`);
  ok('affil', PAGES.length > 1000 && GUIDE_PAGES.length > 1000, `the pages looked at are the whole site (${PAGES.length} pages, ${GUIDE_PAGES.length} guide pages)`);
}

// ---------------------------------------------------------------- quotes
{
  const list = JSON.parse(read('checks/site-legal-unsourced.json'));
  const listed = new Map(); for (const r of list.rows) listed.set(r.page + '\u0000' + r.warn, false);
  let boxes = 0, warns = 0, cited = 0, excepted = 0;
  for (const p of GUIDE_PAGES) {
    const t = read(p);
    for (const m of t.matchAll(/<blockquote class="src[^"]*">([\s\S]*?)<\/blockquote>/g)) {
      boxes++;
      ok('quotes', /<cite>[^<\s][^<]*<\/cite>/.test(m[1]), `${p}: a boxed maker quote has no source line: ${SHOW(m[1])}`);
    }
    for (const m of t.matchAll(/<p class="warn">([^<]*)(<cite>([^<]*)<\/cite>)?<\/p>/g)) {
      if (!m[1].startsWith('\u201c')) continue;   // a warning in the guide's own words, not a maker's quote
      warns++;
      if (m[2]) { cited++; ok('quotes', m[3].trim().length > 0, `${p}: a maker warning's source line is empty`); continue; }
      const k = p + '\u0000' + m[1];
      if (ok('quotes', listed.has(k), `${p}: the maker warning ${SHOW(m[1])} has no source line and is not on the listed exceptions`)) { listed.set(k, true); excepted++; }
    }
    ok('quotes', !/<p class="warn">[^<]*<(?!cite>|\/p>)/.test(t), `${p}: every warning is drawn whole (text, then at most a source line)`);
  }
  const stale = [...listed].filter(([, seen]) => !seen).map(([k]) => k.replace('\u0000', ': '));
  ok('quotes', !stale.length, `every listed exception is on its page without a source line (${stale.length} not: ${SHOW(stale.slice(0, 2).join(' | '))})`);
  ok('quotes', list.count === list.rows.length && boxes > 400 && warns > 400, `the quotes looked at are the whole set (${boxes} boxed quotes, ${warns} maker warnings, list ${list.rows.length})`);
  console.log(`quotes: ${boxes} boxed quotes; ${warns} maker warnings, ${cited} with a source line, ${excepted} on the listed exceptions`);
}

// ---------------------------------------------------------------- fonts
{
  const TEXT = new Set(['.html', '.css', '.js', '.txt', '.xml', '.json', '.md', '.webmanifest']);
  let n = 0;
  for (const f of FILES.filter(f => TEXT.has(extname(f)))) {
    n++;
    const t = read(f);
    ok('fonts', !/loaded from Google Fonts/i.test(t) && !t.includes('policies.google.com'), `${f}: the Google Fonts sentence is not in it`);
  }
  ok('fonts', n > 1000, `the files looked at are the whole site (${n} text files)`);
  console.log(`fonts: ${n} text files read`);
}

// ---------------------------------------------------------------- price (site-price-line-2026-12-27)
{
  const TEXT = new Set(['.html', '.css', '.js', '.txt', '.xml', '.json', '.md', '.webmanifest']);
  const NEW = 'Pro is a one-time purchase: $9.99. No subscription. Pay once.';
  let n = 0; const figures = new Map();
  for (const f of FILES.filter(f => TEXT.has(extname(f)))) {
    n++;
    const t = read(f);
    const hits = [...new Set([...t.matchAll(/14\.99|new(?:\s|&nbsp;|&#160;)+year/gi)].map(m => m[0]))];
    ok('price', !hits.length, `${f}: carries no "14.99" and no "New Year"${hits.length ? ` (it carries: ${hits.join(', ')})` : ''}`);
    for (const m of t.matchAll(/\$\s?\d[\d,]*(?:\.\d+)?/g)) figures.set(m[0], (figures.get(m[0]) || []).concat(f));
  }
  for (const [fig, where] of figures) ok('price', fig === '$9.99', `${where[0]}: the dollar figure ${fig} is not $9.99 (${where.length} file(s))`);
  const home = read('index.html');
  const lead = home.match(/<p class="tierlead"><strong>([^<]*)<\/strong>/g) || [];
  ok('price', home.split(NEW).length === 2 && lead.length === 1 && lead[0] === `<p class="tierlead"><strong>${NEW}</strong>`,
    `index.html: the Free and Pro lead opens, once, with "${NEW}"${lead.length === 1 ? ` (it opens: ${SHOW(lead[0])})` : ` (${lead.length} leads)`}`);
  ok('price', n > 1000, `the files looked at are the whole site (${n} text files)`);
  console.log(`price: ${n} text files read; dollar figures on the site: ${[...figures].map(([k, v]) => `${k} x${v.length}`).join(', ') || 'none'}`);
}

// ---------------------------------------------------------------- terms
{
  const ver = appPage.match(/window\.FS_TERMS_VERSION=(\d+);/), date = appPage.match(/const TERMS_DATE="([^"]+)";/);
  const a = appPage.indexOf('const TERMS_POINTS=['), src = a < 0 ? '' : appPage.slice(a, appPage.indexOf('\n  ];', a));
  const pts = [...src.matchAll(/^\s+"((\d)\. [^"]*)"/gm)].map(m => m[1]);
  if (!ver || !date || pts.length !== 5 || !pts[4].endsWith('Refunds follow ')) { console.log(`REFUSED: the app's terms are not readable whole (${pts.length} points)`); process.exit(2); }
  const t = read('terms.html');
  const want = [...pts.slice(0, 4), pts[4] + 'the refund policy of the store you bought from: Google Play or the App Store.'];
  const got = [...t.matchAll(/<p>(\d\. [^<]*)<\/p>/g)].map(m => m[1]);
  ok('terms', got.length === 5, `terms.html has five points (${got.length})`);
  want.forEach((w, i) => ok('terms', got[i] === w, `terms.html point ${i + 1} is the app's, word for word${got[i] === w ? '' : `: page "${SHOW(got[i] || '')}", app "${SHOW(w)}"`}`));
  const line = `VERSION ${ver[1]} · ${date[1].toUpperCase()} · APPLIES TO THE FIELDSTRIP APP`;
  ok('terms', t.split(`<p class="eff">${line}</p>`).length === 2, `terms.html carries the app's version line "${line}" once`);
  console.log(`terms: the app at ${APP_REF}: version ${ver[1]}, ${date[1]}, five points`);
}

// ---------------------------------------------------------------- contrast (Chrome)
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.js': 'text/javascript' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]).replace(/^\//, ''); if (p === '' || p.endsWith('/')) p += 'index.html';
  const b = readB(p); if (b == null) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': T[extname(p)] || 'application/octet-stream', 'Content-Length': b.length }); res.end(b);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => existsSync(p));
if (!CHROME) { ok('contrast', false, 'no Chrome found'); console.log(`${fail} FAILED, ${pass} passed`); process.exit(1); }
const profile = mkdtempSync(join(tmpdir(), 'fs-legal-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const clear = () => { for (let i = 0; i < 25; i++) { try { rmSync(profile, { recursive: true, force: true }); return; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); } } };
process.on('exit', () => { try { chrome.kill(); } catch {} clear(); });
try {
  const port = await new Promise((res, rej) => { let b = ''; chrome.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) res(+m[1]); }); setTimeout(() => rej(new Error('Chrome did not start')), 20000); });
  const tgt = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let mid = 0; const pend = new Map(), handlers = new Set();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const r = pend.get(m.id); pend.delete(m.id); r(m); } else handlers.forEach(h => h(m)); };
  const send = (method, params = {}) => new Promise(r => { pend.set(++mid, r); ws.send(JSON.stringify({ id: mid, method, params })); });
  await send('Page.enable');
  const goto = async url => { const loaded = new Promise(r => { const h = m => { if (m.method === 'Page.loadEventFired') { handlers.delete(h); r(); } }; handlers.add(h); }); await send('Page.navigate', { url }); await loaded; };
  // WCAG 2 contrast: the placeholder's colour (its alpha laid over the field) against the field's own background, the first
  // background with any colour found walking up from the field, laid over white at the page root
  const MEASURE = `(async () => { await document.fonts.ready;
    const rgba = s => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const v = m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
    const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
    const bgOf = e => { const stack = []; for (let x = e; x; x = x.parentElement) { const c = rgba(getComputedStyle(x).backgroundColor); if (c && c.a > 0) stack.push(c); if (c && c.a === 1) break; }
      return stack.reverse().reduce((b, f) => over(f, b), { r: 255, g: 255, b: 255, a: 1 }); };
    const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    return [...document.querySelectorAll('[placeholder]')].map(e => { const bg = bgOf(e), ps = getComputedStyle(e, '::placeholder'), fg = over({ ...rgba(ps.color), a: rgba(ps.color).a * Number(ps.opacity || 1) }, bg);
      const L1 = lum(fg), L2 = lum(bg); return { id: e.id || e.name || e.tagName.toLowerCase(), ph: e.getAttribute('placeholder'), fg: ps.color, op: ps.opacity, bg: 'rgb(' + [bg.r, bg.g, bg.b].map(Math.round).join(',') + ')', ratio: (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) }; }); })()`;
  let n = 0;
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    for (const p of PAGES.filter(p => !p.includes('/'))) {
      await goto(`${BASE}/${p}`);
      const r = await send('Runtime.evaluate', { expression: MEASURE, awaitPromise: true, returnByValue: true });
      const list = (r.result && r.result.result && r.result.result.value) || [];
      for (const x of list) { n++; ok('contrast', x.ratio >= 4.5, `${p} ${w}x${h}: the example text of ${x.id} ("${x.ph}") is ${x.ratio.toFixed(2)}:1 (${x.fg}, opacity ${x.op}, on ${x.bg}), at least 4.5:1`); if (p === 'index.html' && w === 390) console.log(`contrast: index.html ${x.id} "${x.ph}" ${x.ratio.toFixed(2)}:1 (${x.fg} on ${x.bg})`); }
    }
  }
  ok('contrast', n >= 4, `the example texts looked at include the home page's form (${n} measured over both sizes)`);
  ws.close();
} finally { try { chrome.kill(); } catch {} server.close(); }
await new Promise(r => setTimeout(r, 500)); clear();
console.log(fail ? `${fail} FAILED, ${pass} passed` : `All ${pass} site legal checks passed`);
process.exit(fail ? 1 : 0);
