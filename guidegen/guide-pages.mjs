// guide-pages.mjs — builds the /guides/ pages (Darren's order guide-pages-2026-12-10).
//
//   node guidegen/guide-pages.mjs --app <fieldstrip-app clone> --lib <fieldstrip-library clone> [--app-ref master] [--lib-ref main]
//
// Reads, read only and through `git show` at named commits: the app's committed catalog and page (www/index.html), and the
// library's committed shelf (index.json, guides/<id>.json). Reads guidegen/guide-capture.json (what the built app page showed
// for each row's gate, from guidegen/guide-shots.mjs) and the pictures it made (assets/guides/<row>.webp). Writes guides/**,
// sitemap.xml, robots.txt and llms.txt in this site folder, and the one "Popular guides" section of index.html (2026-12-11),
// and nothing anywhere else.
//
// ⛔ Words. A page carries the guide's own text (copied from the shelf JSON field by field, never retyped), the gate as the
// app showed it, catalog names, and the fixed lines of the order (FIXED below). Nothing else is a sentence. A citation is
// shown the way the app shows it: through the app's own citeShow/fsWhoShow/fsProhibits, taken out of the committed page and
// run as is (APP_FNS), and proved against a control before any page is written.
// ⛔ Stale pages. Every page carries, out of sight, the shelf version, the guide id and the commits it was built from
// (<meta name="fieldstrip-source">), so a later run can tell what moved. Re-run after guides change: see guidegen/README.md.
import { readSources, buildSet, FAMILIES, byRank, KINDS, refusedRows, stageLimit, STAGE_SIZE } from './guide-set.mjs';
import { appHelpers, stepParts, partHtml, partText, fsStepsOf, undrawable, restLists } from './lib/body.mjs';
export { appHelpers };
import { writeFileSync, readFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://fieldstripapp.com';
const APPLE = 'https://apps.apple.com/app/id6823353340';
const GOOGLE = 'https://play.google.com/store/apps/details?id=com.fieldstripllc.fieldstrip';
export const FIXED = {
  free: 'The full guide is free in the Fieldstrip app. It works offline, with no account.',
  quick: [
    ['Is my gun covered?', '1,300+ firearms and suppressors. If yours is missing, request it in the app, free.'],
    ['Does it work offline?', 'Yes. It goes online only when you ask it to.'],
    ['Do I need an account?', 'No. No sign-up, no email address, no trial clock.'],
    ['Is it free?', 'Every fieldstrip guide is free. Pro is a one-time purchase, not a subscription.'],
  ],
  // the order's own words, its plain apostrophes included
  notice: "Fieldstrip is a maintenance aid. It is not a substitute for your firearm's owner's manual or for professional gunsmithing. Always verify your firearm is unloaded before beginning any procedure. Intended for lawful owners aged 18 and over.",
  indexTop: 'These pages are previews. All 1,300+ guides are free in the app.',
  // (2026-12-19, Darren's order site-legal-fixes-2026-12-19 section 1c) the order's own words, the address a mail link
  makers: ['Manufacturers: questions about how your manual is quoted? Write to ', 'contact@fieldstripllc.com', '.'],
  seeApp: 'See the app',
  rest: 'What the rest of the guide covers',
  quickHead: 'Quick answers',
  soldier: (nm, twins) => `Fieldstrip files the ${nm} under its civilian twin, ${twins.map(t => 'the ' + t).join(', ')}. This is the civilian guide, written from the maker's own owner's manual. It is not a military manual or an official military procedure.`,
  // Darren 2026-12-10, on the samples: where the catalog gun's own name IS the issued name (M17 -> SIG Sauer M17), the
  // "civilian twin" sentence is replaced; pages where the names differ keep the order's original lines
  soldierSame: twin => `This is the guide for the civilian ${twin}, written from the maker's own owner's manual. It is not a military manual or an official military procedure.`,
  family: (n, nm) => `Fieldstrip has ${n} guides in this family. The steps below are from the ${nm} guide.`,
  heading: { gun: nm => `How to field strip and clean the ${nm}`, family: h => `How to field strip and clean ${h}`, soldier: nm => `How to field strip and clean the ${nm}` },
  title: nm => `${nm} field strip and cleaning guide | Fieldstrip`,
  // the straight answer, from the guide's own data: its walk's Clear and Strip steps are the field strip (the step that ends
  // the strip is the guide's own "field strip complete" branch); the shelf guides carry no tools list, so no tools line
  answer: (nm, n) => `The field strip in the ${nm} guide has ${n} steps.`,
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nameOf = c => c.mk + ' ' + c.md;

// the app's own citation helpers and the step drawing live in lib/body.mjs (shared with the look-alike rule in guide-set.mjs)

// ---- the page ----
const CSS = `:root{--ink:#101317;--panel:#191E23;--line:#2A3138;--amber:#F59E0B;--bone:#E8E6E1;--muted:#8B949C;--red:#E5675C;
--disp:"Arial Narrow","Roboto Condensed","Helvetica Neue",Arial,sans-serif;--mono:ui-monospace,"SF Mono",Consolas,"Liberation Mono",monospace;--body:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
*{margin:0;padding:0;box-sizing:border-box}
body{background:var(--ink);color:var(--bone);font-family:var(--body);font-size:16px;line-height:1.6}
a{color:var(--amber);text-decoration:none}a:hover{text-decoration:underline}
:focus-visible{outline:2px solid var(--amber);outline-offset:3px}
.plate{max-width:1020px;margin:0 auto;padding:0 16px}
header{border-bottom:1px solid var(--line)}
.dataplate{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 26px;padding-top:18px;padding-bottom:14px}
.wordmark{font-family:var(--disp);font-weight:700;font-size:25px;letter-spacing:.14em;color:var(--bone)}
.wordmark b{color:var(--amber);font-weight:700}.wordmark:hover{text-decoration:none}
.wordmark .mark{display:inline-block;height:1.05em;width:auto;vertical-align:-.2em;margin-right:.42em}
nav.site{margin-left:auto;display:flex;flex-wrap:wrap;gap:6px 20px}
nav.site a{font-family:var(--disp);font-weight:600;font-size:14px;letter-spacing:.16em;color:var(--muted);text-transform:uppercase}
nav.site a:hover{color:var(--amber);text-decoration:none}
.crumbs{font-family:var(--mono);font-size:12px;color:var(--muted);margin:18px 0 0;letter-spacing:.03em}
.crumbs a{color:var(--muted)}.crumbs a:hover{color:var(--amber)}
.top{display:grid;grid-template-columns:1fr;gap:0 40px;margin-top:14px}
h1{font-family:var(--disp);font-weight:700;font-size:clamp(30px,5vw,48px);line-height:1.05;letter-spacing:.01em;text-transform:uppercase}
.twin{color:var(--muted);margin-top:14px;max-width:640px}
.shot{margin:20px auto 0;width:min(240px,62vw)}
.shot img{display:block;width:100%;height:auto;aspect-ratio:480 / 1039;border:1px solid var(--line);border-radius:14px;background:var(--panel)}
.answer{margin-top:20px;font-size:18px;max-width:640px}
.answer+.free{margin-top:6px;color:var(--muted)}
.stores{display:flex;gap:12px;margin:18px 0 0}
.storebtn{flex:0 1 236px;min-width:0;min-height:60px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:10px 12px;font-family:var(--mono);text-align:center;color:var(--ink);background:var(--amber);border:1px solid var(--amber);border-radius:3px}
.storebtn:hover{background:#ffb020;text-decoration:none}
.storename{font-size:17px;font-weight:500;line-height:1.25;letter-spacing:.03em;white-space:nowrap}
.storefor{font-size:11.5px;line-height:1.3;letter-spacing:.06em;white-space:nowrap}
@media(max-width:351px){.stores{flex-direction:column}.storebtn{flex:none}}
@media(min-width:760px){.top{grid-template-columns:300px 1fr;grid-template-areas:"shot head" "shot twin" "shot answer" "shot free" "shot stores" "shot rest";align-content:start}
 .top h1{grid-area:head}.top .twin{grid-area:twin}.top .shot{grid-area:shot;width:300px;margin:6px 0 0}.top .answer{grid-area:answer}.top .free{grid-area:free}.top .stores{grid-area:stores}}
section{margin-top:44px}
h2{font-family:var(--disp);font-weight:700;font-size:26px;letter-spacing:.04em;text-transform:uppercase;margin-bottom:12px}
.k{font-family:var(--mono);font-size:11.5px;letter-spacing:.12em;color:var(--amber);text-transform:uppercase}
.gate{border:1px solid var(--line);border-left:3px solid var(--red);background:var(--panel);border-radius:4px;padding:16px 18px;max-width:720px}
.gate h3{font-size:19px;margin:4px 0 8px}
.gate li{margin:8px 0 0 18px}.gate li .s{display:block;color:var(--muted);font-size:14.5px}
.intro{color:var(--muted);max-width:720px;margin:18px 0 0}
ol.steps{list-style:none;max-width:720px}
ol.steps>li{border-top:1px solid var(--line);padding:18px 0 6px}
ol.steps h3{font-size:20px;line-height:1.3;margin:4px 0 8px}
.body p,.body blockquote{margin:0 0 10px}
.body .act{font-weight:600;font-size:17px}
.body .caution{border-left:3px solid var(--amber);padding-left:10px}
.body .aside{color:var(--muted);font-size:15px}
.body .warn{color:var(--red)}
.body .warn cite{display:block;font-style:normal;font-family:var(--mono);font-size:12px;color:var(--muted);margin-top:4px}
.body .src{border-left:3px solid var(--line);padding:2px 0 2px 12px;color:var(--bone)}
.body .src p{margin:0;font-style:italic}
.body .src cite{display:block;font-style:normal;font-family:var(--mono);font-size:12px;color:var(--muted);margin-top:4px}
.body .no{border-left-color:var(--red)}.body .noh{font-family:var(--mono);font-size:12px;letter-spacing:.1em;color:var(--red);text-transform:uppercase}
.rest{max-width:720px;margin-left:22px}.rest li{margin:4px 0}
.restk{margin:16px 0 4px}
.quick p{max-width:720px;margin:0 0 10px}.quick b{color:var(--bone)}
.reel{border:1px solid var(--line);background:var(--panel);border-radius:4px;overflow:hidden;max-width:720px}
.reel video{display:block;width:100%;height:auto;aspect-ratio:16 / 9;background:var(--panel)}
.notice{max-width:720px;color:var(--muted);font-size:14.5px;border-left:3px solid var(--amber);padding:12px 16px;background:var(--panel);border-radius:0 4px 4px 0}
.more ul{list-style:none;display:flex;flex-wrap:wrap;gap:8px 22px;max-width:900px}
.links{margin-top:30px;font-family:var(--mono);font-size:13px;display:flex;flex-wrap:wrap;gap:8px 24px}
.lead{margin-top:16px;max-width:680px;font-size:18px}
.idx ul{list-style:none;columns:2 300px;column-gap:30px;max-width:900px}.idx li{margin:4px 0;break-inside:avoid}
.idx .sub{color:var(--muted);font-size:14px}
footer{margin-top:64px;border-top:1px solid var(--line);padding:24px 0 36px}
.footrow{display:flex;flex-wrap:wrap;gap:10px 30px;font-family:var(--mono);font-size:12px;color:var(--muted);letter-spacing:.04em}
.footrow a{color:var(--muted)}.footrow a:hover{color:var(--amber)}
.tmline{max-width:700px;margin-top:14px;font-size:11.5px;line-height:1.6;color:var(--muted)}`;

// the index only (2026-12-11): kinds grouped by maker, in two columns where there is room; the maker's name in the same mono
// label style the pages already use (.k)
const IDX_CSS = `
.idx .mks{columns:2 300px;column-gap:30px;max-width:900px}.idx .mk{break-inside:avoid;margin:0 0 14px}
.idx .mk h3{font-family:var(--mono);font-size:11.5px;font-weight:400;letter-spacing:.12em;color:var(--muted);text-transform:uppercase;margin:0 0 2px}
.idx .mk ul{columns:auto;max-width:none}`;

const MARK = '<svg class="mark" viewBox="0 0 184 122" aria-hidden="true" focusable="false"><rect x="52" y="0" width="132" height="30" rx="9" fill="#3E4652"/><rect x="62" y="8" width="5" height="14" rx="2" fill="#14161A"/><rect x="73" y="8" width="5" height="14" rx="2" fill="#14161A"/><rect x="84" y="8" width="5" height="14" rx="2" fill="#14161A"/><rect x="26" y="46" width="132" height="30" rx="9" fill="#E8A33D"/><path d="M40.220 53.110H55.980C60.249 53.110 63.710 56.571 63.710 60.840C63.710 65.109 60.249 68.570 55.980 68.570H40.220C35.951 68.570 32.490 65.109 32.490 60.840C32.490 56.571 35.951 53.110 40.220 53.110Z" fill="#121418"/><rect x="0" y="92" width="132" height="30" rx="9" fill="#3E4652"/><polygon points="93.36,99.35 97.69,99.35 93.98,114.35 89.65,114.35" fill="#121418"/><polygon points="102.63,99.35 106.96,99.35 103.25,114.35 98.92,114.35" fill="#121418"/><polygon points="111.91,99.35 116.24,99.35 112.53,114.35 108.20,114.35" fill="#121418"/></svg>';
// the home page's own header, nav and footer, with its in-page anchors pointed at the home page
const HEADER = `<header>
  <div class="plate dataplate">
    <a class="wordmark" href="/" aria-label="Fieldstrip home">${MARK}FIELD<b>STRIP</b></a>
    <nav class="site">
      <a href="/#product">What it does</a>
      <a href="/#capability">What&rsquo;s covered</a>
      <a href="/#pricing">Free and Pro</a>
      <a href="/#privacy">Privacy</a>
      <a href="/#request">Request a gun</a>
      <a href="/#company">Who makes it</a>
      <a href="/support.html">Support</a>
    </nav>
  </div>
</header>`;
const FOOTER = `<footer>
  <div class="plate footrow">
    <span>© 2026 FIELDSTRIP L.L.C.</span>
    <span>LAKE HAVASU CITY, ARIZONA, USA</span>
    <a href="mailto:contact@fieldstripllc.com">CONTACT@FIELDSTRIPLLC.COM</a>
    <a href="/guides/">GUIDES</a>
    <a href="/privacy.html">PRIVACY POLICY</a>
    <a href="/terms.html">TERMS</a>
    <a href="/support.html">SUPPORT</a>
  </div>
  <div class="plate"><p class="tmline">iPhone and iPad are trademarks of Apple Inc., registered in the U.S. and other countries. App Store is a service mark of Apple Inc. Android and Google Play are trademarks of Google LLC.</p></div>
  <div class="plate"><p class="tmline">__AFFIL__</p></div>
</footer>`;
// (2026-12-19, Darren's order site-legal-fixes-2026-12-19 section 1a) under the trademark line, the app's own not-affiliated
// sentence from its gun picker (<div class="catnote">), copied out of the committed app page at build time, its HTML kept
export function affilOf(page) {
  const m = page.match(/<div class="catnote">(Manufacturer and model names identify[^<]*)<\/div>/g);
  if (!m || m.length !== 1) throw new Error('the app page does not carry the not-affiliated sentence exactly once');
  return m[0].replace(/^<div class="catnote">/, '').replace(/<\/div>$/, '');
}
const STORES = (cls = '') => `<div class="stores${cls}">
    <a class="storebtn" href="${APPLE}" aria-label="Fieldstrip on the App Store"><span class="storename">App Store</span><span class="storefor">iPhone and iPad</span></a>
    <a class="storebtn" href="${GOOGLE}" aria-label="Fieldstrip on Google Play"><span class="storename">Google Play</span><span class="storefor">Android</span></a>
  </div>`;
const head = ({ title, desc, url, source, ld, css = '' }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<meta name="apple-itunes-app" content="app-id=6823353340">
<meta name="fieldstrip-source" content="${esc(JSON.stringify(source))}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>${CSS}${css}</style>
</head>
<body>
${HEADER}
<main class="plate">`;
const tail = `</main>
${FOOTER}
</body>
</html>
`;

function webpSize(file) {
  const b = readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error(file + ' is not a WebP');
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)]; }
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  throw new Error(file + ': unknown WebP kind ' + kind);
}

export function build({ app, appRef = 'master', lib, libRef = 'main', out = SITE, stage }) {
  const src = readSources({ app, appRef, lib, libRef });
  const cap = JSON.parse(readFileSync(join(SITE, 'guidegen', 'guide-capture.json'), 'utf8'));
  // (2026-12-12, Darren's order guide-pages-all-2026-12-12 section 1) the pages go live in stages: --stage n builds the gun pages
  // live at LIVE_BASE (1168f2f since 2026-12-15) plus the first n x STAGE_SIZE new ones by rank; --stage all builds every row. The index's hidden stamp names
  // the stage, so the check derives the same set
  const limit = stageLimit(stage);
  const S = buildSet(src, { site: SITE, refused: refusedRows(cap), limit });
  const page = execGitShow(app, src.appCommit, 'www/index.html');
  const H = appHelpers(page);
  const AFFIL = affilOf(page);
  const url = slug => `${ORIGIN}/guides/${slug}/`;
  const bySlug = new Map(S.pages.map(p => [p.slug, p]));
  const gunPageOf = new Map(S.pages.filter(p => p.kind === 'gun').map(p => [p.row.i, p]));
  const famPage = slug => S.pages.find(p => p.kind === 'family' && p.slug === slug);
  const written = [];
  // ---- "Related guides" (Darren's order site-links-fonts-2026-12-11, item 3), derived from the catalog, never typed ----
  // gun page: its family page, then the other gun pages by the same maker, then the other gun pages in the same family or
  // of the same kind (the catalog's group), each part in the house ranking; at least RELATED_MIN, at most RELATED_MAX.
  // family page: the other family pages (its own gun pages stay listed above it, as before).
  // issued-name page: the gun page of the row it shows, its family page, then the other issued-name pages that share a row
  // with it, then those in its family.
  const gunPages = S.pages.filter(q => q.kind === 'gun'), famPages = S.pages.filter(q => q.kind === 'family'), soldierPages = S.pages.filter(q => q.kind === 'soldier');
  const relatedOf = p => {
    const fam = p.familySlug ? famPage(p.familySlug) : null;
    let list;
    if (p.kind === 'gun') {
      const others = gunPages.filter(q => q !== p);
      list = [fam, ...others.filter(q => q.row.mk === p.row.mk),
        ...others.filter(q => q.row.mk !== p.row.mk && ((p.family && p.family.test(q.row)) || q.row.gp === p.row.gp))];
    } else if (p.kind === 'family') list = famPages.filter(q => q !== p);
    else {
      const rows = new Set(p.twins.map(t => t.i));
      list = [gunPageOf.get(p.show.i), fam, ...soldierPages.filter(q => q !== p && q.twins.some(t => rows.has(t.i))),
        ...soldierPages.filter(q => q !== p && p.familySlug && q.familySlug === p.familySlug)];
    }
    list = [...new Set(list.filter(Boolean))].filter(q => q !== p);
    if (p.kind === 'gun') {
      list = list.slice(0, RELATED_MAX);
      // where the gun pages run out before the minimum (the three shotgun pages: two other shotgun gun pages and the pump
      // family page), the issued-name pages fill it, to the minimum and no further, in the same order: the same maker first,
      // then the same family or kind, each by the house ranking of the row the page shows
      if (list.length < RELATED_MIN) {
        const sp = soldierPages.filter(q => !list.includes(q)).sort((a, b) => byRank(a.show, b.show));
        const fill = [...sp.filter(q => q.show.mk === p.row.mk), ...sp.filter(q => q.show.mk !== p.row.mk && ((p.family && p.family.test(q.show)) || q.show.gp === p.row.gp))];
        list = [...new Set([...list, ...fill])].slice(0, RELATED_MIN);
      }
      if (list.length < RELATED_MIN) throw new Error(`gun page ${p.slug}: only ${list.length} related pages`);
    }
    return list;
  };

  for (const p of S.pages) {
    const c = p.show, g = src.guide(p.guideId), shot = cap.rows[c.i];
    if (!shot) throw new Error(`no picture or gate captured for ${c.i}: run guidegen/guide-shots.mjs first`);
    if (shot.guideId !== p.guideId) throw new Error(`capture for ${c.i} was taken of guide ${shot.guideId}, the shelf now routes ${p.guideId}: re-shoot`);
    // (2026-12-15, fixed-gun-pages section 3) a row no page live at LIVE_BASE showed must carry guide-shots' proof that the
    // screen walked the row's own published guide, not a stand-in
    if (!S.sel.liveShown.has(c.i) && !(shot.proof && shot.proof.ok === true)) throw new Error(`capture for ${c.i} carries no proof that the screen showed its own published guide: re-shoot`);
    const pic = join(SITE, shot.picture); if (!existsSync(pic)) throw new Error('picture missing: ' + shot.picture);
    const [pw, ph] = webpSize(pic);
    for (const t of [g.cleanIntro, ...g.steps.flatMap(s => [s.title, s.action, s.prose, s.caution, s.aside, s.quote, s.warn, s.no && s.no.q])])
      if (typeof t === 'string' && (/<[a-z\/!]/i.test(t) || /&[a-z#0-9]+;/i.test(t))) throw new Error(`guide ${p.guideId} carries markup in its text; this generator copies plain text only`);
    const nm = nameOf(c);
    const strip = g.steps.filter(s => s.phase === 'Clear' || s.phase === 'Strip').length;
    const label = p.kind === 'gun' ? nm : p.kind === 'family' ? p.family.name : p.name;
    const h1 = p.kind === 'gun' ? FIXED.heading.gun(nm) : p.kind === 'family' ? FIXED.heading.family(p.family.heading) : FIXED.heading.soldier(p.name);
    const title = FIXED.title(label);
    const answer = FIXED.answer(nm, strip);
    const desc = answer + ' ' + FIXED.free;
    const sq = x => String(x).toLowerCase().replace(/[\s-]+/g, '');
    const same = p.kind === 'soldier' ? p.twins.filter(t => sq(t.md) === sq(p.name)).length : 0;
    if (same && (same !== p.twins.length || p.twins.length !== 1)) throw new Error(`soldier page ${p.name}: its rows are ${p.twins.map(nameOf).join(', ')}, some named ${p.name} and some not; no ruled wording covers that`);
    const twinLine = p.kind === 'soldier' ? (same ? FIXED.soldierSame(nameOf(p.twins[0])) : FIXED.soldier(p.name, p.twins.map(nameOf))) : p.kind === 'family' ? FIXED.family(p.count, nm) : null;
    // the guide's own phases decide field strip against cleaning: Clear and Strip steps are the field strip (the app walks
    // them first, then the cleaning screens: measured on all 61 shown rows, the app's "STEP 1 / N" is this count plus the
    // guide's cleaning screens); Clean-phase steps are cleaning. The page shows the first three field-strip steps, numbers
    // the rest of the field strip on from 4 so the list ends at the answer's count, and lists the cleaning unnumbered.
    // (2026-12-11) the guide's Inspect and Reassemble steps, which no page met before, are listed the same way, under their
    // own phase names (lib/body.mjs restLists)
    const fsSteps = fsStepsOf(g);
    const cannot = undrawable(g, H); if (cannot) throw new Error(`guide ${p.guideId}: ${cannot}`);
    const shown = fsSteps.slice(0, 3), rest = fsSteps.slice(3);
    if (shown.length + rest.length !== strip) throw new Error('field strip count does not add up for ' + p.guideId);
    const after = restLists(g);
    const fam = p.familySlug && p.kind !== 'family' ? famPage(p.familySlug) : null;
    const alt = `The ${nm} guide open in the Fieldstrip app, on its first step`;
    const crumbs = [['Fieldstrip', '/'], ['Guides', '/guides/'], ...(fam ? [[fam.label, `/guides/${fam.slug}/`]] : []), [label, null]];
    const stepsLd = shown.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: stepParts(g, s, H).map(partText).join(' ') }));
    const ld = { '@context': 'https://schema.org', '@graph': [
      { '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, h], i) => ({ '@type': 'ListItem', position: i + 1, name: n, ...(h ? { item: ORIGIN + h } : {}) })) },
      { '@type': 'HowTo', name: h1, description: desc, image: ORIGIN + '/' + shot.picture, step: stepsLd },
      { '@type': 'FAQPage', mainEntity: FIXED.quick.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } ] };
    const source = { shelf: src.shelf, guide: p.guideId, row: c.i, app: src.appCommit, lib: src.libCommit, picture: shot.pictureSha256.slice(0, 16), kind: p.kind, built: '__BUILT__' };
    let h = head({ title, desc, url: url(p.slug), source, ld });
    h += `
  <p class="crumbs">${crumbs.map(([n, hr]) => hr ? `<a href="${hr}">${esc(n)}</a>` : `<span aria-current="page">${esc(n)}</span>`).join(' / ')}</p>
  <div class="top">
    <h1>${esc(h1)}</h1>
${twinLine ? `    <p class="twin">${esc(twinLine)}</p>\n` : ''}    <figure class="shot"><img src="/${shot.picture}" width="${pw}" height="${ph}" alt="${esc(alt)}"></figure>
    <p class="answer">${esc(answer)}</p>
    <p class="free">${esc(FIXED.free)}</p>
    ${STORES()}
  </div>

  <section class="steps-sec">
    <div class="gate">
      <span class="k">Safety gate</span>
      <h3>${esc(shot.gateHead)}</h3>
      <ul>
${shot.gate.map(x => `        <li><span class="t">${esc(x.t)}</span>${x.s ? `<span class="s">${esc(x.s)}</span>` : ''}</li>`).join('\n')}
      </ul>
    </div>
${g.cleanIntro ? `    <p class="intro">${esc(g.cleanIntro)}</p>\n` : ''}    <ol class="steps">
${shown.map((s, i) => `      <li data-step="${i}"><span class="k">Step ${i + 1} \u00b7 ${esc(s.phase)}</span>
        <h3>${esc(s.title)}</h3>
        <div class="body">${stepParts(g, s, H).map(partHtml).join('')}</div>
      </li>`).join('\n')}
    </ol>
  </section>

  <section>
    <h2>${esc(FIXED.rest)}</h2>
${rest.length ? `    <ol class="rest" start="4">\n${rest.map(s => `      <li>${esc(s.title)}</li>`).join('\n')}\n    </ol>\n` : ''}${after.map(([lab, items]) => `    <p class="k restk">${esc(lab)}</p>\n    <ul class="rest">\n${items.map(x => `      <li>${esc(x)}</li>`).join('\n')}\n    </ul>\n`).join('')}${(g.deepSteps || []).length ? `    <p class="k restk">Deep Clean</p>\n    <ul class="rest">\n${g.deepSteps.map(s => `      <li>${esc(s.title)}</li>`).join('\n')}\n    </ul>\n` : ''}  </section>

  <section>
    ${STORES()}
    <p class="free" style="margin-top:12px">${esc(FIXED.free)}</p>
  </section>

  <section class="quick">
    <h2>${esc(FIXED.quickHead)}</h2>
${FIXED.quick.map(([q, a]) => `    <p><b>${esc(q)}</b> ${esc(a)}</p>`).join('\n')}
  </section>

  <section>
    <p class="k" style="margin-bottom:8px">${esc(FIXED.seeApp)}</p>
    <div class="reel"><video controls muted playsinline preload="none" poster="/assets/fieldstrip-home-poster.jpg" src="/assets/fieldstrip-home-3min.mp4"></video></div>
  </section>

  <section>
    <p class="notice">${esc(FIXED.notice)}</p>
  </section>
`;
    const more = p.kind === 'family' ? p.links.map(id => gunPageOf.get(id)).filter(Boolean)
      : p.kind === 'soldier' ? p.twins.map(t => gunPageOf.get(t.i)).filter(Boolean) : [];
    if (more.length) h += `
  <section class="more">
    <p class="k" style="margin-bottom:8px">${p.kind === 'family' ? esc(p.family.name) : 'Civilian twin'}</p>
    <ul>
${more.map(q => `      <li><a href="/guides/${q.slug}/">${esc(q.label)}</a></li>`).join('\n')}
    </ul>
  </section>
`;
    const related = relatedOf(p);
    if (related.length) h += `
  <section class="more related">
    <p class="k" style="margin-bottom:8px">Related guides</p>
    <ul>
${related.map(q => `      <li><a href="/guides/${q.slug}/">${esc(q.label)}</a></li>`).join('\n')}
    </ul>
  </section>
`;
    h += `
  <p class="links"><a href="/guides/">All guides</a>${fam ? ` <a href="/guides/${fam.slug}/">${esc(fam.label)}</a>` : ''} <a href="/">Fieldstrip home</a></p>
${tail}`;
    written.push({ path: `guides/${p.slug}/index.html`, html: h, page: p });
  }

  // D. the index
  const groups = KINDS;
  const li = q => `      <li><a href="/guides/${q.slug}/">${esc(q.label)}</a>${q.kind === 'soldier' ? ` <span class="sub">(${esc(q.twins.map(nameOf).join(', '))})</span>` : ''}</li>`;
  const idxTitle = 'Field strip and cleaning guides | Fieldstrip';
  const idxLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Fieldstrip', item: ORIGIN + '/' }, { '@type': 'ListItem', position: 2, name: 'Guides' }] }] };
  // (2026-12-11, at about 250 gun pages) each kind is grouped by maker: makers A to Z, each maker's guns A to Z, under the
  // maker's catalog name; the style for that is the index's own (IDX_CSS), so no other page's bytes change
  const az = (a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
  let ih = head({ title: idxTitle, desc: FIXED.indexTop, url: ORIGIN + '/guides/', source: { shelf: src.shelf, app: src.appCommit, lib: src.libCommit, kind: 'index', stage: { stage: String(stage), stageSize: STAGE_SIZE, newGunPages: limit }, built: '__BUILT__' }, ld: idxLd, css: IDX_CSS });
  // (2026-12-12, section 3) at over a thousand links the index keeps its grouping (kind, then maker) and gets jump links at the
  // top: one per heading below it, each the heading's own word, in the page's own link-row style (.links)
  const kindsOn = groups.filter(gp => S.pages.some(p => p.kind === 'gun' && p.row.gp === gp));
  const secId = h => h.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const jumps = [...kindsOn, 'By family', 'By issued name'];
  ih += `
  <p class="crumbs"><a href="/">Fieldstrip</a> / <span aria-current="page">Guides</span></p>
  <h1 style="margin-top:14px">Guides</h1>
  <p class="lead">${esc(FIXED.indexTop)}</p>
  ${STORES()}
  <p class="links jump">${jumps.map(h => `<a href="#${secId(h)}">${esc(h)}</a>`).join(' ')}</p>
${groups.map(gp => { const ps = S.pages.filter(p => p.kind === 'gun' && p.row.gp === gp); if (!ps.length) return '';
    const makers = [...new Set(ps.map(p => p.row.mk))].sort(az);
    return `
  <section class="idx" id="${secId(gp)}">
    <h2>${gp}</h2>
    <div class="mks">
${makers.map(mk => `      <div class="mk"><h3>${esc(mk)}</h3>
        <ul>
${ps.filter(p => p.row.mk === mk).sort((a, b) => az(a.label, b.label)).map(q => '  ' + li(q)).join('\n')}
        </ul>
      </div>`).join('\n')}
    </div>
  </section>`; }).join('')}
  <section class="idx" id="by-family">
    <h2>By family</h2>
    <ul>
${S.pages.filter(p => p.kind === 'family').map(li).join('\n')}
    </ul>
  </section>
  <section class="idx" id="by-issued-name">
    <h2>By issued name</h2>
    <ul>
${S.pages.filter(p => p.kind === 'soldier').map(li).join('\n')}
    </ul>
  </section>
  <section>
    <p>${esc(FIXED.makers[0])}<a href="mailto:${FIXED.makers[1]}">${FIXED.makers[1]}</a>${esc(FIXED.makers[2])}</p>
  </section>
${tail}`;
  written.push({ path: 'guides/index.html', html: ih, page: null });

  // the machines' files
  // dates (2026-12-11): a page's "built" (in its hidden stamp) and its sitemap lastmod are the day its visible page last
  // changed: the day of this run when the page differs from the one committed at HEAD (the stamp set aside), else the date
  // the committed page already carries (or, before stamps carried one, the date of the commit that last touched it). The
  // home, support, privacy and terms pages, which this generator does not build (save the home page's Popular guides), take
  // the day of this run when they differ from HEAD, else the date of the last commit that touched them.
  const siteGit = a => { try { return execFileSync('git', ['-C', SITE, ...a], { maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return null; } };
  const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const lf = s => s.replace(/\r\n/g, '\n');
  const stampless = s => lf(s).replace(/<meta name="fieldstrip-source" content="[^"]*">/, '');
  const lastCommitDay = path => (siteGit(['log', '-1', '--format=%cs', 'HEAD', '--', path]) || '').trim();
  for (const w of written) {
    if (w.html.split('__AFFIL__').length !== 2) throw new Error(w.path + ': the footer\'s not-affiliated mark is not there exactly once');
    w.html = w.html.replace('__AFFIL__', () => AFFIL);
    if (w.html.split('__BUILT__').length !== 2) throw new Error(w.path + ': the stamp\'s date mark is not there exactly once');
    const prev = siteGit(['show', 'HEAD:' + w.path]);
    let built = today;
    if (prev != null && stampless(prev) === stampless(w.html)) {
      const m = prev.match(/<meta name="fieldstrip-source" content="([^"]*)">/);
      const ps = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : {};
      built = ps.built || lastCommitDay(w.path) || today;
    }
    w.built = built; w.html = w.html.replace('__BUILT__', () => built);
  }
  writePopular(S, out);
  const fileDay = path => { const prev = siteGit(['show', 'HEAD:' + path]); return prev != null && lf(prev) === lf(readFileSync(join(out, path), 'utf8')) ? lastCommitDay(path) || today : today; };
  const day = new Map(written.map(w => ['/' + w.path.replace(/index\.html$/, ''), w.built]));
  for (const [u, path] of [['/', 'index.html'], ['/support.html', 'support.html'], ['/privacy.html', 'privacy.html'], ['/terms.html', 'terms.html']]) day.set(u, fileDay(path));
  const all = ['/', '/guides/', ...S.pages.map(p => `/guides/${p.slug}/`), '/support.html', '/privacy.html', '/terms.html'];
  if (!all.every(u => /^\d{4}-\d{2}-\d{2}$/.test(day.get(u) || ''))) throw new Error('a sitemap address has no date: ' + all.filter(u => !day.get(u)).join(', '));
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map(u => `  <url><loc>${ORIGIN}${u}</loc><lastmod>${day.get(u)}</lastmod></url>`).join('\n')}\n</urlset>\n`;
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;
  const homeHeadline = 'Step-by-step cleaning guides for 1,300+ guns and growing.';
  const llms = `# Fieldstrip\n\n> ${homeHeadline}\n> ${FIXED.free}\n\n` +
    groups.map(gp => { const ps = S.pages.filter(p => p.kind === 'gun' && p.row.gp === gp); return ps.length ? `## ${gp}\n\n${ps.map(p => `- [${FIXED.heading.gun(p.label)}](${url(p.slug)})`).join('\n')}\n\n` : ''; }).join('') +
    `## By family\n\n${S.pages.filter(p => p.kind === 'family').map(p => `- [${FIXED.heading.family(p.family.heading)}](${url(p.slug)})`).join('\n')}\n\n` +
    `## By issued name\n\n${S.pages.filter(p => p.kind === 'soldier').map(p => `- [${FIXED.heading.soldier(p.name)}](${url(p.slug)})`).join('\n')}\n\n` +
    `## Index\n\n- [Guides](${ORIGIN}/guides/)\n`;

  // write: the guides folder is this generator's alone, so it is rebuilt whole (a page whose row left the set goes with it)
  const gdir = join(out, 'guides');
  if (existsSync(gdir)) rmSync(gdir, { recursive: true });
  for (const w of written) { mkdirSync(dirname(join(out, w.path)), { recursive: true }); writeFileSync(join(out, w.path), w.html); }
  writeFileSync(join(out, 'sitemap.xml'), sitemap);
  writeFileSync(join(out, 'robots.txt'), robots);
  writeFileSync(join(out, 'llms.txt'), llms);
  // the pictures no page uses any more are not served
  const used = new Set(S.pages.map(p => cap.rows[p.show.i].picture));
  for (const f of readdirSync(join(SITE, 'assets', 'guides'))) if (!used.has('assets/guides/' + f)) rmSync(join(SITE, 'assets', 'guides', f));
  return { src, S, written, H };
}

// ---- the home page's "Popular guides" (Darren's order site-links-fonts-2026-12-11, item 2) ----
// The 12 highest-ranked gun pages by the same house ranking that chose the pages (buildSet keeps the gun pages in that
// order), each link's text the page's gun name and nothing else, then one link "All guides". The block is written into
// index.html in place of the one already there, or, the first time, directly before the "What it does" section.
export const POPULAR_N = 12;
export const RELATED_MIN = 4, RELATED_MAX = 8;
// (2026-12-11, Darren's order guide-pages-250-2026-12-11 section 4) the list is no longer the top of the ranking: it is these
// twelve, in this order. A named gun is the gun page whose maker is the catalog's maker and whose model (a bracket set aside)
// is the name; where none is exactly that, the highest-ranked gun page whose model starts with the name and a space (the
// catalog has no plain "P320", "10/22" or "870" row). A family pick is the highest-ranked gun page in that family. Where a
// pick has no page, the next-ranked gun page of the same kind not already listed takes its place (popularPicks says which).
export const POPULAR = [
  { want: 'Glock 19', mk: 'Glock', md: '19', gp: 'Pistols' }, { want: 'Glock 17', mk: 'Glock', md: '17', gp: 'Pistols' },
  { want: 'Glock 43X', mk: 'Glock', md: '43X', gp: 'Pistols' }, { want: 'SIG P320', mk: 'SIG Sauer', md: 'P320', gp: 'Pistols' },
  { want: 'SIG P365', mk: 'SIG Sauer', md: 'P365', gp: 'Pistols' }, { want: 'Beretta 92FS', mk: 'Beretta', md: '92FS', gp: 'Pistols' },
  { want: 'the highest-ranked 1911 with a page', family: '1911', gp: 'Pistols' },
  { want: 'the highest-ranked AR-15 with a page', family: 'ar-15', gp: 'Rifles' },
  { want: 'Ruger 10/22', mk: 'Ruger', md: '10/22', gp: 'Rifles' }, { want: 'Remington 870', mk: 'Remington', md: '870', gp: 'Shotguns' },
  { want: 'Mossberg 500', mk: 'Mossberg', md: '500', gp: 'Shotguns' },
  { want: 'the highest-ranked suppressor with a page', family: 'suppressor', gp: 'Suppressors' },
];
export function popularPicks(S) {
  // (2026-12-12, Darren's order guide-pages-all-2026-12-12 section 3: "The Popular guides list on the home page does not
  // change") worked out over the gun pages live at LIVE_BASE (6b07512, where the twelve went live), so a new page that ranks
  // higher than a pick (the caps are off) cannot move it. (2026-12-15) The live base moved to 1168f2f; the twelve stay worked out
  // over the gun pages live at POPULAR_BASE (6b07512), the set they were picked from
  const guns = S.pages.filter(p => p.kind === 'gun' && S.sel.popularIds.has(p.row.i));   // in the house ranking already
  const bare = md => String(md).replace(/\s*\([^)]*\)/g, '').trim();
  const out = [];
  for (const w of POPULAR) {
    let page = null, how = '';
    if (w.family) { const f = S.families.find(x => x.slug === w.family); page = f && guns.find(p => f.test(p.row)); how = page ? 'the highest-ranked gun page in the family' : ''; }
    else {
      const mine = guns.filter(p => p.row.mk === w.mk);
      page = mine.find(p => bare(p.row.md) === w.md); how = page ? 'exact' : '';
      if (!page) { page = mine.find(p => bare(p.row.md).startsWith(w.md + ' ')); how = page ? 'the highest-ranked gun page whose model starts with "' + w.md + '"' : ''; }
    }
    if (page && out.some(o => o.page === page)) page = null;
    if (!page) { page = guns.find(p => p.row.gp === w.gp && !out.some(o => o.page === p)); how = 'no page for it: the next-ranked ' + w.gp.toLowerCase().replace(/s$/, '') + ' page in its place'; }
    if (!page) throw new Error('no gun page at all for the popular pick ' + w.want);
    out.push({ want: w.want, page, how });
  }
  return out;
}
export function popularBlock(S) {
  const top = popularPicks(S).map(x => x.page);
  if (top.length !== POPULAR_N) throw new Error(`only ${top.length} gun pages for the home page's ${POPULAR_N} popular guides`);
  return `  <section id="popular">
    <h2>Popular guides</h2>
    <div class="rule"></div>
    <ul class="poplist">
${top.map(p => `      <li><a href="guides/${p.slug}/">${esc(p.label)}</a></li>`).join('\n')}
    </ul>
    <p class="popall"><a href="guides/">All guides</a></p>
  </section>

`;
}
function writePopular(S, out) {
  const file = join(out, 'index.html');
  const raw = readFileSync(file, 'utf8'), eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let home = raw.replace(/\r\n/g, '\n');
  const block = popularBlock(S), was = home.match(/ {2}<section id="popular">\n[\s\S]*?\n {2}<\/section>\n\n/g) || [];
  if (was.length > 1) throw new Error('index.html holds the Popular guides section more than once');
  if (was.length) home = home.replace(was[0], () => block);
  else {
    const at = '  <section id="product">\n';
    if (home.split(at).length !== 2) throw new Error('index.html: the "What it does" section was not found exactly once');
    home = home.replace(at, () => block + at);
  }
  writeFileSync(file, home.replace(/\n/g, eol));
}

function execGitShow(dir, commit, path) {
  return execFileSync('git', ['-C', dir, 'show', commit + ':' + path], { maxBuffer: 1 << 30 }).toString();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  try {
    const r = build({ app: arg('--app'), appRef: arg('--app-ref', 'master'), lib: arg('--lib'), libRef: arg('--lib-ref', 'main'), stage: arg('--stage') });
    const k = {}; for (const p of r.S.pages) k[p.kind] = (k[p.kind] || 0) + 1;
    console.log(`built ${r.written.length} pages (${Object.entries(k).map(x => x.join(' ')).join(', ')}, index 1) from app ${r.src.appCommit.slice(0, 8)} and shelf v${r.src.shelf} (library ${r.src.libCommit.slice(0, 8)}); sitemap.xml, robots.txt, llms.txt`);
    console.log('no page: ' + r.S.noPage.map(n => n.name).join(', '));
    // --report <file>: which rows were chosen and why, which were skipped and why, what is left for the next batch, the
    // family pages added and not added, and how each Popular guide was resolved (for the order's report; not served)
    const rep = arg('--report');
    if (rep) {
      const nm = c => c.mk + ' ' + c.md, sel = r.S.sel;
      writeFileSync(rep, JSON.stringify({
        app: r.src.appCommit, lib: r.src.libCommit, shelf: r.src.shelf,
        stage: arg('--stage'), limit: sel.limit,
        chosen: sel.chosen.map(c => ({ row: c.i, name: nm(c), slug: sel.slug.get(c.i), kind: c.gp, tier: c.tr, family: sel.famKey(c), live: sel.liveIds.has(c.i), why: sel.why.get(c.i) })),
        skipped: sel.skipped.map(x => ({ row: x.row.i, name: nm(x.row), kind: x.row.gp, tier: x.row.tr, family: sel.famKey(x.row), skip: x.kind, why: x.why })),
        left: sel.left.map(c => ({ row: c.i, name: nm(c), kind: c.gp, tier: c.tr })),
        families: r.S.families.map(f => ({ slug: f.slug, name: f.name, added: !!f.added, key: f.key || null })),
        noFamily: r.S.noFamily,
        popular: popularPicks(r.S).map(x => ({ want: x.want, slug: x.page.slug, name: x.page.label, how: x.how })),
      }, null, 1) + '\n');
      console.log('selection report: ' + rep);
    }
  } catch (e) { console.log('REFUSED: ' + e.message); process.exit(2); }
}
