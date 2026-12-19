// guide-pages.mjs — the check over every /guides/ page (Darren's order guide-pages-2026-12-10, section 6).
//
//   node checks/guide-pages.mjs [--app ../fieldstrip-app] [--lib ../fieldstrip-library] [--shots <folder>]
//   FS_PLANT=<name> node checks/guide-pages.mjs      serves a deliberately broken copy (names in PLANTS below)
//   node checks/guide-pages.mjs --prove              runs every plant and asserts each goes red on its OWN leg
//
// It measures the pages as served (this folder over a local server, in headless Chrome) against the sources, and does not
// reuse the generator's code: the expected words come straight from the shelf JSON (at the library commit each page names),
// the gate from guidegen/guide-capture.json (what the built app page showed), the citation display from the app's own
// citeShow/fsWhoShow/fsProhibits cut out of the app page at the commit each page names, and the order's fixed lines are
// typed here a second time, from the order, on purpose.
// Legs (each line names its leg; a red line is "FAIL <leg>: …"):
//   set       the pages on disk are exactly the derived set (2026-12-12, guide-pages-all; since 2026-12-15 the gun pages live at 1168f2f,
//             then every row with a published guide by the house ranking, no caps, skipping an exact twin, a row refused twice
//             and a guide the pages cannot draw, up to the stage the index's stamp names; the six families + any catalog
//             family code with 4+ gun pages whose code is the catalog's or the guide's own word; issued names on their rows);
//             no extra page, none missing; each names a shelf row that HAS a published guide; and no page that is live
//             (on origin/main) or was live at 6b07512 or 1168f2f is gone or moved
//   lookalike no two gun pages show word for word the same three step bodies (two pages live before the order are left be)
//   (caps     retired 2026-12-12 with the rule: guide-pages-all takes the caps per family, maker and kind off)
//   picture   every page shows its row's picture, the file is there, and it is the one guide-shots.mjs recorded for that guide;
//             (2026-12-15) a row shown live at 1168f2f keeps its record from there, any other was taken of the pages' app and library
//             and carries the proof that the screen walked the row's own published guide (no Best Practices or pattern stand-in)
//   source    each page's hidden source names shelf/guide/row/commits, the shelf version at that commit, and the guide id the
//             shelf routes the row to
//   words     heading, twin/family line, straight answer (step count), free line, gate (= capture), intro, the three steps
//             field by field and in order (title, phase, action, prose, caution, aside, quote + its citation as the app shows
//             it, warning), the rest-of-guide titles, quick answers, "See the app", the notice; no fourth step body
//   twin      a soldier page carries the twin lines naming exactly the rows the catalog pairs with that name
//   counts    every number a page states that is not inside the guide's own text equals what the catalog/shelf gives
//   stores    every store link is one of the two exact addresses; the pairs (top and after the steps), Apple first
//   links     every link between pages resolves; sitemap lists every page and only pages that exist; titles unique;
//             robots.txt allows all and names the sitemap; llms.txt is the two lines + every page
//   machines  title shape, description = the straight answer + the free line, one canonical, structured data holds only
//             what is on the page (breadcrumb, the three steps, the quick answers) and no rating or review
//   hosts     no outside host for any resource, no script but the inline structured data, no frame or embed; in Chrome
//             (scripts on) every request goes to the site itself and no cookie is set
//   video     the promo: the same file and poster as the home page, controls, no autoplay, preload none; in Chrome nothing
//             asks for the video before a tap, and a tap plays it
//   noscript  with scripts off the heading, gate, three steps and quick answers are all on the page
//   related   (2026-12-11, site-links-fonts) each page's "Related guides" list is exactly the order's rule worked out here
//             again from the catalog: gun page = its family page, the same maker's gun pages, then the same family's or
//             kind's, by rank, 4 to 8 (issued-name pages fill a gun page that has fewer than 4 gun pages to list); family
//             page = the other family pages; issued-name page = the gun page of its row, its family page, the issued-name
//             pages that share a row with it, then those in its family. Never itself, every link a page that exists, each
//             link's text that page's name and nothing else. The sitemap dates every address, and a guide page's date is the
//             "built" day in its hidden stamp (links leg)
//   render    at 390x844 and 1440x900: no sideways scroll, the top blocks do not overlap, every picture loads; the heading
//             and the picture start on the first screen and the first store buttons are reachable (top within 1.5 screens
//             at the phone size, on the first screen at the desktop size); weight before a tap under 300 KB; (2026-12-12) the
//             index file itself under 300 KB, grouped by kind then maker, with a jump link to each of its headings
// In a plant run (FS_PLANT, --prove) the page-by-page Chrome legs visit only the pages the plant touches and the six named in
// onlyRender, so a plant costs about a minute at a thousand pages; every leg that reads the whole set (set, lookalike,
// picture, related, links, sitemap) still reads all of it. A run with no plant visits every page.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, statSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const APP = resolve(SITE, arg('--app', '../fieldstrip-app')), LIB = resolve(SITE, arg('--lib', '../fieldstrip-library'));
const SHOTS = arg('--shots', null);
const ORIGIN = 'https://fieldstripapp.com';
const APPLE = 'https://apps.apple.com/app/id6823353340';
const GOOGLE = 'https://play.google.com/store/apps/details?id=com.fieldstripllc.fieldstrip';
// the order's fixed lines, typed again here from ORDER.md (section 2 items 2, 4, 9, 10, 11; section 1 D)
const O = {
  free: 'The full guide is free in the Fieldstrip app. It works offline, with no account.',
  quick: ['Is my gun covered? 1,300+ firearms and suppressors. If yours is missing, request it in the app, free.',
    'Does it work offline? Yes. It goes online only when you ask it to.',
    'Do I need an account? No. No sign-up, no email address, no trial clock.',
    'Is it free? Every fieldstrip guide is free. Pro is a one-time purchase, not a subscription.'],
  notice: "Fieldstrip is a maintenance aid. It is not a substitute for your firearm's owner's manual or for professional gunsmithing. Always verify your firearm is unloaded before beginning any procedure. Intended for lawful owners aged 18 and over.",
  index: 'These pages are previews. All 1,300+ guides are free in the app.',
  seeApp: 'See the app', rest: 'What the rest of the guide covers', quickHead: 'Quick answers',
  soldierA: (nm, tw) => `Fieldstrip files the ${nm} under its civilian twin, ${tw}.`,
  soldierSame: tw => `This is the guide for the civilian ${tw}, written from the maker's own owner's manual. It is not a military manual or an official military procedure.`,
  soldierB: "This is the civilian guide, written from the maker's own owner's manual. It is not a military manual or an official military procedure.",
};
const PROVE = process.argv.includes('--prove');
const PLANT = process.env.FS_PLANT || '';

// ---------------------------------------------------------------- the sources, read only
const git = (dir, a) => execFileSync('git', ['-C', dir, ...a], { maxBuffer: 1 << 30 }).toString();
const memo = new Map(); const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const appPage = c => once('app:' + c, () => git(APP, ['show', c + ':www/index.html']));
const catalogAt = c => once('cat:' + c, () => JSON.parse(appPage(c).match(/const CATALOG=(\[.*?\]);\r?\n/)[1]));
const indexAt = c => once('idx:' + c, () => JSON.parse(git(LIB, ['show', c + ':index.json'])));
const guideAt = (c, id) => once('g:' + c + id, () => JSON.parse(git(LIB, ['show', c + ':guides/' + id + '.json'])));
function helpersAt(c) {
  return once('h:' + c, () => {
    const page = appPage(c);
    const line = s => { const a = page.indexOf(s); return page.slice(a, page.indexOf('\n', a)).replace(/\r$/, ''); };
    const fn = s => { const a = page.indexOf(s); let d = 0, i = page.indexOf('{', a); for (; i < page.length; i++) { if (page[i] === '{') d++; if (page[i] === '}' && --d === 0) break; } return page.slice(a, i + 1); };
    return new Function([line('const FS_CITE_NOTE='), fn('function citeShow(cite)'), fn('function fsCiteNb(t)'), line('const fsWhoShow='), fn('function fsProhibits(t)')].join('\n') + '\nreturn {citeShow,fsWhoShow,fsProhibits};')();
  });
}
const tier = c => typeof c.tr === 'number' ? c.tr : 99;
const rank = (a, b) => (tier(a) - tier(b)) || (a.mk + ' ' + a.md).localeCompare(b.mk + ' ' + b.md);
const sq = s => String(s).toLowerCase().replace(/[\s-]+/g, '');
const ws1 = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const nb = s => ws1(s).replace(/ /g, ' ');

// ---------------------------------------------------------------- a served copy, with the plants
const overlay = new Map();   // path -> string|null (null = removed)
// line endings as committed (LF): a checkout with core.autocrlf holds the text files as CRLF, and the generator writes LF
// (2026-12-11: llms.txt read raw from a fresh checkout went red on "\n" though the committed and live file is right)
const read = p => overlay.has(p) ? overlay.get(p) : (existsSync(join(SITE, p)) ? readFileSync(join(SITE, p), 'utf8').replace(/\r\n/g, '\n') : null);
const listGuides = () => {
  const s = new Set(existsSync(join(SITE, 'guides')) ? readdirSync(join(SITE, 'guides'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name) : []);
  for (const [p, v] of overlay) { const m = p.match(/^guides\/([^/]+)\/index\.html$/); if (m) v === null ? s.delete(m[1]) : s.add(m[1]); }
  return [...s].sort();
};
const edit = (p, from, to) => { const t = read(p); if (t == null || !t.includes(from)) throw new Error(`plant could not find its text in ${p}: ${from.slice(0, 60)}`); overlay.set(p, t.replace(from, () => to)); };
const srcOf = html => { const m = html.match(/<meta name="fieldstrip-source" content="([^"]*)">/); return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : null; };
// the shelf rows at the library commit the index names (for a plant that needs a row's guide id before the legs run)
const LROW_PLANT = () => new Map(indexAt(srcOf(read('guides/index.html')).lib).rows.map(r => [r.id, r]));
const PLANTS = {
  // (2026-12-11) a cleaning group with no name drawn as "undefined" (the defect this order's first run of the check found)
  undef: { red: ['words'], line: /^FAIL words: guides\/savage-rxr22\/index\.html: no "undefined"/m, go: () => { const t = read('guides/savage-rxr22/index.html'); const m = t.match(/<p class="k restk">Cleaning<\/p>\n {4}<ul class="rest">\n {6}<li>[^<]*<\/li>/); edit('guides/savage-rxr22/index.html', m[0], m[0].replace(/<li>[^<]*<\/li>$/, '<li>undefined</li>')); } },
  word: { red: ['words'], go: () => { const t = read('guides/glock-19/index.html'); const m = t.match(/<li data-step="1">[\s\S]*?<p class="act">([^<]*?)\b(the)\b/); edit('guides/glock-19/index.html', m[0], m[0].replace(/\bthe$/, 'a')); } },
  fourth: { red: ['words'], go: () => edit('guides/glock-19/index.html', '    </ol>\n  </section>', '      <li data-step="3"><span class="k">Step 4 · Clear</span>\n        <h3>Lock the slide open</h3>\n        <div class="body"><p class="act">Lock the slide open.</p></div>\n      </li>\n    </ol>\n  </section>') },
  noguide: { red: ['set'], go: () => { const t = read('guides/glock-19/index.html'); overlay.set('guides/cva-paramount/index.html', t.replace(/&quot;row&quot;:&quot;g19&quot;/, '&quot;row&quot;:&quot;mlcvaparamount&quot;')); } },
  notwin: { red: ['twin'], go: () => { const t = read('guides/m17/index.html'); overlay.set('guides/m17/index.html', t.replace(/\s*<p class="twin">[^<]*<\/p>/, '')); } },
  wrongtwin: { red: ['twin'], go: () => edit('guides/m9/index.html', 'under its civilian twin, the Beretta 92FS.', 'under its civilian twin, the Beretta 92X.') },
  notice: { red: ['words'], go: () => edit('guides/glock-19/index.html', 'or for professional gunsmithing', 'or for a professional gunsmith') },
  quick: { red: ['words'], go: () => edit('guides/glock-19/index.html', '<b>Do I need an account?</b> No. No sign-up, no email address, no trial clock.</p>', '<b>Do I need an account?</b> No. No sign-up, no email address, no trial.</p>') },   // the visible line (the structured data in the head carries it first)
  autoplay: { red: ['video'], go: () => edit('guides/glock-19/index.html', '<video controls', '<video autoplay controls') },
  preload: { red: ['video'], go: () => edit('guides/glock-19/index.html', 'preload="none"', 'preload="auto"') },
  host: { red: ['hosts'], go: () => edit('guides/glock-19/index.html', '</style>', '</style>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">') },
  tracker: { red: ['hosts'], go: () => edit('guides/glock-19/index.html', '</head>', '<script async src="https://www.googletagmanager.com/gtag/js?id=G-X"></script>\n</head>') },
  cookie: { red: ['hosts'], go: () => edit('guides/glock-19/index.html', '</body>', '<script>document.cookie="fs=1; path=/";</script>\n</body>') },
  store: { red: ['stores'], go: () => edit('guides/glock-19/index.html', APPLE, 'https://apps.apple.com/app/id6823353341') },
  broken: { red: ['links'], go: () => edit('guides/glock-19/index.html', '<a href="/guides/glock/">', '<a href="/guides/glock-91/">') },
  sitemap: { red: ['links'], go: () => { const t = read('sitemap.xml'); const m = t.match(new RegExp(`  <url><loc>${ORIGIN}/guides/glock-19/</loc>.*</url>\n`)); edit('sitemap.xml', m[0], ''); } },
  lastmod: { red: ['links'], go: () => { const t = read('sitemap.xml'); const m = t.match(new RegExp(`<loc>${ORIGIN}/guides/glock-19/</loc><lastmod>[0-9-]+</lastmod>`)); edit('sitemap.xml', m[0], m[0].replace(/<lastmod>[0-9-]+/, '<lastmod>2026-01-01')); } },
  relfew: { red: ['related'], go: () => { const t = read('guides/banish-banish-30/index.html'); const m = t.match(/(<section class="more related">[\s\S]*?)\n {6}<li>[^\n]*<\/li>(\n {4}<\/ul>)/); edit('guides/banish-banish-30/index.html', m[0], m[1] + m[2]); } },
  relself: { red: ['related'], go: () => { const t = read('guides/glock-19/index.html'); const m = t.match(/<section class="more related">[\s\S]*?<\/section>/)[0]; edit('guides/glock-19/index.html', m, m.replace('<a href="/guides/glock-48/">Glock 48</a>', '<a href="/guides/glock-19/">Glock 19 (Gen 3-6)</a>')); } },
  relmissing: { red: ['related'], go: () => { const t = read('guides/glock-19/index.html'); const m = t.match(/<section class="more related">[\s\S]*?<\/section>/)[0]; edit('guides/glock-19/index.html', m, m.replace('<a href="/guides/glock-48/">Glock 48</a>', '<a href="/guides/glock-49/">Glock 49</a>')); } },
  title: { red: ['links'], go: () => { const t = read('guides/glock-17/index.html'); overlay.set('guides/glock-17/index.html', t.replace(/<title>[^<]*<\/title>/, '<title>Glock 19 (Gen 3-6) field strip and cleaning guide | Fieldstrip</title>')); } },
  count: { red: ['counts'], go: () => { const t = read('guides/ar-15/index.html'); overlay.set('guides/ar-15/index.html', t.replace(/Fieldstrip has (\d+) guides in this family/, (m, n) => `Fieldstrip has ${+n + 1} guides in this family`)); } },
  listnum: { red: ['counts'], go: () => { const t = read('guides/ar-15/index.html'); overlay.set('guides/ar-15/index.html', t.replace(/(<ol class="rest" start="4">[\s\S]*?)(\n    <\/ol>)/, (m, a, b) => a + '\n      <li>Chamber first, with a chamber brush — and leave it DRY</li>' + b)); } },
  civtwin: { red: ['twin'], go: () => edit('guides/m17/index.html', 'This is the guide for the civilian SIG Sauer M17, written', 'Fieldstrip files the M17 under its civilian twin, the SIG Sauer M17. This is the civilian guide, written') },
  gate: { red: ['words'], go: () => { const t = read('guides/glock-19/index.html'); overlay.set('guides/glock-19/index.html', t.replace(/(<span class="t">[^<]*?)Do it again\./, '$1Do it twice.')); } },
  // (2026-12-11, guide-pages-250) a look-alike slipped in: a Glock 20 page, whose three step bodies are word for word the live
  // Glock 17 page's (the set's rules skip it for exactly that)
  lookalike: { red: ['lookalike'], line: /^FAIL lookalike: guides\/glock-20\/index\.html: .*\(they are guides\/glock-17\/index\.html's\)/m,
    go: () => overlay.set('guides/glock-20/index.html', read('guides/glock-17/index.html').replace(/&quot;guide&quot;:&quot;glock17&quot;,&quot;row&quot;:&quot;glock17&quot;/, '&quot;guide&quot;:&quot;glock20&quot;,&quot;row&quot;:&quot;glock20&quot;')) },
  // (2026-12-12) the family-cap plant (overcap) and the maker cap are retired with their rule: guide-pages-all takes the caps off.
  // A refused row getting a page. (2026-12-15, Darren's order fixed-gun-pages-2026-12-15 section 4: "The plant 'a refused row getting
  // a page' now uses Gewehr 88") It was the Taurus GX2, then the Gewehr 88. (2026-12-19, Darren's order site-legal-fixes-2026-12-19
  // section 6: the Gewehr 88 gets its page and comes off the refused list; "move the 'refused row' plant to a made-up row id") The
  // row is now a made-up id no shelf carries, recorded as refused twice in the capture file the check reads; its page is made from
  // the Glock 19's with that row and its picture address, the Glock 19's picture file standing in
  // (2026-12-19, site-legal-fixes section 1b) a maker warning whose guide data holds its source, drawn without its source line
  warncite: { red: ['words'], line: /^FAIL words: guides\/armalite-ar-10\/index\.html: step \d+ body is the guide's own, field by field/m,
    go: () => { const p = 'guides/armalite-ar-10/index.html', t = read(p), m = t.match(/(<p class="warn">\u201c[^<]*\u201d)<cite>[^<]*<\/cite>(<\/p>)/); overlay.set(p, t.replace(m[0], () => m[1] + m[2])); } },
  refusedpage: { red: ['set', 'picture'], line: /^FAIL picture: guides\/planted-refused-row\/index\.html: its row is not recorded as refused/m,
    go: () => { const c = JSON.parse(read('guidegen/guide-capture.json')); c.refused = { ...(c.refused || {}), plantedrefusedrow: { times: 2, why: 'a made-up row for the refusedpage plant', at: '2026-12-19' } };
      overlay.set('guidegen/guide-capture.json', JSON.stringify(c, null, 1) + '\n');
      overlay.set('assets/guides/plantedrefusedrow.webp', readFileSync(join(SITE, 'assets/guides/g19.webp')));
      overlay.set('guides/planted-refused-row/index.html', read('guides/glock-19/index.html').replace(/(&quot;guide&quot;:&quot;[^&]*&quot;,&quot;row&quot;:&quot;)g19&quot;/, '$1plantedrefusedrow&quot;').replace('<img src="/assets/guides/g19.webp"', '<img src="/assets/guides/plantedrefusedrow.webp"')); } },
  // (2026-12-15, fixed-gun-pages section 3) a new page whose picture carries no proof that the screen showed the row's own published
  // guide (the proof taken off the Taurus GX2's capture record, as a picture of a stand-in would have none)
  standin: { red: ['picture'], line: /^FAIL picture: guides\/taurus-gx2\/index\.html: its picture carries the proof that the screen walked the row's own published guide/m,
    go: () => { const c = JSON.parse(read('guidegen/guide-capture.json')); delete c.rows.taurusgx2.proof; overlay.set('guidegen/guide-capture.json', JSON.stringify(c, null, 1) + '\n'); } },
  // (2026-12-15) a new page's picture taken of another app build (the Rost Martin RM1C's record naming 1.0.3's app, 7fb0f056, whose
  // store tree opened the stand-in)
  oldapp: { red: ['picture'], line: /^FAIL picture: guides\/rost-martin-rm1c\/index\.html: its picture is new since 1168f2f and was taken of app 7677669f/m,
    go: () => { const c = JSON.parse(read('guidegen/guide-capture.json')); c.rows.rostmartinrm1c.appCommit = '7fb0f0561b509f44b10f81ff9cc52b6938f73846'; overlay.set('guidegen/guide-capture.json', JSON.stringify(c, null, 1) + '\n'); } },
  // (2026-12-15) a live page's picture record changed (the Glock 19's picture hash): a live row keeps what it had at 1168f2f
  liverec: { red: ['picture'], line: /^FAIL picture: guides\/glock-19\/index\.html: its row's picture record is the one it had at 1168f2f/m,
    go: () => { const c = JSON.parse(read('guidegen/guide-capture.json')); c.rows.g19.rawSha256 = '0'.repeat(64); overlay.set('guidegen/guide-capture.json', JSON.stringify(c, null, 1) + '\n'); } },
  // the index over its weight: 310 KB more of it
  idxheavy: { red: ['render'], line: /^FAIL render: guides\/index\.html: the file is \d+\.\d KB/m,
    go: () => edit('guides/index.html', '</main>', '<!-- ' + 'x'.repeat(310 * 1024) + ' -->\n</main>') },
  // a gun page with no picture: the file its page shows is gone
  nopicture: { red: ['picture'], line: /^FAIL picture: guides\/beretta-694-sporting\/index\.html: its picture assets\/guides\/[a-z0-9]+\.webp is there/m,
    go: () => { const s = srcOf(read('guides/beretta-694-sporting/index.html')); overlay.set(`assets/guides/${s.row}.webp`, null); } },
};

if (PROVE) {
  // every plant: exit 1, and its own leg red (the legs it names); a plant whose own leg stays green is NOT PROVEN
  let bad = 0;
  for (const [name, P] of Object.entries(PLANTS)) {
    const r = spawnSyncNode([fileURLToPath(import.meta.url), ...process.argv.slice(2).filter(a => a !== '--prove')], { FS_PLANT: name });
    const reds = [...new Set([...r.out.matchAll(/^FAIL (\w+):/gm)].map(m => m[1]))];
    // a plant that names its line must also print that line (its own reason, not only its own leg)
    const own = P.red.every(l => reds.includes(l)) && (!P.line || P.line.test(r.out));
    const ok = r.code === 1 && own;
    if (!ok) bad++;
    console.log(`${ok ? 'RED FOR ITS OWN REASON' : 'NOT PROVEN'}  plant ${name}: exit ${r.code}, red legs [${reds.join(', ')}], expected [${P.red.join(', ')}]${P.line ? ', its line ' + (P.line.test(r.out) ? 'printed' : 'NOT printed') : ''}`);
    writeFileSync(join(tmpdir(), `guide-pages-plant-${name}.txt`), r.out);
  }
  console.log(bad ? `PROVE FAILED: ${bad} plant(s) not proven` : `ALL ${Object.keys(PLANTS).length} PLANTS RED FOR THEIR OWN REASON`);
  process.exit(bad ? 1 : 0);
}
function spawnSyncNode(args, env) {
  try { return { code: 0, out: execFileSync(process.execPath, args, { env: { ...process.env, ...env }, maxBuffer: 1 << 28 }).toString() }; }
  catch (e) { return { code: e.status, out: String(e.stdout || '') + String(e.stderr || '') }; }
}
if (PLANT) { if (!PLANTS[PLANT]) { console.log('unknown plant ' + PLANT + '; plants: ' + Object.keys(PLANTS).join(', ')); process.exit(2); } PLANTS[PLANT].go(); console.log('PLANTED: ' + PLANT); }

// ---------------------------------------------------------------- results
let pass = 0, fail = 0;
const ok = (leg, cond, what) => { if (cond) pass++; else { fail++; console.log(`FAIL ${leg}: ${what}`); } return !!cond; };
const note = s => console.log('  ' + s);

// ---------------------------------------------------------------- the page set the sources give
const capture = JSON.parse(read('guidegen/guide-capture.json'));
const slugs = listGuides();
const pages = slugs.map(s => ({ slug: s, path: `guides/${s}/index.html`, html: read(`guides/${s}/index.html`) })).filter(p => p.html != null);
const index = read('guides/index.html');
ok('set', index != null, 'guides/index.html exists');
const idxSrc = srcOf(index || '');
ok('source', idxSrc && idxSrc.app && idxSrc.lib, 'the index names the app and library commits it was built from');
const APPC = idxSrc.app, LIBC = idxSrc.lib;
const CAT = catalogAt(APPC), IDX = indexAt(LIBC), LROW = new Map(IDX.rows.map(r => [r.id, r]));
const pub = c => { const r = LROW.get(c.i); return !!(r && r.guide === true && r.guideId); };
note(`sources: app ${APPC.slice(0, 8)}, library ${LIBC.slice(0, 8)} (shelf v${IDX.version}), capture of app ${String(capture.appCommit).slice(0, 8)}`);
ok('source', capture.appCommit === APPC && capture.libCommit === LIBC, 'the latest capture run was of the same app and shelf the pages were built from');
// (2026-12-15, fixed-gun-pages section 3) each picture names the app, store tree and library it was taken of, on its own row. A
// row some page live at LIVE_AT showed keeps the record it had there, byte for byte (the three per-row fields aside, which must
// then be LIVE_AT's run-wide record); every other shown row was taken of the app the pages are built from (7677669f for this
// order), of the same library, and carries guide-shots' proof that the screen walked the row's own published guide (the
// live record and the rows it showed are read just after LIVE_AT below; the legs use them under "picture").
// expected set, derived here independently from the order's words (guide-pages-all-2026-12-12 section 2), not with the
// generator's code: the gun pages live at LIVE_AT (1168f2f since 2026-12-15) stay; then every row with a published guide by the house ranking, no cap
// per family, maker or kind, skipping a row whose three shown step bodies are word for word a chosen page's (an exact twin), a
// row whose picture was refused twice, and a row whose guide the pages cannot draw (a phase other than Clear, Strip, Clean,
// Inspect, Reassemble; a non-field-strip step among the first three; markup in its text); in stages (section 1): the first
// N new rows so taken, N from the index's own stamp, or every row when the stamp says "all"
// a gun page's address: maker + model, a bracket dropped; (2026-12-12) where two published rows share that short address, a new
// row keeps its bracket words (a live page keeps its address)
const FAM = { 'ar-15': ['AR-15', 'an AR-15', c => /(^|-)AR15$/.test(c.fm || '')], glock: ['Glock', 'a Glock', c => c.mk === 'Glock'], '1911': ['1911', 'a 1911', c => /1911/.test(c.fm || '')],
  'pump-shotgun': ['Pump shotgun', 'a pump shotgun', c => c.gp === 'Shotguns' && /^PUMP/.test(c.fm || '')], revolver: ['Revolver', 'a revolver', c => c.gp === 'Revolvers'], suppressor: ['Suppressor', 'a suppressor', c => c.gp === 'Suppressors'] };
const SIX = Object.keys(FAM);
const slug = s => String(s).toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const NAMES = ['M4', 'M4A1', 'M4 Carbine', 'M16', 'M16A2', 'M16A4', 'M7', 'XM7', 'M9', 'M1014', 'M110', 'Mk 16', 'Mk 17', 'M17', 'M18', 'M14', 'M590A1', 'M107', 'M45', 'M27', 'M27 IAR', 'M24', 'M40', 'Mk 25', 'MK25', 'M249', 'M240', 'M250', 'M11'];
const pairs = nm => { const n = sq(nm); const a = CAT.filter(c => String(c.al || '').split(' / ').some(x => sq(x) === n)); return a.length ? a : CAT.filter(c => sq(c.md) === n); };
// (2026-12-15, Darren's order fixed-gun-pages-2026-12-15) the gun pages kept first are those live at 1168f2f (the 1,042 the
// guide-pages-all order put live); a row that comes back is judged against all of them. 6b07512 is still checked below: no page
// live there is gone.
const LIVE_AT = '1168f2f', LIVE_250 = '6b07512';
const capAtLive = JSON.parse(git(SITE, ['show', LIVE_AT + ':guidegen/guide-capture.json']));
const liveShown = new Set(git(SITE, ['grep', '-h', '-o', 'name="fieldstrip-source" content="[^"]*"', LIVE_AT, '--', 'guides/*/index.html']).split(/\r?\n/).filter(Boolean)
  .map(l => srcOf('<meta ' + l + '>')).filter(s => s && s.row).map(s => s.row));
note(`rows shown by the pages live at ${LIVE_AT}: ${liveShown.size}`);
const KIND_N = { Pistols: 0, Rifles: 0, Shotguns: 0, Revolvers: 0, Suppressors: 0, Muzzleloaders: 0 };   // the kinds, in the index's order
const STAGE = (idxSrc && idxSrc.stage) || {};
const LIMIT = STAGE.stage === 'all' ? Infinity : Number(STAGE.newGunPages);
ok('set', (STAGE.stage === 'all' && STAGE.newGunPages === null) || (/^[1-9]\d*$/.test(String(STAGE.stage)) && STAGE.newGunPages === +STAGE.stage * STAGE.stageSize && STAGE.stageSize > 0),
  `the index's stamp names its stage (${JSON.stringify(STAGE)})`);
const H0 = helpersAt(APPC);
const GF = JSON.parse(appPage(APPC).match(/const GUIDE_FAM=(\{[^}]*\});/)[1]);
const famKey = c => { const g = GF[c.fm]; return g && Object.values(GF).filter(x => x === g).length > 1 ? 'guide:' + g : 'fm:' + (c.fm || c.i); };
const guideOf = c => guideAt(LIBC, LROW.get(c.i).guideId);
const FS = ['Clear', 'Strip'], DRAWN = ['Clear', 'Strip', 'Clean', 'Inspect', 'Reassemble'];
const cannotDraw = g => [g.cleanIntro, ...g.steps.flatMap(s => [s.title, s.action, s.prose, s.caution, s.aside, s.quote, s.warn, s.no && s.no.q])].some(t => typeof t === 'string' && /<[a-z\/!]|&[a-z#0-9]+;/i.test(t))
  || g.steps.some(s => !DRAWN.includes(s.phase)) || g.steps.slice(0, 3).some(s => !FS.includes(s.phase)) || !g.steps.some(s => FS.includes(s.phase));
// the words of the three step bodies a page shows (each part's text and its citation, in the order the app draws them)
const bodyWords = g => JSON.stringify(g.steps.filter(s => FS.includes(s.phase)).slice(0, 3).map(s => expParts(g, s, H0).map(x => nb(x.text) + (x.cite ? ' ' + nb(x.cite) : '')).join(' ')));
const refusedTwice = new Set(Object.entries(capture.refused || {}).filter(([, r]) => r.times >= 2).map(([id]) => id));
const liveRows = git(SITE, ['ls-tree', '-d', '--name-only', LIVE_AT + ':guides']).split(/\r?\n/).filter(Boolean)
  .map(n => ({ n, s: srcOf(git(SITE, ['show', `${LIVE_AT}:guides/${n}/index.html`])) })).filter(x => x.s && x.s.kind === 'gun');
const expGuns = [], have = { kind: {}, fam: {}, mk: {} }, words = new Set(), taken = new Set();
const gunSlug = new Map();   // row -> its page's address
const fullSlug = s => String(s).toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const shortCount = {}; for (const c of CAT) if (pub(c)) shortCount[slug(c.mk + ' ' + c.md)] = (shortCount[slug(c.mk + ' ' + c.md)] || 0) + 1;
const takeGun = (c, s) => { expGuns.push(c); have.kind[c.gp] = (have.kind[c.gp] || 0) + 1; have.fam[famKey(c)] = (have.fam[famKey(c)] || 0) + 1; have.mk[c.mk] = (have.mk[c.mk] || 0) + 1; words.add(bodyWords(guideOf(c))); taken.add(s); gunSlug.set(c.i, s); };
for (const l of liveRows) { const c = CAT.find(x => x.i === l.s.row); ok('set', c && pub(c) && (slug(c.mk + ' ' + c.md) === l.n || fullSlug(c.mk + ' ' + c.md) === l.n), `live gun page /guides/${l.n}/ (row ${l.s.row}) keeps its address with a published guide`); if (c) takeGun(c, l.n); }
const keep = new Set(expGuns.map(c => c.i)), reservedSlugs = new Set([...SIX, ...NAMES.map(slug)]);
const liveTaken = new Set(taken);
const newSlug = c => { const s = slug(c.mk + ' ' + c.md); return shortCount[s] > 1 || reservedSlugs.has(s) || liveTaken.has(s) ? fullSlug(c.mk + ' ' + c.md) : s; };
let added = 0, twinsSkipped = 0, leftOver = 0;
for (const c of CAT.filter(x => pub(x) && !keep.has(x.i)).sort(rank)) {
  if (refusedTwice.has(c.i) || cannotDraw(guideOf(c))) continue;
  if (added >= LIMIT) { leftOver++; continue; }
  if (words.has(bodyWords(guideOf(c)))) { twinsSkipped++; continue; }
  const s = newSlug(c); if (taken.has(s) || reservedSlugs.has(s)) continue;
  takeGun(c, s); added++;
}
note(`gun pages the order's rules give at stage ${STAGE.stage}: ${expGuns.length} (${Object.keys(KIND_N).map(k => k + ' ' + (have.kind[k] || 0)).join(', ')}); live kept ${liveRows.length}; new ${added}; twins skipped ${twinsSkipped}; refused twice ${refusedTwice.size}; rows after the stage ${leftOver}`);
// (2026-12-12) nothing live is removed or renamed: every page live now (origin/main) and every page live at 6b07512 or 1168f2f is on disk
{
  const dirsAt = ref => git(SITE, ['ls-tree', '-d', '--name-only', ref + ':guides']).split(/\r?\n/).filter(Boolean);
  const onDisk = new Set(listGuides());
  for (const ref of [LIVE_250, LIVE_AT, 'origin/main']) { const ds = dirsAt(ref); const gone = ds.filter(d => !onDisk.has(d)); ok('set', !gone.length, `every one of the ${ds.length} pages at ${ref} is still there at its address (${gone.join(', ') || 'none gone'})`); }
}
// family pages: the six, and (2026-12-11) any other catalog family code with 4+ gun pages outside the six whose code is itself a
// word the catalog (a row's maker, model or category) or the shown guide's text uses for those guns; its name is that code
const inSix = c => SIX.some(s => FAM[s][2](c));
const outside = {}; for (const c of expGuns) if (!inSix(c)) outside[famKey(c)] = (outside[famKey(c)] || 0) + 1;
for (const [k, n] of Object.entries(outside)) {
  if (n < 4 || !k.startsWith('fm:')) continue;
  const code = k.slice(3), w = new RegExp('(^|[^A-Za-z0-9-])' + code.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '($|[^A-Za-z0-9])');
  const t = c => famKey(c) === k && !inSix(c), m = CAT.filter(c => t(c) && pub(c)).sort(rank), g = guideOf(m[0]);
  if (m.some(c => w.test(c.mk + ' ' + c.md) || w.test(c.ct || '')) || w.test(JSON.stringify([g.cleanIntro, g.steps.map(x => [x.title, x.action, x.prose, x.caution, x.aside, x.quote])])))
    FAM[slug(code)] = [code, (/^[aeio8]/i.test(code) ? 'an ' : 'a ') + code, t];
}
note(`family pages the rules give: ${Object.keys(FAM).join(', ')}`);
const expect = new Map();
for (const c of expGuns) expect.set(gunSlug.get(c.i), { kind: 'gun', show: c, label: c.mk + ' ' + c.md });
for (const [s, [name, h, t]] of Object.entries(FAM)) { const m = CAT.filter(c => t(c) && pub(c)).sort(rank); if (m.length) expect.set(s, { kind: 'family', show: m[0], label: name, heading: h, count: new Set(m.map(c => LROW.get(c.i).guideId)).size, members: m }); }
const seenN = new Set();
for (const nm of NAMES) { if (seenN.has(sq(nm))) continue; seenN.add(sq(nm)); const tw = pairs(nm).filter(pub).sort(rank); if (tw.length) expect.set(slug(nm), { kind: 'soldier', show: tw[0], label: nm, twins: tw }); }
for (const s of expect.keys()) ok('set', slugs.includes(s), `/guides/${s}/ exists (${expect.get(s).kind} ${expect.get(s).label})`);
for (const s of slugs) ok('set', expect.has(s), `/guides/${s}/ is a page the sources call for`);
const kinds = {}; for (const e of expect.values()) kinds[e.kind] = (kinds[e.kind] || 0) + 1;

// ---------------------------------------------------------------- look-alikes, caps, pictures (guide-pages-250-2026-12-11), on the
// pages as they are on disk, whatever set they claim to be: these hold even where the set leg's arithmetic would agree with a
// wrong page
{
  const disk = pages.map(p => ({ p, s: srcOf(p.html) })).filter(x => x.s && x.s.kind === 'gun')
    .map(x => ({ ...x, c: CAT.find(c => c.i === x.s.row), lr: LROW.get(x.s.row) })).filter(x => x.c && x.lr && x.lr.guide && x.s.guide === x.lr.guideId);
  const liveSlugs = new Set(liveRows.map(l => l.n)), first = new Map();
  let pairsLive = 0;
  for (const x of disk) {
    const w = bodyWords(guideAt(LIBC, x.s.guide));
    const o = first.get(w);
    if (o && liveSlugs.has(o.p.slug) && liveSlugs.has(x.p.slug)) { pairsLive++; continue; }   // both live before this order: they stay
    ok('lookalike', !o, `${x.p.path}: its three step bodies are not word for word those of another gun page${o ? ' (they are ' + o.p.path + "'s)" : ''}`);
    if (!o) first.set(w, x);
  }
  note(`look-alikes: ${disk.length} gun pages compared; live pairs left as they were: ${pairsLive}`);
  // (the caps leg is retired 2026-12-12 with its rule; the counts are still printed)
  const n = { fam: {}, mk: {} }; for (const x of disk) { n.fam[famKey(x.c)] = (n.fam[famKey(x.c)] || 0) + 1; n.mk[x.c.mk] = (n.mk[x.c.mk] || 0) + 1; }
  note(`largest family ${Object.entries(n.fam).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x.join(' ')).join(', ')}; largest maker ${Object.entries(n.mk).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x.join(' ')).join(', ')}`);
  // every page's picture is its row's, taken by guide-shots.mjs of the guide the page shows, and the file is the one recorded
  const fileThere = p => overlay.has(p) ? overlay.get(p) !== null : existsSync(join(SITE, p));
  for (const p of pages) {
    const s = srcOf(p.html); if (!s || !s.row) continue;
    const img = (p.html.match(/<figure class="shot"><img src="\/([^"]+)"/) || [])[1], want = `assets/guides/${s.row}.webp`, rec = (capture.rows || {})[s.row];
    if (!ok('picture', img === want, `${p.path}: shows the picture of its row (${img || 'none'})`)) continue;
    if (!ok('picture', fileThere(want), `${p.path}: its picture ${want} is there`)) continue;
    ok('picture', rec && rec.picture === want && rec.guideId === s.guide && !overlay.has(want) && createHash('sha256').update(readFileSync(join(SITE, want))).digest('hex') === rec.pictureSha256,
      `${p.path}: its picture is the one guide-shots.mjs took of guide ${s.guide} (sha256 as recorded)`);
    ok('picture', !(capture.refused || {})[s.row], `${p.path}: its row is not recorded as refused`);
    if (!rec) continue;
    if (liveShown.has(s.row)) {
      const strip = r => { const { appCommit, storeTreeIndexSha256, libCommit, ...rest } = r || {}; return JSON.stringify(rest); };
      const was = (capAtLive.rows || {})[s.row];
      ok('picture', was && strip(was) === strip(rec) && rec.appCommit === capAtLive.appCommit && rec.storeTreeIndexSha256 === capAtLive.storeTreeIndexSha256 && rec.libCommit === capAtLive.libCommit,
        `${p.path}: its row's picture record is the one it had at ${LIVE_AT} (taken of app ${String(capAtLive.appCommit).slice(0, 8)}), unchanged`);
    } else {
      ok('picture', rec.appCommit === APPC && rec.libCommit === LIBC && /^[0-9a-f]{64}$/.test(rec.storeTreeIndexSha256 || ''),
        `${p.path}: its picture is new since ${LIVE_AT} and was taken of app ${APPC.slice(0, 8)} and library ${LIBC.slice(0, 8)} (record: app ${String(rec.appCommit).slice(0, 8)}, library ${String(rec.libCommit).slice(0, 8)})`);
      const g = guideAt(LIBC, s.guide), k = g.steps.filter(x => FS.includes(x.phase)).length;
      ok('picture', rec.proof && rec.proof.ok === true && rec.proof.fieldStripSteps === k && JSON.stringify(rec.proof.walked) === JSON.stringify(g.steps.slice(0, k).map(x => ws1(x.title))),
        `${p.path}: its picture carries the proof that the screen walked the row's own published guide (${k} field-strip step titles, in order, as the shelf guide has them)`);
    }
  }
}

// ---------------------------------------------------------------- related (site-links-fonts-2026-12-11, item 3)
{
  const E = [...expect.entries()].map(([s, e]) => ({ slug: s, ...e }));
  const famEntry = e => { const f = Object.entries(FAM).find(([, [, , tst]]) => tst(e.show)); return f ? f : null; };
  const famPageOf = e => { const f = famEntry(e); return f && expect.has(f[0]) && expect.get(f[0]).kind === 'family' ? E.find(x => x.slug === f[0]) : null; };
  // the family pages in the order the guide index shows them (an object's keys would put "1911" first, being a number)
  const famOrder = l => { const at = s => (index || '').indexOf(`href="/guides/${s}/"`); return l.slice().sort((x, y) => at(x.slug) - at(y.slug)); };
  const guns = E.filter(e => e.kind === 'gun').sort((a, b) => rank(a.show, b.show)), fams = famOrder(E.filter(e => e.kind === 'family')), sold = E.filter(e => e.kind === 'soldier');
  const near = (e, q) => { const f = famEntry(e); return (f && f[1][2](q.show)) || q.show.gp === e.show.gp; };
  const want = e => {
    let l;
    if (e.kind === 'gun') {
      const others = guns.filter(q => q !== e);
      l = [...new Set([famPageOf(e), ...others.filter(q => q.show.mk === e.show.mk), ...others.filter(q => q.show.mk !== e.show.mk && near(e, q))].filter(Boolean))].slice(0, 8);
      if (l.length < 4) {
        const sp = sold.filter(q => !l.includes(q)).sort((a, b) => rank(a.show, b.show));
        l = [...new Set([...l, ...sp.filter(q => q.show.mk === e.show.mk), ...sp.filter(q => q.show.mk !== e.show.mk && near(e, q))])].slice(0, 4);
      }
    } else if (e.kind === 'family') l = fams.filter(q => q !== e);
    else {
      const rows = new Set(e.twins.map(c => c.i)), fp = famPageOf(e);
      l = [...new Set([guns.find(q => q.show.i === e.show.i), fp, ...sold.filter(q => q !== e && q.twins.some(c => rows.has(c.i))), ...sold.filter(q => q !== e && fp && famPageOf(q) === fp)].filter(Boolean))];
    }
    return l.filter(q => q !== e);
  };
  const unesc = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const on = new Set(slugs);
  let gunCounts = [];
  for (const p of pages) {
    const e = expect.get(p.slug); if (!e) continue;
    const secs = [...p.html.matchAll(/<section class="more related">\n {4}<p class="k" style="margin-bottom:8px">Related guides<\/p>\n {4}<ul>\n((?: {6}<li><a href="[^"]*">[^<]*<\/a><\/li>\n)*) {4}<\/ul>\n {2}<\/section>/g)];
    const anyRel = (p.html.match(/Related guides/g) || []).length;
    const w = want(E.find(x => x.slug === p.slug));
    if (!w.length) { ok('related', !anyRel, `${p.path}: nothing to list, and no Related guides section`); continue; }
    if (!ok('related', secs.length === 1 && anyRel === 1, `${p.path}: one Related guides list (${secs.length} found)`)) continue;
    const got = [...secs[0][1].matchAll(/<li><a href="([^"]*)">([^<]*)<\/a><\/li>/g)].map(m => ({ href: m[1], text: unesc(m[2]) }));
    if (e.kind === 'gun') { gunCounts.push(got.length); ok('related', got.length >= 4 && got.length <= 8, `${p.path}: a gun page lists 4 to 8 related guides (${got.length})`); }
    for (const g of got) {
      const s = (g.href.match(/^\/guides\/([a-z0-9-]+)\/$/) || [])[1];
      ok('related', s !== p.slug, `${p.path}: no related link to itself (${g.href})`);
      ok('related', s && on.has(s) && read(`guides/${s}/index.html`) != null, `${p.path}: related link ${g.href} is a page that exists`);
      ok('related', s && expect.has(s) && g.text === expect.get(s).label, `${p.path}: related link ${g.href} reads that page's name only ("${g.text}")`);
    }
    const gs = got.map(g => (g.href.match(/^\/guides\/([a-z0-9-]+)\/$/) || [])[1]).join(' '), ws = w.map(q => q.slug).join(' ');
    ok('related', gs === ws, `${p.path}: the related list is the order's rule worked out from the catalog (got ${gs}; want ${ws})`);
  }
  gunCounts.sort((a, b) => a - b);
  note(`related: ${gunCounts.length} gun pages, ${gunCounts[0]}-${gunCounts[gunCounts.length - 1]} links each; issued-name pages with nothing to list: ${sold.filter(q => !want(q).length).map(q => q.slug).join(', ')}`);
}
note(`derived set: ${Object.entries(kinds).map(x => x.join(' ')).join(', ')}; on disk ${slugs.length}`);

// ---------------------------------------------------------------- static legs, page by page (the DOM comes from Chrome below)
const titles = new Map();
const internal = new Set(), weights = [];
const lint = (p, html) => {
  // hosts: every resource is the site's own; the only script is inline structured data; nothing framed
  const res = [...html.matchAll(/<(img|script|link|video|source|audio|iframe|embed|object|track)\b([^>]*)>/gi)];
  for (const [, tag, attrs] of res) {
    const urls = [...attrs.matchAll(/\b(src|href|poster|data)\s*=\s*"([^"]*)"/gi)].map(m => m[2]);
    const rel = (attrs.match(/\brel="([^"]*)"/) || [])[1] || '';
    for (const u of urls) {
      if (tag.toLowerCase() === 'link' && rel === 'canonical') continue;
      ok('hosts', u.startsWith('/') && !u.startsWith('//'), `${p.path}: <${tag}> takes ${u} from the site itself`);
    }
    if (/^(iframe|embed|object)$/i.test(tag)) ok('hosts', false, `${p.path}: no <${tag}>`);
    if (/^script$/i.test(tag)) ok('hosts', /type="application\/ld\+json"/.test(attrs) && !/\bsrc=/.test(attrs), `${p.path}: the only script is inline structured data (found <script${attrs}>)`);
  }
  ok('hosts', !/\bon[a-z]+\s*=/i.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')), `${p.path}: no inline event handler`);
  // stores
  const storeLinks = [...html.matchAll(/href="(https?:\/\/[^"]*(?:apple\.com|google\.com)[^"]*)"/g)].map(m => m[1]);
  for (const u of storeLinks) ok('stores', u === APPLE || u === GOOGLE, `${p.path}: store link ${u} is one of the two exact addresses`);
  const btns = [...html.matchAll(/<a class="storebtn" href="([^"]*)"/g)].map(m => m[1]);
  const wantPairs = p.slug === '' ? 1 : 2;
  ok('stores', btns.length === wantPairs * 2 && btns.every((u, i) => u === (i % 2 ? GOOGLE : APPLE)), `${p.path}: ${wantPairs} store pair(s), Apple first (found ${btns.length} buttons)`);
  // links
  for (const m of html.matchAll(/<a\b[^>]*href="(\/[^"#]*)(#[^"]*)?"/g)) internal.add(JSON.stringify([p.path, m[1]]));
  const t = (html.match(/<title>([^<]*)<\/title>/) || [])[1];
  ok('links', t, `${p.path}: has a title`);
  if (t) { if (titles.has(t)) ok('links', false, `${p.path}: title "${t}" is also ${titles.get(t)}'s`); else titles.set(t, p.path); }
  const canon = [...html.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map(m => m[1]);
  ok('machines', canon.length === 1 && canon[0] === `${ORIGIN}/guides/${p.slug ? p.slug + '/' : ''}`, `${p.path}: one canonical address, its own`);
  const ldm = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  ok('machines', ldm && !/aggregateRating|"review|ratingValue|reviewRating|"Review"|"Rating"/i.test(ldm[1]), `${p.path}: structured data present, no rating or review`);
  return ldm ? JSON.parse(ldm[1]) : null;
};

// ---------------------------------------------------------------- Chrome
const T = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, ''); if (p === '' || p.endsWith('/')) p += 'index.html';
  if (overlay.has(p)) { const v = overlay.get(p); if (v === null) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': T[extname(p)] || 'application/octet-stream' }); return res.end(v); }
  const f = join(SITE, p);
  if (!f.startsWith(SITE) || p.startsWith('.git') || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); return res.end(); }
  const size = statSync(f).size, range = req.headers.range && /bytes=(\d+)-(\d*)/.exec(req.headers.range);
  if (range) { const a = +range[1], b = range[2] ? +range[2] : size - 1; res.writeHead(206, { 'Content-Type': T[extname(f)] || 'application/octet-stream', 'Content-Range': `bytes ${a}-${b}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 }); return res.end(readFileSync(f).subarray(a, b + 1)); }
  res.writeHead(200, { 'Content-Type': T[extname(f)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' }); res.end(readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const profile = mkdtempSync(join(tmpdir(), 'fs-guidepages-'));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const port = await new Promise((res, rej) => { let b = ''; chrome.stderr.on('data', d => { b += d; const m = b.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) res(+m[1]); }); setTimeout(() => rej(new Error('chrome did not start')), 20000); });
const tgt = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let mid = 0; const pend = new Map(), evq = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { const { res, rej } = pend.get(m.id); pend.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); } else if (m.method) evq.push(m); };
const send = (method, params = {}) => new Promise((res, rej) => { pend.set(++mid, { res, rej }); ws.send(JSON.stringify({ id: mid, method, params })); });
const evalJS = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
const goto = async u => { evq.length = 0; await send('Page.navigate', { url: u }); for (let i = 0; i < 200 && !evq.some(e => e.method === 'Page.loadEventFired'); i++) await sleep(25); await sleep(250); };
const reqs = () => evq.filter(e => e.method === 'Network.requestWillBeSent').map(e => e.params.request.url);
const bytes = () => evq.filter(e => e.method === 'Network.loadingFinished').reduce((s, e) => s + e.params.encodedDataLength, 0);
const view = (w, h, mobile) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });

// what a page says, read off the DOM (scripts off: the page must be whole without them)
const READ = `(()=>{ const T=e=>e?e.textContent.replace(/\\s+/g,' ').trim():null; const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
  return { h1:T(q('h1')), twin:T(q('.twin')), answer:T(q('.answer')), free:qa('p.free').map(T), gateHead:T(q('.gate h3')),
    gate:qa('.gate li').map(li=>({t:T(li.querySelector('.t')), s:T(li.querySelector('.s'))||''})), intro:T(q('.intro')),
    steps:qa('ol.steps>li').map(li=>({k:T(li.querySelector('.k')), title:T(li.querySelector('h3')),
      parts:[...(li.querySelector('.body')||{children:[]}).children].map(e=>({cls:e.className, text:T(e.matches('blockquote')?e.querySelector('p'):(c=>{c.querySelectorAll('cite').forEach(n=>n.remove());return c;})(e.cloneNode(true))), cite:T(e.querySelector('cite')), h:T(e.querySelector('.noh'))}))})),
    bodies:qa('.body').length, rest:qa('section h2').map(T), restItems:qa('.rest').map(l=>({tag:l.tagName, start:l.getAttribute('start'), items:[...l.children].map(T)})),
    restKeys:qa('.restk').map(T), quick:qa('.quick p').map(T), see:qa('section .k').map(T), notice:T(q('.notice')),
    video:(v=>v&&{autoplay:v.hasAttribute('autoplay'), preload:v.getAttribute('preload'), controls:v.hasAttribute('controls'), src:v.getAttribute('src'), poster:v.getAttribute('poster')})(q('video')),
    famHead:T(q('section.more:not(.related) .k')), famList:qa('section.more:not(.related) a').map(a=>a.getAttribute('href')),
    desc:(q('meta[name=description]')||{}).content, title:document.title, text:document.body.textContent, links:qa('a').map(T), labels:qa('.crumbs, .more .k').map(T) };})()`;

// expected parts of one step from the shelf JSON (field order as the app draws them)
function expParts(g, s, H) {
  const out = [];
  const flds = [s.action, s.prose, s.caution, s.aside, s.quote].filter(Boolean).join(' ');
  if (s.no && s.no.q && !(s.box === 'limit' && H.fsProhibits(s.quote) && flds.includes(s.no.q))) out.push({ cls: 'src no', text: '\u201c' + s.no.q + '\u201d', cite: H.fsWhoShow(s.no.who || '') + (s.no.src ? ' \u00b7 ' + H.citeShow(s.no.src) : '') });
  if (s.box === 'passage') { out.push({ cls: 'src', text: '\u201c' + s.quote + '\u201d', cite: H.citeShow(s.cite) }); if (s.gloss) out.push({ cls: '', text: s.gloss }); }
  else {
    if (s.action) out.push({ cls: 'act', text: s.action });
    if (s.prose) out.push({ cls: '', text: s.prose });
    if (s.caution) out.push({ cls: 'caution', text: s.caution });
    if (s.aside) out.push({ cls: 'aside', text: s.aside });
    if (s.box === 'quote') out.push({ cls: 'src', text: '\u201c' + s.quote + '\u201d', cite: H.citeShow(s.cite) });
    if (s.box === 'limit') out.push({ cls: H.fsProhibits(s.quote) ? 'src no' : 'src', text: '\u201c' + s.quote + '\u201d', cite: H.fsWhoShow(g.make) + ' \u00b7 ' + H.citeShow(s.cite) });
    if (s.box === 'bilingual') out.push({ cls: 'src', text: '\u201c' + s.quote + '\u201d', cite: H.citeShow(s.cite) + ' \u00b7 ' + s.quoteLang }, { cls: 'trans', text: 'Our translation: ' + s.quoteEnglish });
  }
  // (2026-12-19, Darren's order site-legal-fixes-2026-12-19 section 1b) a maker warning shows a source line when the guide's own
  // data holds one: the cites of every cited quote anywhere in the guide (a quote and its cite, a "Do not" line and its source)
  // that contains the warning word for word; exactly one cite, drawn as the app draws a cite. Otherwise no source line.
  if (s.warn) {
    let cite;
    if (s.warnSrc === 'maker') {
      const cites = new Set(), walk = o => { if (Array.isArray(o)) return o.forEach(walk); if (!o || typeof o !== 'object') return;
        if (typeof o.quote === 'string' && o.quote.includes(s.warn) && typeof o.cite === 'string' && o.cite) cites.add(o.cite);
        if (o.no && typeof o.no.q === 'string' && o.no.q.includes(s.warn) && typeof o.no.src === 'string' && o.no.src) cites.add(o.no.src);
        Object.values(o).forEach(walk); };
      walk(g);
      if (cites.size === 1) cite = H.citeShow([...cites][0]);
    }
    out.push({ cls: 'warn', text: s.warnSrc === 'maker' ? '\u201c' + s.warn + '\u201d' : s.warn, cite });
  }
  return out;
}

const shotsDir = SHOTS ? resolve(SHOTS) : null; if (shotsDir) mkdirSync(shotsDir, { recursive: true });
const onlyRender = PLANT ? new Set(['glock-19', 'glock-17', 'm17', 'm9', 'ar-15', 'cva-paramount']) : null;
try {
  // ---- the index
  {
    const p = { slug: '', path: 'guides/index.html' }; lint(p, index);
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    await view(390, 844, true); await goto(BASE + '/guides/');
    const d = await evalJS(`({lead:document.querySelector('.lead')&&document.querySelector('.lead').textContent, h2:[...document.querySelectorAll('h2')].map(e=>e.textContent), links:[...document.querySelectorAll('.idx a')].map(a=>a.getAttribute('href')),
      kinds:[...document.querySelectorAll('section.idx')].map(s=>({h:s.querySelector('h2').textContent, mk:[...s.querySelectorAll('.mk')].map(m=>({n:m.querySelector('h3').textContent, a:[...m.querySelectorAll('a')].map(a=>a.getAttribute('href'))}))})),
      jump:[...document.querySelectorAll('main > p.jump a')].map(a=>{ const id=(a.getAttribute('href')||'').replace(/^#/,''); const s=id&&document.getElementById(id); const h=s&&s.matches('section.idx')&&s.querySelector('h2'); return {t:a.textContent, to:h?h.textContent:null}; })})`);
    ok('words', d.lead === O.index, 'index: the line at the top, word for word');
    const KINDS_ON = Object.keys(KIND_N).filter(k => expGuns.some(c => c.gp === k));
    ok('words', JSON.stringify(d.h2) === JSON.stringify([...KINDS_ON, 'By family', 'By issued name']), 'index: the plain headings, in order (' + d.h2.join(', ') + ')');
    // (2026-12-11) at about 250 gun pages each kind is grouped by maker: the catalog's maker names A to Z, each maker's gun pages
    // A to Z by name, nothing else in the kind
    const az = (a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
    for (const k of KINDS_ON) {
      const sec = d.kinds.find(s => s.h === k) || { mk: [] }, gs = expGuns.filter(c => c.gp === k);
      const want = [...new Set(gs.map(c => c.mk))].sort(az).map(m => ({ n: m, a: gs.filter(c => c.mk === m).sort((x, y) => az(x.mk + ' ' + x.md, y.mk + ' ' + y.md)).map(c => `/guides/${gunSlug.get(c.i)}/`) }));
      ok('words', JSON.stringify(sec.mk) === JSON.stringify(want), `index: ${k} grouped by maker A to Z, each maker's guns A to Z (${sec.mk.length} makers, want ${want.length})`);
    }
    ok('links', slugs.every(s => d.links.filter(h => h === `/guides/${s}/`).length === 1) && d.links.length === slugs.length, `index: lists every page once (${d.links.length} links, ${slugs.length} pages)`);
    // (2026-12-12) jump links at the top: one to each heading, in order, each reading the heading's own word, each landing on it
    const heads = [...KINDS_ON, 'By family', 'By issued name'];
    ok('links', JSON.stringify(d.jump) === JSON.stringify(heads.map(h => ({ t: h, to: h }))), `index: a jump link to each of its ${heads.length} headings, in order (${d.jump.map(j => j.t + '->' + j.to).join(', ')})`);
    const kb0 = Buffer.byteLength(index, 'utf8') / 1024;
    ok('render', kb0 < 300, `guides/index.html: the file is ${kb0.toFixed(1)} KB (under 300)`);
    note(`index: ${d.links.length} links, ${kb0.toFixed(1)} KB on disk`);
    // (2026-12-11) the index at both sizes, scripts on: only the site asked, no sideways scroll, no maker block on another, weight
    await send('Emulation.setScriptExecutionDisabled', { value: false });
    for (const [w, hgt, mob] of [[390, 844, true], [1440, 900, false]]) {
      await view(w, hgt, mob); await goto(BASE + '/guides/'); await sleep(300);
      const asked = reqs(), kb = bytes() / 1024; weights.push(['(index)', w, kb]);
      ok('hosts', asked.every(u => u.startsWith(BASE + '/') || u.startsWith('data:')), `guides/index.html ${w}x${hgt}: every request is to the site itself`);
      ok('render', kb < 300, `guides/index.html ${w}x${hgt}: ${kb.toFixed(1)} KB (under 300)`);
      const r = await evalJS(`(()=>{ const bx=[...document.querySelectorAll('.idx h2, .idx .mk, .idx > ul > li')].map(e=>({n:e.textContent.slice(0,30), r:e.getBoundingClientRect()})).filter(x=>x.r.height>0);
        let over=[]; for(let i=0;i<bx.length;i++) for(let j=i+1;j<bx.length;j++){ const a=bx[i].r,b=bx[j].r; if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1) over.push(bx[i].n+' / '+bx[j].n); }
        const wide=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>0 && (r.right>innerWidth+1||r.left<-1);}).map(e=>e.tagName+'.'+e.className).slice(0,3);
        return { sx: document.documentElement.scrollWidth>innerWidth+1, wide, over: over.slice(0,3), n: bx.length }; })()`);
      ok('render', !r.sx && !r.wide.length, `guides/index.html ${w}x${hgt}: no sideways scroll (${r.wide.join(', ') || 'nothing wider than the screen'})`);
      ok('render', !r.over.length, `guides/index.html ${w}x${hgt}: no block sits on another among ${r.n} (${r.over.join('; ') || 'none'})`);
    }
  }
  // ---- every page
  const famOf = new Map(); for (const [s, e] of expect) if (e.kind === 'family') for (const c of e.members) if (!famOf.has(c.i)) famOf.set(c.i, s);
  for (const p of pages) {
    if (onlyRender && !onlyRender.has(p.slug) && !overlay.has(p.path)) continue;   // a plant run: see the header
    const e = expect.get(p.slug); const src = srcOf(p.html);
    if (!ok('source', !!src, `${p.path}: carries its hidden source`)) continue;
    const lr = LROW.get(src.row);
    ok('set', lr && lr.guide === true && !!lr.guideId, `${p.path}: its row ${src.row} has a published guide on shelf v${IDX.version}`);
    ok('source', src.shelf === IDX.version && src.lib === LIBC && src.app === APPC, `${p.path}: built from shelf v${IDX.version} at the same commits as the index`);
    ok('source', lr && src.guide === lr.guideId, `${p.path}: its guide ${src.guide} is the one the shelf routes ${src.row} to`);
    if (!e || !lr || !lr.guide) continue;
    ok('set', e.show.i === src.row, `${p.path}: shows row ${e.show.i} (the ${e.kind === 'gun' ? 'page\'s own row' : 'highest-ranked row'}), page says ${src.row}`);
    const ld = lint(p, p.html);
    const g = guideAt(LIBC, lr.guideId), H = helpersAt(APPC), cap = capture.rows[src.row] || {};
    const c = e.show, nm = c.mk + ' ' + c.md;
    await send('Emulation.setScriptExecutionDisabled', { value: true });
    await view(390, 844, true); await goto(`${BASE}/guides/${p.slug}/`);
    const d = await evalJS(READ);
    // noscript
    ok('noscript', d.h1 && d.gateHead && d.steps.length && d.quick.length === 4, `${p.path}: heading, gate, steps and quick answers are there with scripts off`);
    // words
    const h1 = e.kind === 'gun' ? `How to field strip and clean the ${nm}` : e.kind === 'family' ? `How to field strip and clean ${e.heading}` : `How to field strip and clean the ${e.label}`;
    ok('words', d.h1 === h1, `${p.path}: heading "${d.h1}"`);
    const strip = g.steps.filter(s => s.phase === 'Clear' || s.phase === 'Strip').length;
    ok('counts', d.answer === `The field strip in the ${nm} guide has ${strip} steps.`, `${p.path}: the straight answer gives the guide's own field strip count (${strip}): "${d.answer}"`);
    ok('words', d.free.length === 2 && d.free.every(x => x === O.free), `${p.path}: the free line, word for word, twice`);
    ok('words', d.gateHead === ws1(cap.gateHead) && JSON.stringify(d.gate) === JSON.stringify((cap.gate || []).map(x => ({ t: ws1(x.t), s: ws1(x.s) }))), `${p.path}: the gate is the app's, word for word`);
    ok('words', d.intro === (g.cleanIntro ? ws1(g.cleanIntro) : null), `${p.path}: the guide's introduction, word for word`);
    // field strip against cleaning by the guide's own phases (Darren 2026-12-10): Clear and Strip steps are the field strip,
    // Clean-phase steps are cleaning; the shown steps and the numbered list are the field strip, and the list ends at the
    // answer's count
    const fsSteps = g.steps.filter(s => FS.includes(s.phase)), cleanSteps = g.steps.filter(s => s.phase === 'Clean');
    ok('counts', fsSteps.length === strip && g.steps.every(s => DRAWN.includes(s.phase)), `${p.path}: the guide's phases are only Clear, Strip, Clean, Inspect and Reassemble`);
    ok('words', d.bodies === Math.min(3, fsSteps.length) && d.steps.length === Math.min(3, fsSteps.length) && d.bodies <= 3, `${p.path}: ${Math.min(3, fsSteps.length)} step bodies and no more (found ${d.bodies})`);
    d.steps.forEach((s, i) => {
      const st = fsSteps[i]; if (!st) return ok('words', false, `${p.path}: step ${i + 1} has no source step`);
      ok('words', s.title === ws1(st.title) && s.k === `Step ${i + 1} \u00b7 ${st.phase}`, `${p.path}: step ${i + 1} title and phase`);
      const want = expParts(g, st, H);
      const same = s.parts.length === want.length && s.parts.every((x, j) => x.cls === want[j].cls && nb(x.text) === nb(want[j].text) && nb(x.cite || '') === nb(want[j].cite || '') && (x.cls.includes('no') ? x.h === 'Do not' : true));
      if (!ok('words', same, `${p.path}: step ${i + 1} body is the guide's own, field by field`)) {
        for (let j = 0; j < Math.max(s.parts.length, want.length); j++) { const a = s.parts[j], b = want[j]; if (!a || !b || nb(a.text) !== nb(b.text) || nb(a.cite || '') !== nb(b.cite || '')) { note(`  page:  ${JSON.stringify(a)}`); note(`  guide: ${JSON.stringify(b)}`); break; } }
      }
    });
    const restWant = fsSteps.slice(3).map(s => ws1(s.title));
    const lists = d.restItems;
    const stepsList = lists.find(l => l.start === '4'); const cleanList = [...cleanSteps.map(x => ws1(x.title)), ...(g.cleaning || []).map(x => ws1(typeof x.name === 'string' ? x.name : x.title))]; const deepList = (g.deepSteps || []).map(s => ws1(s.title));
    // after the field strip, unnumbered and titles only, each of the guide's other phases under its own name in the order the
    // guide first reaches it (Clean as "Cleaning", with the guide's cleaning groups; a guide with cleaning groups and no Clean
    // step lists Cleaning first), then the Deep Clean (2026-12-11: Inspect and Reassemble are drawn the same way as Clean)
    const after = [];
    for (const s of g.steps) if (!FS.includes(s.phase) && !after.some(a => a[0] === s.phase)) after.push([s.phase, g.steps.filter(x => x.phase === s.phase).map(x => ws1(x.title))]);
    const ci = after.findIndex(a => a[0] === 'Clean');
    if (ci >= 0) after[ci] = ['Cleaning', cleanList]; else if (cleanList.length) after.unshift(['Cleaning', cleanList]);
    if (deepList.length) after.push(['Deep Clean', deepList]);
    ok('words', d.rest.includes(O.rest) && JSON.stringify(stepsList ? stepsList.items : []) === JSON.stringify(restWant)
      && JSON.stringify(lists.filter(l => l.start !== '4').map(l => l.items)) === JSON.stringify(after.map(a => a[1]))
      && JSON.stringify(d.restKeys) === JSON.stringify(after.map(a => a[0])), `${p.path}: the rest of the guide, titles only, in order: the field strip numbered on from 4, then ${after.map(a => a[0]).join(', ') || 'nothing'} unnumbered`);
    ok('counts', d.steps.length + (stepsList ? stepsList.items.length : 0) === strip && (!stepsList || stepsList.tag === 'OL') && lists.filter(l => l.start !== '4').every(l => l.tag === 'UL'), `${p.path}: the page agrees with itself: ${d.steps.length} steps shown + ${stepsList ? stepsList.items.length : 0} numbered after them = the answer's ${strip}, and nothing else is numbered`);
    ok('words', d.rest.includes(O.quickHead) && JSON.stringify(d.quick) === JSON.stringify(O.quick), `${p.path}: the four quick answers, word for word`);
    ok('words', d.see.includes(O.seeApp), `${p.path}: "See the app" above the video`);
    ok('words', d.notice === O.notice, `${p.path}: the notice, word for word`);
    // (2026-12-11) a missing field never reaches the page as words (savage-rxr22 once listed four cleaning groups as "undefined")
    ok('words', !/\bundefined\b|\bNaN\b|\[object Object\]/.test(d.text), `${p.path}: no "undefined", "NaN" or "[object Object]" on the page`);
    // twin / family line
    if (e.kind === 'soldier') {
      const tw = e.twins.map(t => 'the ' + t.mk + ' ' + t.md).join(', ');
      // Darren 2026-12-10: where the catalog gun's own name is the issued name, the first sentence is replaced
      const same = e.twins.length === 1 && sq(e.twins[0].md) === sq(e.label);
      const want = same ? O.soldierSame(e.twins[0].mk + ' ' + e.twins[0].md) : O.soldierA(e.label, tw) + ' ' + O.soldierB;
      ok('twin', d.twin === want, `${p.path}: the twin lines name what the catalog pairs with ${e.label} (${tw}): "${d.twin}"`);
    } else if (e.kind === 'family') {
      ok('counts', d.twin === `Fieldstrip has ${e.count} guides in this family. The steps below are from the ${nm} guide.`, `${p.path}: the family line gives the shelf's count (${e.count} guides) and the shown guide: "${d.twin}"`);
      // its list: every gun page in the family, by rank, under the family's name
      const famGuns = expGuns.filter(FAM[p.slug][2]).sort(rank).map(c => `/guides/${gunSlug.get(c.i)}/`);
      ok('links', d.famHead === e.label && JSON.stringify(d.famList) === JSON.stringify(famGuns), `${p.path}: lists all ${famGuns.length} of its gun pages, by rank, under "${e.label}" (found ${d.famList.length} under "${d.famHead}")`);
    } else ok('twin', d.twin === null, `${p.path}: a gun page carries no twin line`);
    // counts: every number outside the guide's own words and the fixed lines
    const fixed = [O.free, ...O.quick, O.notice, O.index, h1, d.answer, d.twin || ''];
    let stray = ws1(d.text); for (const t of [...d.labels, ...fixed, d.gateHead, ...d.gate.flatMap(x => [x.t, x.s]), d.intro || '', ...d.steps.flatMap(s => [s.k, s.title, ...s.parts.flatMap(x => [x.text, x.cite || ''])]), ...lists.flatMap(l => l.items), ...d.links, '© 2026'].filter(Boolean).sort((a, b) => b.length - a.length)) if (t) stray = stray.split(t).join(' ');
    const nums = (stray.match(/\d[\d,.]*/g) || []).filter(n => !/^(4|9|1,300\+?)$/.test(n));
    ok('counts', !nums.length, `${p.path}: no number the catalog does not give (stray: ${nums.join(' ') || 'none'})`);
    // machines
    const tl = e.kind === 'gun' ? nm : e.label;
    ok('machines', d.title === `${tl} field strip and cleaning guide | Fieldstrip`, `${p.path}: title "${d.title}" (${d.title.length} characters)`);
    ok('machines', d.desc === d.answer + ' ' + O.free, `${p.path}: the description is the straight answer`);
    if (ld) {
      const gr = ld['@graph'] || [], how = gr.find(x => x['@type'] === 'HowTo'), faq = gr.find(x => x['@type'] === 'FAQPage'), bc = gr.find(x => x['@type'] === 'BreadcrumbList');
      ok('machines', gr.length === 3 && how && faq && bc, `${p.path}: structured data is the breadcrumb, the steps and the quick answers, nothing else`);
      ok('machines', how && how.step.length === d.steps.length && how.step.every((s, i) => s.name === d.steps[i].title && nb(s.text) === nb(d.steps[i].parts.map(x => (x.cls.includes('no') ? 'Do not ' : '') + x.text + (x.cite ? ' ' + x.cite : '')).join(' '))), `${p.path}: the structured steps are the steps shown`);
      ok('machines', faq && faq.mainEntity.map(q => q.name + ' ' + q.acceptedAnswer.text).join('|') === O.quick.join('|'), `${p.path}: the structured quick answers are the ones shown`);
    }
    // video (static)
    ok('video', d.video && !d.video.autoplay && d.video.preload === 'none' && d.video.controls && d.video.src === '/assets/fieldstrip-home-3min.mp4' && d.video.poster === '/assets/fieldstrip-home-poster.jpg', `${p.path}: the home page's promo and poster, controls, no autoplay, preload none`);
    // ---- scripts on: requests, cookies, video, render
    if (onlyRender && !onlyRender.has(p.slug)) continue;
    await send('Emulation.setScriptExecutionDisabled', { value: false });
    for (const [w, hgt, mob] of [[390, 844, true], [1440, 900, false]]) {
      await view(w, hgt, mob); await goto(`${BASE}/guides/${p.slug}/`); await sleep(400);
      const asked = reqs();
      ok('hosts', asked.every(u => u.startsWith(BASE + '/') || u.startsWith('data:')), `${p.path} ${w}x${hgt}: every request is to the site itself (${asked.filter(u => !u.startsWith(BASE)).join(' ') || 'all local'})`);
      const ck = await send('Network.getCookies', { urls: [BASE + '/'] });
      ok('hosts', !ck.cookies.length && (await evalJS('document.cookie')) === '', `${p.path} ${w}x${hgt}: no cookie`);
      ok('video', !asked.some(u => /\.mp4/.test(u)), `${p.path} ${w}x${hgt}: nothing asks for the video before a tap`);
      const kb = bytes() / 1024; weights.push([p.slug, w, kb]);
      ok('render', kb < 300, `${p.path} ${w}x${hgt}: ${kb.toFixed(1)} KB before a tap (under 300)`);
      const r = await evalJS(`(()=>{ const R=e=>e&&e.getBoundingClientRect(); const de=document.documentElement;
        const tops=[...document.querySelectorAll('main > *, .top > *')].map(e=>({n:e.tagName+'.'+e.className, r:e.getBoundingClientRect()})).filter(x=>x.r.height>0);
        let over=[]; for(let i=0;i<tops.length;i++) for(let j=i+1;j<tops.length;j++){ const a=tops[i].r,b=tops[j].r; if(tops[i].n.startsWith('DIV.top')||tops[j].n.startsWith('DIV.top')) continue;
          if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1) over.push(tops[i].n+' / '+tops[j].n); }
        const wide=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>0 && (r.right>innerWidth+1||r.left<-1);}).map(e=>e.tagName+'.'+e.className).slice(0,3);
        return { sx: de.scrollWidth>innerWidth+1, wide, over, imgs:[...document.images].every(i=>i.complete&&i.naturalWidth>0),
          h1:R(document.querySelector('h1')).top, shot:R(document.querySelector('.shot img')).top, store:R(document.querySelector('.stores')).top, vh:innerHeight }; })()`);
      ok('render', !r.sx && !r.wide.length, `${p.path} ${w}x${hgt}: no sideways scroll (${r.wide.join(', ') || 'nothing wider than the screen'})`);
      ok('render', !r.over.length, `${p.path} ${w}x${hgt}: no block sits on another (${r.over.join('; ') || 'none'})`);
      ok('render', r.imgs, `${p.path} ${w}x${hgt}: every picture loads`);
      ok('render', r.h1 < r.vh && r.shot < r.vh, `${p.path} ${w}x${hgt}: the heading (${Math.round(r.h1)}) and the picture (${Math.round(r.shot)}) start on the first screen (${r.vh})`);
      ok('render', r.store < (w < 760 ? 1.5 : 1) * r.vh - 60, `${p.path} ${w}x${hgt}: the first store buttons at ${Math.round(r.store)} px are reachable (${w < 760 ? 'within 1.5 screens' : 'on the first screen'})`);
      if (shotsDir && ['glock-19', 'ar-15', 'm17'].includes(p.slug)) {
        const m = await send('Page.getLayoutMetrics'); const H2 = Math.ceil(m.cssContentSize.height);
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: H2, deviceScaleFactor: 1, mobile: mob }); await sleep(300);
        const sh = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shotsDir, `${p.slug}-${w}x${hgt}.png`), Buffer.from(sh.data, 'base64'));
        await view(w, hgt, mob);
      }
      if (w === 390 && p.slug === 'glock-19') {
        // a tap on the video plays it, and only then is it asked for
        evq.length = 0;
        // the tap the way home-video.mjs makes it: headless Chrome draws no native control to press, so the tap is a user
        // gesture (Runtime.evaluate with userGesture) calling the player's own play()
        await evalJS(`document.querySelector('video').scrollIntoView({block:'center'})`); await sleep(300);
        const g = await send('Runtime.evaluate', { expression: `document.querySelector('video').play().then(() => 'ok', e => String(e))`, awaitPromise: true, userGesture: true, returnByValue: true });
        await sleep(2500);
        const st = await evalJS(`(()=>{ const v=document.querySelector('video'); return {paused:v.paused, t:v.currentTime, rs:v.readyState}; })()`);
        ok('video', g.result.value === 'ok' && reqs().some(u => /fieldstrip-home-3min\.mp4/.test(u)) && !st.paused && st.t > 0.5, `${p.path}: a tap plays the promo (play() ${g.result.value}; asked for after the tap; paused ${st.paused}, at ${st.t.toFixed(1)} s, readyState ${st.rs})`);
      }
    }
  }
  // ---- links between pages, sitemap, robots, llms
  const exists = h => { let x = h.replace(/^\//, ''); if (x === '' || x.endsWith('/')) x += 'index.html'; return read(x) != null; };
  for (const j of internal) { const [from, h] = JSON.parse(j); ok('links', exists(h), `${from}: link ${h} resolves`); }
  const sm = read('sitemap.xml') || '';
  const locs = [...sm.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);
  for (const s of ['', ...slugs]) ok('links', locs.includes(`${ORIGIN}/guides/${s ? s + '/' : ''}`), `sitemap lists /guides/${s ? s + '/' : ''}`);
  for (const l of locs) ok('links', l.startsWith(ORIGIN + '/') && exists(l.slice(ORIGIN.length)), `sitemap ${l} is a page that exists`);
  // dates (2026-12-11): every address carries a lastmod; a guide page's is the "built" day in its own hidden stamp
  const urls = [...sm.matchAll(/<url><loc>([^<]*)<\/loc>(?:<lastmod>([^<]*)<\/lastmod>)?<\/url>/g)];
  const today = (d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)(new Date());
  ok('links', urls.length === locs.length, `sitemap: every address is one <url> line (${urls.length} of ${locs.length})`);
  for (const [, l, d] of urls) {
    ok('links', /^\d{4}-\d{2}-\d{2}$/.test(d || '') && d <= today, `sitemap ${l} carries a date, not after today (${d})`);
    const m = l.match(/\/guides\/(?:([a-z0-9-]+)\/)?$/);
    if (m) { const s = srcOf(read(`guides/${m[1] ? m[1] + '/' : ''}index.html`) || ''); ok('links', s && s.built === d, `sitemap ${l}: its date is the page stamp's built day (${d} vs ${s && s.built})`); }
  }
  const rb = read('robots.txt') || '';
  ok('links', /^User-agent: \*$/m.test(rb) && /^Allow: \/$/m.test(rb) && !/^Disallow:\s*\S/m.test(rb) && rb.includes(`Sitemap: ${ORIGIN}/sitemap.xml`), 'robots.txt allows everything and names the sitemap');
  const ll = read('llms.txt') || '';
  ok('links', ll.startsWith('# Fieldstrip\n\n> Step-by-step cleaning guides for 1,300+ guns and growing.\n> ' + O.free + '\n'), 'llms.txt: the home headline and the free line');
  for (const s of slugs) ok('links', ll.includes(`(${ORIGIN}/guides/${s}/)`), `llms.txt lists /guides/${s}/`);
  const homeHtml = read('index.html') || '';
  ok('links', /<footer>[\s\S]*<a href="guides\/">GUIDES<\/a>[\s\S]*<\/footer>/.test(homeHtml), 'the home page footer links to /guides/');
} finally {
  try { ws.close(); } catch (e) {} chrome.kill(); server.close();
  await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch (e) {}
}
weights.sort((a, b) => b[2] - a[2]);
if (weights.length) note(`weight before a tap (KB, transferred): heaviest ${weights.slice(0, 3).map(x => `${x[0]} ${x[1]}px ${x[2].toFixed(1)}`).join(', ')}; lightest ${weights.slice(-1).map(x => `${x[0]} ${x[1]}px ${x[2].toFixed(1)}`)}; ${weights.length} page loads`);
for (const x of weights.filter(x => ['glock-19', 'ar-15', 'm17'].includes(x[0]))) note(`weight ${x[0]} ${x[1]}px: ${x[2].toFixed(1)} KB`);
const lens = [...titles.keys()].map(t => t.length).sort((a, b) => a - b);
note(`titles: ${titles.size}, length ${lens[0]}–${lens[lens.length - 1]} characters (median ${lens[lens.length >> 1]})`);
console.log(fail ? `${fail} guide page check(s) FAILED, ${pass} passed` : `All ${pass} guide page checks passed`);
process.exit(fail ? 1 : 0);
