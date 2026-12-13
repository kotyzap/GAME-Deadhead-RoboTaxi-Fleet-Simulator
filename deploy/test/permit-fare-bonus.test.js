/* Supervised-permit fare bonus (2026-07-31).
 *
 * WHAT THIS PROTECTS
 *
 * permitFareMult() adds a modest fare premium (+15%) while S.permit is
 * exactly the base 'Supervised' string — Austin and SF Bay's starting
 * tier. The bonus must:
 *
 *   1. Apply while S.permit === 'Supervised'.
 *   2. NOT apply while S.permit === 'Under review' (checkSafety()'s penalty
 *      state) — the check is a strict string match, so dropping into review
 *      turns the bonus off on its own, and recovering back to 'Supervised'
 *      turns it back on, with no extra plumbing needed.
 *   3. NOT apply at all in Unsupervised cities (Dallas/Miami/Tampa/Orlando).
 *
 * Run: node test/permit-fare-bonus.test.js  (or: npm test)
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
  console.log('Supervised-permit fare bonus');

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

  check('DH_ACT1 exposes permitFareMult', !!A && typeof A.permitFareMult === 'function');
  if (!A) { process.exit(1) }

  // ---- config sanity: which cities are Supervised vs Unsupervised --------
  check('Austin is Supervised', A.CITIES.austin.permit === 'Supervised');
  check('SF is Supervised', A.CITIES.sf.permit === 'Supervised');
  check('Dallas is Unsupervised', A.CITIES.dallas.permit === 'Unsupervised');
  check('Miami is Unsupervised', A.CITIES.miami.permit === 'Unsupervised');
  check('Tampa is Unsupervised', A.CITIES.tampa.permit === 'Unsupervised');
  check('Orlando is Unsupervised', A.CITIES.orlando.permit === 'Unsupervised');

  // ---- the bonus itself: applies only to the base 'Supervised' string ----
  S.permit = 'Supervised';
  check('bonus applies under base Supervised permit', A.permitFareMult() > 1);
  check('bonus is a modest bump (12-18%), matching the city-multiplier style',
    A.permitFareMult() >= 1.12 && A.permitFareMult() <= 1.18,
    `got ${A.permitFareMult()}`);

  S.permit = 'Under review';
  check('no bonus while permit is Under review (strict string match)',
    A.permitFareMult() === 1);

  S.permit = 'Supervised';
  check('the bonus resumes automatically once permit reverts back to Supervised',
    A.permitFareMult() > 1);

  S.permit = 'Unsupervised';
  check('no bonus under the Unsupervised base tier', A.permitFareMult() === 1);

  // ---- end-to-end: newFleet() into an Unsupervised city never carries ----
  // a stale Supervised bonus forward from whatever permit was set before.
  A.newFleet('dallas', { keepCompanyCash: true });
  check('Dallas after newFleet(): no fare bonus', A.permitFareMult() === 1);

  A.newFleet('austin', { keepCompanyCash: true });
  check('Austin after newFleet(): fare bonus is active (base Supervised)',
    A.permitFareMult() > 1);

  // ---- checkSafety() flipping S.permit is what turns the bonus on/off ----
  // (not a separate flag the bonus code would need to track in step.)
  A.newFleet('austin', { keepCompanyCash: true });
  S.permit = 'Supervised';
  S.safety = 50; // below the 65 threshold in checkSafety()
  A.checkSafety();
  check('checkSafety() drops permit to Under review at low safety',
    S.permit === 'Under review');
  check('...and permitFareMult() reflects that immediately', A.permitFareMult() === 1);

  S.safety = 80; // above the 70 recovery threshold
  A.checkSafety();
  check('checkSafety() restores the city\'s base permit once safety recovers',
    S.permit === 'Supervised');
  check('...and the fare bonus is back', A.permitFareMult() > 1);

  console.log(failures === 0
    ? 'All permit fare bonus checks passed.'
    : `${failures} permit fare bonus check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})();
