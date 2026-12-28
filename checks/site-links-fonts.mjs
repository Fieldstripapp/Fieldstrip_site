// site-links-fonts.mjs — the check for Darren's order site-links-fonts-2026-12-11 (fonts on our own site, Popular guides on
// the home page, Related guides on the guide pages, Google's ownership file).
//
//   node checks/site-links-fonts.mjs [--app ../fieldstrip-app] [--lib ../fieldstrip-library] [--shots <folder>]
//   FS_PLANT=<name> node checks/site-links-fonts.mjs   serves a deliberately broken copy (names in PLANTS below)
//   node checks/site-links-fonts.mjs --prove           runs every plant and asserts each goes red on its OWN leg, for its reason
//
// Legs (a red line is "FAIL <leg>: …"):
//   fonts    the three families load from assets/fonts: every file the stylesheet names is in the folder, the same bytes
//            SOURCES.txt records (sha256) and a real woff2 (wOF2); the families, weights and styles are exactly the ones
//            the old Google link asked for (Barlow Condensed 500/600/700, IBM Plex Mono 400/500, Inter 400/500/600, all
//            normal), nothing more; each family's OFL licence is beside it; no page, stylesheet or text file of the site
//            names fonts.googleapis.com or fonts.gstatic.com
//   hosts    every page in the sitemap, plus /get, opened in a FRESH browser (its own context: empty cache, no cookies) at
//            390x844 and 1440x900, scrolled to the end: every request it makes goes to the site itself (127.0.0.1 here);
//            and no page names an outside host for anything it loads by itself (a link a visitor taps is not loaded)
//   fixed    privacy, terms, support and /get are their df9b7f7 bytes with only the font lines changed, and draw the same
//            pixels as df9b7f7's with its fonts on the site, at both sizes; the home page's request form, its fallback,
//            its fine line and its script are df9b7f7's byte for byte
//   popular  the home page has one "Popular guides" section: twelve links, the twelve guns Darren's order guide-pages-250-
//            2026-12-11 names, in its order (worked out here from the gun pages on disk and the catalog, not read from the
//            generator: the gun's page, or the highest-ranked page in a named family, or the next-ranked of its kind), each reading the
//            gun's name only, each a page that exists, then "All guides" to /guides/; after the video, the screenshots and
//            the rating block, before "What it does", below the first screen at both sizes; not in the top menu, and the
//            footer's Guides link still there
//   owner    google1da922187100eb8e.html at the root is the one line and a line ending, linked from no page, not in the
//            sitemap, and robots.txt does not keep crawlers from it
//   render   every page at 390x844 and 1440x900: nothing scrolls sideways, and no two drawn things overlap (text, pictures,
//            buttons, fields: every element with no element inside it that has a box of its own and is on screen)
// (2026-12-12, Darren's order guide-pages-all-2026-12-12 section 3: "The Popular guides list on the home page does not change.
// Nothing else on the home page changes.") the twelve are worked out over the gun pages live at LIVE_AT (6b07512, where they went
// live), not over every page on disk, and the home page must be LIVE_AT's byte for byte (line endings set aside). In a plant run
// the fresh-browser visits cover the root pages, the index, the Glock 19 and AR-15 pages and the pages the plant touches, so a
// plant costs about a minute at a thousand pages; a run with no plant visits every address in the sitemap.
// No dependencies: Node 22+, git and Chrome.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, statSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { forward, effectiveOf } from './lib/captions-20261228.mjs';   // = legal-20261219.mjs's edits, then site-price-line-2026-12-27's, then site-film-captions-2026-12-28's
// (2026-12-19, Darren's order site-legal-fixes-2026-12-19) the hand-made pages take that order's edits; every older page this check
// holds a page to is carried forward through exactly those edits (checks/lib/legal-20261219.mjs, typed from the order) first
const legalEff = () => { const e = effectiveOf(read('privacy.html')); return e && e.text; };

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const APP = resolve(SITE, arg('--app', '../fieldstrip-app')), LIB = resolve(SITE, arg('--lib', '../fieldstrip-library'));
const SHOTS = arg('--shots', null);
const PROVE = process.argv.includes('--prove');
const PLANT = process.env.FS_PLANT || '';
const ORIGIN = 'https://fieldstripapp.com';
const BEFORE = 'df9b7f7';   // site main before this order (live 2026-12-10 21:26)
const LIVE_AT = '6b07512';  // site main where the Popular twelve went live (guide-pages-250-2026-12-11, live 2026-12-11 11:30)
const OWNER = 'google1da922187100eb8e.html', OWNER_BODY = 'google-site-verification: google1da922187100eb8e.html\n';
const FIXED = ['privacy.html', 'terms.html', 'support.html', 'get.html'];
const ROOT_PAGES = ['index.html', 'get.html', 'privacy.html', 'support.html', 'terms.html'];
// typed again from the old head, on purpose: what the site asked Google for, and what it now asks itself for
const FONT_OLD = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">\n';
const FONT_NEW = '<link href="assets/fonts/fonts.css" rel="stylesheet">\n';
const WANT_FACES = { 'Barlow Condensed': ['500', '600', '700'], 'IBM Plex Mono': ['400', '500'], 'Inter': ['400', '500', '600'] };
const LICENCES = { 'Barlow Condensed': 'OFL-BarlowCondensed.txt', 'IBM Plex Mono': 'OFL-IBMPlexMono.txt', 'Inter': 'OFL-Inter.txt' };

// ---------------------------------------------------------------- the served copy, with the plants
const LF = s => s.replace(/\r\n/g, '\n');
const overlay = new Map();   // path -> Buffer|null (null = removed)
const readB = p => overlay.has(p) ? overlay.get(p) : (existsSync(join(SITE, p)) && statSync(join(SITE, p)).isFile() ? readFileSync(join(SITE, p)) : null);
const read = p => { const b = readB(p); return b == null ? null : LF(b.toString('utf8')); };
const put = (p, s) => overlay.set(p, s == null ? null : Buffer.from(s, 'utf8'));
const edit = (p, from, to) => { const t = read(p); if (t == null || t.split(from).length !== 2) throw new Error(`plant could not find its text once in ${p}: ${String(from).slice(0, 60)}`); put(p, t.replace(from, () => to)); };
const popSection = () => (read('index.html').match(/ {2}<section id="popular">[\s\S]*?<\/section>\n/) || [''])[0];
const PLANTS = {
  googlefonts: { red: ['fonts', 'hosts'], why: /googleapis|gstatic/, go: () => edit('terms.html', FONT_NEW, FONT_NEW + '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap" rel="stylesheet">\n') },
  gstaticcss: { red: ['fonts', 'hosts'], why: /gstatic/, go: () => { const c = read('assets/fonts/fonts.css'); if (!c.includes('url(inter-latin.woff2)')) throw new Error('plant: no inter-latin in fonts.css'); put('assets/fonts/fonts.css', c.split('url(inter-latin.woff2)').join('url(https://fonts.gstatic.com/s/inter/v20/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7.woff2)')); } },
  outside: { red: ['hosts'], why: /cdn\.example\.net/, go: () => edit('guides/glock-19/index.html', '</body>', '<img src="https://cdn.example.net/pixel.png" alt="" width="1" height="1">\n</body>') },
  privacy: { red: ['fixed'], why: /privacy\.html/, go: () => { const t = read('privacy.html'); const m = t.match(/<p>[^<]{20,}/); edit('privacy.html', m[0], m[0].replace(/ (\w+) /, ' $1 $1 ')); } },
  support: { red: ['fixed'], why: /support\.html/, go: () => edit('support.html', '</style>', 'h1{letter-spacing:.06em}\n</style>') },
  request: { red: ['fixed'], why: /request form/, go: () => edit('index.html', 'placeholder="e.g. LCP MAX"', 'placeholder="e.g. LCP Max"') },
  popmissing: { red: ['popular'], why: /glock-99/, go: () => { const s = popSection(); edit('index.html', s, s.replace('<a href="guides/glock-43x/">Glock 43X</a>', '<a href="guides/glock-99/">Glock 43X</a>')); } },
  // (2026-12-11) the Popular list out of the order's twelve: two of them swapped, and one of them replaced by a page not in the twelve
  poporder: { red: ['popular'], why: /the order's twelve, in its order/, go: () => { const s = popSection(); const a = '      <li><a href="guides/glock-17/">Glock 17</a></li>\n', b = '      <li><a href="guides/glock-19/">Glock 19 (Gen 3-6)</a></li>\n'; edit('index.html', s, s.replace(b + a, a + b)); } },
  popswap: { red: ['popular'], why: /the order's twelve, in its order/, go: () => { const s = popSection(); edit('index.html', s, s.replace('<a href="guides/mossberg-500/">Mossberg 500</a>', '<a href="guides/ruger-lcp/">Ruger LCP</a>')); } },
  ownergone: { red: ['owner'], why: /google1da922187100eb8e\.html is at the site root/, go: () => put(OWNER, null) },
  ownerchanged: { red: ['owner'], why: /the one line/, go: () => put(OWNER, 'google-site-verification: google1da922187100eb8e.html\n\n') },
  ownerblocked: { red: ['owner'], why: /robots\.txt/, go: () => edit('robots.txt', 'Allow: /\n', 'Allow: /\nDisallow: /google\n') },
  ownerlinked: { red: ['owner'], why: /links to/, go: () => edit('support.html', '</body>', `<a href="${OWNER}" style="display:none">.</a>\n</body>`) },
  wide: { red: ['render'], why: /sideways/, go: () => edit('guides/glock-19/index.html', '</body>', '<div style="width:2000px;height:2px"></div>\n</body>') },
  overlap: { red: ['render'], why: /overlap/, go: () => edit('guides/ar-15/index.html', '</h1>', '</h1>\n<p style="margin-top:-40px">Overlapping words</p>') },
};
if (PROVE) {
  let bad = 0;
  for (const [name, P] of Object.entries(PLANTS)) {
    let r;
    try { r = { code: 0, out: execFileSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2).filter(a => a !== '--prove')], { env: { ...process.env, FS_PLANT: name }, maxBuffer: 1 << 28 }).toString() }; }
    catch (e) { r = { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; }
    const fails = [...r.out.matchAll(/^FAIL (\w+): (.*)$/gm)];
    const reds = [...new Set(fails.map(m => m[1]))];
    const own = P.red.every(l => fails.some(m => m[1] === l && P.why.test(m[2])));
    const ok = r.code === 1 && own;
    if (!ok) bad++;
    console.log(`${ok ? 'RED FOR ITS OWN REASON' : 'NOT PROVEN'}  plant ${name}: exit ${r.code}, red legs [${reds.join(', ')}], expected [${P.red.join(', ')}] on ${P.why}`);
    if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); writeFileSync(join(SHOTS, `plant-${name}.txt`), r.out); }
  }
  console.log(bad ? `PROVE FAILED: ${bad} plant(s) not proven` : `ALL ${Object.keys(PLANTS).length} PLANTS RED FOR THEIR OWN REASON`);
  process.exit(bad ? 1 : 0);
}
if (PLANT) { if (!PLANTS[PLANT]) { console.log(`REFUSED: FS_PLANT=${PLANT} is not one of ${Object.keys(PLANTS).join(', ')}`); process.exit(2); } PLANTS[PLANT].go(); console.log('PLANTED: ' + PLANT); }

let pass = 0, fail = 0;
const ok = (leg, cond, what) => { if (cond) pass++; else { fail++; console.log(`FAIL ${leg}: ${what}`); } return !!cond; };
const note = s => console.log('  ' + s);
const git = (dir, a) => execFileSync('git', ['-C', dir, ...a], { maxBuffer: 1 << 30 });
const atBefore = p => { try { return LF(git(SITE, ['show', `${BEFORE}:${p}`]).toString('utf8')); } catch { return null; } };
if (!existsSync(join(SITE, 'index.html')) || atBefore('index.html') == null) { console.log(`REFUSED: ${SITE} is not the site folder, or ${BEFORE} is not in its history`); process.exit(2); }

// ---------------------------------------------------------------- fonts (static)
const css = read('assets/fonts/fonts.css') || '';
{
  ok('fonts', css.length > 0, 'assets/fonts/fonts.css is in the site');
  const blocks = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(m => m[1]);
  const field = (b, k) => ((b.match(new RegExp(`${k}:\\s*([^;]+);`)) || [])[1] || '').trim().replace(/^['"]|['"]$/g, '');
  const faces = new Map();
  for (const b of blocks) {
    const fam = field(b, 'font-family'), wt = field(b, 'font-weight'), st = field(b, 'font-style');
    faces.set(`${fam} ${wt} ${st}`, true);
    const urls = [...b.matchAll(/url\(([^)]+)\)/g)].map(m => m[1].replace(/['"]/g, ''));
    for (const u of urls) ok('fonts', /^[a-z0-9-]+\.woff2$/.test(u), `fonts.css: ${fam} ${wt} takes ${u} from beside it (not from ${u.match(/^https?:\/\/([^/]+)/) ? u.match(/^https?:\/\/([^/]+)/)[1] : 'elsewhere'})`);
  }
  const want = Object.entries(WANT_FACES).flatMap(([f, ws]) => ws.map(w => `${f} ${w} normal`)).sort(), got = [...faces.keys()].sort();
  ok('fonts', want.join('|') === got.join('|'), `the families, weights and styles are the old link's and no more (got ${got.join(', ')})`);
  ok('fonts', !/@import|font-family:[^;]*\bitalic|font-style:\s*italic/.test(css) && blocks.length > 0, `fonts.css is only @font-face rules (${blocks.length}), no import, no italics`);
  const sources = new Map([...(read('assets/fonts/SOURCES.txt') || '').matchAll(/^(\S+\.woff2)\s+(\d+)\s+([0-9a-f]{64})\s+(\S+)$/gm)].map(m => [m[1], { bytes: +m[2], sha: m[3], from: m[4] }]));
  const named = new Set([...css.matchAll(/url\(([a-z0-9-]+\.woff2)\)/g)].map(m => m[1]));
  const onDisk = new Set(readdirSync(join(SITE, 'assets', 'fonts')).filter(f => f.endsWith('.woff2')));
  ok('fonts', named.size > 0 && [...named].every(f => onDisk.has(f) || readB('assets/fonts/' + f)) && [...onDisk].every(f => named.has(f)), `every font file fonts.css names is in the folder and every one in the folder is named (${named.size} named, ${onDisk.size} on disk)`);
  for (const f of named) {
    const b = readB('assets/fonts/' + f), s = sources.get(f);
    ok('fonts', b && s && b.length === s.bytes && createHash('sha256').update(b).digest('hex') === s.sha && b.subarray(0, 4).toString('latin1') === 'wOF2' && /^https:\/\/fonts\.gstatic\.com\//.test(s.from),
      `${f}: the bytes SOURCES.txt records (${s ? s.bytes : '?'} bytes, sha256 ${s ? s.sha.slice(0, 12) : '?'}, fetched once from Google's font host), a woff2`);
  }
  for (const [fam, lf] of Object.entries(LICENCES)) {
    const t = read('assets/fonts/' + lf) || '';
    ok('fonts', t.startsWith(fam + '\n') && /Copyright/.test(t) && t.includes('SIL OPEN FONT LICENSE Version 1.1') && t.includes('This Font Software is licensed under the SIL Open Font License, Version 1.1.'), `${fam}: its OFL 1.1 licence is beside it (${lf})`);
  }
  // no page, stylesheet or text file of the site names Google's font hosts (the checks and the generator, which quote them,
  // and Darren's own "Claude outputs" are not served pages)
  const walk = (d, out = []) => { for (const e of readdirSync(join(SITE, d), { withFileTypes: true })) { const p = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) { if (!/^(\.git|checks|guidegen|node_modules|Claude outputs)$/.test(e.name)) walk(p, out); } else if (/\.(html|css|txt|xml|js|json|webmanifest)$/.test(e.name)) out.push(p); } return out; };
  const files = new Set([...walk(''), ...[...overlay.keys()].filter(p => overlay.get(p) != null && /\.(html|css|txt|xml|js|json)$/.test(p))]);
  files.delete('assets/fonts/SOURCES.txt');   // the record of where the files came from, not something a browser follows
  let named2 = 0;
  for (const p of files) { const t = read(p) || ''; if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(t)) { named2++; ok('fonts', false, `${p} names fonts.googleapis.com or fonts.gstatic.com`); } }
  ok('fonts', named2 === 0 && files.size > 80, `no page, stylesheet or text file of the site names googleapis or gstatic (${files.size} files read)`);
  // every root page loads the one local stylesheet, in place of the three old lines
  for (const p of ROOT_PAGES) { const t = read(p) || ''; ok('fonts', t.split(FONT_NEW).length === 2 && !t.includes('rel="preconnect"'), `${p} loads assets/fonts/fonts.css once, and preconnects to nothing`); }
}

// ---------------------------------------------------------------- fixed pages (static half)
{
  for (const f of FIXED) {
    const was = atBefore(f), now = read(f);
    const want = was && was.split(FONT_OLD).length === 2 ? forward(f, was.replace(FONT_OLD, () => FONT_NEW), legalEff()) : null;
    let d = -1; if (want && now && want !== now) { d = 0; while (want[d] === now[d]) d++; }
    ok('fixed', want != null && now === want, `${f} is ${BEFORE}'s bytes with only the font lines changed${d >= 0 ? ` (first difference at character ${d}: "${now.slice(d, d + 50)}")` : ''}`);
  }
  const reqBlock = h => { const a = h.indexOf('<form id="reqform"'), b = h.indexOf('</details>', a); const fine = (h.match(/<p class="fine">In the app, requests are free[\s\S]*?<\/p>/) || [''])[0]; return a < 0 || b < 0 ? null : h.slice(a, b + 10) + '\n' + fine; };
  const reqScript = h => { const a = h.indexOf('/* Request form'); return a < 0 ? null : h.slice(a, h.indexOf('</script>', a)); };
  const was = atBefore('index.html'), now = read('index.html');
  ok('fixed', reqBlock(was) && reqBlock(was) === reqBlock(now), `the home page's request form, its fallback and its fine line are ${BEFORE}'s byte for byte`);
  ok('fixed', reqScript(was) && reqScript(was) === reqScript(now), `the home page's request form script is ${BEFORE}'s byte for byte`);
}

// ---------------------------------------------------------------- owner (static)
{
  const b = readB(OWNER);
  if (ok('owner', b != null, `${OWNER} is at the site root`)) ok('owner', LF(b.toString('latin1')) === OWNER_BODY, `${OWNER} is the one line and a line ending (${b.length} bytes: ${JSON.stringify(b.toString('latin1').slice(0, 70))})`);
  const all = []; const walk = d => { for (const e of readdirSync(join(SITE, d), { withFileTypes: true })) { const p = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) { if (!/^(\.git|checks|guidegen|node_modules|Claude outputs)$/.test(e.name)) walk(p); } else if (/\.(html|xml|txt)$/.test(e.name) && e.name !== OWNER) all.push(p); } }; walk('');
  const linking = all.filter(p => (read(p) || '').includes('google1da922187100eb8e'));
  ok('owner', !linking.length, `no page or file of the site links to ${OWNER}${linking.length ? ' (links to it: ' + linking.join(', ') + ')' : ` (${all.length} files read)`}`);
  // robots.txt: the group that applies to every crawler, and to Google's; a Disallow whose pattern matches the path blocks it
  // unless a longer Allow matches too (Google's rule)
  const rb = read('robots.txt') || '';
  const groups = []; let g = null;
  for (const line of rb.split('\n').map(s => s.replace(/#.*/, '').trim()).filter(Boolean)) {
    const [k, ...v] = line.split(':'); const key = k.trim().toLowerCase(), val = v.join(':').trim();
    if (key === 'user-agent') { if (!g || g.rules.length) { g = { agents: [], rules: [] }; groups.push(g); } g.agents.push(val.toLowerCase()); }
    else if ((key === 'allow' || key === 'disallow') && g) g.rules.push([key, val]);
  }
  const path = '/' + OWNER;
  const match = pat => pat !== '' && new RegExp('^' + pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')).test(path);
  for (const agent of ['*', 'googlebot']) {
    const grp = groups.filter(x => x.agents.includes(agent)); const use = grp.length ? grp : groups.filter(x => x.agents.includes('*'));
    const rules = use.flatMap(x => x.rules).filter(([, p]) => match(p)).sort((a, b) => b[1].length - a[1].length || (a[0] === 'allow' ? -1 : 1));
    ok('owner', !rules.length || rules[0][0] === 'allow', `robots.txt does not keep ${agent === '*' ? 'crawlers' : 'Googlebot'} from ${path}${rules.length ? ` (deciding rule: ${rules[0][0]}: ${rules[0][1]})` : ''}`);
  }
  ok('owner', !(read('sitemap.xml') || '').includes(OWNER), `${OWNER} is not in the sitemap`);
}

// ---------------------------------------------------------------- popular (static half): the ranking, worked out here
const appSrc = (() => { const m = (read('guides/index.html') || '').match(/<meta name="fieldstrip-source" content="([^"]*)">/); return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null; })();
let top12 = [];
{
  ok('popular', appSrc && appSrc.app && appSrc.lib, 'the guide index names the app and library commits the guide pages were built from');
  const page = git(APP, ['show', appSrc.app + ':www/index.html']).toString();
  const CAT = JSON.parse(page.match(/const CATALOG=(\[.*?\]);\r?\n/)[1]);
  const IDX = JSON.parse(git(LIB, ['show', appSrc.lib + ':index.json']).toString());
  const LROW = new Map(IDX.rows.map(r => [r.id, r]));
  const pub = c => { const r = LROW.get(c.i); return !!(r && r.guide === true && r.guideId); };
  const tier = c => typeof c.tr === 'number' ? c.tr : 99;
  const rank = (a, b) => (tier(a) - tier(b)) || (a.mk + ' ' + a.md).localeCompare(b.mk + ' ' + b.md);
  // (2026-12-11, Darren's order guide-pages-250-2026-12-11 section 4) not the top of the ranking any more: these twelve, in this
  // order, each the gun page on disk that is that gun (the catalog's maker, and its model with any bracket set aside; where no
  // page is exactly that, the highest-ranked page whose model starts with the name and a space), or for a family pick the
  // highest-ranked gun page in that family; where a pick has no page, the next-ranked gun page of the same kind not yet listed
  const WANT = [['Glock', '19'], ['Glock', '17'], ['Glock', '43X'], ['SIG Sauer', 'P320'], ['SIG Sauer', 'P365'], ['Beretta', '92FS'],
    [null, c => /1911/.test(c.fm || ''), 'Pistols'], [null, c => /(^|-)AR15$/.test(c.fm || ''), 'Rifles'], ['Ruger', '10/22'], ['Remington', '870'], ['Mossberg', '500'], [null, c => c.gp === 'Suppressors', 'Suppressors']];
  const byId = new Map(CAT.map(c => [c.i, c]));
  // (2026-12-12) the gun pages live at LIVE_AT that are still on disk (the set at LIVE_AT, read off git; a page gone from disk
  // drops out, so a pick whose page is gone is still caught below)
  const liveDirs = new Set(git(SITE, ['ls-tree', '-d', '--name-only', LIVE_AT + ':guides']).toString().split(/\r?\n/).filter(Boolean));
  const guns = readdirSync(join(SITE, 'guides'), { withFileTypes: true }).filter(d => d.isDirectory() && liveDirs.has(d.name)).map(d => d.name)
    .map(n => { const t = read(`guides/${n}/index.html`); const m = t && t.match(/<meta name="fieldstrip-source" content="([^"]*)">/); const s = m && JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')); return s && s.kind === 'gun' && byId.get(s.row) ? { slug: n, c: byId.get(s.row) } : null; })
    .filter(Boolean).filter(x => pub(x.c)).sort((a, b) => rank(a.c, b.c));
  const bare = md => String(md).replace(/\s*\([^)]*\)/g, '').trim();
  top12 = [];
  for (const [mk, md, gp] of WANT) {
    const free = guns.filter(x => !top12.some(y => y.slug === x.slug));
    let x = mk ? (free.find(q => q.c.mk === mk && bare(q.c.md) === md) || free.find(q => q.c.mk === mk && bare(q.c.md).startsWith(md + ' '))) : free.find(q => md(q.c));
    const kind = mk ? CAT.find(c => c.mk === mk && bare(c.md) === md || c.mk === mk && bare(c.md).startsWith(md + ' ')) : null;
    if (!x) x = free.find(q => q.c.gp === (gp || (kind && kind.gp)));
    if (x) top12.push({ slug: x.slug, name: x.c.mk + ' ' + x.c.md });
  }
  note(`Popular guides (app ${appSrc.app.slice(0, 8)}, library ${appSrc.lib.slice(0, 8)}, ${guns.length} gun pages): ${top12.map(x => x.name).join(' | ')}`);
  const h = read('index.html');
  const atLive = forward('index.html', LF(git(SITE, ['show', LIVE_AT + ':index.html']).toString('utf8')), null);
  ok('popular', h === atLive, `the home page is ${LIVE_AT}'s byte for byte (line endings set aside) but for the site-legal-fixes edits: its Popular guides and everything else unchanged`);
  const secs = h.match(/<section id="popular">/g) || [];
  if (ok('popular', secs.length === 1 && (h.match(/Popular guides/g) || []).length === 1, `the home page has one Popular guides section (${secs.length})`)) {
    const sec = popSection();
    ok('popular', /^ {2}<section id="popular">\n {4}<h2>Popular guides<\/h2>\n {4}<div class="rule"><\/div>\n {4}<ul class="poplist">\n/.test(sec), 'the section is headed "Popular guides" and holds one list');
    const links = [...sec.matchAll(/<li><a href="([^"]*)">([^<]*)<\/a><\/li>/g)].map(m => ({ href: m[1], text: m[2].replace(/&amp;/g, '&') }));
    const all = [...sec.matchAll(/<a href="([^"]*)">([^<]*)<\/a>/g)].map(m => m[1] + '|' + m[2]);
    ok('popular', links.length === 12 && all.length === 13 && all[12] === 'guides/|All guides', `twelve guide links and then "All guides" to /guides/ (${links.length} + ${all.length - links.length})`);
    ok('popular', links.map(l => l.href).join(' ') === top12.map(x => `guides/${x.slug}/`).join(' '), `the twelve are the order's twelve, in its order (got ${links.map(l => l.href.replace(/^guides\/|\/$/g, '')).join(' ')})`);
    for (const l of links) {
      const s = (l.href.match(/^guides\/([a-z0-9-]+)\/$/) || [])[1];
      ok('popular', s && read(`guides/${s}/index.html`) != null, `Popular guides link ${l.href} is a page that exists`);
      const want = top12.find(x => x.slug === s);
      ok('popular', want && l.text === want.name, `Popular guides link ${l.href} reads the gun's name only ("${l.text}")`);
    }
    const wordsOut = sec.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    ok('popular', wordsOut === ['Popular guides', ...top12.map(x => x.name), 'All guides'].join(' '), 'no words in the section but the heading, the gun names and "All guides"');
    const idx = k => h.indexOf(k);
    ok('popular', idx('<div class="reel">') < idx('<ul class="shots"') && idx('<ul class="shots"') < idx('<div class="proof">') && idx('<div class="proof">') < idx('<section id="popular">') && idx('<section id="popular">') < idx('<section id="product">'),
      'it sits after the video, the screenshots and the rating block, and before "What it does"');
  }
  const nav = (h.match(/<nav>[\s\S]*?<\/nav>/) || [''])[0];
  ok('popular', nav && !/guides/i.test(nav), 'the top menu carries no Guides link');
  ok('popular', /<footer>[\s\S]*<a href="guides\/">GUIDES<\/a>[\s\S]*<\/footer>/.test(h), "the footer's Guides link is still there");
}

// ---------------------------------------------------------------- the pages, served; Chrome
const sitemap = read('sitemap.xml') || '';
const addrs = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1].replace(ORIGIN, ''));
ok('hosts', addrs.length > 80, `the sitemap names the pages (${addrs.length})`);
const touched = [...overlay.keys()].filter(p => /\.html$/.test(p)).map(p => '/' + p.replace(/index\.html$/, ''));
const visits = PLANT ? [...new Set(['/', '/guides/', '/guides/glock-19/', '/guides/ar-15/', '/support.html', '/privacy.html', '/terms.html', ...touched].filter(a => addrs.includes(a))), '/get.html?stay=1'] : [...addrs, '/get.html?stay=1'];
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain' };
const wasLocal = new Map(FIXED.map(f => [f, forward(f, (atBefore(f) || '').replace(FONT_OLD, () => FONT_NEW), legalEff())]));
const server = createServer((req, res) => {
  const [rawPath, q = ''] = req.url.split('?');
  let p = decodeURIComponent(rawPath).replace(/^\/+/, ''); if (p === '' || p.endsWith('/')) p += 'index.html';
  if (/(^|&)was=1(&|$)/.test(q) && wasLocal.has(p)) { res.writeHead(200, { 'Content-Type': T['.html'] }); return res.end(wasLocal.get(p)); }
  if (p.includes('..')) { res.writeHead(404); return res.end(); }
  const b = readB(p); if (b == null) { res.writeHead(404); return res.end(); }
  const type = T[extname(p)] || 'application/octet-stream';
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) { const s = +range[1] || 0, e = range[2] ? Math.min(+range[2], b.length - 1) : b.length - 1; res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e}/${b.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 }); return res.end(b.subarray(s, e + 1)); }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': b.length, 'Accept-Ranges': 'bytes' }); res.end(b);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => existsSync(p));
if (!CHROME) { ok('render', false, 'no Chrome found'); console.log(`${fail} FAILED, ${pass} passed`); process.exit(1); }
const profile = mkdtempSync(join(tmpdir(), 'fs-linksfonts-'));
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const clear = () => { for (let i = 0; i < 25; i++) { try { rmSync(profile, { recursive: true, force: true }); return; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); } } };
process.on('exit', () => { try { chrome.kill(); } catch {} clear(); });
const port = await new Promise((res, rej) => { let b = ''; chrome.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) res(+m[1]); }); setTimeout(() => rej(new Error('Chrome did not start')), 20000); });
const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
let mid = 0; const pend = new Map(), handlers = new Set();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { res } = pend.get(m.id); pend.delete(m.id); res(m); } else handlers.forEach(h => h(m)); };
const send = (method, params = {}, sessionId) => new Promise(res => { pend.set(++mid, { res }); ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) })); });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// one visit: a fresh browser context, every request recorded, anything not the site refused; scrolled through; measured
async function visit(path, w, h, { shot = false } = {}) {
  const { result: { browserContextId } } = await send('Target.createBrowserContext', { disposeOnDetach: true });
  const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => send(m, p, sessionId);
  const asked = []; let loaded = false;
  const hnd = m => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Fetch.requestPaused') {
      const u = m.params.request.url; let host = ''; try { host = new URL(u).hostname; } catch {}
      asked.push({ u, host });
      if (/^(data|blob):/.test(u) || host === '127.0.0.1') S('Fetch.continueRequest', { requestId: m.params.requestId });
      else S('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'BlockedByClient' });
    }
    if (m.method === 'Page.loadEventFired') loaded = true;
  };
  handlers.add(hnd);
  try {
    await S('Page.enable'); await S('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    await S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    // the home video does not start by itself here (as on a phone that refuses autoplay), so a moving frame is never compared
    await S('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeName === 'VIDEO') n.autoplay = false; }).observe(document, { childList: true, subtree: true });` });
    await S('Page.navigate', { url: BASE + path });
    for (let i = 0; i < 400 && !loaded; i++) await sleep(25);
    const r = await S('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
      const H = () => document.documentElement.scrollHeight;
      for (let y = 0; y < H(); y += innerHeight * 0.75) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); }
      scrollTo(0, 0);
      await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 4000); })));
      await document.fonts.ready; await new Promise(r => setTimeout(r, 250));
      const sideways = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth;
      // the drawn things: elements with no element child that has a box, visible, with a box on the page, not inside
      // a closed details, a select, the video's own controls or the hidden structured data
      const drawn = [...document.body.querySelectorAll('*')].filter(e => {
        if (/^(SCRIPT|STYLE|TEMPLATE|OPTION|BR|SOURCE|TRACK|NOSCRIPT)$/.test(e.tagName)) return false;
        if ([...e.children].some(c => { const b = c.getBoundingClientRect(); return b.width > 0 && b.height > 0 && !/^(BR|SCRIPT|STYLE)$/.test(c.tagName); })) return false;
        const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return false;
        const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return false;
        if (e.closest('details:not([open]) > :not(summary)')) return false;
        return !!(e.textContent.trim() || /^(IMG|VIDEO|INPUT|TEXTAREA|SELECT|BUTTON|SVG|CANVAS|PICTURE)$/i.test(e.tagName));
      }).map(e => { const b = e.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(e); const rs = [...range.getClientRects()].filter(x => x.width > 0 && x.height > 0);
        // text is measured by its own glyph boxes (a block's box is wider than its words), anything else by its box
        const boxes = e.textContent.trim() && !/^(IMG|VIDEO|INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.tagName) && rs.length ? rs : [b];
        return { tag: e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''), text: (e.textContent || e.getAttribute('alt') || '').trim().slice(0, 30), boxes: boxes.map(x => [x.left, x.top + scrollY, x.right, x.bottom + scrollY]) }; });
      const hits = [];
      for (let i = 0; i < drawn.length && hits.length < 5; i++) for (let j = i + 1; j < drawn.length && hits.length < 5; j++)
        for (const a of drawn[i].boxes) for (const b of drawn[j].boxes) {
          const x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), y = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
          if (x > 2 && y > 2) { hits.push(drawn[i].tag + ' "' + drawn[i].text + '" / ' + drawn[j].tag + ' "' + drawn[j].text + '" (' + Math.round(x) + 'x' + Math.round(y) + 'px)'); break; }
        }
      const pop = document.getElementById('popular');
      return { sideways, drawn: drawn.length, hits, height: H(), popTop: pop ? pop.getBoundingClientRect().top + scrollY : null, screen: innerHeight };
    })()` });
    let png = null;
    if (shot) { const d = r.result.result.value; const s = await S('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: d.height, scale: 1 } }); png = s.result ? s.result.data : null; }
    return { ...(r.result && r.result.result ? r.result.result.value : {}), asked, png };
  } finally {
    handlers.delete(hnd);
    await send('Target.closeTarget', { targetId }); await send('Target.disposeBrowserContext', { browserContextId });
  }
}

try {
  let loads = 0, requests = 0, drawnTotal = 0;
  for (const path of visits) for (const [w, h] of [[390, 844], [1440, 900]]) {
    const r = await visit(path, w, h);
    loads++; requests += r.asked.length; drawnTotal += r.drawn || 0;
    const out = r.asked.filter(a => !/^(data|blob):/.test(a.u) && a.host !== '127.0.0.1');
    ok('hosts', r.asked.length > 0 && !out.length, `${path} at ${w}x${h}: a fresh browser asked only the site (${r.asked.length} requests${out.length ? '; ASKED ' + [...new Set(out.map(a => a.host))].join(', ') + ': ' + out[0].u.slice(0, 90) : ''})`);
    ok('render', r.sideways <= 0, `${path} at ${w}x${h}: nothing scrolls sideways${r.sideways > 0 ? ` (${r.sideways}px wider than the screen)` : ''}`);
    ok('render', r.drawn > 0 && !r.hits.length, `${path} at ${w}x${h}: nothing overlaps (${r.drawn} drawn things${r.hits.length ? '; overlap: ' + r.hits.join('; ') : ''})`);
    if (path === '/') ok('popular', r.popTop != null && r.popTop >= r.screen, `${w}x${h}: Popular guides starts below the first screen (at ${Math.round(r.popTop)}px, screen ${r.screen}px)`);
  }
  note(`${loads} page loads in fresh browsers, ${requests} requests, ${drawnTotal} drawn things measured`);
  // the fixed pages draw the same pixels as df9b7f7's (with its fonts on the site), at both sizes
  for (const f of FIXED) for (const [w, h] of [[390, 844], [1440, 900]]) {
    const q = f === 'get.html' ? '?stay=1' : '';
    const now = await visit('/' + f + q, w, h, { shot: true }), was = await visit('/' + f + (q ? q + '&' : '?') + 'was=1', w, h, { shot: true });
    if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); writeFileSync(join(SHOTS, `fixed-${f.replace('.html', '')}-${w}x${h}-now.png`), Buffer.from(now.png || '', 'base64')); writeFileSync(join(SHOTS, `fixed-${f.replace('.html', '')}-${w}x${h}-was.png`), Buffer.from(was.png || '', 'base64')); }
    ok('fixed', now.png && was.png && now.png === was.png, `${f} at ${w}x${h} draws the same pixels as ${BEFORE}'s (${now.height} px tall${now.png === was.png ? '' : `; ${BEFORE}'s is ${was.height} px, the pictures differ`})`);
  }
} finally {
  try { ws.close(); } catch {} chrome.kill(); server.close(); await sleep(500); clear();
}
console.log(fail ? `${fail} site-links-fonts check(s) FAILED, ${pass} passed` : `All ${pass} site-links-fonts checks passed`);
process.exit(fail ? 1 : 0);
