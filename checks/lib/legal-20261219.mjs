// legal-20261219.mjs — the edits Darren's order site-legal-fixes-2026-12-19 makes to the hand-made pages, typed here from
// ORDER.md (Fieldstrip-Reports/site-legal-fixes-2026-12-19) and from the app's own words at app master 7677669f, on purpose,
// a second time: the checks that hold a page byte for byte to an older commit (home-video, site-rework, site-links-fonts)
// carry an older page forward through exactly these edits before they compare, so a page may differ from its old self by
// these edits and by nothing else. Line endings LF. Each edit's "from" must be on the old page exactly once.
// checks/site-legal.mjs does not use this file: it reads the app's words out of the app page itself.
export const TM = '  <div class="plate"><p class="tmline">iPhone and iPad are trademarks of Apple Inc., registered in the U.S. and other countries. App Store is a service mark of Apple Inc. Android and Google Play are trademarks of Google LLC.</p></div>';
// the app's gun picker sentence (www/index.html <div class="catnote">), its HTML entities as the app page writes them
export const AFFIL = 'Manufacturer and model names identify the firearm each guide covers &mdash; Fieldstrip is not affiliated with or endorsed by any manufacturer, and &ldquo;-pattern&rdquo; names describe a mechanism, not a brand.';
export const AFFIL_LINE = '  <div class="plate"><p class="tmline">' + AFFIL + '</p></div>';
const IOS = "or, on iPhone and iPad, in the device's own iCloud or computer backup";
const MAIL = '<a href="mailto:contact@fieldstripllc.com">contact@fieldstripllc.com</a>';
const FOOT = [TM + '\n</footer>', TM + '\n' + AFFIL_LINE + '\n</footer>'];
// the privacy page's effective date is the day the order goes live: read off the page, it must be a day on or after 2026-12-19
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
export function effectiveOf(privacy) {
  const m = String(privacy || '').match(/<p class="eff">EFFECTIVE: ([A-Z]+) (\d{1,2}), (\d{4}) · /);
  if (!m || MONTHS.indexOf(m[1]) < 0) return null;
  const d = `${m[3]}-${String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return d >= '2026-12-19' ? { text: `${m[1]} ${m[2]}, ${m[3]}`, day: d } : null;
}
export const EDITS = eff => ({
  'index.html': [FOOT,
    ['<div class="caprow"><div class="capk">Recall flags</div><div class="capv">Recall notices flagged, with source and date.</div></div>',
      '<div class="caprow"><div class="capk">Recall notices</div><div class="capv">Two maker stop-use notices are flagged, with source and date. Fieldstrip is not a recall database.</div></div>'],
    ['.field textarea{min-height:82px;resize:vertical}\n', '.field textarea{min-height:82px;resize:vertical}\n.field input::placeholder,.field textarea::placeholder{color:var(--muted);opacity:1}\n']],
  'get.html': [FOOT],
  'privacy.html': [FOOT,
    ['<p class="eff">EFFECTIVE: NOVEMBER 22, 2026 · ', `<p class="eff">EFFECTIVE: ${eff} · `],
    ['or sync to your own second device over your Wi-Fi.', `or sync to your own second device over your Wi-Fi, ${IOS}.`],
    ['or you sync to your own second device.', `or you sync to your own second device, ${IOS}.`],
    ['It carries no id.</p>', 'It carries no id. Like any web server, Cloudflare sees an IP address when a request is sent.</p>'],
    ['with the rest of your records.</li>\n', 'with the rest of your records.</li>\n    <li>If you turn on fingerprint or face unlock, your device does the matching. The app never receives your fingerprint or face.</li>\n'],
    [' Web fonts are loaded from Google Fonts, which may log requests per <a href="https://policies.google.com/privacy" rel="noopener">Google\'s privacy policy</a>.',
      ' Fonts are served from this site. This site is hosted by GitHub. Like any web server, it sees an IP address asking for a page at a time.']],
  'terms.html': [FOOT,
    ['VERSION 2 · NOVEMBER 26, 2026 · APPLIES', 'VERSION 3 · SEPTEMBER 29, 2026 · APPLIES'],
    ["published manual. They don't replace it. Always", "published manual. Where a maker publishes none, the guide says so: it is labeled Best Practices and built from general practice for that type of firearm, not from the maker's data. No guide replaces a maker's manual. Always"],
    ["but they aren't promised. A guide request", "but they aren't promised; any that do ship are included at no extra charge. A guide request"]],
  'support.html': [FOOT,
    ['is all it takes.</p>\n', `is all it takes.</p>\n\n  <h2><span>Q</span>How do refunds work?</h2>\n  <p>Refunds on the App Store are handled by Apple. On Google Play, Google handles them for the first 48 hours. After that, email ${MAIL} and we will refund it through Google Play.</p>\n`],
    ['prioritized by demand.</p>\n', `prioritized by demand.</p>\n    <p class="n">Manufacturers: questions about how your manual is quoted? Write to ${MAIL}.</p>\n    <p class="n">If any part of this site or the app is hard to use, email ${MAIL} and we will help.</p>\n`]],
});
// an older page (LF) carried forward through this order's edits; a marker string (never a page) when an edit cannot land once
export function forward(file, oldLf, eff) {
  const list = EDITS(eff)[file]; if (!list) return oldLf;
  let t = oldLf;
  for (const [from, to] of list) { if (t == null || t.split(from).length !== 2) return `(site-legal-fixes edit not on the old ${file} exactly once: ${from.slice(0, 60)})`; t = t.replace(from, () => to); }
  return t;
}
