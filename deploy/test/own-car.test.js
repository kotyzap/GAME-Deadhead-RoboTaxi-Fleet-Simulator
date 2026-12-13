/* "Your car" — the zero-price Saloon garage card, northstarplan.md §2.2.
 *
 * WHAT THIS PROTECTS
 *
 * Austin's opening two cars used to be inventory, no different in kind from
 * car #7 in Dallas. Pavel's reframe: car #1 is the player's OWN car,
 * registered rather than bought — a real thematic bookend (Austin opens with
 * something that's yours; every acquisition after is debt; the SF job's
 * pitch is a return to owning nothing, by choice this time).
 *
 * The trap this guards against: if "your car" were ever pre-populated into
 * S.cars instead of added on click, Day-1 beat 1
 * (`if(!raySeen(1)&&!S.ray.skipped&&!S.cars.length) rayShow(1)`) would find
 * S.cars.length already nonzero at boot and the entire guided tutorial would
 * silently never start again, for every new player, forever.
 *
 * Run: node test/own-car.test.js  (or: npm test)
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
  console.log('"Your car" — the zero-price Saloon opener');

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

  check('DH_ACT1 exposes the own-car surface',
    !!A && typeof A.showOwnCard === 'function' && typeof A.ownCardHtml === 'function');
  if (!A) process.exit(1);

  // ==== NOT pre-populated — S.cars is genuinely empty at boot =================
  A.newFleet('austin'); S.ray.skipped = true; S.cash = 800; A.PROG().companyCash = 800;
  check('a fresh Austin run starts with zero cars (own car is NOT pre-populated)',
    S.cars.length === 0);
  check('showOwnCard() is true on a fresh Austin run before any car',
    A.showOwnCard() === true);

  // ==== the card only shows in Austin, pre-first-shift, pre-first-car ========
  A.openGarage();
  check('the own-car card renders inside #gar-cards on a fresh Austin run',
    $('gar-cards').innerHTML.indexOf('owncar') >= 0);
  const ownBtn = () => w.document.querySelector('#gar-cards button[data-get="saloon"][data-how="own"]');
  check('its button is data-get="saloon" data-how="own"', !!ownBtn());
  check('it is never disabled — no cash test applies to it', ownBtn().disabled === false);

  // ==== the surrounding copy no longer contradicts the free card =============
  // Fixed same day this shipped, off Pavel's own screenshot: the garage
  // subtitle, Paolo's beat-1 line, and nextTask()'s advice all used to say
  // "you have no car... you'll rent or put money down" directly above/beside
  // a card offering one for free.
  check('the garage subtitle acknowledges the free car instead of saying "no car"',
    /already have a car/i.test($('gar-sub').innerHTML) &&
    !/you have no car/i.test($('gar-sub').innerHTML));
  check("Paolo's beat 1 mentions the car the player already owns, not \"no car\"",
    /car you already own/i.test(A.RAY.filter((b) => b.n === 1)[0].t) &&
    !/no car/i.test(A.RAY.filter((b) => b.n === 1)[0].t));
  {
    const t = A.nextTask();
    check("nextTask()'s advice matches, on a fresh Austin run",
      t.key === 'car' && /already own/i.test(t.why));
  }

  // ==== clicking it goes through acquire(), same path as any other car =======
  A.acquire('saloon', 'own');
  check('S.cars.length goes from 0 to 1 only at the moment of the click',
    S.cars.length === 1);
  check("the car's hold is 'own' — registered, not bought/rented/financed",
    S.cars[0].hold === 'own');
  check('no cash was debited — the whole point is that it costs nothing',
    S.cash === 800);
  check('the car is a real Saloon, mechanically identical to any other acquisition',
    S.cars[0].model === 'saloon');

  // ==== the card disappears the moment a car exists ===========================
  check('showOwnCard() is false once a car is in service', A.showOwnCard() === false);
  A.renderGarage();
  check('the card is gone from #gar-cards after the click',
    $('gar-cards').innerHTML.indexOf('owncar') === -1);

  // ==== the garage does not slam shut — this sharpens, not replaces, the ======
  // two-car opening (OPENING_CAP=2): the player's real first choice is stay
  // solo on the car they have, or bring in a second one right away.
  check('the garage stays open after the own car — the second slot is still on show',
    $('garage').hidden === false);
  check('a second (rented) car is still affordable at the opening\'s starting cash',
    A.canAfford(A.catalog('cab'), 'rent') === true);

  // ==== never appears outside Austin ===========================================
  A.newFleet('dallas', { keepCompanyCash: true });
  check('Dallas never shows the own-car card, even with zero cars',
    A.showOwnCard() === false);

  // ==== never appears once a shift has been clocked on, even at zero cars =====
  // (e.g. after a full repossession mid-game) — S.shiftNo>0 is what distinguishes
  // "brand new run" from "sold/lost everything later"; the same fact
  // openingCapped() already keys off.
  A.newFleet('austin'); S.cash = 800; A.PROG().companyCash = 800;
  S.shiftNo = 1; // a shift has run at some point this city
  check('the own-car card never reappears once a shift has been worked, even at 0 cars',
    A.showOwnCard() === false);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
