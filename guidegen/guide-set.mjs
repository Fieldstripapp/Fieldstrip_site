// guide-set.mjs — which guide pages exist, derived every run (Darren's order guide-pages-2026-12-10, sections 1 and 5).
// Read only: the app's committed catalog (CATALOG in www/index.html at an app commit) and the library's committed shelf
// (index.json and guides/<id>.json at a library commit), both through `git show`, so nothing is ever written to either repo
// and a run is reproducible from the two named commits. No row list is typed here: every set below is computed from the
// catalog and the shelf. The ONE typed list is ISSUED_NAMES, the names Darren's three issued-names orders landed.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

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
  return { appCommit, libCommit, shelf: index.version, catalog, index, guide };
}

// the house ranking (the picker's own, www/index.html fsPickClosest + renderPicker): the catalog's tier `tr` (a row with
// none sorts last), then maker + model A to Z.
export const tierOf = c => (typeof c.tr === 'number' ? c.tr : 99);
export const byRank = (a, b) => (tierOf(a) - tierOf(b)) || (a.mk + ' ' + a.md).localeCompare(b.mk + ' ' + b.md);

// short lowercase addresses: maker + model, a parenthesis dropped ("19 (Gen 3-6)" -> 19), "&" dropped, the rest to dashes
export const slugOf = s => String(s).toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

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

export function buildSet(src) {
  const { catalog, index } = src;
  const lrow = new Map(index.rows.map(r => [r.id, r]));
  const published = c => { const r = lrow.get(c.i); return !!(r && r.guide === true && r.guideId); };
  const gid = c => lrow.get(c.i).guideId;
  const name = c => c.mk + ' ' + c.md;
  const groupOf = c => c.gp;

  // A. gun pages: every tier-1 ("most-owned", the picker's default list) row with a published guide, plus, for a family
  // with no tier-1 row, that family's highest-ranked row with one (so each family page has a gun page to link to).
  const guns = catalog.filter(c => tierOf(c) === 1 && published(c));
  const why = new Map(guns.map(c => [c.i, 'tier 1 (most-owned)']));
  for (const f of FAMILIES) {
    if (guns.some(f.test)) continue;
    const top = catalog.filter(c => f.test(c) && published(c)).sort(byRank)[0];
    if (top) { guns.push(top); why.set(top.i, `highest-ranked ${f.name} row (tier ${tierOf(top)}); the family has no tier-1 row`); }
  }
  guns.sort(byRank);

  const pages = [];
  const seen = new Map();
  const add = p => {
    if (seen.has(p.slug)) throw new Error(`two pages want /guides/${p.slug}/: ${seen.get(p.slug)} and ${p.kind} ${p.label}`);
    seen.set(p.slug, p.kind + ' ' + p.label); pages.push(p);
  };
  for (const c of guns) add({ kind: 'gun', slug: slugOf(name(c)), label: name(c), row: c, show: c, guideId: gid(c), group: groupOf(c), why: why.get(c.i) });

  for (const f of FAMILIES) {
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
    p.family = p.family || FAMILIES.find(f => f.test(p.show)) || null;
    p.familySlug = p.family && pages.some(q => q.kind === 'family' && q.slug === p.family.slug) ? p.family.slug : null;
  }
  const shotRows = [...new Map(pages.map(p => [p.show.i, p.show])).values()];
  return { pages, guns, noPage, shotRows, published, lrow };
}
