/* Prototype 4 (2026-12-13): RIDER PATIENCE. Does a pickup deadline make
 * "Accept" a real decision at every fleet size?
 * Mechanic lives HERE, not in the game: every accepted ride gets a patience
 * (sim-seconds from accept). Not picked up in time -> rider cancels: no fare,
 * car freed where it stands, S.d.cancels++, safety -PEN (game's own -2.5).
 * Bots: 'all' accepts everything a car can take (today's dominant strategy);
 * 'k<x>' accepts only if estimated pickup ETA <= x * patience.
 * Declines are 'considered' (count against acceptRate) or 'snap' (free, 3s grace).
 * Usage (from deploy/): node ../docs-plans/proto/dh-patience-sim.js <city> <cars> <patienceMin> <all|k0.8> <seed> [considered|snap] [hours] [pen]
 */
const fs=require('fs'),path=require('path');const {JSDOM}=require('jsdom');
const [CITY,CARSs,PMINs,POL,SEEDs,MODE='considered',HOURSs='16',PENs='2.5']=process.argv.slice(2);
const CARS=+CARSs,PMIN=+PMINs,SEED=+SEEDs,HOURS=+HOURSs,PEN=+PENs,K=POL==='all'?Infinity:+POL.slice(1);
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const prng=rng(SEED*7919+13);            /* own stream: patience draws must not shift the game's RNG */
const R=6371,rad=x=>x*Math.PI/180;
function km(a,b){const dl=rad(b[0]-a[0]),dg=rad(b[1]-a[1]);const h=Math.sin(dl/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
const html=fs.readFileSync(path.join(__dirname,'..','..','deadhead.html'),'utf8')
  .replace(/<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com[^>]*><\/script>/i,'')
  .replace(/<script[^>]+src=["']cloud\.js["'][^>]*><\/script>/i,'')
  .replace(/<link[^>]+href=["']https:\/\/[^"']*["'][^>]*>/gi,'');
(async()=>{
  const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,
    beforeParse(w){w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
      w.fetch=()=>Promise.reject(new Error('offline'));w.Math.random=rng(SEED)}});
  await new Promise(r=>setTimeout(r,80));
  const w=dom.window,A=w.DH_ACT1,S=w.DH;
  A.newFleet(CITY);S.ray.skipped=true;S.ray.guided=false;S.cash=1e6;A.PROG().companyCash=1e6;
  w.document.getElementById('garage').hidden=true;S.shiftNo=1;
  S.t=Math.floor(S.t/86400)*86400+6*3600;   /* fixed 06:00 start — newFleet seeds from the wall clock */
  for(let i=0;i<CARS;i++) A.acquire('cab','buy');
  A.PLATFORMS.forEach(p=>{p.on=true;p.offered=0;p.accepted=0});S.onClock=true;S.speed=1;
  A.CFG.cancelAt=1e9;   /* incidents just clear: models a player who handles them, isolates the patience effect */
  const grace=A.CFG.declineGraceSec,spd=A.CFG.speedKmh;
  /* Pickup ETA in sim-seconds along everything the chosen car is already committed to. */
  function eta(o,t){
    const c=S.cars.filter(x=>x.id===t.id)[0]; let pos=[c.lat,c.lng],d=0;
    if(t.mode==='queue'){
      (c.route||[]).forEach(p=>{d+=km(pos,p);pos=p});
      (c.queue||[]).forEach(q=>{d+=km(pos,q.p)+q.km;pos=q.d});
    }
    return (d+km(pos,o.p))/spd*3600;
  }
  const st={seen:0,acc:0,dec:0,decNoCar:0,late:0,lostFare:0,etaAcc:0,queuedAcc:0};
  const cash0=S.cash,t0=S.t;
  function dec(o){ if(MODE!=='snap') o.left=Math.min(o.left,o.leftInit-grace-0.1); A.declineOffer(o.id) }
  while(S.t-t0<HOURS*3600&&!S.over){
    A.step(1);
    S.offers.slice().forEach(o=>{
      st.seen++;
      const t=A.offerTarget(o);
      if(!t){st.decNoCar++;dec(o);return}
      const pat=PMIN*60*(0.7+0.6*prng()), e=eta(o,t);     /* shown on the card: ETA vs patience */
      if(e>K*pat){st.dec++;dec(o);return}
      st.acc++;st.etaAcc+=e;if(t.mode==='queue')st.queuedAcc++;
      A.acceptOffer(o.id);o.tAcc=S.t;o.patience=pat;
    });
    S.rides.slice().forEach(r=>{
      if(r.tAcc==null) return;
      const c=S.cars.filter(x=>x.id===r.car)[0];
      if(c&&c.ride===r&&c.reached){r.tAcc=null;return}          /* picked up in time */
      if(S.t-r.tAcc<=r.patience) return;
      st.late++;st.lostFare+=r.fare;S.d.cancels++;
      S.safety=Math.max(0,S.safety-PEN);
      if(c){
        if(c.ride===r){c.ride=null;c.reached=false;c.route=[];if(c.state!=='blocked')c.state='idle'}
        else if(c.queue) c.queue=c.queue.filter(q=>q!==r);
      }
      S.rides=S.rides.filter(x=>x!==r);
      A.checkSafety();
    });
  }
  const d=S.d,rate=p=>p.offered<5?1:p.accepted/p.offered;
  console.log(JSON.stringify({city:CITY,cars:S.cars.length,pmin:PMIN,pol:POL,mode:MODE,pen:PEN,seed:SEED,
    seen:st.seen,acc:st.acc,dec:st.dec,decNoCar:st.decNoCar,late:st.late,
    cash:+(S.cash-cash0).toFixed(1),done:d.done,cancels:d.cancels,safety:+S.safety.toFixed(1),permit:S.permit,
    dhPct:A.deadheadPct(d),avgEtaMin:+(st.etaAcc/Math.max(1,st.acc)/60).toFixed(1),
    queuedPct:Math.round(100*st.queuedAcc/Math.max(1,st.acc)),
    rate:A.PLATFORMS.map(p=>p.id+':'+Math.round(rate(p)*100)+'%x'+A.volumeMult(p)).join(' ')}));
  process.exit(0);
})();
