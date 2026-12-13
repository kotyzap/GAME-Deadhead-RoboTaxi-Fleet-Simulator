/* Prototype 3: is REFUSING a far-pickup offer a real deadhead decision once
 * the platform rating penalty applies?
 * The AI dispatcher is untouched (real acceptOffer -> assign -> pickCar).
 * Bot: accept unless pickCar's deadhead > THR km (or no car can take it).
 * Declines are "considered" (past CFG.declineGraceSec) so they count against
 * acceptance rate -> volumeMult, exactly as a real player's would.
 * mode 'snap' declines instantly instead (inside the grace window).
 * Usage (from deploy/): node ../docs-plans/proto/dh-decline-sim.js <city> <cars> <thrKm|inf> <seed> [considered|snap] [hours]
 */
const fs=require('fs'),path=require('path');const {JSDOM}=require('jsdom');
const [CITY,CARSs,THRs,SEEDs,MODE='considered',HOURSs='12']=process.argv.slice(2);
const CARS=+CARSs,THR=THRs==='inf'?Infinity:+THRs,SEED=+SEEDs,HOURS=+HOURSs;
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
  const w=dom.window,A=w.DH_ACT1,S=w.DH;
  A.newFleet(CITY);S.ray.skipped=true;S.ray.guided=false;S.cash=1e6;A.PROG().companyCash=1e6;
  w.document.getElementById('garage').hidden=true;S.shiftNo=1;
  for(let i=0;i<CARS;i++) A.acquire('cab','buy');
  A.PLATFORMS.forEach(p=>{p.on=true;p.offered=0;p.accepted=0});S.onClock=true;S.speed=1;
  const grace=A.CFG.declineGraceSec;
  const st={seen:0,acc:0,decFar:0,decNoCar:0,dhAcc:0,dhOffered:[]};
  const cash0=S.cash,t0=S.t;
  function dec(o){ if(MODE!=='snap') o.left=Math.min(o.left,o.leftInit-grace-0.1); A.declineOffer(o.id) }
  while(S.t-t0<HOURS*3600&&!S.over){
    A.step(1);
    S.offers.slice().forEach(o=>{
      st.seen++;
      const t=A.offerTarget(o);
      if(!t){st.decNoCar++;dec(o);return}
      st.dhOffered.push(t.dh);
      if(t.dh>THR){st.decFar++;dec(o);return}
      st.acc++;st.dhAcc+=t.dh;A.acceptOffer(o.id);
    });
  }
  const d=S.d,q=st.dhOffered.slice().sort((a,b)=>a-b),pc=x=>q.length?q[Math.min(q.length-1,Math.floor(x*q.length))]:0;
  const rate=p=>p.offered<5?1:p.accepted/p.offered;
  console.log(JSON.stringify({city:CITY,cars:S.cars.length,thr:THRs,mode:MODE,seed:SEED,
    seen:st.seen,acc:st.acc,decFar:st.decFar,decNoCar:st.decNoCar,
    cash:+(S.cash-cash0).toFixed(1),gross:+(d.gross||0).toFixed(1),miles:+d.miles.toFixed(1),empty:+d.empty.toFixed(1),
    dhPct:A.deadheadPct(d),unserved:d.unserved||0,avgDhAcc:+(st.dhAcc/Math.max(1,st.acc)).toFixed(2),
    dhP50:+pc(.5).toFixed(2),dhP80:+pc(.8).toFixed(2),dhP95:+pc(.95).toFixed(2),
    rate:A.PLATFORMS.map(p=>p.id+':'+Math.round(rate(p)*100)+'%x'+A.volumeMult(p)).join(' ')}));
  process.exit(0);
})();
