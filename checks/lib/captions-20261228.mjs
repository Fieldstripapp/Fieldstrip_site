// captions-20261228.mjs — the one edit Darren's order site-film-captions-2026-12-28 makes to the home page (Fieldstrip-Reports/
// site-film-captions-2026-12-28, steps 2 and 3; Darren 2026-12-28 10:56 "yes" to the plan, 11:06 "it matches" after reading the
// captions and the transcript against the film): the film's one captions track, the closed "Read the transcript" fold-out
// directly under the film, and the style lines for both. Typed here from the order, on purpose, a second time. The checks that
// hold the home page byte for byte to an older commit (home-video, site-links-fonts) carry the older page forward through the
// site-legal-fixes edits, the site-price-line edit and then this one, so the page may differ from its old self by those
// edits and nothing else; site-rework (whose old page has no film) cuts this order's box from the page exactly instead.
// The transcript's words are not typed here: they are the file beside this one (fieldstrip-home-3min.transcript.txt, a copy of
// the file Darren read), pinned by its sha256, so a wrong word on the page is a page that is not this edit. Line endings LF.
// An older page without the film is left as it is (there is no film to caption); one with the film must take all three
// edits exactly once, or a marker string comes back instead of a page.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { forward as forwardPrice } from './price-20261227.mjs';
export { effectiveOf } from './legal-20261219.mjs';
const HERE = dirname(fileURLToPath(import.meta.url));
const LF = s => s.replace(/\r\n/g, '\n');
const sha = s => createHash('sha256').update(s).digest('hex');
export const VTT = 'assets/fieldstrip-home-3min.en.vtt';
export const VTT_SHA256 = '256a0ae5eb8820db85c6db2fb584411e4c9cf4260b1e50d892d7c6e6e385aa38';   // 5,588 bytes, 72 cues (the file Darren read)
export const VTT_CUES = 72;
export const FILM_SECONDS = 186.538;   // ffprobe of assets/fieldstrip-home-3min.mp4 (20,705,907 bytes), the film the captions were made from
export const TX_FILE = join(HERE, 'fieldstrip-home-3min.transcript.txt');
export const TX_SHA256 = '7deffe3f09f111726ce8665636c9120bb23d82567056362d3d41e0fc0fe14afd';   // 2,997 bytes, twelve paragraphs
export const LABEL = 'Read the transcript';
export const TRACK = '<track kind="captions" srclang="en" label="English" src="' + VTT + '" default>';
export const CSS = [
  '.reel video::cue{font-size:max(14px,1em)}',
  '.reel video::-webkit-media-text-track-container{transform:translateY(-72px)}',
  '.transcript{margin:14px 0 0}',
  '.transcript summary{font-family:var(--mono);font-size:13px;letter-spacing:.04em;color:var(--amber);cursor:pointer;padding:8px 0}',
  '.transcript p{max-width:700px;color:var(--muted);margin-bottom:16px}',
];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// the transcript file's paragraphs, or null when the file beside this one is not the pinned one
export function paragraphs() {
  let t; try { t = LF(readFileSync(TX_FILE, 'utf8')); } catch { return null; }
  if (sha(t) !== TX_SHA256) return null;
  const p = t.replace(/\n+$/, '').split('\n\n');
  return p.length === 12 && p.every(x => x && !x.includes('\n')) ? p : null;
}
export function block() {
  const p = paragraphs(); if (!p) return null;
  return '  <details class="transcript">\n    <summary>' + LABEL + '</summary>\n' + p.map(x => '    <p>' + esc(x) + '</p>\n').join('') + '  </details>\n';
}
const VIDEO_END = 'src="assets/fieldstrip-home-3min.mp4"></video>';
const SHOTS = '  </div>\n\n  <ul class="shots" aria-label="Screens from the app">';
const REEL_CSS = '.reel video{display:block;width:100%;height:auto;aspect-ratio:16 / 9;background:var(--panel)}\n';
export function forward(file, oldLf, eff) {
  const t0 = forwardPrice(file, oldLf, eff);
  if (file !== 'index.html' || t0 == null || t0.startsWith('(site-')) return t0;
  if (!t0.includes(VIDEO_END)) return t0;   // a page without the film: nothing to caption
  const b = block();
  if (!b) return '(site-film-captions edit: checks/lib/fieldstrip-home-3min.transcript.txt is not the pinned transcript)';
  let t = t0;
  for (const [from, to] of [[VIDEO_END, VIDEO_END.replace('></video>', '>' + TRACK + '</video>')],
    [SHOTS, '  </div>\n\n' + b + '\n  <ul class="shots" aria-label="Screens from the app">'],
    [REEL_CSS, REEL_CSS + CSS.map(x => x + '\n').join('')]]) {
    if (t.split(from).length !== 2) return '(site-film-captions edit not on the old index.html exactly once: ' + from.slice(0, 60) + ')';
    t = t.replace(from, () => to);
  }
  return t;
}
