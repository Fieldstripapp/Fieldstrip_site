// The test safe for the store pictures. EVERY RECORD HERE IS SYNTHETIC: catalog models only, no serials,
// no owner names, no photos, no real counts. Nothing of Darren's collection is in this file.
// The door shot uses a combination record whose hash was made from random bytes: no combination opens it,
// so none is typed, shown or written anywhere.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';

export function serve(root, port = 0) {
  root = resolve(root);
  const T = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp',
    '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
  const srv = createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
    const f = join(root, p);
    if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': T[extname(f).toLowerCase()] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); res.end(readFileSync(f));
  });
  return new Promise(ok => srv.listen(port, '127.0.0.1', () => ok(srv)));
}

// A Capacitor stand-in: the page believes it is the installed app on the given platform. Nothing here reaches a network.
export const shim = (platform, extra = "") => `
window.__errs=[]; window.addEventListener('error',e=>window.__errs.push(String(e.message)));
window.__net=[]; window.alert=function(m){ window.__errs.push('alert: '+m); }; window.confirm=()=>false;
window.Capacitor={ getPlatform:()=>${JSON.stringify(platform)}, isNativePlatform:()=>true, isPluginAvailable:n=>!!(window.Capacitor&&window.Capacitor.Plugins[n]),
  Plugins:{
    App:{ getInfo:async()=>({version:"1.0",build:"1"}), addListener:()=>({remove(){}}) },
    Preferences:{ set:async()=>({}), get:async()=>({value:null}), remove:async()=>({}), keys:async()=>({keys:[]}), clear:async()=>({}) },
    Filesystem:{ readFile:async()=>{ throw new Error("ENOENT"); }, writeFile:async()=>({}), deleteFile:async()=>({}), mkdir:async()=>({}),
      rmdir:async()=>({}), readdir:async()=>({files:[]}), stat:async()=>{ throw new Error("ENOENT"); }, getUri:async o=>({uri:"file:///x/"+o.path}) },
    BarcodeScanner:{ isSupported:async()=>({supported:true}), checkPermissions:async()=>({camera:"granted"}), scan:async()=>({barcodes:[]}) },
    ${extra}
    LocalNotifications:{ checkPermissions:async()=>({display:"granted"}), requestPermissions:async()=>({display:"granted"}),
      schedule:async()=>({}), cancel:async()=>({}), getPending:async()=>({notifications:[]}) }
  }};`;

const DAY = 86400000;
// proSrc: the store's own record name for the platform ("play" or "appstore") -- the store build honours either.
export function seedScript({ proSrc, door = false, pro = true, proRec = null, canik = false }) {
  const lock = door ? JSON.stringify({ on: true, salt: randomBytes(16).toString('hex'), hash: randomBytes(32).toString('hex'), len: 6 }) : null;
  return `(function(){
  localStorage.clear(); sessionStorage.clear();
  const now=Date.now(), DAY=${DAY};
  ["fs_ack","fs_slot_seen","fs_lk_seen","fs_nopin_seen"].forEach(k=>localStorage.setItem(k,"1"));
  localStorage.setItem("fs_terms", JSON.stringify({v:3, at:"2026-11-01"}));
  localStorage.setItem("fs_pro_terms", JSON.stringify({v:1, at:"2026-11-01"}));
  localStorage.setItem("fs_schema_v","3");
  ${pro ? `localStorage.setItem("fs_pro", ${JSON.stringify(JSON.stringify(proRec || { on: true, src: proSrc, ts: 1763800000000 }))});` : ''}
  ${lock ? `localStorage.setItem("fs_lock", ${JSON.stringify(lock)});` : ''}
  const mags=(pre,n,cap,model,brand,role)=>Array.from({length:n},(_,k)=>({id:pre+(k+1), num:k+1, cap, role, model, brand, status:"active", note:"", addedAt:now-40*DAY}));
  const base=(id,model,cal,mk,md,ct,gp,fm,o)=>Object.assign({id, model, cal, rmk:mk, rmd:md, rct:ct, rgp:gp, rfm:fm,
    totalRounds:0, roundsSinceClean:0, roundsSinceSpring:0, lastClean:null, lastChems:"", cleanInterval:500,
    log:[{ts:now-60*DAY, type:"note", msg:"Added to safe · "+cal}], mags:[], magRotDays:90, reminders:[], service:[], zeros:[],
    nfaFilings:[], demoSeen:true}, o);
  const safe=[
    base("demo_g19","g19","9mm","Glock","19 (Gen 3-6)","Semi-auto pistol","Pistols","GLOCK",{
      totalRounds:1840, roundsSinceClean:320, roundsSinceSpring:1840, lastClean:now-12*DAY,
      mags:mags("demo_g19_m",3,15,"Factory 15","Glock","Carry"),
      reminders:[
        {id:"demo_r1", label:"Recoil spring", structured:{component:"Recoil spring assembly",battery:"",torque:"",lube:""}, note:"",
         clock:{type:"rounds", every:5000, anchorRounds:0}, lastDone:now-120*DAY},
        {id:"demo_r2", label:"Wipe down and lube", structured:{component:"",battery:"",torque:"",lube:"Light oil"}, note:"",
         clock:{type:"time", every:30, unit:"days"}, lastDone:now-26*DAY}]}),
    base("demo_ar15","ar15","5.56 / .223","Smith & Wesson","M&P15 Sport II","AR-pattern rifle","Rifles","AR15",{
      totalRounds:2600, roundsSinceClean:410, roundsSinceSpring:2600, lastClean:now-20*DAY, cleanInterval:1000,
      mags:mags("demo_ar_m",4,30,"PMAG 30","Magpul","Range"),
      reminders:[
        {id:"demo_r3", label:"Optic battery", structured:{component:"Red dot",battery:"CR2032",torque:"",lube:""}, note:"",
         clock:{type:"time", every:12, unit:"months"}, lastDone:now-300*DAY}]}),
    base("demo_m500","m500","12 GA","Mossberg","500","Pump shotgun","Shotguns","PUMP-500",{
      totalRounds:450, roundsSinceClean:75, roundsSinceSpring:450, lastClean:now-45*DAY}),
    base("demo_can","cfsup",".30 cal","Dead Air","Sandman-S","Suppressor — sealed","Suppressors","SUP-SEALED",{
      totalRounds:1300, roundsSinceClean:1300, roundsSinceSpring:0, cleanInterval:4000, nfaItemType:"Suppressor",
      nfa:{form:"Form 4 — Transfer", own:"Trust", sub:"2025-01-06", app:"2025-03-14", stamp:""},
      nfaFilings:[{id:"demo_nfa1", type:"form4", customName:null, entity:"Trust", status:"Approved", submitted:"2025-01-06", approved:"2025-03-14", ref:"", note:"", attachments:[]}],
      wt:{base:14.4, unit:"oz", thresh:2, current:15.3},
      log:[{ts:now-200*DAY, type:"note", msg:"Added to safe · .30 cal"},
           {ts:now-199*DAY, type:"nfa", msg:"NFA record added — Form 4 · Trust"},
           {ts:now-199*DAY, type:"nfa", msg:"NFA stamp approved — 67 days after submission"}]})
  ];
  ${canik ? `safe.unshift(base("demo_canik","caniksfxrivals","9mm","Canik","SFx Rival-S","Semi-auto pistol","Pistols","CANIK",{
      totalRounds:700, roundsSinceClean:120, roundsSinceSpring:700, lastClean:now-9*DAY}));` : ''}
  localStorage.setItem("fs_safe", JSON.stringify(safe));
  localStorage.setItem("fs_ammo", JSON.stringify([
    {id:"demo_a1", mk:"Federal", cal:"9mm", gr:"115", bt:"FMJ", qty:850, lot:"", loc:"Can 1", paid:"", bought:1000},
    {id:"demo_a2", mk:"Hornady", cal:"9mm", gr:"135", bt:"JHP", qty:140, lot:"", loc:"Can 1", paid:"", bought:150},
    {id:"demo_a3", mk:"Winchester", cal:"5.56 / .223", gr:"55", bt:"FMJ", qty:620, lot:"", loc:"Can 2", paid:"", bought:1000},
    {id:"demo_a4", mk:"Federal", cal:"12 GA", gr:"", bt:"00 Buck", qty:40, lot:"", loc:"Can 3", paid:"", bought:50}]));
  location.reload(); return 1; })()`;
}
