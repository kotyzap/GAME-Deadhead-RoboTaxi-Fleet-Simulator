/* Manufacturer Promo — transferplan.md.
 *
 * WHAT THIS PROTECTS
 *
 * The $99 promo is only supposed to be offerable from the IMMEDIATELY
 * PREVIOUS city in the linear unlock chain (austin->dallas->miami->tampa->
 * orlando->sf), only while the current city's garage is genuinely empty,
 * and it must close PERMANENTLY the moment any real car is acquired in that
 * city — even if the fleet later goes back to zero.
 *
 * jsdom has no real indexedDB, so Store.get()/put() always reject in this
 * harness (see LocalStore's own rejection message) — every other save/load
 * test in this suite already works around that by driving state directly
 * rather than round-tripping through the real async Store. This file does
 * the same: PROMO_SRC (the previous-city-car cache promoEligible() reads)
 * is seeded directly via the DH_ACT1.setPromoSrc() test hook rather than
 * waiting on a Store.get() that can never resolve here.
 *
 * PROMO_SRC.cars is a LIST now, not a single .car — the previous city's
 * slot can hold more than one car, and the player picks which one to bring
 * in (promoConfirm(carId), one "Bring it in" button per row in the garage's
 * .gar-promo list). Every seed below uses the array shape.
 *
 * Checks:
 *   1. prevCityId() walks the CHAIN correctly (adjacent only, austin has none).
 *   2. haversineKm() returns a real, sane great-circle distance, not a
 *      hardcoded stand-in.
 *   3. promoEligible() is true only with all of: no cars, at least one
 *      source car cached for the RIGHT previous city, and the promo not
 *      yet used.
 *   4. promoConfirm() debits exactly $99 and lands the CHOSEN car after the
 *      15s timer fires (finishTransfer(), called directly — this test does
 *      not wait on a real animation frame loop) — including picking a
 *      specific car by id out of a multi-car source list.
 *   5. acquire() (buy/rent/finance — not just the promo) permanently sets
 *      PROG.promoUsed for that city, and promoEligible() stays false even
 *      after the fleet goes back to zero.
 *
 * Run: node test/promo-transfer.test.js  (or: npm test)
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
  console.log('Manufacturer promo — adjacent-city, one-shot');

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
      window.confirm = () => true;
    },
  });
  await new Promise((r) => setTimeout(r, 60));

  const w = dom.window;
  const A = w.DH_ACT1;
  const S = w.DH;
  const $ = (id) => w.document.getElementById(id);

  check('DH_ACT1 exposes the promo surface',
    !!A && typeof A.promoEligible === 'function' && typeof A.promoConfirm === 'function' &&
    typeof A.setPromoSrc === 'function' && typeof A.prevCityId === 'function');
  if (!A) { process.exit(1) }

  // ---- the chain itself ---------------------------------------------------
  check('austin has no previous city', A.prevCityId('austin') === null);
  check('dallas\'s previous city is austin', A.prevCityId('dallas') === 'austin');
  check('miami\'s previous city is dallas', A.prevCityId('miami') === 'dallas');
  check('sf\'s previous city is orlando', A.prevCityId('sf') === 'orlando');
  check('an unknown city has no previous city', A.prevCityId('nowhere') === null);

  // ---- real haversine, not a hardcoded stand-in ---------------------------
  const austin = A.CITIES.austin, dallas = A.CITIES.dallas;
  const kmAD = A.haversineKm(austin, dallas);
  const miAD = kmAD / 1.609344;
  check('Austin<->Dallas is a real great-circle distance (~182mi, +/-15mi)',
    Math.abs(miAD - 182) < 15, `got ${miAD.toFixed(1)}mi`);
  check('haversineKm is symmetric', A.haversineKm(dallas, austin) === kmAD);
  check('haversineKm of a point to itself is ~0', A.haversineKm(austin, austin) < 0.001);

  // ---- inter-city roads: baked-path branch vs. the straight-line fallback -
  // deadhead_intercity_roads plan. Pavel has since run
  // `node scripts/bake-intercity-roads.js --write` on his own machine, so the
  // real INTERCITY_ROADS const in the shipped HTML is no longer empty — it's
  // now populated with real baked OSRM routes for all 5 legs. That's the
  // intended real-world outcome of the feature, not a regression, so this
  // suite must not assert on the real shared global's contents. Instead we
  // seed our OWN isolated fake-empty state via setIntercityRoads({}) to prove
  // the fallback-safety behaviour (no baked data -> intercityPath() returns
  // null, today's straight-dashed-line animation is untouched), then move on
  // to seeding a fake leg exactly like the checks below already did.
  check('DH_ACT1 exposes the inter-city-roads surface',
    typeof A.intercityPath === 'function' && typeof A.setIntercityRoads === 'function' &&
    typeof A.startTransfer === 'function' && typeof A.transferTick === 'function');

  A.setIntercityRoads({});
  check('with INTERCITY_ROADS empty (a seeded fake-empty state), no leg has a baked route',
    A.intercityPath('austin', 'dallas') === null);

  // Seed one fake leg — a straight 2-point stand-in, not real OSRM geometry —
  // purely to exercise the lookup/reverse/pathAt wiring without needing
  // network access.
  A.setIntercityRoads({ 'austin|dallas': [austin.lat, austin.lon, dallas.lat, dallas.lon] });

  const fwd = A.intercityPath('austin', 'dallas');
  check('a baked leg comes back as an unpacked [[lat,lng],...] path',
    Array.isArray(fwd) && fwd.length === 2 &&
    fwd[0][0] === austin.lat && fwd[0][1] === austin.lon &&
    fwd[1][0] === dallas.lat && fwd[1][1] === dallas.lon);

  const rev = A.intercityPath('dallas', 'austin');
  check('looking it up the OTHER direction reverses the path (roadKey() convention)',
    rev[0][0] === dallas.lat && rev[1][0] === austin.lat);

  check('pathAt() walks the baked leg by arc length — t=0 is the start city',
    A.pathAt(fwd, 0).pt[0] === austin.lat && A.pathAt(fwd, 0).pt[1] === austin.lon);
  check('pathAt() at t=1 is the end city',
    A.pathAt(fwd, 1).pt[0] === dallas.lat && A.pathAt(fwd, 1).pt[1] === dallas.lon);

  // startTransfer() must pick up the baked path when one exists for the leg
  // being flown, and drop it (null) again once the seed is cleared — proving
  // the fallback isn't a one-way trapdoor, it re-engages leg by leg.
  const fakeCar = { id: 'MY-BAKE', model: 'cab', hold: 'own', soc: 80, odo: 0,
    earn: 0, owed: 0, unpaidDays: 0 };
  // The boot default is S.city==='austin'; force it to 'dallas' so prevId
  // ('austin') and S.city ('dallas') actually form the seeded leg — the
  // newFleet('dallas', ...) call right after this block puts S.city back on
  // its own normal footing regardless of what we leave it as here.
  // Deliberately NOT calling finishTransfer() here: it has a real side
  // effect (markPromoUsed(S.city), permanent for the run) that would poison
  // the 'dallas' eligibility checks right below. newFleet('dallas', ...)
  // resets S.transferring/TRANSFER itself (see its own comment on why), so
  // starting a transfer and letting the next newFleet() clean it up is
  // enough to prove the wiring without touching anything permanent.
  S.city = 'dallas';
  A.startTransfer(fakeCar, 'austin');
  check('startTransfer() wires TRANSFER.path from intercityPath() when a baked leg exists',
    Array.isArray(A.transferring().path) && A.transferring().path.length === 2);

  A.setIntercityRoads({});
  A.startTransfer(fakeCar, 'austin');
  check('clearing INTERCITY_ROADS brings back the straight-line fallback (path is null)',
    A.transferring().path === null);

  // ---- eligibility: needs ALL of no-cars / cached source / not-used ------
  A.newFleet('dallas', { keepCompanyCash: true });
  S.ray.skipped = true;
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  check('setup: a fresh Dallas run starts with no cars', S.cars.length === 0);

  A.setPromoSrc(null);
  check('not eligible before any source has been looked up', A.promoEligible() === false);

  const fakeAustinCar = { id: 'MY-01', model: 'cab', hold: 'own', soc: 80, odo: 1200,
    earn: 0, owed: 0, unpaidDays: 0 };
  A.setPromoSrc({ city: 'dallas', prevId: 'austin', cars: [fakeAustinCar], ready: true });
  check('eligible: no cars, source ready, right previous city, never used',
    A.promoEligible() === true);

  A.setPromoSrc({ city: 'dallas', prevId: 'austin', cars: [], ready: true });
  check('not eligible when the previous city has no saved car',
    A.promoEligible() === false);

  A.setPromoSrc({ city: 'miami', prevId: 'dallas', cars: [fakeAustinCar], ready: true });
  check('not eligible when the cached source is for a DIFFERENT current city',
    A.promoEligible() === false);

  A.setPromoSrc({ city: 'dallas', prevId: 'austin', cars: [fakeAustinCar], ready: true });
  A.markPromoUsed('dallas');
  check('not eligible once PROG.promoUsed is set for this city',
    A.promoEligible() === false);
  check('promoUsed() reports it', A.promoUsed('dallas') === true);
  check('a DIFFERENT city\'s promoUsed is unaffected', A.promoUsed('miami') === false);

  // ---- confirm: debits $99, lands the CHOSEN car with real mileage added,
  // out of a source list with MORE THAN ONE car -----------------------------
  // A DIFFERENT city from the eligibility checks above — 'dallas' already
  // got PROG.promoUsed set there, and that flag is permanent by design.
  A.newFleet('tampa', { keepCompanyCash: true });
  S.ray.skipped = true;
  S.cash = 5000; A.PROG().companyCash = 5000;
  const srcCarA = { id: 'MY-07', model: 'cab', hold: 'own', soc: 91, odo: 3000,
    earn: 12.5, owed: 0, unpaidDays: 0 };
  const srcCarB = { id: 'MY-08', model: 'saloon', hold: 'own', soc: 60, odo: 500,
    earn: 0, owed: 0, unpaidDays: 0 };
  A.setPromoSrc({ city: 'tampa', prevId: 'miami', cars: [srcCarA, srcCarB], ready: true });
  check('setup: eligible again on a fresh run', A.promoEligible() === true);
  check('setup: BOTH previous-city cars are listed, not just one',
    A.promoSrc().cars.length === 2);

  const cashBefore = S.cash;
  // Explicitly pick the SECOND car — proves promoConfirm(carId) honours the
  // player's choice rather than always grabbing cars[0].
  A.promoConfirm('MY-08');
  check('promoConfirm() debits exactly $99', cashBefore - S.cash === A.PROMO_FEE,
    `${cashBefore} -> ${S.cash}`);
  check('the car is NOT in S.cars yet — it is mid-transit', S.cars.length === 0);
  check('S.transferring is true for the 15s window', S.transferring === true);
  check('promoEligible() is false while a transfer is already in flight',
    A.promoEligible() === false);
  check('the UNCHOSEN car stays in the source list mid-transit',
    A.promoSrc().cars.length === 1 && A.promoSrc().cars[0].id === 'MY-07');

  // The real 15s animation runs on requestAnimationFrame; finishTransfer()
  // is exercised directly here rather than waiting on a real frame loop —
  // same reasoning test/stranded.test.js gives for calling strandCar()
  // directly instead of stepping the whole sim to provoke it.
  const expectedOdo = srcCarB.odo + A.haversineKm(A.CITIES.miami, A.CITIES.tampa);
  A.finishTransfer();
  check('the CHOSEN car lands in S.cars after the transfer completes', S.cars.length === 1);
  check('S.transferring is cleared on arrival', S.transferring === false);
  const landed = S.cars[0];
  check('the arrived car is the one that was PICKED (MY-08/saloon), not cars[0]',
    landed.model === 'saloon');
  check('the arrived car\'s odometer is bumped by the REAL adjacent-city mileage',
    Math.abs(landed.odo - expectedOdo) < 0.01, `${landed.odo} vs ${expectedOdo}`);
  check('the arrived car starts idle, not whatever state it had elsewhere',
    landed.state === 'idle');
  check('acquiring the promo car also permanently closes the door for this city',
    A.promoUsed('tampa') === true);

  // ---- confirm() with no carId argument defaults to the first car --------
  // (existing callers — the roster's own condensed nudge, and this test
  // suite's older single-car seeds — never had more than one to choose from.)
  A.newFleet('orlando', { keepCompanyCash: true });
  S.ray.skipped = true;
  S.cash = 5000; A.PROG().companyCash = 5000;
  A.setPromoSrc({ city: 'orlando', prevId: 'tampa', cars: [fakeAustinCar], ready: true });
  A.promoConfirm();
  A.finishTransfer();
  check('promoConfirm() with no argument defaults to cars[0]',
    S.cars.length === 1 && S.cars[0].model === 'cab');

  // ---- one-shot: acquire() (buy/rent/finance) closes it too, permanently -
  A.newFleet('miami', { keepCompanyCash: true });
  S.ray.skipped = true;
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  A.setPromoSrc({ city: 'miami', prevId: 'tampa', cars: [fakeAustinCar], ready: true });
  check('setup: eligible in a fresh Miami run', A.promoEligible() === true);
  A.acquire('cab', 'buy');
  check('setup: a real car was bought (not via the promo)', S.cars.length === 1);
  check('acquire() alone closes the promo for this city', A.promoUsed('miami') === true);
  check('promoEligible() is now false even though PROMO_SRC still looks valid',
    A.promoEligible() === false);

  // Repossession-to-zero must NOT reopen the door (transferplan.md §2).
  S.cars.length = 0;
  check('setup: the fleet is back to zero cars (e.g. repossession)', S.cars.length === 0);
  check('the promo stays permanently closed for this city',
    A.promoEligible() === false && A.promoUsed('miami') === true);

  // ---- UI: multi-car list in the garage modal, condensed teaser in the
  // Fleet Roster panel, and the roster's Buy button actually being usable
  // now that it lives outside the lockable #pb-fleet -----------------------
  // 'sf' rather than 'dallas'/'tampa'/'orlando'/'miami' — every one of those
  // already got PROG.promoUsed set earlier in THIS test file, which would
  // make promoEligible() false here for a reason unrelated to what this
  // section is actually checking.
  A.newFleet('sf', { keepCompanyCash: true });
  S.ray.skipped = true;
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  const rowCarA = { id: 'MY-11', model: 'cab', hold: 'own', soc: 70, odo: 100,
    earn: 0, owed: 0, unpaidDays: 0 };
  const rowCarB = { id: 'MY-12', model: 'saloon', hold: 'own', soc: 55, odo: 200,
    earn: 0, owed: 0, unpaidDays: 0 };
  A.setPromoSrc({ city: 'sf', prevId: 'orlando', cars: [rowCarA, rowCarB], ready: true });
  A.render();
  A.openGarage();   // renderGarage() (and therefore #gar-promo) is only rebuilt on demand

  const garPromo = $('gar-promo');
  check('garage promo list is visible with a multi-car source',
    garPromo && garPromo.hidden === false);
  check('garage promo lists ONE row per car (two cars in, two rows out)',
    (garPromo.querySelectorAll('.promo-row').length === 2));
  check('each promo row carries its own car id on its "Bring it in" button',
    !!garPromo.querySelector('button[data-promo-go="MY-11"]') &&
    !!garPromo.querySelector('button[data-promo-go="MY-12"]'));

  const fleetPromo = $('fleet-promo-cta');
  check('the Fleet Roster panel ALSO shows a condensed promo teaser (not just the garage)',
    fleetPromo && fleetPromo.hidden === false);
  check('the roster teaser mentions the car count and the flat fee',
    /2 cars/.test(fleetPromo.textContent) && fleetPromo.textContent.includes('$99'));

  const buyBtn = $('buy');
  check('the empty-fleet Buy button is styled as the primary CTA (.pri)',
    buyBtn.classList.contains('pri'));
  check('Buy now lives OUTSIDE #pb-fleet, so the panel-lock filter cannot swallow its clicks',
    !w.document.getElementById('pb-fleet').contains(buyBtn));
  // improve01236 #15: panel locks are teaching aids. This is SF — a later
  // city — so a stage the player has already seen anywhere (PROG.stagesSeen,
  // banked by earlier sections of this file) starts OPEN here; only a
  // never-seen stage is still locked. Zero cars no longer decides it.
  const fleetSeen = !!(A.PROG().stagesSeen && A.PROG().stagesSeen.fleet);
  check('#panel-fleet lock in a later city follows stagesSeen, not the car count',
    w.document.getElementById('panel-fleet').classList.contains('locked') === !fleetSeen);

  // Buy an actual car and confirm both promo surfaces close together.
  A.acquire('cab', 'buy');
  A.render();
  check('once a real car is bought, the roster teaser hides itself',
    $('fleet-promo-cta').hidden === true);
  check('Buy drops the .pri emphasis once the fleet is no longer empty',
    !$('buy').classList.contains('pri'));

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
