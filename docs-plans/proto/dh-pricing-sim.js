/* Prototype: does pricing deadhead into the offer's displayed net change the
 * shift numbers?  Headless jsdom run of the real engine. Two arms, same RNG
 * seed, same bot; the ONLY difference is the net the bot ranks offers by:
 *   A (today)   net = fare*(1-cut)
 *   B (priced)  net = fare*(1-cut) - deadheadKm * costPerKm(target car, hour)
 * Bot: every sim-second, accept each pending offer whose net >= FLOOR and
 * that pickCar() can serve; decline the rest. Nothing else differs.
 * Run from deploy/:  node ../docs-plans/proto/dh-pricing-sim.js [cars] [hours] [seeds]
 */
const fs=require('fs'),path=require('path');
const {JSDOM}=require('jsdom');
const GAME=path.join(__dirname,'..','..','deadhead.html');
const CARS=+process.argv[2]||3, HOURS=+process.argv[3]||12, SEEDS=+process.argv[4]||3;
const FLOOR=0;            /* accept if net >= $0 */
const ARMS=(process.argv[5]||'A,B').split(',');
const SHADOW=+process.argv[6]||2.5;   /* arm C: opportunity cost $/km of deadhead (paid-km revenue displaced) */
const MI_PER_KM=0.621371;
function loadable(h){return h
  .replace(/<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com[^>]*><\/script>/i,'')
  .replace(/<script[^>]+src=["']cloud\.js["'][^>]*><\/script>/i,'')
  .replace(/<link[^>]+href=["']https:\/\/[^"']*["'][^>]*>/gi,'')}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
async function run(arm,seed){
  const dom=new JSDOM(loadable(fs.readFileSync(GAME,'utf8')),{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,
    beforeParse(w){w.matchMedia=w.matchMedia||function(q){return{matches:false,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}};
      w.fetch=()=>Promise.reject(new Error('offline'));
      w.Math.random=mulberry32(seed);}});
  await new Promise(r=>setTimeout(r,80));
  const w=dom.window,A=w.DH_ACT1,S=w.DH,$=id=>w.document.getElementById(id);
  A.newFleet('austin'); S.ray.skipped=true; S.ray.guided=false;
  S.cash=100000; A.PROG().companyCash=100000;
  S.offers.length=0; S.rides.length=0; $('garage').hidden=true;
  for(let i=0;i<CARS;i++) A.acquire('cab','buy');
  A.PLATFORMS.forEach(p=>{p.on=true;p.offered=0;p.accepted=0}); S.onClock=true; S.speed=1;
  const cut=o=>A.platform(o.plat).cut;
  function costPerKm(c){const sp=A.spec(c);const h=Math.floor(S.t/3600)%24;
    const energy=sp.kwhPerKm*A.CFG.heatPenalty*A.tariff(h);
    const perMi=sp.cpm.dep*A.cityK('depK')+sp.cpm.maint+A.insPerMile()+sp.cpm.soft;
    return energy+perMi*MI_PER_KM}
  function net(o){const base=o.fare*(1-cut(o)); if(arm==='A') return base;
    const t=A.pickCar(o); if(!t) return -1;
    return base-t.dh*(arm==='C'?SHADOW:costPerKm(t.car))}
  const st={offered:0,acc:0,dec:0,dhKmAtAccept:0};
  const cash0=S.cash; const t0=S.t;
  while(S.t-t0<HOURS*3600&&!S.over){
    A.step(1);
    S.offers.slice().forEach(o=>{ st.offered++;
      const n=net(o), can=!!A.pickCar(o);
      if(can&&n>=FLOOR){ st.dhKmAtAccept+=A.pickCar(o).dh; st.acc++; A.acceptOffer(o.id) }
      else { st.dec++; A.declineOffer(o.id) }});
  }
  const d=S.d;
  return {arm,seed,offered:st.offered,acc:st.acc,dec:st.dec,
    rides:d.rides||0,gross:d.gross||0,commission:d.commission||0,cost:d.cost||0,energy:d.energy||0,
    miles:d.miles,empty:d.empty,dhPct:A.deadheadPct(d),unserved:d.unserved||0,
    cashDelta:S.cash-cash0,avgDhKm:st.acc?st.dhKmAtAccept/st.acc:0};
}
(async()=>{
  const rows=[];
  for(let s=1;s<=SEEDS;s++){ for(const a of ARMS) rows.push(await run(a,s)); }
  const f=(x,n)=>(+x).toFixed(n===undefined?0:n);
  console.log(`Austin · ${CARS} cars · ${HOURS}h shift · bot floor $${FLOOR} · arms ${ARMS.join('/')} · shadow $${SHADOW}/km\n`);
  console.log('arm seed offers acc dec rides  gross  comm   cost  energy  miles empty  DH%  unsrv  avgDHkm  cashΔ');
  rows.forEach(r=>console.log(`${r.arm}   ${r.seed}   ${String(r.offered).padStart(4)} ${String(r.acc).padStart(3)} ${String(r.dec).padStart(3)}  ${String(r.rides).padStart(3)}  ${f(r.gross).padStart(5)} ${f(r.commission).padStart(5)} ${f(r.cost).padStart(6)}  ${f(r.energy).padStart(5)}  ${f(r.miles).padStart(5)} ${f(r.empty).padStart(5)}  ${String(r.dhPct).padStart(3)}  ${String(r.unserved).padStart(4)}   ${f(r.avgDhKm,2).padStart(5)}  ${f(r.cashDelta).padStart(6)}`));
  const avg=arm=>{const a=rows.filter(r=>r.arm===arm);const k=Object.keys(a[0]).filter(k=>typeof a[0][k]==='number');const o={};k.forEach(x=>o[x]=a.reduce((s,r)=>s+r[x],0)/a.length);return o};
  const a=avg(ARMS[0]),b=avg(ARMS[ARMS.length-1]);
  console.log('\nmean      '+ARMS[0]+'        '+ARMS[ARMS.length-1]+'      Δ');
  ['acc','rides','gross','cost','miles','empty','dhPct','unserved','avgDhKm','cashDelta'].forEach(k=>console.log(`${k.padEnd(9)} ${f(a[k],1).padStart(7)}  ${f(b[k],1).padStart(7)}  ${f(b[k]-a[k],1).padStart(7)}`));
process.exit(0)})();
