# guidegen — the /guides/ preview pages

Built for Darren's order guide-pages-2026-12-10; grown to about 250 gun pages by guide-pages-250-2026-12-11. Nothing here is wired into a publish tool; it runs by hand, from the
site folder, with the app and library clones beside it (read only, through `git show` at named commits).

## Re-run

```
# 1. the built current app page, the house way (from the app clone; changes nothing there)
cd ../fieldstrip-app && node tools/devflag.js --tree store www <scratch>/store-tree && cd ../Fieldstrip_site

# 2. the pictures and the gate, read off the built app page in headless Chrome
node guidegen/guide-shots.mjs --tree <scratch>/store-tree --app ../fieldstrip-app --lib ../fieldstrip-library --raw <scratch>/shots-raw

# 3. the pages, sitemap.xml, robots.txt, llms.txt
node guidegen/guide-pages.mjs --app ../fieldstrip-app --lib ../fieldstrip-library [--report <scratch>/selection.json]

# 4. the check (and its planted faults)
node checks/guide-pages.mjs
node checks/guide-pages.mjs --prove
```

Since 2026-12-11 step 2 shoots only the rows with no current picture (`--all` shoots every row again, and is required
when the store tree, app or library differs from the one the pictures were taken of). A refused shot is tried twice; a row
refused both times is recorded in `guide-capture.json` under `refused` and gets no page, so run steps 2 and 3 again until
step 2 says "NOTHING TO SHOOT": the next-ranked row takes the refused row's place and needs its own picture.

`--app-ref` / `--lib-ref` name other commits (defaults: app `master`, library `main`). Step 2 must be re-run whenever
the app page or a shown guide changes: step 3 refuses a page whose capture was taken of a different guide, and the
check refuses pages built from different commits than the capture.

## Files

- `guide-set.mjs` — which pages exist: the gun pages live at 71f7a05 stay; the rest by the house ranking (tier, then
  maker and model A–Z) under the 2026-12-11 rules (`chooseGuns`): kind numbers, no look-alike (three step bodies word for
  word a chosen page's), family code at most 12, maker at most 20, Glock at most 12, no row refused twice, no guide the
  pages cannot draw. The six families, plus any other catalog family code with 4+ gun pages whose code is the catalog's
  or the guide's own word (AK and 2011 on shelf v83); the issued names and the rows they sit on.
- `lib/body.mjs` — how a step body is drawn (the app's own helpers cut out of the committed page), which steps a page
  shows (the first three Clear/Strip steps), and the rest-of-guide lists (Cleaning, Inspect, Reassemble, by the guide's
  own phases).
- `guide-shots.mjs` — one picture per shown row: the guide open in the built app page, on its first step, checked
  as text before it is kept; also records the safety gate exactly as the app showed it (`guide-capture.json`).
- `guide-pages.mjs` — writes `guides/**`, `sitemap.xml`, `robots.txt`, `llms.txt`. Guide text is copied field by
  field from the shelf JSON; citations go through the app's own display functions, cut out of the committed page.
- `lib/cdp.mjs`, `lib/demo.mjs` — byte copies of the app repo's headless Chrome driver and demo harness.

Each page carries, out of sight, `<meta name="fieldstrip-source">`: the shelf version, the guide id, the row, and the
app and library commits it was built from.
