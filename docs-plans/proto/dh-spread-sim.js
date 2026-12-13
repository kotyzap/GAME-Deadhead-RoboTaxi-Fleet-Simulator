/* Prototype 2: does a wider trip-length spread make CAR CHOICE matter?
 * 2x2: trip distribution {today, wide} x dispatch policy {smart, naive}.
 *   smart = the game's pickCar() (nearest idle / best queue end)
 *   naive = a player who sends any free car: random idle car, else random queue slot
 * The smart-vs-naive gap is the value of thinking about deadhead. If it is
 * small in 'today' and large in 'wide', the spread is what the game is missing.
 * 'wide': with prob WIDE_P a new offer's drop-off is re-targeted to one of the
 * 3 zones farthest from its pickup; fare rescaled with the game's own fare
 * formula so multipliers (surge, fareMult, permit) are kept.
 * Usage (from deploy/): node ../docs-plans/proto/dh-spread-sim.js <today|wide> <smart|naive> <seed> [cars] [hours]
 * Prints one JSON line. Game code is untouched.
 */
const fs=require('fs'),path=require('path');const {JSDOM}=require('jsdom');
const [DIST,POL,SEEDs,CARSs,HOURSs]=process.argv.slice(2);
const SEED=+SEEDs||1,CARS=+CARSs||6,HOURS=+HOURSs||12,WIDE_P=0.35;
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const html=fs.readFileSync(path.join(__dirname,'..','..','deadhead.html'),'utf8')
  .replace(/<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com[^>]*><\/script>/i,'')
  .replace(/<script[^>]+src=["']cloud\.js["'][^>]*><\/script>/i,'')
  .replace(/<link[^>]+href=["']https:\/\/[^"']*["'][^>]*>/gi,'');
(async()=>{
  const dom=new JSDOM(html,{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,
    beforeParse(w){w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
      w.fetch=()=>Promise.reject(new Error('offline'));w.Math.random=rng(SEED)}});
  await new Promise(r=>setTimeout(r,80));
  const w=dom.window,A=w.DH_ACT1,S=w.DH,my=rng(SEED*7919);
  A.newFleet('austin');S.ray.skipped=true;S.ray.guided=false;S.cash=1e6;A.PROG().companyCash=1e6;
  w.document.getElementById('garage').hidden=true;
  S.shiftNo=1; /* lift OPENING_CAP (2 cars before first shift) */
  for(let i=0;i<CARS;i++) A.acquire('cab','buy');
  A.PLATFORMS.forEach(p=>{p.on=true;p.offered=0;p.accepted=0});S.onClock=true;S.speed=1;
  const Z=A.zonesFor(S.city),F=A.CFG.fare,cap=A.CFG.queueCap,res=A.CFG.reserveSoc;
  const fareBase=km=>F.base+km*F.perKm+(km/(A.CFG.speedKmh*A.weatherSpeedMult())*60)*F.perMin;
  const seen=new Set();
  function widen(o){
    const far=Z.map(z=>({z,d:A.dist(o.p[0],o.p[1],z.lat,z.lng)})).sort((a,b)=>b.d-a.d).slice(0,3);
    const z=far[Math.floor(my()*far.length)].z;
    const d=[z.lat+(my()-.5)*0.006,z.lng+(my()-.5)*0.006];
    const km=Math.max(1.1,A.dist(o.p[0],o.p[1],d[0],d[1]));
    o.fare*=fareBase(km)/fareBase(o.km);o.d=d;o.km=km;o.to=z.n;
  }
  function cands(o){ /* every car that could legally take it, with the deadhead it would cost */
    const out=[];
    S.cars.forEach(c=>{ if(c.chQueue) return;
      if(c.state==='idle'){const dh=A.dist(c.lat,c.lng,o.p[0],o.p[1]);
        if(c.soc-A.socNeeded(dh+o.km,c)>=res) out.push({c,mode:'idle',dh});}
      else if(c.state==='dispatched'||c.state==='onTrip'){const q=c.queue||[]; if(q.length>=cap) return;
        const e=A.queueEndPoint(c),dh=A.dist(e[0],e[1],o.p[0],o.p[1]);
        if(c.soc-A.socNeeded(dh+o.km+3,c)>=res) out.push({c,mode:'queue',dh,q:q.length});}
    });return out;}
  function sendTo(o,k){ /* = acceptOffer() + assign(), but onto a car WE chose */
    S.ray.firstAcceptDone=true;S.offers=S.offers.filter(x=>x!==o);A.platform(o.plat).accepted++;S.rides.push(o);
    const c=k.c;
    if(k.mode==='idle'){c.ride=o;o.car=c.id;c.state='dispatched';c.route=[[o.p[0],o.p[1]],[o.d[0],o.d[1]]];c.p0=[c.lat,c.lng];}
    else{if(!c.queue)c.queue=[];c.queue.push(o);o.car=c.id;o.queued=true;}
  }
  const st={offers:0,acc:0,dec:0,dhSum:0,spreadSum:0,spreadN:0,regretSum:0,tripKm:0};
  const cash0=S.cash,t0=S.t;
  while(S.t-t0<HOURS*3600&&!S.over){
    A.step(1);
    S.offers.slice().forEach(o=>{
      if(!seen.has(o.id)){seen.add(o.id);if(DIST==='wide'&&my()<WIDE_P)widen(o);}
      st.offers++;
      const cs=cands(o);
      if(!cs.length){A.declineOffer(o.id);st.dec++;return}
      const idle=cs.filter(k=>k.mode==='idle'), pool=idle.length?idle:cs;
      if(idle.length>=2){const d=idle.map(k=>k.dh);st.spreadSum+=Math.max(...d)-Math.min(...d);st.spreadN++}
      let k;
      if(POL==='smart'){const p=A.pickCar(o);k=p?pool.find(x=>x.c===p.car)||cs.find(x=>x.c===p.car):null; if(!k)k=pool.slice().sort((a,b)=>a.dh-b.dh)[0];}
      else k=pool[Math.floor(my()*pool.length)];
      const best=Math.min(...pool.map(x=>x.dh));
      st.regretSum+=k.dh-best;st.dhSum+=k.dh;st.tripKm+=o.km;st.acc++;sendTo(o,k);
    });
  }
  const d=S.d;
  console.log(JSON.stringify({dist:DIST,pol:POL,seed:SEED,cars:S.cars.length,offers:st.offers,acc:st.acc,dec:st.dec,
    cash:+(S.cash-cash0).toFixed(1),gross:+(d.gross||0).toFixed(1),miles:+d.miles.toFixed(1),empty:+d.empty.toFixed(1),
    dhPct:A.deadheadPct(d),unserved:d.unserved||0,avgDhKm:+(st.dhSum/Math.max(1,st.acc)).toFixed(2),
    avgTripKm:+(st.tripKm/Math.max(1,st.acc)).toFixed(2),
    idleSpreadKm:+(st.spreadSum/Math.max(1,st.spreadN)).toFixed(2),choiceOffers:st.spreadN,
    regretKm:+(st.regretSum/Math.max(1,st.acc)).toFixed(2)}));
  process.exit(0);
})();
