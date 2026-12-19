// body.mjs — how a guide step is drawn on a page (moved here from guide-pages.mjs, 2026-12-11, Darren's order
// guide-pages-250-2026-12-11, so that the look-alike rule in guide-set.mjs compares exactly the text a page would show).
// Nothing here is new wording: every text is a guide field or the app's own display of one.

// ---- the app's own citation and prohibition helpers, out of the committed page ----
// a one-line `const` runs to its line's end; a function to its matching brace (the five helpers hold no brace in a string;
// the control below is what proves the cut is whole)
function cut(page, start, isFunction) {
  const at = page.indexOf(start); if (at < 0) throw new Error('app helper not found: ' + start);
  if (page.indexOf(start, at + 1) >= 0) throw new Error('app helper found twice: ' + start);
  if (!isFunction) return page.slice(at, page.indexOf('\n', at)).replace(/\r$/, '');
  let i = page.indexOf('{', at), d = 0;
  for (; i < page.length; i++) { if (page[i] === '{') d++; else if (page[i] === '}') { d--; if (d === 0) break; } }
  return page.slice(at, i + 1);
}
export function appHelpers(page) {
  const code = [cut(page, 'const FS_CITE_NOTE='), cut(page, 'function citeShow(cite)', true), cut(page, 'function fsCiteNb(t)', true),
    cut(page, 'const fsWhoShow='), cut(page, 'function fsProhibits(t)', true)].join('\n');
  const fns = new Function(code + '\nreturn {citeShow, fsWhoShow, fsProhibits};')();
  // control: known answers the app gives (a note in brackets dropped, a page number held to its number, a maker's
  // "(…)" name shown short, an order read as a prohibition and a scope line not)
  const c1 = fns.citeShow('Beretta 90 Series Operators Manual — UD6A0537 REV 0002 (form code printed on the page; the book prints no year) — DISASSEMBLY — FIELD STRIPPING, printed p.26-27');
  const ok = c1 === 'Beretta 90 Series Operators Manual — UD6A0537 REV 0002 — DISASSEMBLY — FIELD STRIPPING, printed p.26-27'
    && fns.fsWhoShow('Banish (Silencer Central)') === 'Silencer Central' && fns.fsProhibits('Do not use a patch.') && !fns.fsProhibits('These steps do not apply to the 9mm Carbine.');
  if (!ok) throw new Error('the app helpers taken from the page failed their control: ' + JSON.stringify(c1));
  return fns;
}

// ---- one step, drawn from its fields the way the app's libStepFrom + renderStep compose it ----
export function stepParts(g, st, H) {
  const out = [];   // [class, text] in the order the app draws them; every text is a guide field or the app's own display of one
  const fields = [st.action, st.prose, st.caution, st.aside, st.quote].filter(Boolean).join(' ');
  const boxedNo = st.box === 'limit' && H.fsProhibits(st.quote) && st.no && st.no.q && fields.includes(st.no.q);
  if (st.no && st.no.q && !boxedNo) out.push(['no', st.no.q, H.fsWhoShow(st.no.who || '') + (st.no.src ? ' \u00b7 ' + H.citeShow(st.no.src) : '')]);
  if (st.box === 'passage') { out.push(['quote', st.quote, H.citeShow(st.cite)]); if (st.gloss) out.push(['p', st.gloss]); }
  else {
    if (st.action) out.push(['act', st.action]);
    if (st.prose) out.push(['p', st.prose]);
    if (st.caution) out.push(['caution', st.caution]);
    if (st.aside) out.push(['aside', st.aside]);
    if (st.box === 'quote') out.push(['quote', st.quote, H.citeShow(st.cite)]);
    // stLimit: the maker's name, the quote and the citation; a quote that is an order is drawn as the red "Do not" box
    else if (st.box === 'limit') out.push([H.fsProhibits(st.quote) ? 'no' : 'quote', st.quote, H.fsWhoShow(g.make) + ' \u00b7 ' + H.citeShow(st.cite)]);
    else if (st.box === 'bilingual') out.push(['quote', st.quote, H.citeShow(st.cite) + ' \u00b7 ' + st.quoteLang], ['trans', st.quoteEnglish]);
    else if (st.box !== 'none') throw new Error(`guide ${g.row}: step box "${st.box}" is not one this generator draws`);
  }
  // (2026-12-19, Darren's order site-legal-fixes-2026-12-19 section 1b) a maker's warning carries its source line where the
  // guide's own data holds one: a cited quote in the same guide that contains the warning word for word (warnCite). The app
  // draws a maker warning in quotation marks with no source line, and the shelf JSON carries no source field for a warning, so
  // a warning no cited quote contains stays as it is and is listed in the order's report.
  if (st.warn) {
    if (st.warnSrc === 'maker') { const c = warnCite(g, st.warn); out.push(['warn', '\u201c' + st.warn + '\u201d', c ? H.citeShow(c) : undefined]); }
    else out.push(['warn', st.warn]);
  }
  return out;
}
// every cited quote in the guide (step, cleaning, reassembly or deep: the quote and its cite, a "Do not" line and its source)
export function citedQuotes(g) {
  const out = [];
  const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') {
    if (typeof o.quote === 'string' && typeof o.cite === 'string' && o.cite) out.push([o.quote, o.cite]);
    if (o.no && typeof o.no.q === 'string' && typeof o.no.src === 'string' && o.no.src) out.push([o.no.q, o.no.src]);
    for (const k of Object.keys(o)) walk(o[k]); } };
  walk(g);
  return out;
}
// the one cite of the cited quotes that contain the warning word for word; null when none does, or when two cites differ
export function warnCite(g, w) {
  const cs = [...new Set(citedQuotes(g).filter(([q]) => q.includes(w)).map(([, c]) => c))];
  return cs.length === 1 ? cs[0] : null;
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const partHtml = ([k, t, c]) => {
  if (k === 'act') return `<p class="act">${esc(t)}</p>`;
  if (k === 'p') return `<p>${esc(t)}</p>`;
  if (k === 'caution') return `<p class="caution">${esc(t)}</p>`;
  if (k === 'aside') return `<p class="aside">${esc(t)}</p>`;
  if (k === 'warn') return `<p class="warn">${esc(t)}${c ? `<cite>${esc(c)}</cite>` : ''}</p>`;
  if (k === 'trans') return `<p class="trans"><b>Our translation:</b> ${esc(t)}</p>`;
  if (k === 'quote') return `<blockquote class="src"><p>\u201c${esc(t)}\u201d</p><cite>${esc(c)}</cite></blockquote>`;
  if (k === 'no') return `<blockquote class="src no"><span class="noh">Do not</span><p>\u201c${esc(t)}\u201d</p><cite>${esc(c)}</cite></blockquote>`;
  throw new Error('part ' + k);
};
export const partText = ([k, t, c]) => k === 'quote' ? '\u201c' + t + '\u201d ' + c : k === 'no' ? 'Do not \u201c' + t + '\u201d ' + c : k === 'trans' ? 'Our translation: ' + t : k === 'warn' && c ? t + ' ' + c : t;

// the guide's own phases decide field strip against cleaning: Clear and Strip steps are the field strip, Clean-phase steps are
// cleaning; a page shows the first three field-strip steps
export const FS_PHASES = ['Clear', 'Strip'], REST_PHASES = ['Clean', 'Inspect', 'Reassemble'];
export const fsStepsOf = g => g.steps.filter(s => FS_PHASES.includes(s.phase));
export const shownOf = g => fsStepsOf(g).slice(0, 3);

// why a guide cannot be drawn faithfully by this generator (null when it can): the same refusals guide-pages.mjs makes
export function undrawable(g, H) {
  for (const t of [g.cleanIntro, ...g.steps.flatMap(s => [s.title, s.action, s.prose, s.caution, s.aside, s.quote, s.warn, s.no && s.no.q])])
    if (typeof t === 'string' && (/<[a-z\/!]/i.test(t) || /&[a-z#0-9]+;/i.test(t))) return 'its text carries markup';
  const odd = g.steps.find(s => !FS_PHASES.includes(s.phase) && !REST_PHASES.includes(s.phase));
  if (odd) return 'its step phase "' + odd.phase + '" is not one this generator draws';
  const early = g.steps.slice(0, 3).find(s => !FS_PHASES.includes(s.phase));
  if (early) return 'a ' + early.phase + '-phase step is among its first three';
  if (!shownOf(g).length) return 'it has no field-strip step';
  try { for (const s of shownOf(g)) stepParts(g, s, H); } catch (e) { return e.message; }
  return null;
}

// the three step bodies a page would show, as text, for the look-alike rule (word for word = these strings equal)
export const bodiesOf = (g, H) => shownOf(g).map(s => stepParts(g, s, H).map(partText).join(' '));

// "What the rest of the guide covers" after the numbered field strip: the guide's other walk phases, titles only, unnumbered,
// each under its own phase name ("Cleaning" for the Clean phase, which also lists the guide's cleaning groups), in the order
// the phases first come in the guide. A guide with no Clean step but cleaning groups lists "Cleaning" first, as before.
// (2026-12-11: Inspect and Reassemble, which no page met before this order, are drawn the same way as Clean.)
// a cleaning group is named by its name; 11 guides on shelf v83 give theirs a title instead (title/action groups), and the app
// draws those under the title (walkTickCleanScreens: comp.title||comp.name), so the page takes the title there
export const groupName = x => typeof x.name === 'string' ? x.name : x.title;
export function restLists(g) {
  const order = [...new Set(g.steps.map(s => s.phase).filter(p => REST_PHASES.includes(p)))];
  if (!order.includes('Clean') && (g.cleaning || []).length) order.unshift('Clean');
  return order.map(p => [p === 'Clean' ? 'Cleaning' : p, [...g.steps.filter(s => s.phase === p).map(s => s.title), ...(p === 'Clean' ? (g.cleaning || []).map(groupName) : [])]]).filter(([, l]) => l.length);
}
