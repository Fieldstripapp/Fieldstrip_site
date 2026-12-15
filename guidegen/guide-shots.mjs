// guide-shots.mjs — the picture on every guide page, and the gate it shows, taken from the built app page the house way
// (Darren's order guide-pages-2026-12-10, section 2 item 3; the house way = site rework 2026-12-08 / suppressor pictures
// 2026-12-05: ONE headless Chrome, the STORE build of the app's committed page (node tools/devflag.js --tree store www <out>,
// run in the app repo), the device stand-in from lib/demo.mjs, a synthetic safe re-seeded before every shot, door off).
//
// For each row a guide page shows: the safe holds that one catalog row (a synthetic card: catalog model only, no names,
// serials, counts or photos), its gun page opens, FIELD STRIP opens the gate, and the gate's own words are read off the
// screen (heading and every line). Every box is ticked, the walk starts, and the picture is the guide open on its first
// step. A shot is kept only when the screen says so as text: the player is showing, its title is the guide's own first step
// title, the gate had lines, and the page logged no error and asked no network for anything. A shelf guide the app does not
// carry built in is given to the page the way the app holds a downloaded one (fs_lib_g), from the same shelf copy.
//
//   node guidegen/guide-shots.mjs --tree <store tree> --app <fieldstrip-app> --lib <fieldstrip-library> --raw <folder>
//        --stage <n|all> [--app-ref master] [--lib-ref main] [--only id,id]
// (2026-12-12) --stage is the same as the page generator's: the rows of that stage's set (guide-pages-all-2026-12-12, section 1)
// Writes assets/guides/<row>.webp (480 px wide, from the 780x1688 raw PNG) and guidegen/guide-capture.json. Exit 1 if any shot
// failed its screen check (nothing is written for that row); exit 2 on a bad argument.
// PLANT=wrongstep  starts the walk one step on, so the title check must refuse (shown in the order's report).
// PLANT=bplabel    (2026-12-15) puts a stand-in's label ("FIELDSTRIP BEST PRACTICES") on the player screen: the proof must refuse.
// PLANT=skipnext   (2026-12-15) steps twice at step 2, so the walk the screen shows is not the guide's: the proof must refuse.
// PLANT=control    nothing planted; writes nothing (a control run, e.g. on an older store tree whose stand-ins must be refused).
// A planted run writes nothing (no picture, no capture).
import { launch } from './lib/cdp.mjs';
import { serve, shim } from './lib/demo.mjs';
import { readSources, buildSet, refusedRows, stageLimit } from './guide-set.mjs';
import { writeFileSync, readFileSync, mkdirSync, existsSync, renameSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TREE = arg('--tree'), RAW = arg('--raw');
if (!TREE || !RAW || !existsSync(join(TREE || '', 'index.html'))) { console.log('usage: node guidegen/guide-shots.mjs --tree <store tree with index.html> --app <app clone> --lib <library clone> --raw <folder>'); process.exit(2); }
let src;
try { src = readSources({ app: arg('--app'), appRef: arg('--app-ref', 'master'), lib: arg('--lib'), libRef: arg('--lib-ref', 'main') }); }
catch (e) { console.log('REFUSED: ' + e.message); process.exit(2); }
const capFile = join(SITE, 'guidegen', 'guide-capture.json');
const cap = existsSync(capFile) ? JSON.parse(readFileSync(capFile, 'utf8')) : { rows: {} };
cap.refused = cap.refused || {};
let limit; try { limit = stageLimit(arg('--stage')); } catch (e) { console.log('REFUSED: ' + e.message); process.exit(2); }
const S = buildSet(src, { site: SITE, refused: refusedRows(cap), limit });
const ALL = process.argv.includes('--all');
const only = (arg('--only', '') || '').split(',').filter(Boolean);
// (2026-12-11) by default only the rows that have no current picture (none yet, or one taken of another guide) are shot; the
// pictures already taken stay, which is only sound when this store tree is the one they were taken of (checked below)
const current = c => { const r = cap.rows[c.i]; return !!(r && r.guideId === S.lrow.get(c.i).guideId && existsSync(join(SITE, r.picture))); };
const rows = S.shotRows.filter(c => only.length ? only.includes(c.i) : (ALL || !current(c)));
if (!rows.length) { console.log('NOTHING TO SHOOT: every page has a current picture'); process.exit(0); }

const sha = b => createHash('sha256').update(b).digest('hex');
const treeSha = sha(readFileSync(join(TREE, 'index.html')));
// (2026-12-15, Darren's order fixed-gun-pages-2026-12-15 section 3: "One picture per new gun page ... from app master 7677669f")
// each picture now records the store tree, app and library it was taken of, on its own row. A row taken before this carries
// the capture's run-wide record of that time (every row then was of one tree), copied onto it here once; the run-wide fields
// then name the latest run. The library must still be the one the pictures already taken were of (the page text and gate
// come from it), unless every row is shot again (--all).
for (const r of Object.values(cap.rows)) if (!r.appCommit) Object.assign(r, { appCommit: cap.appCommit, storeTreeIndexSha256: cap.storeTreeIndexSha256, libCommit: cap.libCommit });
if (!ALL && Object.keys(cap.rows).length && Object.values(cap.rows).some(r => r.libCommit !== src.libCommit)) {
  console.log('REFUSED: some pictures already taken are of library ' + Object.values(cap.rows).find(r => r.libCommit !== src.libCommit).libCommit.slice(0, 8) + '; this run is of library ' + src.libCommit.slice(0, 8) + '. Shoot them all again with --all.');
  process.exit(2);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const appSrv = await serve(resolve(TREE));
const APP = `http://127.0.0.1:${appSrv.address().port}/index.html`;

// the synthetic safe: one card for the row, nothing else (same record shape as lib/demo.mjs's test safe)
const seed = (c, libGuide) => `(function(){
  localStorage.clear(); sessionStorage.clear();
  const now=Date.now(), DAY=86400000;
  ["fs_ack","fs_slot_seen","fs_lk_seen","fs_nopin_seen"].forEach(k=>localStorage.setItem(k,"1"));
  localStorage.setItem("fs_terms", JSON.stringify({v:3, at:"2026-11-01"}));
  localStorage.setItem("fs_pro_terms", JSON.stringify({v:1, at:"2026-11-01"}));
  localStorage.setItem("fs_schema_v","3");
  localStorage.setItem("fs_pro", JSON.stringify({on:true, src:"appstore", ts:1763800000000}));
  ${libGuide ? `localStorage.setItem("fs_lib_g", ${JSON.stringify(JSON.stringify({ [c.i]: libGuide }))});` : ''}
  const card={id:"gp_card", model:${JSON.stringify(c.i)}, cal:${JSON.stringify((c.chs && c.chs[0]) || c.ch || '')},
    rmk:${JSON.stringify(c.mk)}, rmd:${JSON.stringify(c.md)}, rct:${JSON.stringify(c.ct || '')}, rgp:${JSON.stringify(c.gp)}, rfm:${JSON.stringify(c.fm || '')},
    totalRounds:0, roundsSinceClean:0, roundsSinceSpring:0, lastClean:null, lastChems:"", cleanInterval:500,
    log:[{ts:now-60*DAY, type:"note", msg:"Added to safe"}], mags:[], magRotDays:90, reminders:[], service:[], zeros:[], nfaFilings:[], demoSeen:true};
  localStorage.setItem("fs_safe", JSON.stringify([card]));
  localStorage.setItem("fs_ammo", "[]");
  location.reload(); return 1; })()`;

const V = `const V=e=>{ if(!e) return false; const r=e.getBoundingClientRect(); return r.width>0&&r.height>0; };`;
const ROUTE = (firstTitle) => `${V}
  const no=$('dcNo'); if(no&&V(no)){ no.click(); await S(600); }
  $('homeBtn').click(); await S(800);
  const card=document.querySelector('.fa-card'); if(!card) return {ok:false, why:'no card on the safe'};
  card.click(); await S(1000);
  const fb=$('fieldstripBtn'); if(!fb||!V(fb)) return {ok:false, why:'no FIELD STRIP button on the gun page'};
  fb.click(); await S(1600);
  const scr=document.querySelector('.screen.active').id;
  if(scr!=='scr-gate') return {ok:false, why:'FIELD STRIP opened '+scr+', not the gate'};
  const head=$('gateHead').textContent;
  const gate=[...$('gateItems').children].map(b=>({t:(b.querySelector('.gt')||{}).textContent||'', s:(b.querySelector('.gs')||{}).textContent||''}));
  const go=$('gateGo');
  [...$('gateItems').children].forEach(b=>b.click()); await S(300);
  const goText=go.textContent;
  go.click(); await S(2200);
  ${process.env.PLANT === 'wrongstep' ? `$('nextBtn').click(); await S(900);` : ''}
  const si=$('stepInfo'); if(si) si.scrollTop=0; window.scrollTo(0,0); await S(400);
  const title=$('stepTitle').textContent, num=$('stepNum').textContent, phase=$('stepPhase').textContent;
  const mn=document.getElementById('mnote'); const note=(mn&&!mn.hidden&&V(mn))?mn.textContent:'';
  const active=document.querySelector('.screen.active').id;
  return {ok: active==='scr-player' && title===${JSON.stringify(firstTitle)} && gate.length>0 && gate.every(g=>g.t.trim()) && !!head.trim(),
    why: active+' | '+num+' | '+phase+' | '+title, head, gate, goText, title, num, phase, note};`;
// (2026-12-15, fixed-gun-pages section 3) before a picture is kept, the screen must prove it shows the row's OWN published
// guide and not a Best Practices or pattern stand-in: from the first step (where the picture is taken) the walk is stepped on
// with NEXT through every field-strip step the guide has, and at each step the eyebrow's number and phase and the step title
// are read off the screen; they must be, in order, the shelf guide's own steps (its first K steps, K = its Clear and Strip
// steps), numbered 1 to K of the same total, and no screen on the way may carry a stand-in's label ("BEST PRACTICES",
// "PATTERN GUIDE"). Read only: the page is the store build as shipped, nothing is added to it.
const PROOF = k => `${V}
  const T=e=>e?e.textContent.replace(/\\s+/g,' ').trim():'';
  const act=()=>document.querySelector('.screen.active');
  const label=/BEST PRACTICES|PATTERN GUIDE/i;
  let labelled=label.test(act().innerText||'') ? (act().innerText.match(label)||[''])[0] : '';
  const seen=[];
  ${process.env.PLANT === 'bplabel' ? `{ const d=document.createElement('div'); d.textContent='FIELDSTRIP BEST PRACTICES'; act().appendChild(d); }` : ''}
  for(let i=0;i<${k};i++){
    if(i>0){ $('nextBtn').click(); await S(900); ${process.env.PLANT === 'skipnext' ? `if(i===1){ $('nextBtn').click(); await S(900); }` : ''} }
    if(act().id!=='scr-player') return {seen, labelled, left: act().id};
    seen.push({num:T($('stepNum')), phase:T($('stepPhase')), title:T($('stepTitle'))});
    if(!labelled && label.test(act().innerText||'')) labelled=(act().innerText.match(label)||[''])[0];
  }
  return {seen, labelled, left: ''};`;
const ws1 = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
function judgeProof(g, pr) {
  const k = g.steps.filter(s => s.phase === 'Clear' || s.phase === 'Strip').length, want = g.steps.slice(0, k);
  const total = pr && pr.seen[0] ? (pr.seen[0].num.match(/^STEP 1 \/ (\d+)$/) || [])[1] : null;
  const fails = [];
  if (!pr) fails.push('no answer');
  else {
    if (pr.left) fails.push('the walk left the player for ' + pr.left);
    if (pr.labelled) fails.push('a screen carries the stand-in label "' + pr.labelled + '"');
    if (pr.seen.length !== k) fails.push(`walked ${pr.seen.length} of ${k} field-strip steps`);
    if (!total) fails.push('the first eyebrow is not "STEP 1 / N"');
    pr.seen.forEach((s, i) => {
      const w = want[i]; if (!w) return;
      if (s.title !== ws1(w.title)) fails.push(`step ${i + 1} title "${s.title}" is not the guide's "${ws1(w.title)}"`);
      if (s.phase !== w.phase) fails.push(`step ${i + 1} phase "${s.phase}" is not the guide's "${w.phase}"`);
      if (s.num !== `STEP ${i + 1} / ${total}`) fails.push(`step ${i + 1} eyebrow "${s.num}"`);
    });
  }
  return { ok: !fails.length, k, total: total ? +total : null, fails, walked: pr ? pr.seen.map(s => s.title) : [] };
}
const SETTLE = `(async()=>{ await document.fonts.ready; await Promise.all([...document.images].map(i=>i.decode?i.decode().catch(()=>{}):0));
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); return 1; })()`;
const STATE = `({errs:(window.__errs||[]).filter(e=>!/^alert/.test(e)).slice(-3), alerts:(window.__errs||[]).filter(e=>/^alert/.test(e)).slice(-3), net:(window.__net||[]).slice(-3)})`;

mkdirSync(RAW, { recursive: true });
mkdirSync(join(SITE, 'assets', 'guides'), { recursive: true });
const chrome = await launch('C:/Program Files/Google/Chrome/Application/chrome.exe');
console.log('chrome pid ' + chrome.proc.pid + ' · store tree index.html sha256 ' + treeSha.slice(0, 12) + ' · app ' + src.appCommit.slice(0, 8) + ' · shelf v' + src.shelf);
let bad = 0;
const refusedNow = [], passedOnSecond = [];
// (2026-12-12) the capture is saved every SAVE_EVERY rows as well as at the end, by writing a whole new file and renaming it over
// the old one, so a run that stops part way keeps the pictures it took and a reader never meets half a file
const SAVE_EVERY = 20;
const saveCap = () => {
  if (process.env.PLANT) return;
  Object.assign(cap, { _doc: 'Written by guidegen/guide-shots.mjs: what the built app page showed for each guide page row (gate heading and lines, the first step on screen) and the picture taken of it. The pages copy the gate from here; checks/guide-pages.mjs holds them to it. Each row names the app, store tree and library its picture was taken of (2026-12-15); the run-wide fields name the latest run.',
    appCommit: src.appCommit, storeTreeIndexSha256: treeSha, libCommit: src.libCommit, shelf: src.shelf, at: new Date().toISOString() });
  writeFileSync(capFile + '.tmp', JSON.stringify(cap, null, 1) + '\n'); renameSync(capFile + '.tmp', capFile);
};
let done = 0;
try {
  const p = await chrome.page(); await p.ready;
  await p.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true,
    screenWidth: 390, screenHeight: 844, screenOrientation: { type: 'portraitPrimary', angle: 0 } });
  await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: shim('ios', '') });
  const run = body => p.eval(`(async()=>{ const S=ms=>new Promise(r=>setTimeout(r,ms)); const $=id=>document.getElementById(id); ${body} })()`);
  await p.goto(APP); await sleep(1200);
  for (const c of rows) {
    const g = src.guide(S.lrow.get(c.i).guideId);
    // (2026-12-11) a refused shot is tried a second time, from a fresh seed; a row refused both times is recorded in the
    // capture's "refused" and gets no page in this batch (Darren's order guide-pages-250-2026-12-11, section 5)
    let built, res, ok = false, tries = 0, lastWhy = '', png = null, proof = null;
    while (!ok && tries < 2) {
      tries++; png = null; proof = null;
      // first as the app ships (the guide built in); only when the gun page has no FIELD STRIP, or the guide reads "Nothing published", does the page get the shelf
      // copy the way it holds a downloaded guide, and the shot records which of the two it was
      built = true;
      for (const lib of [null, g]) {
        await p.eval(seed(c, lib)); await sleep(3800);
        await p.eval(SETTLE);
        res = await run(ROUTE(g.steps[0].title)); await p.eval(SETTLE); await sleep(400);
        if (!(res && /no FIELD STRIP|Nothing published/.test(res.why || ''))) break;
        built = false;
      }
      const st = await p.eval(STATE);
      ok = !!(res && res.ok) && !st.errs.length && !st.net.length;
      // (2026-12-15) the picture is taken here, on the first step, and kept only if the walk then proves the guide is the row's own
      if (ok) {
        png = await p.screenshot();
        const pr = await run(PROOF(g.steps.filter(s => s.phase === 'Clear' || s.phase === 'Strip').length));
        const st2 = await p.eval(STATE);
        proof = judgeProof(g, pr);
        if (st2.errs.length || st2.net.length) { proof.ok = false; proof.fails.push('errors or network during the walk: ' + [...st2.errs, ...st2.net].join(' / ')); }
        ok = proof.ok;
      }
      const line = { row: c.i, try: tries, ok, builtIn: built, why: res && res.why, gateLines: res && res.gate ? res.gate.length : 0, note: res && res.note, errs: st.errs, net: st.net, proof: proof && { ok: proof.ok, k: proof.k, total: proof.total, fails: proof.fails } };
      console.log(JSON.stringify(line));
      if (!ok) lastWhy = (res && res.why || 'no answer') + (st.errs.length ? ' | errors: ' + st.errs.join(' / ') : '') + (st.net.length ? ' | network: ' + st.net.join(' ') : '') + (proof && !proof.ok ? ' | proof: ' + proof.fails.join('; ') : '');
    }
    if (!ok) { bad++; refusedNow.push(c.i); cap.refused[c.i] = { times: (cap.refused[c.i] ? cap.refused[c.i].times : 0) + 2, why: lastWhy, at: new Date().toISOString() }; saveCap(); continue; }
    if (process.env.PLANT) { console.log('PLANT ' + process.env.PLANT + ': ' + c.i + ' passed (nothing written)'); continue; }
    if (cap.refused[c.i]) delete cap.refused[c.i];
    if (tries > 1) passedOnSecond.push(c.i);
    const rawPng = join(RAW, c.i + '.png'); writeFileSync(rawPng, png);
    const webp = join(SITE, 'assets', 'guides', c.i + '.webp');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', rawPng, '-vf', 'scale=480:-1:flags=lanczos', '-c:v', 'libwebp', '-quality', '78', '-compression_level', '6', webp]);
    cap.rows[c.i] = { guideId: S.lrow.get(c.i).guideId, builtIn: built, gateHead: res.head, gate: res.gate, gateGo: res.goText,
      step1: { num: res.num, phase: res.phase, title: res.title }, modelNote: res.note || '', picture: 'assets/guides/' + c.i + '.webp',
      pictureSha256: sha(readFileSync(webp)), rawSha256: sha(png),
      appCommit: src.appCommit, storeTreeIndexSha256: treeSha, libCommit: src.libCommit,
      proof: { ok: true, how: 'the walk read off the screen: eyebrow, phase and title of each of the guide\'s field-strip steps, in order, and no stand-in label', fieldStripSteps: proof.k, walkTotal: proof.total, walked: proof.walked } };
    if (++done % SAVE_EVERY === 0) { saveCap(); console.log('saved the capture after ' + done + ' pictures'); }
  }
  p.close();
} finally { chrome.close(); appSrv.close(); }
// (2026-12-11) the capture now keeps the passing shots and records each row refused twice, so the set can leave it out and the
// next run shoots the row that takes its place. A planted run (PLANT=...) writes nothing: its refusals are the plant's.
saveCap();
if (passedOnSecond.length) console.log('passed on the second try: ' + passedOnSecond.join(', '));
console.log(bad ? `REFUSED TWICE: ${bad} row(s) failed their screen check twice (${refusedNow.join(', ')}); recorded, no page for them this batch; ${rows.length - bad} shot(s) passed` : `ALL ${rows.length} SHOTS PASSED THEIR SCREEN CHECK`);
process.exit(bad ? 1 : 0);
