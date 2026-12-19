# guidegen — the /guides/ preview pages

Built for Darren's order guide-pages-2026-12-10; grown to about 250 gun pages by guide-pages-250-2026-12-11, and to every row with a
published guide (in stages of about 300 new gun pages) by guide-pages-all-2026-12-12. Nothing here is wired into a publish tool; it runs by hand, from the
site folder, with the app and library clones beside it (read only, through `git show` at named commits).

## Re-run

```
# 1. the built current app page, the house way (from the app clone; changes nothing there)
cd ../fieldstrip-app && node tools/devflag.js --tree store www <scratch>/store-tree && cd ../Fieldstrip_site

# 2. the pictures and the gate, read off the built app page in headless Chrome
node guidegen/guide-shots.mjs --stage all --tree <scratch>/store-tree --app ../fieldstrip-app --lib ../fieldstrip-library --raw <scratch>/shots-raw

# 3. the pages, sitemap.xml, robots.txt, llms.txt
node guidegen/guide-pages.mjs --stage all --app ../fieldstrip-app --lib ../fieldstrip-library [--report <scratch>/selection.json]

# 4. the check (and its planted faults)
node checks/guide-pages.mjs
node checks/guide-pages.mjs --prove
```

`--stage n` (steps 2 and 3 alike) takes the gun pages live at 1168f2f (since 2026-12-15; the 250 of 6b07512 before) plus the first n x 300 new ones by rank; `--stage all`
takes every row. The index's hidden stamp names the stage, and the check derives the same set from it. Since 2026-12-12 the
capture is saved every 20 pictures, so a stopped picture run keeps what it took; run it again to go on.

Since 2026-12-11 step 2 shoots only the rows with no current picture (`--all` shoots every row again, and is required
when the library differs from the one the pictures were taken of). Since 2026-12-15 (order fixed-gun-pages-2026-12-15) each
picture records the app, store tree and library it was taken of on its own row, so new rows can be shot from a newer app while
the live pictures keep their record; and a picture is kept only after the walk proves the screen shows the row's own published
guide (every field-strip step's number, phase and title as the shelf guide has them, no Best Practices or pattern label).
Rows on the `refused` list since 2026-12-19: none (`gewehr88`, held off from 2026-12-15, has its page by Darren's order site-legal-fixes-2026-12-19, section 6). A refused shot is tried twice; a row
refused both times is recorded in `guide-capture.json` under `refused` and gets no page, so run steps 2 and 3 again until
step 2 says "NOTHING TO SHOOT": the next-ranked row takes the refused row's place and needs its own picture.

`--app-ref` / `--lib-ref` name other commits (defaults: app `master`, library `main`). Step 2 must be re-run whenever
the app page or a shown guide changes: step 3 refuses a page whose capture was taken of a different guide, and the
check refuses pages built from different commits than the capture.

## Files

- `guide-set.mjs` — which pages exist: the gun pages live at 1168f2f stay (6b07512 before 2026-12-15; the home page's
  Popular guides stay pinned to the pages live at 6b07512); the rest by the house ranking (tier, then
  maker and model A–Z) under the 2026-12-12 rules (`chooseGuns`): no caps, no exact twin (three step bodies word for word a
  chosen page's), no row refused twice, no guide the pages cannot draw; up to the stage's limit. Where two published rows
  share a short address, a new row keeps its bracket words in its address. (The 2026-12-11 caps and kind numbers are gone.) The six families, plus any other catalog family code with 4+ gun pages whose code is the catalog's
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
