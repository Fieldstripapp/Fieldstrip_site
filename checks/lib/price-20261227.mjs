// price-20261227.mjs — the one edit Darren's order site-price-line-2026-12-27 makes to the home page, typed here from ORDER.md
// (Fieldstrip-Reports/site-price-line-2026-12-27, step 1; Darren 2026-12-27 11:52 "no dont change it" — Pro stays $9.99), on
// purpose, a second time. The checks that hold the home page byte for byte to an older commit (home-video, site-rework,
// site-links-fonts) carry the older page forward through the site-legal-fixes edits (legal-20261219.mjs) and then through this
// edit, so the page may differ from its old self by those edits, this sentence, and nothing else. Line endings LF. The 'from'
// must be on the old page exactly once. checks/site-legal.mjs does not use this file: its price leg reads the page itself.
import { forward as forwardLegal } from './legal-20261219.mjs';
export { effectiveOf } from './legal-20261219.mjs';
export const PRICE_OLD = 'Pro is a one-time purchase: $9.99 through New Year&rsquo;s Day, then $14.99. No subscription. Pay once.';
export const PRICE_NEW = 'Pro is a one-time purchase: $9.99. No subscription. Pay once.';
export function forward(file, oldLf, eff) {
  const t = forwardLegal(file, oldLf, eff);
  if (file !== 'index.html' || t == null || t.startsWith('(site-legal-fixes edit')) return t;
  if (t.split(PRICE_OLD).length !== 2) return '(site-price-line edit not on the old index.html exactly once: ' + PRICE_OLD.slice(0, 60) + ')';
  return t.replace(PRICE_OLD, () => PRICE_NEW);
}
