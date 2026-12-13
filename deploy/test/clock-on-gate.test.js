/* clockOn() refuses an empty fleet — transferplan.md §1.
 *
 * WHAT THIS PROTECTS
 *
 * clockOn() used to be a silent no-op with zero cars in service: the button
 * worked, S.onClock would flip true, a shift would even be counted (shiftNo
 * incremented) — but nothing could ever earn, and nothing told the player
 * why. Now it refuses outright, before touching any of that state, and says
 * so via the existing toast surface.
 *
 * Checks:
 *   1. Zero cars: clockOn() is a no-op — S.onClock/S.shiftNo untouched — and
 *      the toast names the real reason.
 *   2. One car in service: clockOn() proceeds normally, same as before.
 *   3. The guard fires BEFORE the existing onClock/over/ffwd short-circuit
 *      would have anyway — order doesn't regress the pre-existing guard.
 *
 * Run: node test/clock-on-gate.test.js  (or: npm test)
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
  console.log('Clock On refuses an empty fleet');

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

  check('DH_ACT1 exposes clockOn/newFleet', !!A && typeof A.clockOn === 'function');
  if (!A) { process.exit(1) }

  // ---- zero cars: refused ------------------------------------------------
  A.newFleet('austin');
  S.ray.skipped = true;
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  check('setup: a fresh city starts with no cars', S.cars.length === 0);
  const shiftNoBefore = S.shiftNo, onClockBefore = S.onClock;
  $('sv-toast').textContent = '';
  A.clockOn();
  check('clockOn() does nothing to S.onClock with zero cars',
    S.onClock === onClockBefore, `S.onClock=${S.onClock}`);
  check('...S.shiftNo is not incremented either',
    S.shiftNo === shiftNoBefore, `${shiftNoBefore} -> ${S.shiftNo}`);
  check('...and the toast names the real reason',
    /No cars in service/i.test($('sv-toast').textContent),
    $('sv-toast').textContent);

  // ---- one car: proceeds normally ----------------------------------------
  A.acquire('cab', 'buy');
  check('setup: one car now in service', S.cars.length === 1);
  $('sv-toast').textContent = '';
  A.clockOn();
  check('clockOn() proceeds once a car is in service', S.onClock === true);
  check('no stray "no cars" toast this time',
    !/No cars in service/i.test($('sv-toast').textContent));

  // ---- the pre-existing onClock/over/ffwd guard still wins first --------
  A.clockOff ? A.clockOff() : (S.onClock = false);
  A.newFleet('austin');
  S.ray.skipped = true;
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  A.acquire('cab', 'buy');
  S.onClock = true;   // already clocked on
  const shiftNoBefore2 = S.shiftNo;
  A.clockOn();
  check('already-on-clock guard is untouched by the new gate',
    S.shiftNo === shiftNoBefore2);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
