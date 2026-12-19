// guide-set.mjs — which guide pages exist, derived every run (Darren's order guide-pages-2026-12-10, sections 1 and 5).
// Read only: the app's committed catalog (CATALOG in www/index.html at an app commit) and the library's committed shelf
// (index.json and guides/<id>.json at a library commit), both through `git show`, so nothing is ever written to either repo
// and a run is reproducible from the two named commits. No row list is typed here: every set below is computed from the
// catalog and the shelf. The ONE typed list is ISSUED_NAMES, the names Darren's three issued-names orders landed.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { bodiesOf, undrawable, appHelpers } from './lib/body.mjs';

const git = (dir, args) => execFileSync('git', ['-C', dir, ...args], { maxBuffer: 1 << 30 }).toString();

export function readSources({ app, appRef = 'master', lib, libRef = 'main' }) {
  for (const [what, dir] of [['--app', app], ['--lib', lib]]) {
    if (!dir) throw new Error(`${what} <path to the clone> is required`);
    if (!existsSync(join(dir, '.git'))) throw new Error(`${what} ${dir} is not a git clone`);
  }
  const appCommit = git(app, ['rev-parse', '--verify', appRef + '^{commit}']).trim();
  const libCommit = git(lib, ['rev-parse', '--verify', libRef + '^{commit}']).trim();
  const page = git(app, ['show', appCommit + ':www/index.html']);
  const m = page.match(/const CATALOG=(\[.*?\]);\r?\n/);
  if (!m) throw new Error('no CATALOG in www/index.html at ' + appCommit);
  const catalog = JSON.parse(m[1]);
  const index = JSON.parse(git(lib, ['show', libCommit + ':index.json']));
  if (!Number.isInteger(index.version) || !Array.isArray(index.rows)) throw new Error('library index.json has no version or rows at ' + libCommit);
  const guideCache = new Map();
  const guide = gid => {
    if (!guideCache.has(gid)) guideCache.set(gid, JSON.parse(git(lib, ['show', libCommit + ':guides/' + gid + '.json'])));
    return guideCache.get(gid);
  };
  return { appCommit, libCommit, shelf: index.version, catalog, index, guide, page };
}

// the house ranking (the picker's own, www/index.html fsPickClosest + renderPicker): the catalog's tier `tr` (a row with
// none sorts last), then maker + model A to Z.
export const tierOf = c => (typeof c.tr === 'number' ? c.tr : 99);
export const byRank = (a, b) => (tierOf(a) - tierOf(b)) || (a.mk + ' ' + a.md).localeCompare(b.mk + ' ' + b.md);

// short lowercase addresses: maker + model, a parenthesis dropped ("19 (Gen 3-6)" -> 19), "&" dropped, the rest to dashes
export const slugOf = s => String(s).toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
// (2026-12-12) where two published rows share that short address (Weatherby Mark XXII (clip) and (tubular); Ruger Charger and
// Ruger Charger (pistol)), a new row keeps its bracket words in its address, so neither row holds an address that could be the
// other's; a live page keeps the address it has
export const fullSlugOf = s => String(s).toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// B. the six families the order names (its words for the heading), each matched by the catalog's own fields
export const FAMILIES = [
  { slug: 'ar-15', name: 'AR-15', heading: 'an AR-15', test: c => /(^|-)AR15$/.test(c.fm || '') },
  { slug: 'glock', name: 'Glock', heading: 'a Glock', test: c => c.mk === 'Glock' },
  { slug: '1911', name: '1911', heading: 'a 1911', test: c => /1911/.test(c.fm || '') },
  { slug: 'pump-shotgun', name: 'Pump shotgun', heading: 'a pump shotgun', test: c => c.gp === 'Shotguns' && /^PUMP/.test(c.fm || '') },
  { slug: 'revolver', name: 'Revolver', heading: 'a revolver', test: c => c.gp === 'Revolvers' },
  { slug: 'suppressor', name: 'Suppressor', heading: 'a suppressor', test: c => c.gp === 'Suppressors' },
];

// C. the issued-weapon names Darren's orders landed as search names (issued-names-2026-12-08, issued-names-2-2026-12-08,
// issued-names-3-2026-12-10), plus the names those orders recorded as already a row's own model (M17, M18) or as having
// no row. Which row each sits on is NOT typed here: it is read off the catalog (pairsOf below).
export const ISSUED_NAMES = ['M4', 'M4A1', 'M4 Carbine', 'M16', 'M16A2', 'M16A4', 'M7', 'XM7', 'M9', 'M1014', 'M110', 'Mk 16',
  'Mk 17', 'M17', 'M18', 'M14', 'M590A1', 'M107', 'M45', 'M27', 'M27 IAR', 'M24', 'M40', 'Mk 25', 'MK25', 'M249', 'M240', 'M250', 'M11'];
const squash = s => String(s).toLowerCase().replace(/[\s-]+/g, '');
// a name sits on a row when it is one of the row's search names (`al`, " / "-separated: where the issued-names orders wrote
// it); a name no row carries as a search name sits on the row whose own model it is (how those orders recorded M17 and M18).
export function pairsOf(name, catalog) {
  const n = squash(name);
  const byAl = catalog.filter(c => String(c.al || '').split(' / ').some(a => squash(a) === n));
  return byAl.length ? { how: 'search name', rows: byAl } : { how: 'model', rows: catalog.filter(c => squash(c.md) === n) };
}

// ---- which gun pages (Darren's order guide-pages-all-2026-12-12, section 2) ----
// The gun pages live before this order (the 250 of guide-pages-250-2026-12-11) all stay at their addresses: they are read off
// the site's own commit LIVE_BASE (each page's hidden stamp names its kind and row), not typed here. Every other row with a
// published guide is taken in the house ranking, best first (the caps per family, maker and kind are off), unless:
//   - its three shown step bodies are word for word those of a gun page already chosen, live or earlier in the ranking
//     (an exact twin);
//   - it is on guide-capture.json's "refused" list (its picture refused twice; since 2026-12-15 the rows the app 1.0.4 fixed are
//     off it; Gewehr 88, held off from 2026-12-15, came off it 2026-12-19 by Darren's order site-legal-fixes-2026-12-19,
//     section 6, so it is empty), or this
//     generator cannot draw its guide (a Clean-phase step among its first three);
//   - its address is already another page's.
// Go live in stages (section 1): a stage is the first `limit` new gun pages in that order, so each stage is the one before it
// plus the next rows by rank, and nothing a stage put live moves in the next. `limit` null = every row (the last stage).
// (2026-12-15, Darren's order fixed-gun-pages-2026-12-15) the live base is now 1168f2f, the 1,042 gun pages that order put
// live: they are all taken first, at their addresses, so a row that comes back (the wrong-guide rows the app 1.0.4 fixed) is
// judged against every live page and can never make a live page its twin. The Popular guides stay worked out over the gun
// pages live at POPULAR_BASE (6b07512, where the twelve went live), so the home page cannot move.
export const LIVE_BASE = '1168f2f';
export const POPULAR_BASE = '6b07512';
export const NEW_FAMILY_MIN = 4;
export const KINDS = ['Pistols', 'Rifles', 'Shotguns', 'Revolvers', 'Suppressors', 'Muzzleloaders'];
export const STAGE_SIZE = 300;
// --stage <n>: the first n x STAGE_SIZE new gun pages; --stage all: every row
export const stageLimit = st => st === 'all' ? null : (Number.isInteger(+st) && +st > 0 ? +st * STAGE_SIZE : (() => { throw new Error('--stage <1, 2, 3 ... | all> is required'); })());

export function guideFamOf(page) {
  const m = page.match(/const GUIDE_FAM=(\{[^}]*\});/);
  if (!m) throw new Error('no GUIDE_FAM in the app page');
  return JSON.parse(m[1]);
}
// the family a row counts in for the cap (and for a family page): its family code, or the app's guide family where GUIDE_FAM
// sends more than one family code to it
export function famKeyFn(page) {
  const gf = guideFamOf(page), byGuide = {};
  for (const [fm, g] of Object.entries(gf)) (byGuide[g] = byGuide[g] || []).push(fm);
  return c => { const g = gf[c.fm]; return g && byGuide[g].length > 1 ? 'guide:' + g : 'fm:' + (c.fm || c.i); };
}
export function famMembersOfKey(page, key) {
  const gf = guideFamOf(page);
  return key.startsWith('guide:') ? Object.entries(gf).filter(([, g]) => 'guide:' + g === key).map(([fm]) => fm) : [key.slice(3)];
}

// every guide page live at `base`, from its own stamp: { slug, row, kind }
const stampCache = new Map();
export function liveStamps(site, base = LIVE_BASE) {
  const k = site + '@' + base; if (stampCache.has(k)) return stampCache.get(k);
  const names = git(site, ['ls-tree', '-d', '--name-only', base + ':guides']).split(/\r?\n/).filter(Boolean);
  const out = [];
  for (const n of names) {
    const html = git(site, ['show', base + ':guides/' + n + '/index.html']);
    const m = html.match(/<meta name="fieldstrip-source" content="([^"]*)">/);
    if (!m) throw new Error('live page guides/' + n + '/ at ' + base + ' has no stamp');
    const st = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    out.push({ slug: n, row: st.row, kind: st.kind });
  }
  stampCache.set(k, out); return out;
}
// the gun pages live at LIVE_BASE, from their own stamps
export const liveGunRows = (site, base = LIVE_BASE) => liveStamps(site, base).filter(s => s.kind === 'gun').map(s => ({ slug: s.slug, row: s.row }));

export function chooseGuns(src, { site, refused = new Set(), H, limit = null }) {
  const { catalog, index } = src;
  const lrow = new Map(index.rows.map(r => [r.id, r]));
  const published = c => { const r = lrow.get(c.i); return !!(r && r.guide === true && r.guideId); };
  const byId = new Map(catalog.map(c => [c.i, c]));
  const famKey = famKeyFn(src.page);
  const name = c => c.mk + ' ' + c.md;
  const live = liveGunRows(site);
  const chosen = [], why = new Map(), slugTaken = new Map(), slug = new Map();
  const bare = {}; for (const c of catalog) if (published(c)) bare[slugOf(name(c))] = (bare[slugOf(name(c))] || 0) + 1;
  const liveSlug = new Map(live.map(l => [l.row, l.slug]));
  const reserved = new Set(FAMILIES.map(f => f.slug).concat(ISSUED_NAMES.map(slugOf)));
  const gunSlug = c => liveSlug.has(c.i) ? liveSlug.get(c.i) : (bare[slugOf(name(c))] > 1 || reserved.has(slugOf(name(c))) || [...liveSlug.values()].includes(slugOf(name(c)))) ? fullSlugOf(name(c)) : slugOf(name(c));
  const cnt = { kind: {}, fam: {}, mk: {}, added: 0 };
  const bodyKey = new Map();   // body text key -> the chosen row it belongs to
  const keyOf = c => JSON.stringify(bodiesOf(src.guide(lrow.get(c.i).guideId), H));
  const take = (c, w) => {
    chosen.push(c); why.set(c.i, w); slugTaken.set(gunSlug(c), c.i); slug.set(c.i, gunSlug(c));
    cnt.kind[c.gp] = (cnt.kind[c.gp] || 0) + 1; cnt.fam[famKey(c)] = (cnt.fam[famKey(c)] || 0) + 1; cnt.mk[c.mk] = (cnt.mk[c.mk] || 0) + 1;
    const k = keyOf(c); if (!bodyKey.has(k)) bodyKey.set(k, c.i);
  };
  for (const l of live) {
    const c = byId.get(l.row);
    if (!c) throw new Error('live gun page /guides/' + l.slug + '/ shows row ' + l.row + ', which the catalog no longer has');
    if (!published(c)) throw new Error('live gun page /guides/' + l.slug + '/ shows row ' + l.row + ', which has no published guide now');
    // a live page keeps its address: the short one, or (2026-12-12) the bracket-words one of a row in a pair
    if (slugOf(name(c)) !== l.slug && fullSlugOf(name(c)) !== l.slug) throw new Error('live gun page /guides/' + l.slug + '/ is neither ' + slugOf(name(c)) + ' nor ' + fullSlugOf(name(c)) + ' for its row');
    take(c, 'live before this order');
  }
  const liveIds = new Set(live.map(l => l.row));
  const skipped = [];   // { row, why, kind: 'lookalike'|'family'|'maker'|'glock'|'address'|'refused'|'undrawable' }
  const cand = catalog.filter(c => published(c) && !liveIds.has(c.i)).sort(byRank);
  const open = [];
  for (const c of cand) {
    if (refused.has(c.i)) { skipped.push({ row: c, kind: 'refused', why: (refused.get && refused.get(c.i)) || 'its picture was refused twice' }); continue; }
    const u = undrawable(src.guide(lrow.get(c.i).guideId), H);
    if (u) { skipped.push({ row: c, kind: 'undrawable', why: 'this generator cannot draw its guide: ' + u }); continue; }
    open.push(c);
  }
  const test = c => {
    const k = keyOf(c);
    if (bodyKey.has(k)) return { kind: 'lookalike', why: 'its three step bodies are word for word those of ' + name(byId.get(bodyKey.get(k))) };
    const sl = gunSlug(c);
    if (slugTaken.has(sl) || reserved.has(sl)) return { kind: 'address', why: 'its address /guides/' + sl + '/ is already another page\'s' };
    return null;
  };
  // the stage's rows: every open row by rank until the stage holds `limit` new gun pages; the rows after that wait for the
  // next stage (not judged here, so a later stage's twins are counted by the stage that reaches them)
  const rest = [];
  for (const c of open) {
    if (limit != null && cnt.added >= limit) { rest.push(c); continue; }
    const t = test(c); if (t) { skipped.push({ row: c, ...t }); continue; }
    cnt.added++;
    take(c, 'new, rank ' + cnt.added + ' of the rows still without a page');
  }
  // good rows left for the next stage: not chosen, drawable, picture not refused, and not a twin of the set so far
  const left = rest.filter(c => !bodyKey.has(keyOf(c))).sort(byRank);
  const popularIds = new Set(liveGunRows(site, POPULAR_BASE).map(l => l.row));
  // every row some page live at LIVE_BASE shows (gun, family and issued-name pages): its picture predates this run
  const liveShown = new Set(liveStamps(site).map(s => s.row).filter(Boolean));
  return { chosen: chosen.sort(byRank), why, skipped, left, famKey, cnt, liveIds, liveShown, popularIds, limit, slug };
}

export function buildSet(src, { site, refused = new Set(), limit = null } = {}) {
  if (!site) throw new Error('buildSet needs the site folder (the live gun pages are read off its commit ' + LIVE_BASE + ')');
  const { catalog, index } = src;
  const lrow = new Map(index.rows.map(r => [r.id, r]));
  const published = c => { const r = lrow.get(c.i); return !!(r && r.guide === true && r.guideId); };
  const gid = c => lrow.get(c.i).guideId;
  const name = c => c.mk + ' ' + c.md;
  const groupOf = c => c.gp;
  const H = appHelpers(src.page);

  // A. gun pages (section 1 of guide-pages-250-2026-12-11): chooseGuns above
  const sel = chooseGuns(src, { site, refused, H, limit });
  const guns = sel.chosen, why = sel.why;

  // B. family pages: the six of guide-pages-2026-12-10, and (2026-12-11) a page for any other family the catalog groups
  // (the same family code chooseGuns caps by) with at least NEW_FAMILY_MIN gun pages outside the six. Its name is the
  // catalog's own code, exactly as written, and only where that same word is the catalog's or the guide's own word for those
  // guns (a whole word in a row's maker, model or category, or in the text of the guide the page shows); a family whose code
  // is not such a word gets no page (listed in noFamily), since any other name would be invented.
  const inSix = c => FAMILIES.some(f => f.test(c));
  const famCount = {};
  for (const c of guns) if (!inSix(c)) { const k = sel.famKey(c); famCount[k] = (famCount[k] || 0) + 1; }
  const families = [...FAMILIES], noFamily = [];
  for (const [key, n] of Object.entries(famCount).filter(([, n]) => n >= NEW_FAMILY_MIN).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))) {
    const test = c => sel.famKey(c) === key && !inSix(c);
    const members = catalog.filter(c => test(c) && published(c)).sort(byRank);
    const code = key.startsWith('fm:') ? key.slice(3) : null;
    const word = code && new RegExp('(^|[^A-Za-z0-9-])' + code.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&') + '($|[^A-Za-z0-9])');
    const g = src.guide(gid(members[0]));
    const said = word && (members.some(c => word.test(name(c)) || word.test(c.ct || '')) || word.test(JSON.stringify([g.cleanIntro, g.steps.map(x => [x.title, x.action, x.prose, x.caution, x.aside, x.quote])])));
    if (!said) { noFamily.push({ key, gunPages: n, why: code ? 'the catalog writes this family only as the code "' + code + '", which is not a word its rows or guide use for these guns' : 'the app groups it as a guide family with no single code' }); continue; }
    families.push({ slug: slugOf(code), name: code, heading: (/^[AEIO8]/i.test(code) ? 'an ' : 'a ') + code, test, key, added: true });
  }

  const pages = [];
  const seen = new Map();
  const add = p => {
    if (seen.has(p.slug)) throw new Error(`two pages want /guides/${p.slug}/: ${seen.get(p.slug)} and ${p.kind} ${p.label}`);
    seen.set(p.slug, p.kind + ' ' + p.label); pages.push(p);
  };
  for (const c of guns) add({ kind: 'gun', slug: sel.slug.get(c.i), label: name(c), row: c, show: c, guideId: gid(c), group: groupOf(c), why: why.get(c.i) });

  for (const f of families) {
    const members = catalog.filter(c => f.test(c) && published(c)).sort(byRank);
    if (!members.length) continue;
    const guides = [...new Set(members.map(gid))];
    add({ kind: 'family', slug: f.slug, label: f.name, family: f, show: members[0], guideId: gid(members[0]),
      count: guides.length, rowCount: members.length, links: guns.filter(f.test).map(c => c.i) });
  }

  const noPage = [];
  const folded = new Map();
  for (const nm of ISSUED_NAMES) {
    const s = squash(nm);
    if (folded.has(s)) { noPage.push({ name: nm, why: `the same name as "${folded.get(s)}" once case and spaces are set aside; that page covers it` }); continue; }
    folded.set(s, nm);
    const { how, rows } = pairsOf(nm, catalog);
    const withGuide = rows.filter(published).sort(byRank);
    if (!rows.length) {
      const inside = catalog.filter(c => (c.md + ' ' + (c.al || '')).toLowerCase().includes(nm.toLowerCase()));
      noPage.push({ name: nm, why: inside.length ? `no row carries it as a search name or as its model (it appears only inside ${inside.map(name).join(', ')})` : 'no row in the catalog' });
      continue;
    }
    if (!withGuide.length) { noPage.push({ name: nm, why: `its row (${rows.map(name).join(', ')}) has no published guide` }); continue; }
    add({ kind: 'soldier', slug: slugOf(nm), label: nm, name: nm, how, twins: withGuide, show: withGuide[0], guideId: gid(withGuide[0]) });
  }

  // every page knows which gun page (if any) and family page it belongs to
  for (const p of pages) {
    p.family = p.family || families.find(f => f.test(p.show)) || null;
    p.familySlug = p.family && pages.some(q => q.kind === 'family' && q.slug === p.family.slug) ? p.family.slug : null;
  }
  const shotRows = [...new Map(pages.map(p => [p.show.i, p.show])).values()];
  return { pages, guns, noPage, shotRows, published, lrow, sel, families, noFamily };
}

// the rows whose picture guide-shots.mjs refused twice (guide-capture.json "refused": { row: { times, why, at } }); such a row
// gets no page in this batch (Darren's order guide-pages-250-2026-12-11, section 5)
// (2026-12-15) a Map row -> the reason written beside it (Gewehr 88 was held off the public site 2026-12-15 to 2026-12-19)
export const refusedRows = cap => new Map(Object.entries(cap.refused || {}).filter(([, r]) => r.times >= 2).map(([id, r]) => [id, r.why]));
