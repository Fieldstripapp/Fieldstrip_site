// Home page video check. Run from the site folder:
//   node checks/home-video.mjs                           serves this folder itself and checks the page in headless Chrome
//   node checks/home-video.mjs https://fieldstripapp.com  the same checks against the live address
//   FS_PLANT=<name> node checks/home-video.mjs           serves a deliberately broken copy of the page (local only), to
//                                                         prove the check goes red for that fault; names are in PLANTS below
//   FS_SHOTS=<folder> node checks/home-video.mjs         also saves one picture of the whole page at each size, taken
//                                                         while the video is playing (page-390x844.png, page-1440x900.png)
// Turned around 2026-12-10 (Darren 07:28 "yes", ORDER.md in Fieldstrip-Reports/site-video-autoplay-2026-12-10): the
// three-minute promo starts by itself again, muted, exactly as it did before the 2026-12-08 rework (76b8ee6). Its tag is
// 76b8ee6's word for word: autoplay muted playsinline controls preload="metadata", the same poster and file, no loop. The
// visitor turns the sound on with the player's own button. (From 04:32 to this change it played only when tapped:
// site-video-back-2026-12-10.) It stays where that order put it, directly under the headline and its store buttons, above
// the screenshots; no outside embed, no outside host; the 28-second clip, its files and the walkthrough link stay gone.
// This check proves: one video element, its tag exactly 76b8ee6's; the page byte for byte as at PREV (eaa26a4, the page
// before this order) with only autoplay added; the file and poster byte for byte as at 76b8ee6, H.264, served from the site;
// no iframe, embed or outside video address; the clip, its files and the link gone (404).
// In Chrome at 390x844 and 1440x900, under Chrome's own autoplay rule pinned (document-user-activation-required: sound
// needs a tap, a muted video may start itself): 3 s after load the video is playing, past 1 s, frames drawn, and muted;
// every element on the page sits exactly where it sits on PREV's page (nothing moved); it is directly under the headline's
// store buttons and before the screenshots; at 1440x900 the buttons and the video top are on the first screen; nothing
// scrolls sideways. Then the same page in a browser that REFUSES to start video by itself (stood in for by a script that runs
// before the page and clears the video's autoplay as it is parsed — what a phone in low-power or data-saver mode does): it
// stays paused at 0, the poster is what is drawn in the box (screenshot compared with the poster), and a tap plays it at
// 1280x720, about three minutes, the box keeping its size. Sideways is measured against clientWidth (see the 2026-11-24
// note in store-links.mjs). The check removes its own scratch Chrome folder when it finishes, pass or fail.
// No dependencies: Node 22+, git and Chrome.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdtempSync, mkdirSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
// = legal-20261219.mjs's edits, then site-price-line-2026-12-27's, then site-film-captions-2026-12-28's (the captions track,
// the transcript fold-out and their style lines)
import { forward, block, paragraphs, TRACK, VTT, VTT_SHA256, VTT_CUES, FILM_SECONDS, LABEL } from './lib/captions-20261228.mjs';
const forwardLegal = (file, s) => forward(file, s, null);
// Taught 2026-12-28 (Darren's order site-film-captions-2026-12-28, section 4): the film's captions and its transcript.
//   static   the video holds exactly one track, this one: kind captions, srclang en, label "English", default, from the site
//            itself (no host); the .vtt in the folder is the file Darren read (sha256); the transcript fold-out is exactly the
//            transcript file's twelve paragraphs (checks/lib/fieldstrip-home-3min.transcript.txt, pinned), closed (no open),
//            directly under the film, and no script on the page touches it.
//   served   the .vtt answers 200 from the address as text/vtt, parses as WebVTT, has 72 cues whose start times rise, each
//            ending after it starts, the last inside the film's length; against an address its bytes are the pinned file's.
//   browser  at both sizes: one text track, captions/en/English, showing on load; 72 cues loaded, rising, ending inside the
//            film's duration; 10 s in, the cue on screen reads "Every firearm is different."; the track is from the page's own
//            origin. The fold-out is closed on load; Tab from the top store buttons reaches its label; Enter opens it and Enter
//            closes it; the accessibility tree names the label and reads every paragraph; opened, the twelve paragraphs are
//            the file's word for word, the page below moves down by exactly the room it takes and nothing sits under it;
//            the label and the text are at least 4.5 to 1 against what they are drawn on.
const LFs = s => s.replace(/\r\n/g, '\n');
const sha256 = b => createHash('sha256').update(b).digest('hex');
const secs = t => { const p = t.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
// a WebVTT reader, strict enough to refuse what Chrome would not show: the WEBVTT line, then blocks; a NOTE or STYLE block is
// skipped; every other block is a cue: an optional id line, one timing line, at least one line of text
function parseVtt(s) {
  const t = LFs(s).replace(/^\uFEFF/, '');
  if (!/^WEBVTT(?:[ \t][^\n]*)?(?:\n|$)/.test(t)) return { err: 'the first line is not WEBVTT' };
  const cues = [];
  for (const b of t.split(/\n{2,}/).slice(1).map(x => x.replace(/^\n+|\n+$/g, '')).filter(Boolean)) {
    if (/^(?:NOTE|STYLE)(?:[ \t\n]|$)/.test(b)) continue;
    const lines = b.split('\n'), i = lines.findIndex(l => l.includes('-->'));
    const m = i >= 0 && i <= 1 && lines[i].match(/^((?:\d+:)?\d{2}:\d{2}\.\d{3}) --> ((?:\d+:)?\d{2}:\d{2}\.\d{3})(?:[ \t].*)?$/);
    if (!m) return { err: `a block with no good timing line: "${b.slice(0, 40)}"` };
    const text = lines.slice(i + 1).join('\n');
    if (!text) return { err: `a cue with no text at ${m[1]}` };
    cues.push({ start: secs(m[1]), end: secs(m[2]), text });
  }
  return { cues };
}
const timesOk = cues => { const bad = []; cues.forEach((c, i) => { if (!(c.end > c.start)) bad.push(`cue ${i + 1} ends before it starts`); if (i && !(c.start > cues[i - 1].start)) bad.push(`cue ${i + 1} starts at ${c.start} s, not after cue ${i} (${cues[i - 1].start} s)`); }); return bad; };
const VTT_FILE = (() => { try { return LFs(readFileSync(join(resolve('.'), VTT), 'latin1')); } catch { return ''; } })();   // the folder's copy (line endings as committed), as the plants change it below
const vttEdit = (from, to) => { if (VTT_FILE.split(from).length !== 2) throw new Error('vtt plant anchor not once: ' + from); return Buffer.from(VTT_FILE.replace(from, () => to), 'latin1'); };

const BEFORE = '76b8ee6';    // main before the 2026-12-08 rework: the page whose video started by itself, muted
const REWORK = 'c1a521f';    // main after the rework: the page that carried the 28-second clip
const PREV = 'eaa26a4';      // main before this order: the same page with the video tap-only
const VIDEO = 'assets/fieldstrip-home-3min.mp4', POSTER = 'assets/fieldstrip-home-poster.jpg', W = 1280, H = 720;
const CLIP_FILES = ['assets/fieldstrip-guide-glock19.mp4', 'assets/fieldstrip-guide-glock19-poster.jpg'];
const WALK_TEXT = 'Watch the full walkthrough';
const git = args => execFileSync('git', args, { cwd: resolve('.'), maxBuffer: 64 * 1024 * 1024 });
const at = (ref, path) => { try { return git(['show', `${ref}:${path}`]); } catch { return null; } };
const clipFigure = () => { const h = (at(REWORK, 'index.html') || Buffer.alloc(0)).toString('utf8').replace(/\r\n/g, '\n'); return (h.match(/  <figure class="clip">[\s\S]*?<\/figure>\n\n/) || [''])[0]; };
const PLANTS = {   // each breaks exactly one promise; the check must go red on it, for that reason
  noauto: h => h.replace('<video autoplay muted', '<video muted'),                     // play-by-itself taken off
  unmuted: h => h.replace('<video autoplay muted playsinline', '<video autoplay playsinline'),   // would start with sound
  embed: h => h.replace(/<video [^>]*>(?:<track [^>]*>)?<\/video>/, '<iframe src="https://www.youtube.com/embed/HC2XqY0Y1TY" title="Fieldstrip" allowfullscreen></iframe>'),   // (2026-12-28: the video now holds its captions track)
  below: h => { const r = (h.match(/  <div class="reel">[\s\S]*?<\/div>\r?\n\r?\n/) || [''])[0]; return r ? h.replace(r, '').replace('  <div class="proof">', r + '  <div class="proof">') : h; },
  clip: h => { const c = clipFigure(); return c ? h.replace('  <div class="proof">', c + '  <div class="proof">') : h; },
  noposter: h => h.replace(' poster="assets/fieldstrip-home-poster.jpg"', ''),         // a refusing phone would show an empty box
  // (2026-12-28) the captions and the transcript: the page plants
  notrack: h => h.replace(TRACK, ''),                                                  // no captions
  nodefault: h => h.replace(TRACK, TRACK.replace(' default>', '>')),                   // captions there but off until chosen
  outsidetrack: h => h.replace(TRACK, TRACK.replace('src="assets/', 'src="https://media.example.invalid/assets/')),   // from another host
  txword: h => h.replace('<p>Every firearm is different. Different platforms,', '<p>Every firearm is distinct. Different platforms,'),   // a wrong word
  txopen: h => h.replace('<details class="transcript">', '<details class="transcript" open>'),   // open on load
  txnokey: h => h.replace('<summary>' + LABEL + '</summary>', '<summary tabindex="-1">' + LABEL + '</summary>'),   // Tab never reaches it
  txcover: h => h.replace('.transcript{margin:14px 0 0}', '.transcript{margin:14px 0 0;position:absolute;width:320px;z-index:2}'),   // opened, it sits on the page
  txcontrast: h => h.replace('.transcript p{max-width:700px;color:var(--muted);', '.transcript p{max-width:700px;color:#3a4048;'),   // text too dim to read
};
// (2026-12-28) the captions file plants: the page is untouched, the .vtt served in its place is broken one way each
const VTT_PLANTS = {
  vttnotvtt: () => vttEdit('WEBVTT\n', 'VTT\n'),                                                     // not WebVTT at all
  vttcount: () => vttEdit('\n\n72\n00:02:56.780 --> 00:03:06.300\nFieldstrip. Know your\ngear. Own your process.\n', '\n'),   // 71 cues
  vttorder: () => vttEdit('10\n00:00:29.400 --> 00:00:32.220\n', '10\n00:00:20.000 --> 00:00:32.220\n'),   // cue 10 starts before cue 9
  vttlong: () => vttEdit('00:02:56.780 --> 00:03:06.300', '00:02:56.780 --> 00:03:09.000'),           // runs past the film's end
};
for (const k of Object.keys(VTT_PLANTS)) PLANTS[k] = h => h;   // a known name; it changes the served .vtt, not the page
const PLANT = process.env.FS_PLANT || '';
const SHOTS = process.env.FS_SHOTS ? resolve(process.env.FS_SHOTS) : null;
if (PLANT && !PLANTS[PLANT]) { console.error(`REFUSED: FS_PLANT=${PLANT} is not one of ${Object.keys(PLANTS).join(', ')}`); process.exit(2); }
if (PLANT && process.argv[2]) { console.error('REFUSED: a planted fault is served only from this folder, never checked against an address'); process.exit(2); }
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => existsSync(p));
const root = resolve('.');
if (!existsSync(join(root, 'index.html')) || !at(BEFORE, 'index.html') || !at(PREV, 'index.html')) { console.error(`REFUSED: ${root} is not the site folder (no index.html, or ${BEFORE} / ${PREV} is not in its history)`); process.exit(2); }
const onDisk = readFileSync(join(root, 'index.html'), 'utf8');
const html = PLANT ? PLANTS[PLANT](onDisk) : onDisk;
if (PLANT) { if (html === onDisk && !VTT_PLANTS[PLANT]) { console.error(`REFUSED: FS_PLANT=${PLANT} changed nothing`); process.exit(2); } console.log(`PLANTED  ${PLANT}`); }
const prevHtml = at(PREV, 'index.html').toString('utf8');
// With the clip planted back, its two files are served too (from the rework commit), so the plant is the clip truly back.
const extra = PLANT === 'clip' ? Object.fromEntries(CLIP_FILES.map(f => [join(root, f), at(REWORK, f)])) : VTT_PLANTS[PLANT] ? { [join(root, VTT)]: VTT_PLANTS[PLANT]() } : {};
let failed = 0;
const ok = (cond, what, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`);
  if (!cond) failed++;
};

// 1. The page carries one video element, the promo, its tag 76b8ee6's word for word; the files are the same bytes.
const tags = html.match(/<video[^>]*>/g) || [];
const tag = tags[0] || '';
const beforeTag = ((at(BEFORE, 'index.html') || '').toString('utf8').match(/<video[^>]*>/) || [''])[0];
ok(tags.length === 1, 'index.html has one video element', `${tags.length} found`);
ok(!!beforeTag && tag === beforeTag, `the video tag is ${BEFORE}'s word for word`, tag || 'no video tag');
ok(/\sautoplay[\s>]/.test(tag), 'the video is set to start by itself (autoplay)');
ok(/\smuted[\s>]/.test(tag), 'the video is muted, so it starts silent (muted)');
for (const a of ['playsinline', 'controls']) ok(new RegExp(`\\s${a}[\\s>]`).test(tag), `video has ${a}`);
ok(/\spreload="metadata"/.test(tag), 'video has preload="metadata"');
ok(!/\sloop[\s>]/.test(tag), 'video does not loop');
ok(!/<script[^>]*>[^<]*\.play\(/.test(html), 'no script on the page starts the video (the attribute alone does)');
// Nothing else on the page changes: normalise line endings, take the one added word out, and PREV's page must remain.
const lf = s => s.replace(/\r\n/g, '\n');
// Brought in line 2026-12-10 (guide-pages-2026-12-10, Darren's order section 4): the footer carries one more link, "Guides" to
// /guides/, written once in the footer row; that one line is taken out too before PREV's page must remain.
const GUIDES_LINK = '    <a href="guides/">GUIDES</a>\n';
const footRow = (lf(html).match(/<div class="plate footrow">[\s\S]*?<\/div>/) || [''])[0];
ok(lf(html).split(GUIDES_LINK).length === 2 && footRow.includes(GUIDES_LINK), 'the footer row carries the one "Guides" link to /guides/, once', footRow.includes(GUIDES_LINK) ? '' : 'not in the footer row');
// Brought in line 2026-12-11 (site-links-fonts-2026-12-11): the fonts load from the site itself (the three Google lines in the
// head are one local line, on both pages compared here) and the Popular guides section, exactly as the generator writes it,
// comes out too.
const FONT_OLD = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">\n';
const FONT_NEW = '<link href="assets/fonts/fonts.css" rel="stylesheet">\n';
const fontSwap = s => s.split(FONT_OLD).length === 2 ? s.replace(FONT_OLD, () => FONT_NEW) : '(the font lines are not there exactly once)';
const POPULAR = / {2}<section id="popular">\n {4}<h2>Popular guides<\/h2>\n {4}<div class="rule"><\/div>\n {4}<ul class="poplist">\n(?: {6}<li><a href="guides\/[a-z0-9-]+\/">[^<\n]+<\/a><\/li>\n){12} {4}<\/ul>\n {4}<p class="popall"><a href="guides\/">All guides<\/a><\/p>\n {2}<\/section>\n\n/g;
const POPULAR_CSS = '/* popular guides (2026-12-11): links to twelve guide pages, written by guidegen/guide-pages.mjs */\n.poplist{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px 30px;max-width:900px}\n.poplist a{font-family:var(--mono);font-size:14px;letter-spacing:.03em}\n.popall{margin-top:24px;font-family:var(--mono);font-size:14px}\n';
// Brought in line 2026-12-19 (Darren's order site-legal-fixes-2026-12-19, sections 1a and 5): the footer's not-affiliated line,
// the RECALL NOTICES card and the request form's example-text colour. PREV's page is carried forward through exactly those
// edits (checks/lib/legal-20261219.mjs, typed from the order) before it must remain, and it is the reference served for
// "nothing moved", so the two pages compared differ by autoplay, the Guides link and the Popular guides section only.
const prevLocal = forwardLegal('index.html', fontSwap(lf(prevHtml)));
const popular = lf(html).match(POPULAR) || [];
const minusAuto = popular.length === 1 && lf(html).split(POPULAR_CSS).length === 2 ? lf(html).replace(POPULAR_CSS, () => '').split('<video autoplay muted').join('<video muted').split(GUIDES_LINK).join('').replace(popular[0], () => '') : '(the Popular guides section or its three style rules are not there exactly once)';
ok(lf(html) !== prevLocal && minusAuto === prevLocal, `nothing else on the page changed: byte for byte ${PREV}'s page (its fonts on the site) with only autoplay, the footer's Guides link and the Popular guides section and its style rules added`, minusAuto === prevLocal ? (lf(html) === prevLocal ? `identical to ${PREV}: autoplay was not added` : '') : 'the page differs from ' + PREV + ' beyond autoplay');
const poster = (tag.match(/poster="([^"]+)"/) || [])[1];
const src = (tag.match(/src="([^"]+)"/) || [])[1];
for (const [what, path, want] of [['the poster', poster, POSTER], ['the video file', src, VIDEO]]) {
  const was = at(BEFORE, want), now = path && existsSync(join(root, path)) ? readFileSync(join(root, path)) : null;
  ok(path === want && !!now && !!was && was.equals(now), `${what} is ${want}, byte for byte as at ${BEFORE}`, `${path}${now ? ', ' + now.length + ' bytes' : ', not in the folder'}`);
}
if (src && existsSync(join(root, src))) ok(readFileSync(join(root, src)).includes('avc1'), 'the picture is H.264 (avc1)');
const outside = [...html.matchAll(/<(?:video|source|iframe|embed|object|audio|track)\b[^>]*\s(?:src|data|poster)="([^"]+)"/gi)].map(m => m[1]).filter(u => /^(https?:)?\/\//i.test(u));
ok(!/<iframe|<embed|<object|youtube\.com\/embed|youtube-nocookie|player\.vimeo/i.test(html) && !outside.length, 'no outside embed and no video from an outside host (no iframe, embed or object)', outside.join(', '));
ok(!/fieldstrip-guide-glock19/.test(html) && !/<figure class="clip"/.test(html), 'the 28-second clip, its poster and its caption are not on the page');
ok(!html.includes(WALK_TEXT) && !/youtu\.?be/i.test(html), `"${WALK_TEXT}" and its YouTube link are not on the page`);
ok(CLIP_FILES.every(f => !existsSync(join(root, f))), "the clip's two files are not in the site folder", CLIP_FILES.filter(f => existsSync(join(root, f))).join(', '));
// 1b. (2026-12-28) The captions track and the transcript, in the page and the folder. A line that can only fail because an
// earlier one did is not printed again (it says what it skipped), so a fault is red once, for its reason.
{
  const note = (what, why) => console.log(`      (${what} not checked: ${why})`);
  const video = (lf(html).match(/<video\b[^>]*>([\s\S]*?)<\/video>/) || [, null])[1];
  const trs = lf(html).match(/<track\b[^>]*>/g) || [];
  const inVideo = video != null ? video.match(/<track\b[^>]*>/g) || [] : [];
  const tr = inVideo[0] || '';
  const attr = n => (tr.match(new RegExp(`\\s${n}(?:="([^"]*)")?(?=[\\s>])`)) || [])[1];
  ok(trs.length === 1 && inVideo.length === 1 && video === tr, 'captions: the video holds exactly one track, and nothing else', `${trs.length} track(s) on the page, ${inVideo.length} in the video`);
  if (inVideo.length !== 1) note('the track\'s kind, default and source', `${inVideo.length} tracks in the video`);
  else {
    ok(attr('kind') === 'captions' && attr('srclang') === 'en' && attr('label') === 'English', 'captions: the track is kind captions, language en, label "English"', tr);
    ok(/\sdefault[\s>]/.test(tr), 'captions: the track is on by default (default)', tr);
    ok(attr('src') === VTT, `captions: the track is ${VTT}, from the site itself (no host)`, attr('src') || 'no src');
  }
  ok(!!VTT_FILE && sha256(VTT_FILE) === VTT_SHA256, `captions: ${VTT} in the folder is the file Darren read (sha256 ${VTT_SHA256.slice(0, 12)}…, line endings as committed)`, VTT_FILE ? `${VTT_FILE.length} bytes, sha256 ${sha256(VTT_FILE).slice(0, 12)}…` : 'not in the folder');
  const want = block(), dets = lf(html).match(/ {2}<details\b[^>]*class="transcript"[\s\S]*?<\/details>\n/g) || [];
  ok(!!want, 'transcript: checks/lib/fieldstrip-home-3min.transcript.txt is the pinned transcript (twelve paragraphs)');
  ok(dets.length === 1, 'transcript: the page has one transcript fold-out', `${dets.length} found`);
  if (dets.length === 1 && want) {
    const ps = d => (d.match(/^ {4}<p>.*<\/p>$/gm) || []).join('\n');
    const a = ps(dets[0]), b = ps(want);
    ok(a === b, 'transcript: its paragraphs are the transcript file\'s twelve, word for word, one <p> each', a === b ? `${a.length} characters` : (() => { let d = 0; while (d < a.length && a[d] === b[d]) d++; return `first difference at character ${d}: "${a.slice(d, d + 50)}"`; })());
    ok(/^ {2}<details[^>]*>\n {4}<summary[^>]*>Read the transcript<\/summary>\n/.test(dets[0]), `transcript: its label is "${LABEL}", the one line of words this order adds`);
    ok(/^ {2}<details class="transcript">\n/.test(dets[0]), 'transcript: the fold-out is closed on load (no open attribute)', dets[0].split('\n')[0].trim());
    ok(/  <div class="reel">\n {4}<video[^\n]*<\/video>\n {2}<\/div>\n\n$/.test(lf(html).split(dets[0])[0]), 'transcript: the fold-out sits directly under the film');
  } else note('the transcript\'s words, label, state and place', dets.length === 1 ? 'no pinned transcript' : `${dets.length} fold-outs`);
  const scripts = [...lf(html).matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  ok(!/transcript|<details|\bdetails\b|summary|toggle/i.test(scripts), 'transcript: no script on the page touches the fold-out (a plain HTML fold-out)');
}

// 2. Serve this folder (or use the given address): the video and poster load from the site; the clip's files do not.
// The local server also answers /__prev.html with PREV's page, the reference for "nothing moved"; against an address that
// reference page is served by a second local server whose other files come from the address itself.
let base = process.argv[2];
const types = { '.html': 'text/html', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.png': 'image/png', '.ico': 'image/x-icon', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.vtt': 'text/vtt' };
const serve = (pageFor) => {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(req.url.split('?')[0]);
    const p = join(root, path.replace(/\/$/, '/index.html'));
    const page = pageFor(path);
    const planted = extra[p];
    if (page == null && !planted && (!p.startsWith(root) || !existsSync(p) || statSync(p).isDirectory())) { res.writeHead(404); return res.end(); }
    const data = page != null ? Buffer.from(page) : planted || readFileSync(p);
    const size = data.length;
    const type = page != null ? 'text/html' : types[extname(p)] || 'application/octet-stream';
    const range = req.headers.range && req.headers.range.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const s = +range[1] || 0, e = range[2] ? Math.min(+range[2], size - 1) : size - 1;
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${s}-${e}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 });
      return res.end(data.subarray(s, e + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
    res.end(data);
  }).listen(0, '127.0.0.1');
  return new Promise(r => server.once('listening', () => r(server)));
};
// PREV's page is served with its fonts on the site (the same files, see above), so the reference asks no outside host either
const server = await serve(path => path === '/' || path === '/index.html' ? html : path === '/__prev.html' ? prevLocal : null);
const local = `http://127.0.0.1:${server.address().port}`;
if (!base) base = local;
base = base.replace(/\/$/, '');
// against an address: the reference page loads the address's own files (a <base> tag), so both pages draw the same assets
const prevUrl = `${local}/__prev.html`;
if (base !== local) {
  const prevPage = prevLocal.replace('<head>', `<head><base href="${base}/">`);
  server.removeAllListeners('request');
  server.on('request', (req, res) => { if (req.url.split('?')[0] === '/__prev.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(prevPage); } res.writeHead(404); res.end(); });
}
for (const [what, path, type] of [['poster', poster, 'image/'], ['video file', src, 'video/mp4']]) {
  const r = await fetch(`${base}/${path}`, { headers: { Range: 'bytes=0-1023' } }).catch(e => ({ status: String(e) }));
  const ctype = r.headers ? (r.headers.get('content-type') || '') : '';
  ok(r.status === 206 || r.status === 200, `${what} loads from ${base}`, `HTTP ${r.status}, ${ctype}`);
  if (r.headers) ok(ctype.startsWith(type), `${what} is served as ${type}`);
}
for (const f of CLIP_FILES) {
  const r = await fetch(`${base}/${f}?check=${Date.now()}`, { headers: { Range: 'bytes=0-15' } }).catch(e => ({ status: String(e) }));
  ok(r.status === 404, `the clip's ${f.split('/').pop()} is not served`, `HTTP ${r.status}`);
}
// 2b. (2026-12-28) The captions file as the address serves it: WebVTT, 72 cues, rising, inside the film.
{
  const r = await fetch(`${base}/${VTT}?check=${Date.now()}`, { cache: 'no-store' }).catch(e => ({ status: String(e) }));
  const ctype = r.headers ? (r.headers.get('content-type') || '') : '';
  const body = r.arrayBuffer ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0);
  ok(r.status === 200 && ctype.startsWith('text/vtt'), `captions: ${VTT} is served from ${base} as text/vtt`, `HTTP ${r.status}, ${ctype || 'no type'}`);
  const p = parseVtt(body.toString('utf8'));
  ok(!p.err, 'captions: the served file parses as WebVTT', p.err || `${p.cues.length} cues`);
  const cues = p.cues || [];
  if (p.err) console.log('      (the served file\'s cue count, times and end not checked: it is not WebVTT)');
  else {
    ok(cues.length === VTT_CUES, `captions: the served file has ${VTT_CUES} cues`, `${cues.length} cues`);
    const bad = timesOk(cues);
    ok(!bad.length, 'captions: the cues\' times rise, each ending after it starts', bad.slice(0, 2).join('; '));
    const last = cues.length ? Math.max(...cues.map(c => c.end)) : NaN;
    ok(last <= FILM_SECONDS, `captions: every cue ends inside the film's ${FILM_SECONDS} s`, `the last ends at ${last} s`);
  }
  if (base !== local) ok(sha256(body) === VTT_SHA256, `captions: the served file is byte for byte the file Darren read (sha256 ${VTT_SHA256.slice(0, 12)}…)`, `${body.length} bytes, sha256 ${sha256(body).slice(0, 12)}…`);
}

// 3. Render the page in headless Chrome at a phone size and a desktop size.
if (!CHROME) {
  console.log('FAIL  no Chrome found for the render check');
  failed++;
} else {
  const profile = mkdtempSync(join(tmpdir(), 'fs-check-'));
  // Chrome's own autoplay rule, pinned: a video with sound needs a tap; a muted video may start by itself.
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--autoplay-policy=document-user-activation-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  // On every way out, pass or fail or stopped early: stop the one Chrome this check started, and remove its scratch folder.
  const clear = () => { for (let i = 0; i < 25; i++) { try { rmSync(profile, { recursive: true, force: true }); return true; } catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); } } return false; };
  process.on('exit', () => { try { chrome.kill(); } catch {} if (!clear()) console.log(`      (could not remove the scratch folder ${profile})`); });
  const port = await new Promise((res, rej) => {
    let b = '';
    chrome.stderr.on('data', d => { b += d; const m = b.match(/127\.0\.0\.1:(\d+)/); if (m) res(+m[1]); });
    setTimeout(() => rej(new Error('Chrome did not start')), 20000);
  });
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0;
  const pending = new Map();
  const waiters = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const cb = pending.get(m.id); pending.delete(m.id); if (cb) cb(m); } else waiters.forEach(w => w(m));
  };
  const send = (method, params = {}) => new Promise(res => { pending.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const open = async url => {
    const loaded = new Promise(r => waiters.push(m => { if (m.method === 'Page.loadEventFired') r(); }));
    await send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}check=${Date.now()}` });
    await loaded;
    await sleep(3000);
  };
  // every element's place on the page, in document order: tag, class and its box (rounded to the pixel)
  // (brought in line 2026-12-10: the footer's Guides link is left out, and the footer's own elements are listed without their
  // boxes, since the one added link reflows the footer row; everything above the footer is still held to the pixel, and the
  // footer's lines are held apart and under one another by store-links.mjs)
  // (brought in line 2026-12-11: the Popular guides section and everything in it are left out, and every element after it is
  // measured as if the section were not there, by taking off the room it takes: the distance from its top to the next block's;
  // the blocks that hold it are that much shorter, and an element with no box of its own, an option in a closed list, stays at 0)
  const LAYOUT = `(async () => { await document.fonts.ready; const pop = document.getElementById('popular'); const room = pop && pop.nextElementSibling ? pop.nextElementSibling.getBoundingClientRect().top - pop.getBoundingClientRect().top : 0; return [...document.body.querySelectorAll('*')].filter(e => !e.matches('footer a[href="guides/"]') && !(pop && pop.contains(e))).map(e => { const r = e.getBoundingClientRect(); const drawn = r.width || r.height; const after = drawn && pop && (pop.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) ? room : 0; const holds = pop && e.contains(pop) ? room : 0; return e.tagName + '.' + (e.getAttribute('class') || '') + (e.closest('footer') ? '' : ' ' + [r.x, r.y + scrollY - after, r.width, r.height - holds].map(Math.round).join(',')); }); })()`;
  await send('Page.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  for (const [name, w, h] of [['phone 390x844', 390, 844], ['desktop 1440x900', 1440, 900]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    // 3a. A browser that lets a muted video start by itself (Chrome's own rule): it is playing, silent, 3 s after load.
    await open(`${base}/index.html`);
    const v = await evaluate(`(async () => {
      await document.fonts.ready;
      const v = document.querySelector('.reel video'); if (!v) return { none: true };
      const q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : { totalVideoFrames: -1 };
      const r0 = v.getBoundingClientRect();
      const el = s => document.querySelector(s), before = (a, b) => !!(a && b) && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      const reel = v.closest('.reel'), row = el('main .stores'), hero = el('main .hero');
      const rb = row ? row.getBoundingClientRect() : null;
      return { paused: v.paused, time: v.currentTime, frames: q.totalVideoFrames, muted: v.muted, volumeOff: v.muted || v.volume === 0,
        box: [Math.round(r0.width), Math.round(r0.height)],
        under: !!row && !!hero && row.previousElementSibling === hero && reel.previousElementSibling === row,
        order: before(reel, el('.shots')) && before(reel, el('.proof')) && before(reel, el('#product')),
        firstScreen: scrollY === 0 && !!rb && rb.top >= 0 && rb.bottom <= innerHeight && r0.top >= rb.bottom && r0.top < innerHeight - 40,
        where: rb ? 'buttons ' + Math.round(rb.top) + '-' + Math.round(rb.bottom) + 'px, video top ' + Math.round(r0.top) + 'px of ' + innerHeight + 'px' : 'no top buttons',
        sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth };
    })()`);
    ok(v && !v.none, `${name}: the promo video is on the page`);
    const playing = v && !v.none && !v.paused && v.time > 1 && v.frames > 0;
    ok(playing, `${name}: the video is playing by itself 3 s after load`, v && !v.none ? `paused ${v.paused}, at ${(+v.time).toFixed(2)} s, ${v.frames} frames drawn` : 'no video');
    ok(v && !v.none && v.muted && v.volumeOff, `${name}: it plays silent (muted; the sound comes on only with the player's own button)`, v && !v.none ? `muted ${v.muted}` : 'no video');
    if (v && !v.none) {
      ok(v.under && v.order, `${name}: the video sits directly under the headline and its store buttons, before the screenshots, the rating block and the first section`, `under ${v.under}, before the rest ${v.order}`);
      if (w >= 1000) ok(v.firstScreen, `${name}: the headline's store buttons and the top of the video are on the first screen`, v.where);
      else console.log(`      (${name}: ${v.where})`);
      ok(v.sideways <= 0, `${name}: nothing scrolls sideways`, v.sideways > 0 ? `${v.sideways}px wider than the screen` : '');
    }
    // 3a2. (2026-12-28) The captions track as Chrome loads it, and the transcript fold-out by keyboard. A line that can only
    // fail because an earlier one did is not printed again (it says what it skipped), so a fault is red once, for its reason.
    {
      const skip = (what, why) => console.log(`      (${name}: ${what} not checked: ${why})`);
      const c = await evaluate(`(async () => {
        const v = document.querySelector('.reel video'); if (!v) return { none: true };
        const tt = v.textTracks, t = tt[0], el = v.querySelector('track');
        const mode0 = t && t.mode;
        // the file's cues are measured whether or not the track is on by default (that is its own line): a track left off
        // is switched to hidden, which loads its cues without drawing them
        if (t && t.mode === 'disabled') t.mode = 'hidden';
        for (let i = 0; i < 100 && t && !(t.cues && t.cues.length); i++) await new Promise(r => setTimeout(r, 100));
        for (let i = 0; i < 50 && !(v.duration > 0); i++) await new Promise(r => setTimeout(r, 100));
        const cues = t && t.cues ? [...t.cues].map(q => [q.startTime, q.endTime]) : [];
        let at10 = null;
        if (cues.length) { v.pause(); v.currentTime = 10; await new Promise(r => { v.addEventListener('seeked', r, { once: true }); setTimeout(r, 5000); }); await new Promise(r => setTimeout(r, 300)); at10 = [...t.activeCues].map(q => q.text); v.play().catch(() => {}); }
        return { n: tt.length, kind: t && t.kind, lang: t && t.language, label: t && t.label, mode: mode0, cues, duration: v.duration, at10,
          sameOrigin: !!el && new URL(el.src).origin === location.origin, src: el && el.src };
      })()`);
      const ok1 = !!c && !c.none && c.n === 1;
      ok(ok1 && c.kind === 'captions' && c.lang === 'en' && c.label === 'English', `${name}: the film has one text track, captions, en, "English"`, c && !c.none ? `${c.n} track(s), ${c.kind}/${c.lang}/${c.label}` : 'no video');
      if (!ok1) skip('the track\'s mode, origin and cues', c && !c.none ? `${c.n} tracks` : 'no video');
      else {
        ok(c.mode === 'showing', `${name}: the captions are showing from the first second (on by default)`, `mode ${c.mode}`);
        ok(c.sameOrigin, `${name}: the captions load from the page's own address`, c.src);
        ok(c.cues.length === VTT_CUES, `${name}: all ${VTT_CUES} cues are loaded`, `${c.cues.length} cues`);
        if (!c.cues.length) skip('the cues\' times and the cue at 10 s', 'no cue loaded');
        else {
          const badB = timesOk(c.cues.map(([start, end]) => ({ start, end })));
          ok(!badB.length, `${name}: the loaded cues' times rise, each ending after it starts`, badB.slice(0, 2).join('; '));
          const lastB = Math.max(...c.cues.map(x => x[1]));
          ok(lastB <= c.duration, `${name}: every loaded cue ends inside the film (${(+c.duration).toFixed(3)} s)`, `the last ends at ${lastB} s`);
          ok(JSON.stringify(c.at10) === JSON.stringify(['Every firearm is different.']), `${name}: ten seconds in, the cue on screen reads "Every firearm is different."`, JSON.stringify(c.at10));
        }
      }
      // the fold-out: closed on load; Tab from the top store buttons reaches its label; Enter opens it, Enter closes it.
      // Enter is pressed only with the label focused (on anything else it could follow a link off the page).
      const key = async (k, code, vk, text) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, ...(text ? { text } : {}) }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); await sleep(120); };
      const st = () => evaluate(`(() => { const d = document.querySelector('details.transcript'); if (!d) return { none: true }; const s = d.querySelector('summary'), nx = d.nextElementSibling, r = d.getBoundingClientRect(), rn = nx && nx.getBoundingClientRect();
        return { open: d.open, focused: !!s && document.activeElement === s, label: s && s.textContent, first: d.firstElementChild === s, under: d.previousElementSibling === document.querySelector('.reel'),
          top: r.top + scrollY, h: r.height, nextTop: rn ? rn.top + scrollY : null, paras: [...d.querySelectorAll('p')].map(p => p.textContent), shown: [...d.querySelectorAll('p')].filter(p => p.checkVisibility() && p.getBoundingClientRect().height > 0).length }; })()`);
      const click = () => evaluate(`(() => { const s = document.querySelector('details.transcript > summary'); if (s) s.click(); })()`);
      let s0 = await st();
      if (!s0 || s0.none) { ok(false, `${name}: the transcript fold-out is on the page`); skip('the fold-out', 'not on the page'); }
      else {
        ok(!s0.open && s0.shown === 0, `${name}: the transcript fold-out is closed on load`, `open ${s0.open}, ${s0.shown} paragraphs shown`);
        ok(s0.label === LABEL && s0.first && s0.under, `${name}: its label reads "${LABEL}" and it sits directly under the film`, `label "${s0.label}", under the film ${s0.under}`);
        if (s0.open) { await click(); s0 = await st(); console.log(`      (${name}: it was open on load; closed by a tap so the rest is measured from closed)`); }
        await evaluate(`(() => { const a = document.querySelectorAll('main .stores a'); a[a.length - 1].focus(); })()`);
        let tabs = 0, at = await st();
        while (!at.focused && tabs < 25) { await key('Tab', 'Tab', 9); tabs++; at = await st(); }
        if (at.focused) await key('Enter', 'Enter', 13, '\r');
        let s1 = await st();
        ok(at.focused && s1.open, `${name}: Tab reaches the label and Enter opens the fold-out`, `${at.focused ? 'reached in ' + tabs + ' Tab(s)' : 'not reached in ' + tabs + ' Tabs'}, open ${s1.open}`);
        if (!s1.open) { await click(); s1 = await st(); console.log(`      (${name}: not opened by the keyboard; opened by a tap so what it shows is still measured)`); }
        const want = paragraphs() || [];
        ok(s1.open && s1.paras.length === 12 && JSON.stringify(s1.paras) === JSON.stringify(want) && s1.shown === 12, `${name}: opened, it shows the transcript file's twelve paragraphs word for word`, (() => { const i = s1.paras.findIndex((p, k) => p !== want[k]); return `${s1.paras.length} paragraphs, ${s1.shown} shown${i >= 0 ? `; paragraph ${i + 1} reads "${s1.paras[i].slice(0, 50)}"` : ''}`; })());
        ok(s1.nextTop != null && s0.nextTop != null && Math.abs((s1.nextTop - s0.nextTop) - (s1.h - s0.h)) < 1 && s1.h > s0.h && s1.top + s1.h <= s1.nextTop + 0.5, `${name}: opened, it pushes the page down by the room it takes and covers nothing`, `grew ${(s1.h - s0.h).toFixed(1)} px, what follows moved ${(s1.nextTop - s0.nextTop).toFixed(1)} px, its bottom ${(s1.top + s1.h).toFixed(1)} vs the next block's top ${(+s1.nextTop).toFixed(1)}`);
        const con = await evaluate(`(() => { const d = document.querySelector('details.transcript');
          const rgb = c => (c.match(/[\\d.]+/g) || []).map(Number);
          const lum = c => { const [r, g, b] = rgb(c).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const bg = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor, m = rgb(c); if (m.length === 3 || (m.length === 4 && m[3] > 0)) return c; } return 'rgb(255, 255, 255)'; };
          const ratio = e => { const a = lum(getComputedStyle(e).color), b = lum(bg(e)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
          return { label: ratio(d.querySelector('summary')), text: Math.min(...[...d.querySelectorAll('p')].map(ratio)) }; })()`);
        ok(con && con.label >= 4.5 && con.text >= 4.5, `${name}: the label and the text are at least 4.5 to 1 against what they are drawn on`, con ? `label ${con.label.toFixed(2)}:1, text ${con.text.toFixed(2)}:1` : '');
        // what a screen reader is handed: the label as a disclosure, expanded, and every paragraph's words
        await send('DOM.enable'); await send('Accessibility.enable');
        const doc = await send('DOM.getDocument', { depth: 0 });
        const ax = async sel => { const q = await send('DOM.querySelectorAll', { nodeId: doc.result.root.nodeId, selector: sel }); const out = []; for (const nodeId of (q.result && q.result.nodeIds) || []) { const t = await send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false }); const ns = (t.result && t.result.nodes) || []; const n = ns.find(x => !x.ignored) || ns[0]; out.push(n ? { role: n.role && n.role.value, name: n.name && n.name.value, ignored: n.ignored, expanded: ((n.properties || []).find(p => p.name === 'expanded') || {}).value } : null); } return out; };
        const axS = (await ax('details.transcript > summary'))[0];
        const axP = await ax('details.transcript > p');
        const axText = await evaluate(`[...document.querySelectorAll('details.transcript > p')].map(p => p.innerText)`);
        ok(axS && axS.name === LABEL && axS.role === 'DisclosureTriangle' && axS.expanded && axS.expanded.value === true && axP.length === 12 && axP.every(p => p && !p.ignored) && axText.length === 12 && axText.every(x => x.length > 0), `${name}: a screen reader is handed the label as a disclosure ("${LABEL}", expanded) and twelve paragraphs of words`, axS ? `${axS.role} "${axS.name}", expanded ${axS.expanded && axS.expanded.value}, ${axP.filter(p => p && !p.ignored).length} paragraphs in the tree` : 'no label in the tree');
        if (at.focused) { await evaluate(`document.querySelector('details.transcript > summary').focus()`); await key('Enter', 'Enter', 13, '\r'); const s2 = await st(); ok(!s2.open && s2.shown === 0, `${name}: Enter closes it again`, `open ${s2.open}`); }
        else { skip('Enter closes it', 'the keyboard never reached the label'); await click(); }
      }
      // back to the top, at once (the page scrolls smoothly; an element with no box of its own is measured at the scroll)
      await evaluate(`(async () => { if (document.activeElement) document.activeElement.blur(); window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return scrollY; })()`);
    }
    const now = await evaluate(LAYOUT);
    if (SHOTS && v && !v.none) {
      mkdirSync(SHOTS, { recursive: true });
      const full = await evaluate('document.documentElement.scrollHeight');
      const t = await evaluate(`document.querySelector('.reel video').currentTime`);
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: full, scale: 1 } });
      writeFileSync(join(SHOTS, `page-${w}x${h}.png`), Buffer.from(shot.result.data, 'base64'));
      console.log(`      (${name}: picture saved, page-${w}x${h}.png, ${w}x${full}, video at ${(+t).toFixed(1)} s)`);
    }
    // 3b. Nothing else moved: every element sits where it sits on PREV's page (tap-only), in the same browser and size.
    await open(prevUrl);
    const prev = await evaluate(LAYOUT);
    const diff = (now || []).map((x, i) => x === (prev || [])[i] ? null : `${i}: ${x} vs ${(prev || [])[i]}`).filter(Boolean);
    ok(now && prev && now.length === prev.length && !diff.length, `${name}: nothing else on the page moved (all ${prev ? prev.length : 0} elements where they sit on ${PREV}'s page)`, now && prev ? (now.length !== prev.length ? `${now.length} vs ${prev.length} elements` : diff.slice(0, 2).join('; ')) : 'no layout');
    // 3c. A browser that refuses to start video by itself: a script that runs before the page clears autoplay as the
    // video is parsed. The poster shows in the box, and a tap plays it.
    const added = await send('Page.addScriptToEvaluateOnNewDocument', { source: `new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeName === 'VIDEO') n.autoplay = false; }).observe(document, { childList: true, subtree: true });` });
    await open(`${base}/index.html`);
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
    const rv = await evaluate(`(async () => {
      const v = document.querySelector('.reel video'); if (!v) return { none: true };
      const r = v.getBoundingClientRect();
      return { paused: v.paused, time: v.currentTime, poster: v.getAttribute('poster'), controls: v.controls, rect: { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }, box0: [Math.round(r.width), Math.round(r.height)] };
    })()`);
    if (!rv || rv.none) { ok(false, `${name}, autoplay refused: the video is on the page`); continue; }
    ok(rv.paused && rv.time === 0 && rv.controls, `${name}, autoplay refused: the video waits, paused at 0 with its play control`, `paused ${rv.paused}, at ${rv.time} s, controls ${rv.controls}`);
    // Is the poster what is drawn? Screenshot the box (the bottom 72 px or quarter left out: the player's control bar), compare it
    // in the page with the poster drawn the same size; the mean difference per channel must be small.
    const sh = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: rv.rect.x, y: rv.rect.y, width: rv.rect.w, height: rv.rect.h, scale: 1 } });
    if (SHOTS && sh.result) writeFileSync(join(SHOTS, `refused-box-${w}x${h}.png`), Buffer.from(sh.result.data, 'base64'));
    const cmp = await evaluate(`(async () => {
      const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
      const shot = await load('data:image/png;base64,${sh.result && sh.result.data}');
      const p = await load(new URL(${JSON.stringify(POSTER)}, location.href).href);   // the real poster, whatever the tag names
      if (!shot) return { err: 'no screenshot' };
      const w = shot.naturalWidth, h = shot.naturalHeight - Math.max(72, Math.ceil(shot.naturalHeight * 0.25));   // the control bar is about 70 px tall at any size
      const px = img => { const c = document.createElement('canvas'); c.width = w; c.height = shot.naturalHeight; const x = c.getContext('2d');
        x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); if (img === shot) x.drawImage(shot, 0, 0); else if (img) x.drawImage(img, 0, 0, c.width, c.height);
        return x.getImageData(0, 0, w, h).data; };
      // mean difference per channel, and the correlation of brightness: a dark poster on a dark box differs little on
      // average from an empty box, so the correlation is what tells the poster's picture (dial, handle, keypad) is drawn.
      const a = px(shot), b = px(p); let d = 0, n = 0; const la = [], lb = [];
      for (let i = 0; i < a.length; i += 4) { for (let k = 0; k < 3; k++) { d += Math.abs(a[i + k] - b[i + k]); n++; } la.push(a[i] + a[i + 1] + a[i + 2]); lb.push(b[i] + b[i + 1] + b[i + 2]); }
      const mean = x => x.reduce((s, y) => s + y, 0) / x.length, ma = mean(la), mb = mean(lb);
      let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < la.length; i++) { sab += (la[i] - ma) * (lb[i] - mb); saa += (la[i] - ma) ** 2; sbb += (lb[i] - mb) ** 2; }
      return { diff: d / n, corr: saa && sbb ? sab / Math.sqrt(saa * sbb) : 0, poster: !!p };
    })()`);
    ok(cmp && !cmp.err && cmp.poster && cmp.diff < 12 && cmp.corr > 0.9, `${name}, autoplay refused: the poster is what shows in the box`, cmp ? (cmp.err || `mean difference ${(+cmp.diff).toFixed(1)}/255 from the poster, correlation ${(+cmp.corr).toFixed(3)}${cmp.poster ? '' : ', no poster set'}`) : '');
    // the tap: headless Chrome draws no native control to press, so the tap is a user gesture (Runtime.evaluate
    // userGesture) that starts the video the way the play control does.
    const g = await send('Runtime.evaluate', { expression: `document.querySelector('.reel video').play().then(() => 'ok', e => String(e))`, awaitPromise: true, userGesture: true, returnByValue: true });
    const p = await evaluate(`(async () => {
      const v = document.querySelector('.reel video');
      for (let i = 0; i < 150 && (v.paused || v.readyState < 2); i++) await new Promise(r => setTimeout(r, 100));
      const r = v.getBoundingClientRect();
      const out = { paused: v.paused, readyState: v.readyState, size: [v.videoWidth, v.videoHeight], duration: v.duration, error: v.error && v.error.code, box: [Math.round(r.width), Math.round(r.height)] };
      v.pause();
      return out;
    })()`);
    const gv = g && g.result && g.result.result ? g.result.result.value : '?';
    ok(gv === 'ok' && p && !p.paused && p.readyState >= 2 && !p.error, `${name}, autoplay refused: a tap plays it`, p && `play() ${gv}, paused ${p.paused}, readyState ${p.readyState}${p.error ? ', error ' + p.error : ''}`);
    ok(p && p.size[0] === W && p.size[1] === H, `${name}: the file plays at ${W}x${H}`, p && p.size.join('x'));
    ok(p && p.duration >= 180 && p.duration <= 190, `${name}: it is the three-minute promo (180 to 190 seconds)`, p && `${(+p.duration).toFixed(2)} s`);
    ok(p && Math.abs(p.box[0] - rv.box0[0]) <= 1 && Math.abs(p.box[1] - rv.box0[1]) <= 1 && Math.abs(rv.box0[0] / rv.box0[1] - W / H) < 0.02, `${name}: the 16:9 box keeps its size when the file plays`, p && `${rv.box0.join('x')} -> ${p.box.join('x')}`);
  }
  ws.close();
  chrome.kill();
  await new Promise(r => { chrome.once('exit', r); setTimeout(r, 5000); });
  clear();
}
server.close();
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll home video checks passed');
process.exit(failed ? 1 : 0);
