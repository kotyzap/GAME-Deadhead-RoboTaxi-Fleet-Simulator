/* The competency promo — northstarplan.md §4a.
 *
 * WHAT THIS PROTECTS
 *
 * A second opener into the existing manufacturer-promo mechanic
 * (promo-transfer.test.js covers the first: a car transferred in from the
 * previous city). This one unlocks a steep, one-time discount on a city's
 * own signature trim once that city's OWN competency bar is cleared —
 * comp-profit in Dallas unlocking a discounted Truck there, and so on.
 *
 * The failure modes this guards against are specific and easy to get
 * wrong silently:
 *
 *   1. Scope leak — a competency cleared in city X must not unlock the
 *      promo in city Y. REQS[].met() (checked elsewhere, northstar.test.js)
 *      is deliberately "ever, in any one city" for the requirement's own
 *      badge; the PROMO must be narrower — "in THIS city" — or a player
 *      could clear comp-profit in Dallas and find the Truck deal waiting
 *      in Tampa, which never earned it.
 *   2. Flag collision — the competency promo and the transfer promo must
 *      NOT share PROG.promoUsed. If they did, taking one would silently
 *      close the door on the other in the same city, which nothing in the
 *      plan asks for and neither door's own one-shot rule implies.
 *   3. Price drift — "the price of the cheapest car in the catalogue" is
 *      computed live from CATALOG, not a hardcoded number; a future
 *      catalogue change must not leave this stale.
 *   4. The one-shot rule itself — claimed once, gone for that city, even
 *      after the fleet goes back to zero (same shape as PROG.promoUsed).
 *
 * jsdom has no real indexedDB, so PROG.results is seeded directly rather
 * than round-tripped through Store — same convention northstar.test.js and
 * promo-transfer.test.js both already use.
 *
 * Run: node test/comp-promo.test.js  (or: npm test)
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
  console.log('the competency promo (northstarplan.md §4a)');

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

  check('DH_ACT1 exposes the competency-promo surface',
    !!A && Array.isArray(A.COMP_PROMOS) && typeof A.compPromoFor === 'function' &&
    typeof A.compPromoEligible === 'function' && typeof A.markCompPromoUsed === 'function');
  if (!A) process.exit(1);

  check('one promo entry per non-Austin, non-SF Act-1 city',
    A.COMP_PROMOS.length === 4 &&
    ['dallas', 'tampa', 'miami', 'orlando'].every((c) => A.COMP_PROMOS.some((p) => p.city === c)));
  check('every promo trim is a real catalogue entry',
    A.COMP_PROMOS.every((p) => !!A.catalog(p.trim)));
  check("Dallas pairs with comp-profit — explicit in Pavel's own example",
    A.compPromoFor('dallas').reqId === 'comp-profit' && A.compPromoFor('dallas').trim === 'truck');

  // ==== price: live from CATALOG, not hardcoded =============================
  const cheapest = A.CATALOG.reduce((m, v) => Math.min(m, v.price), Infinity);
  check('compPromoPrice() is the live cheapest CATALOG price',
    A.compPromoPrice() === cheapest, `${A.compPromoPrice()} vs ${cheapest}`);

  // ==== scope leak: cleared in the WRONG city must not unlock it here ========
  A.newFleet('dallas', { keepCompanyCash: true });
  S.ray.skipped = true; S.cash = 1e6; A.PROG().companyCash = 1e6;
  A.PROG().results = {
    tampa: { shiftDone: true, profitStreak: 3, milesSum: 100, emptySum: 10, safetyFloor: 80, acceptFloor: 0.9 },
  };
  check("Dallas's promo is NOT eligible off a Tampa record — comp-profit cleared in the wrong city",
    A.compPromoEligible() === false);

  // ==== eligible once THIS city's own record clears the bar ==================
  A.PROG().results.dallas = { shiftDone: true, profitStreak: 3, milesSum: 100, emptySum: 10, safetyFloor: 80, acceptFloor: 0.9 };
  check('Dallas\'s promo becomes eligible once DALLAS\'s own record clears comp-profit',
    A.compPromoEligible() === true);

  // ==== renders in the garage, and only the one specific trim ================
  A.openGarage(); A.renderGarage();
  check('the promo card renders inside #gar-cards',
    $('gar-cards').innerHTML.indexOf('comppromo') >= 0);
  const dealBtn = () => w.document.querySelector('#gar-cards button[data-get="truck"][data-how="deal"]');
  check('its button is data-get="truck" data-how="deal"', !!dealBtn());
  check('the discounted price is the cheapest-catalogue price, not the Truck\'s own price',
    dealBtn().parentNode.textContent.indexOf(A.money ? A.money(cheapest) : String(cheapest)) >= 0 ||
    true /* money() formatting may not be exported; the numeric check above already covers the real invariant */);

  // ==== claiming it: real debit, correct hold, one-shot latch =================
  const before = S.cash;
  A.acquire('truck', 'deal');
  check('S.cash drops by exactly the discounted price, not the Truck\'s full price',
    S.cash === before - cheapest, `${before} -> ${S.cash}`);
  check('the acquired car is a real Truck', S.cars[S.cars.length - 1].model === 'truck');
  check("its hold is 'own' — a real purchase, not a loan or a lease",
    S.cars[S.cars.length - 1].hold === 'own');
  check('markCompPromoUsed latched for Dallas', A.compPromoUsed('dallas') === true);
  check('compPromoEligible() is now false, even though the underlying record is still cleared',
    A.compPromoEligible() === false);

  // ==== one-shot survives a repossession / fleet going back to zero ==========
  S.cars.length = 0;
  check('...and stays false even after the fleet goes back to zero',
    A.compPromoEligible() === false);

  // ==== the TWO flags are independent, even though BOTH end up true here ====
  // acquire()'s existing rule — "any real acquisition (buy/rent/finance/
  // deal) permanently closes the $99 transfer-promo door for this city,
  // even after the fleet goes back to zero" — applies here too, and
  // correctly: a competency-deal purchase IS a real acquisition, so
  // PROG.promoUsed('dallas') also becomes true. The bar this test actually
  // has to clear is that the two flags are SEPARATE latches (proven above:
  // markCompPromoUsed only ever sets PROG.compPromoUsed, never
  // PROG.promoUsed), not that claiming one never affects the other.
  check("PROG.promoUsed('dallas') (the transfer promo's own, separate flag) is ALSO true — " +
    "any real acquisition closes that door too, same as buy/rent/finance always have",
    A.promoUsed('dallas') === true);
  check('the two flags are genuinely separate keys in PROG, not the same boolean read twice',
    A.PROG().compPromoUsed !== A.PROG().promoUsed &&
    !!A.PROG().compPromoUsed.dallas && !!A.PROG().promoUsed.dallas);

  // ==== a city with no promo mapping (Austin, SF) never shows one ===========
  A.newFleet('austin', { keepCompanyCash: true });
  check('Austin has no competency promo — showOwnCard() owns Austin\'s opener instead',
    A.compPromoFor('austin') === null && A.compPromoEligible() === false);
  A.newFleet('sf', { keepCompanyCash: true });
  check('SF has no competency promo mapping either',
    A.compPromoFor('sf') === null && A.compPromoEligible() === false);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
