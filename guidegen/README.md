# guidegen — the /guides/ preview pages

Built for Darren's order guide-pages-2026-12-10. Nothing here is wired into a publish tool; it runs by hand, from the
site folder, with the app and library clones beside it (read only, through `git show` at named commits).

## Re-run

```
# 1. the built current app page, the house way (from the app clone; changes nothing there)
cd ../fieldstrip-app && node tools/devflag.js --tree store www <scratch>/store-tree && cd ../Fieldstrip_site

# 2. the pictures and the gate, read off the built app page in headless Chrome
node guidegen/guide-shots.mjs --tree <scratch>/store-tree --app ../fieldstrip-app --lib ../fieldstrip-library --raw <scratch>/shots-raw

# 3. the pages, sitemap.xml, robots.txt, llms.txt
node guidegen/guide-pages.mjs --app ../fieldstrip-app --lib ../fieldstrip-library

# 4. the check (and its planted faults)
node checks/guide-pages.mjs
node checks/guide-pages.mjs --prove
```

`--app-ref` / `--lib-ref` name other commits (defaults: app `master`, library `main`). Step 2 must be re-run whenever
the app page or a shown guide changes: step 3 refuses a page whose capture was taken of a different guide, and the
check refuses pages built from different commits than the capture.

## Files

- `guide-set.mjs` — which pages exist: the house ranking (tier, then maker and model A–Z), the six families, the
  issued names and the rows they sit on.
- `guide-shots.mjs` — one picture per shown row: the guide open in the built app page, on its first step, checked
  as text before it is kept; also records the safety gate exactly as the app showed it (`guide-capture.json`).
- `guide-pages.mjs` — writes `guides/**`, `sitemap.xml`, `robots.txt`, `llms.txt`. Guide text is copied field by
  field from the shelf JSON; citations go through the app's own display functions, cut out of the committed page.
- `lib/cdp.mjs`, `lib/demo.mjs` — byte copies of the app repo's headless Chrome driver and demo harness.

Each page carries, out of sight, `<meta name="fieldstrip-source">`: the shelf version, the guide id, the row, and the
app and library commits it was built from.
