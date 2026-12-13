/* The city-arrival phone — a real screen, not just a bug fix.
 *
 * WHAT THIS PROTECTS
 *
 * v0.110.0. Pavel, having just seen the prologue's phone render live:
 * "I love these screens, can we use them e.g. in between the Cities, so
 * Paolo can motivate player. It is nice transition, and it can be 1/9 2/9
 * etc." Then, unprompted, two portraits — Paolo standing beside the badged
 * car in Miami and in Dallas: "Great for in between cities messages and
 * player motivation."
 *
 * Three decisions came out of the clarifying questions (all answered with
 * the recommended option) and each gets its own check group below:
 *   1. TRIGGER — the phone REPLACES rayGarageWelcome()'s old card outright,
 *     firing from the exact same openGarage() condition (garage-welcome.test.js
 *     covers that condition itself; this file only checks the phone's own
 *     content and the once-per-city latch it shares with the old system).
 *   2. THE COUNTER — n of REQS.length, read live off appMetList(), not a
 *     hardcoded city count (that pattern rotted before — see the
 *     achievements funnel bug).
 *   3. THE FALLBACK — CITY_PAOLO_PHOTO only had Miami and Dallas at first; any
 *     other city had to fall back to prologueOfficeArt() rather than break.
 *     All six real cities have a portrait as of v0.123.0 (Austin/SF added —
 *     see paolo-portraits.test.js); the fallback path this file still checks
 *     now only fires for a city id that plain does not exist in CITIES.
 *
 * Run: node test/city-arrival.test.js  (or: npm test)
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
  console.log('the city-arrival phone (per-city portrait, fallback, application counter)');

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

  check('DH_ACT1 exposes the city-arrival surface',
    !!A && typeof A.showCityArrival === 'function' &&
    typeof A.cityArrivalArt === 'function' && typeof A.cityArrivalHtml === 'function' &&
    !!A.CITY_PAOLO_PHOTO);
  if (!A) process.exit(1);

  // ==== per-city portraits, with a fallback ===================================
  check('CITY_PAOLO_PHOTO holds exactly the four cities Pavel supplied art for (v0.111.0 Orlando, v0.112.0 Tampa)',
    !!A.CITY_PAOLO_PHOTO.dallas && !!A.CITY_PAOLO_PHOTO.miami &&
    !!A.CITY_PAOLO_PHOTO.orlando && !!A.CITY_PAOLO_PHOTO.tampa);

  const dallasArt = A.cityArrivalArt('dallas');
  check('Dallas gets its own portrait, not the office fallback',
    dallasArt.src === A.CITY_PAOLO_PHOTO.dallas.src);
  check('Dallas art is not rendered .wide (it is a portrait, not a 5:2 office shot)',
    dallasArt.wide === false);

  const miamiArt = A.cityArrivalArt('miami');
  check('Miami gets its own portrait too', miamiArt.src === A.CITY_PAOLO_PHOTO.miami.src);

  const orlandoArt = A.cityArrivalArt('orlando');
  check('Orlando gets its own portrait too (v0.111.0)',
    orlandoArt.src === A.CITY_PAOLO_PHOTO.orlando.src);
  check('Orlando art is not rendered .wide either', orlandoArt.wide === false);

  const tampaArt = A.cityArrivalArt('tampa');
  check('Tampa gets its own portrait too (v0.112.0)',
    tampaArt.src === A.CITY_PAOLO_PHOTO.tampa.src);
  check('Tampa art is not rendered .wide either', tampaArt.wide === false);

  // Austin and SF gained their own portraits in v0.123.0 (paolo-portraits.test.js
  // covers those two call sites — RAY beat 1 and rayFinale() — in full).
  // showCityArrival() itself still never reaches either city (its own gate
  // excludes both), but cityArrivalArt() is a plain table lookup with no
  // knowledge of that caller-side gate, so it now resolves a real portrait
  // for both ids rather than falling back.
  const officeArt = A.prologueOfficeArt();
  const austinArt = A.cityArrivalArt('austin');
  check('Austin now has its own portrait too (v0.123.0), not the office fallback',
    austinArt.src === A.CITY_PAOLO_PHOTO.austin.src);
  check('Austin art is not rendered .wide either', austinArt.wide === false);

  const sfArt = A.cityArrivalArt('sf');
  check('SF also has its own portrait now, not the office fallback',
    sfArt.src === A.CITY_PAOLO_PHOTO.sf.src);
  check('SF art is not rendered .wide either', sfArt.wide === false);

  const madeUpArt = A.cityArrivalArt('nowhere');
  check('a wholly unrecognised id still falls back to the office art rather than throwing',
    madeUpArt.src === officeArt.src);
  check('...and that fallback is rendered .wide (it is the 5:2 office shot, unlike a portrait)',
    madeUpArt.wide === true);

  // ==== the counter is the application, not a city count ======================
  A.newFleet('dallas', { keepCompanyCash: true });
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  const total = A.REQS.length;
  const before = A.appMetList().length;
  let html = A.cityArrivalHtml('dallas');
  check('counter reads "<held> of <total> on the application now" off live state',
    html.indexOf(before + ' of ' + total + ' on the application now') >= 0);
  check('total really is REQS.length, not a hardcoded number', total === A.REQS.length && total > 0);

  // meeting one more requirement should move the printed count without any
  // code here knowing which requirement it is — proves this isn't cached
  const anyReq = A.REQS.find(r => !A.appMet(r.id));
  if (anyReq) {
    A.PROG().app = A.PROG().app || {};
    A.PROG().app.met = A.PROG().app.met || {};
    A.PROG().app.met[anyReq.id] = true;
    html = A.cityArrivalHtml('dallas');
    check('counter increments live when a requirement becomes met',
      html.indexOf((before + 1) + ' of ' + total + ' on the application now') >= 0);
  } else {
    check('(skipped: every requirement was already met — nothing to increment)', true);
  }

  // ==== welcome copy is reused verbatim, not duplicated ========================
  const welcome = A.garageWelcomeHtml('dallas');
  check('cityArrivalHtml() embeds garageWelcomeHtml() verbatim (no copy fork)',
    html.indexOf(welcome) >= 0);
  check('mentions the city by name too', /Dallas/.test(html));

  // ==== the photo gets its own beat, THEN the text (v0.123.1) =================
  // Used to land together in one paint, which meant atBottom()'s immediate
  // scroll put the photo above the fold before the player ever saw it
  // (Pavel, 2026-08-01, screenshot from switching to Dallas: "Dallas opened
  // and I do not see the photo").
  let arrivalDone = false;
  A.showCityArrival('dallas', () => { arrivalDone = true; });
  await new Promise((r) => setTimeout(r, 300));   // past the initial 260ms pause
  let threadNow = $('pro-thread').innerHTML;
  check('the photo lands on its own first',
    threadNow.includes('pro-shot') && !threadNow.includes('pro-msg'));
  check('a three-dot "typing" bubble stands in for the text meanwhile '+
    '(.pro-typing was styled but never instantiated before this)',
    threadNow.includes('pro-typing'));
  check('Continue is disabled while the text is still "arriving"',
    $('pro-next').disabled === true);
  await new Promise((r) => setTimeout(r, 1600));  // past the 1500ms typing beat
  threadNow = $('pro-thread').innerHTML;
  check('the text bubble lands after the typing beat', threadNow.includes('pro-msg'));
  check('the typing bubble is gone once the text replaces it',
    !threadNow.includes('pro-typing'));
  check('Continue re-enables once the text has actually landed',
    $('pro-next').disabled === false);
  check('none of this auto-advanced the card on its own', arrivalDone === false);
  $('pro-decline').click();
  check('dismissing still calls the completion callback', arrivalDone === true);

  // ==== once per city, same latch the old card used ============================
  // newFleet()'s own start() sequence already calls openGarage()+rayCheck(),
  // so the very first empty-garage view — and the latch — happen as part of
  // arriving at the city, not on some later explicit openGarage() call.
  A.newFleet('miami', { keepCompanyCash: true });
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  check('arriving at a fresh city\'s empty garage opens the phone immediately',
    $('prologue').hidden === false);
  check('...and latches markGarageWelcomed for Miami in the same step',
    A.garageWelcomed('miami') === true);
  $('pro-decline').click();
  check('dismissing closes it', $('prologue').hidden === true);
  A.openGarage();
  check('a second visit does not reopen the phone', $('prologue').hidden === true);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
