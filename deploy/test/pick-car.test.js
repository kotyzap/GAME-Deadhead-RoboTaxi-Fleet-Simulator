/* One dispatch rule, three readers — pickCar() (0.81.0).
 *
 * WHY THIS EXISTS
 *
 * Until 0.81.0 the "which car gets this ride?" rule was implemented three
 * times: assign() (the real one), previewDeadhead() (a hand-maintained mirror
 * for the OFFERS zone-chip tint, whose own comment conceded it "must be kept
 * in lockstep with assign()") and deadheadKm() (the offer row's deadhead
 * figure). Two of those three had already drifted:
 *
 *   - deadheadKm() checked only state==='idle'. It ignored c.chQueue (a car
 *     already ordered to a charger) and the CFG.reserveSoc range guard, so it
 *     could quote a deadhead measured from a car assign() would have refused.
 *   - deadheadKm() also returned null ("no car free") whenever every car was
 *     busy, even though assign() would happily have QUEUED the ride on one.
 *
 * Pavel asked for the offer row to name the car the ride will go to. A label
 * that names a different car than the click hands it to is worse than no
 * label, so rather than add a fourth copy of the rule, the selection came out
 * into pickCar(ride) — pure, mutating nothing — and all three callers now ask
 * it.
 *
 * WHAT THIS PROTECTS
 *
 *   1. pickCar() and assign() always name the SAME car. This is the whole
 *      contract; if it breaks, the offer row starts lying.
 *   2. pickCar() is pure. It is called every render() tick by the zone chips
 *      and the offer rows, so a stray `c.queue=[]` or state write would be a
 *      side effect firing dozens of times a second.
 *   3. The guards deadheadKm() used to skip — chQueue and reserveSoc — are
 *      now honoured, and a fleet where everyone is busy names the car that
 *      would be QUEUED rather than reporting "no car free".
 *   4. previewDeadhead() still returns Infinity (not null) for "nobody can
 *      take it" — the zone-chip tint scale depends on that, and it is the one
 *      place the return shape deliberately differs from offerTarget()'s.
 *
 * Run: node test/pick-car.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const GAME = path.join(__dirname, '..', '..', 'deadhead.html');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
  failures++;
}

function loadableScript(html) {
  return html
    .replace(/<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com[^>]*><\/script>/i, '')
    .replace(/<script[^>]+src=["']cloud\.js["'][^>]*><\/script>/i, '')
    .replace(/<link[^>]+href=["']https:\/\/[^"']*["'][^>]*>/gi, '');
}

(async () => {
  console.log('pickCar: one dispatch rule, three readers');

  const dom = new JSDOM(loadableScript(fs.readFileSync(GAME, 'utf8')), {
    url: 'http://localhost/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.matchMedia = window.matchMedia || function (q) {
        return { matches: false, media: q, addEventListener() {},
          removeEventListener() {}, addListener() {}, removeListener() {} };
      };
      window.fetch = () => Promise.reject(new Error('offline in test'));
    },
  });
  await new Promise((r) => setTimeout(r, 60));

  const w = dom.window;
  const A = w.DH_ACT1;
  const S = w.DH;
  const $ = (id) => w.document.getElementById(id);

  check('DH_ACT1 exposes pickCar and offerTarget',
    !!A && typeof A.pickCar === 'function' && typeof A.offerTarget === 'function' &&
    typeof A.assign === 'function' && typeof A.previewDeadhead === 'function');
  if (!A || typeof A.pickCar !== 'function') { process.exit(1) }

  function fresh() {
    A.newFleet('austin');
    S.ray.skipped = true;
    S.cash = 100000; A.PROG().companyCash = 100000;
    S.onClock = true;
    A.PLATFORMS.forEach(function (p) { p.on = true; p.offered = 0; p.accepted = 0 });
    S.offers.length = 0; S.rides.length = 0;
    $('garage').hidden = true;
    return S;
  }
  const zs = A.zones();
  let rid = 0;
  function ride(from, to) {
    from = from || zs[0]; to = to || zs[1];
    return { id: 'r' + (++rid), from: from.n, to: to.n,
      p: [from.lat, from.lng], d: [to.lat, to.lng], km: 5, fare: 40,
      wait: 0, car: null, plat: 'zipp', left: 45 };
  }

  // ==== 1. pickCar and assign never disagree ================================
  // Several idle cars parked on different zones, so the choice is non-trivial
  // and a different car wins depending on where the pickup is.
  //
  // The fleet is deliberately built by acquiring until the cap refuses rather
  // than assuming a number: Act 1 caps the opening fleet (OPENING_CAP/effCap)
  // and SF's soloSeat allows exactly one, so a hardcoded three-car setup would
  // pass here and break the moment this ran against another city.
  function scatter() {
    fresh();
    let guard = 0;
    while (guard++ < 6) { A.acquire('cab', 'buy') }
    S.cars.forEach(function (c, i) {
      const z = zs[i % zs.length];
      c.lat = z.lat; c.lng = z.lng;
    });
    return S.cars.length;
  }
  const fleetN = scatter();
  check('the test fleet has more than one car to choose between', fleetN > 1,
    `${fleetN} car(s)`);

  let agreed = 0, tried = 0;
  for (let i = 0; i < zs.length; i++) {
    scatter();
    const r = ride(zs[i], zs[(i + 1) % zs.length]);
    const predicted = A.pickCar(r);
    const target = A.offerTarget(r);
    const ok = A.assign(r);
    tried++;
    if (predicted && ok && r.car === predicted.car.id &&
        target && target.id === predicted.car.id) agreed++;
  }
  check('pickCar, offerTarget and assign name the same car for every pickup',
    agreed === tried, `${agreed}/${tried} agreed`);

  // ==== 2. pickCar mutates nothing ==========================================
  // It runs every render() tick from the zone chips and the offer rows, so a
  // side effect here fires dozens of times a second.
  fresh();
  A.acquire('cab', 'buy');
  const car = S.cars[0];
  delete car.queue;                     // as a car looks before its first ride
  const before = {
    state: car.state, ride: car.ride, queue: car.queue,
    lat: car.lat, lng: car.lng, soc: car.soc,
  };
  const probe = ride();
  A.pickCar(probe);
  A.pickCar(probe);
  check('pickCar leaves car.state alone', car.state === before.state);
  check('pickCar does not attach a ride', car.ride === before.ride);
  check('pickCar does not create car.queue (the old assign() side effect)',
    car.queue === undefined, 'queue was ' + JSON.stringify(car.queue));
  check('pickCar does not set ride.car', probe.car === null);
  check('pickCar moves nothing', car.lat === before.lat && car.lng === before.lng &&
    car.soc === before.soc);

  // ==== 3. the guards deadheadKm() used to skip =============================
  // chQueue: the operator has already sent this car to a charger. assign()
  // has always refused it; deadheadKm() used to quote a deadhead from it.
  fresh();
  A.acquire('cab', 'buy');
  const only = S.cars[0];
  only.state = 'idle'; only.chQueue = { n: 'Test charger' };
  check('a car already ordered to a charger is not offered as the target',
    A.pickCar(ride()) === null);
  check('...and deadheadKm agrees rather than quoting that car',
    A.deadheadKm(ride()) === null);
  only.chQueue = null;
  check('...and it becomes eligible again once the charge order is cleared',
    A.pickCar(ride()) !== null);

  // reserveSoc: a nearly-flat car cannot be handed a ride it can't finish.
  fresh();
  A.acquire('cab', 'buy');
  S.cars[0].soc = 1;
  check('a nearly-flat car is not offered as the target', A.pickCar(ride()) === null);
  check('...and deadheadKm reports no car rather than a bogus distance',
    A.deadheadKm(ride()) === null);

  // ==== 4. everyone busy names the QUEUED car, not "no car free" ============
  fresh();
  A.acquire('cab', 'buy');
  const busy = S.cars[0];
  check('the fleet has a car to make busy', !!busy);
  A.assign(ride());                     // takes the only car
  check('...which is now dispatched', busy.state === 'dispatched');
  const second = ride(zs[2], zs[0]);
  const t2 = A.offerTarget(second);
  check('with every car busy, offerTarget still names the car that would queue it',
    !!t2 && t2.id === busy.id, JSON.stringify(t2));
  check('...and reports mode "queue" so the row can say so',
    !!t2 && t2.mode === 'queue');
  check('...and a deadhead figure instead of null (the old "no car free")',
    typeof A.deadheadKm(second) === 'number');

  // Queue depth drives the row's "(next)" / "(behind N)" suffix, so it must be
  // the depth BEFORE this ride joins — what the player is told they'd stack on.
  const depthBefore = (busy.queue || []).length;
  check('...and the queue depth it reports is the depth before this ride joins',
    t2.queue === depthBefore, `${t2.queue} vs ${depthBefore}`);

  // The rendered row itself, not just the data behind it: a busy car with an
  // empty queue must read "(next)", never "(queue 0)" / "(behind 0)", which
  // says the opposite of what it means.
  S.offers.length = 0;
  let spawnGuard = 0;
  while (S.offers.length === 0 && spawnGuard++ < 800) A.spawnRides(5);
  A.render();
  const rowEl = $('offer-list').querySelector('.offer-rt');
  const rowTxt = rowEl ? rowEl.textContent : '';
  check('the offer row names a car', /→ [A-Z]{2}-\d+/.test(rowTxt), rowTxt);
  check('...and a busy car with an empty queue reads "(next)", not a zero count',
    !/\((?:queue|behind) 0\)/.test(rowTxt), rowTxt);

  // ==== 5. previewDeadhead keeps its Infinity contract ======================
  // The zone-chip tint scales against a number; null would poison the maths.
  fresh();                              // no cars at all
  check('previewDeadhead returns Infinity for an empty fleet, not null',
    A.previewDeadhead(zs[0].lat, zs[0].lng) === Infinity);
  A.acquire('cab', 'buy');
  S.cars[0].lat = zs[0].lat; S.cars[0].lng = zs[0].lng;
  const pd = A.previewDeadhead(zs[0].lat, zs[0].lng);
  check('previewDeadhead returns a finite km once a car could take it',
    typeof pd === 'number' && isFinite(pd), String(pd));

  // ==== 6. satellite is the default, and the label follows the save =========
  check('a fresh run opens on satellite imagery', S.mapStyle === 'satellite');
  check('...and the settings button says so rather than the old default',
    $('mapstyle-tag').textContent === 'Satellite');
  /* The .map-sat class and the button label are asserted through the funnel
     rather than at boot, because the boot path only reaches setMapStyle()
     via initMap(), which needs a real Leaflet — and Leaflet is stripped from
     this DOM (loadableScript). What matters and IS testable here is that one
     call moves all three together: S.mapStyle, the class the night-dim rule
     keys off (#map.night.map-sat), and the settings label. They used to be
     able to disagree — loading a save assigned S.mapStyle directly and never
     repainted the button, which stayed invisible only while the default
     matched what nearly every save held. */
  A.setMapStyle('standard');
  check('switching to standard moves state, class and label together',
    S.mapStyle === 'standard' && $('mapstyle-tag').textContent === 'Standard' &&
    !$('map').classList.contains('map-sat'));
  A.setMapStyle('satellite');
  check('...and back to satellite likewise',
    S.mapStyle === 'satellite' && $('mapstyle-tag').textContent === 'Satellite' &&
    $('map').classList.contains('map-sat'));

  console.log(failures === 0
    ? 'All pickCar checks passed.'
    : `${failures} pickCar check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1) });
