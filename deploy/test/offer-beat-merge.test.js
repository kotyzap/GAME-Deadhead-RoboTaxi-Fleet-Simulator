/* Beat 4 waits for a real offer before it fires — and beat 5 is gone.
 *
 * WHAT THIS PROTECTS
 *
 * Pavel, 2026-08-01, screenshot from a live run: beat 4 up ("Three numbers
 * on every offer... Watch the third one."), and the Offers panel it
 * spotlights showing "0 offers... Waiting for offers." rayReady(4) only
 * checked livePlatforms().length>0 — a platform being connected, not an
 * offer actually existing — so the beat explaining how to read an offer
 * routinely had no offer on screen to point at.
 *
 * Fix: beat 5 (which already waited on S.offers.length>0, and covered the
 * "forty-five seconds to decide" half of the same lesson) is merged into
 * beat 4's text, and beat 4's own predicate now requires a real offer too.
 * n:5 no longer exists in RAY[] or DAY1_ORDER; guideForceOffer() — which
 * used to force an offer into existence at beat 5's slot in the scripted
 * Day-1 walkthrough — now fires at beat 4's slot instead.
 *
 * Three things this file proves:
 *   1. RAY[] and DAY1_ORDER both reflect the merge — no dangling n:5.
 *   2. rayReady(4) is false with a live platform but no offer, true once an
 *      offer exists.
 *   3. The guided Day-1 script forces an offer into existence right at beat
 *      4's slot if none has appeared organically, same as it used to at
 *      beat 5's.
 *
 * Run: node test/offer-beat-merge.test.js  (or: npm test)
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
  console.log('offer beat (4/5) merge');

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
      try {
        Object.defineProperty(window.HTMLElement.prototype, 'offsetParent', {
          configurable: true,
          get() {
            let n = this;
            while (n) {
              if (n.style && n.style.display === 'none') return null;
              if (n.hidden) return null;
              n = n.parentElement;
            }
            return window.document.body;
          },
        });
      } catch (e) { /* older jsdom */ }
    },
  });
  await new Promise((r) => setTimeout(r, 60));

  const w = dom.window;
  const A = w.DH_ACT1;
  const S = w.DH;
  const $ = (id) => w.document.getElementById(id);

  check('DH_ACT1 exposes what this test needs',
    !!A && Array.isArray(A.RAY) && Array.isArray(A.DAY1_ORDER) &&
    typeof A.rayReady === 'function' && typeof A.guideCheck === 'function');
  if (!A) { process.exit(1) }

  // ==== 1. the merge itself =====================================
  check('RAY[] has no beat numbered 5 any more',
    A.RAY.filter((b) => b.n === 5).length === 0);
  check('DAY1_ORDER no longer names beat 5', A.DAY1_ORDER.indexOf(5) === -1);
  check('DAY1_ORDER still names beat 4', A.DAY1_ORDER.indexOf(4) >= 0);

  const beat4 = A.RAY.filter((b) => b.n === 4)[0];
  check('beat 4 exists and still spotlights the Offers panel',
    !!beat4 && beat4.spot === 'panel-offers');
  check('beat 4\'s text keeps the "three numbers" / "watch the third" lesson',
    /Watch the third one/i.test(beat4.t));
  // improve01236 #3: the literal "forty-five" became a {DECIDE} placeholder,
  // filled from offerDecideSecFor() so the number matches the sim speed.
  check('...and now also carries the old beat 5\'s "seconds to decide" line',
    /\{DECIDE\} seconds to decide/i.test(beat4.t));

  // ==== 2. rayReady(4) now requires an actual offer ==============
  A.newFleet('austin');
  S.cash = 100000; A.PROG().companyCash = 100000;
  $('garage').hidden = true;
  A.acquire('cab', 'buy');
  S.offers.length = 0;
  A.platform('zipp').on = true;
  check('setup: a platform is connected', A.livePlatforms().length > 0,
    `livePlatforms=${JSON.stringify(A.livePlatforms())}`);
  check('rayReady(4) is false with a live platform but no offer yet '+
    '(this used to be true, and beat 4 fired against an empty Offers panel)',
    A.rayReady(4) === false);

  S.offers.push({ id: 'test1', from: 'A', to: 'B', p: [0, 0], d: [0, 0],
    km: 5, fare: 20, wait: 0, car: null, plat: 'zipp',
    left: 45, leftInit: 45 });
  check('rayReady(4) is true once a real offer exists', A.rayReady(4) === true);

  // ==== 3. the guided script forces an offer at beat 4's slot, not beat 5's ==
  A.newFleet('austin'); // fresh guided run
  S.cash = 100000; A.PROG().companyCash = 100000;
  $('garage').hidden = true;
  A.acquire('cab', 'buy');
  S.offers.length = 0;
  A.platform('zipp').on = true;
  S.onClock = true;
  S.ray.guided = true; S.ray.day1Done = false; S.ray.seen = []; S.ray.cur = null;
  S.ray.dayIdx = A.DAY1_ORDER.indexOf(4);
  check('setup: the guided script is sitting at beat 4\'s slot',
    A.DAY1_ORDER[S.ray.dayIdx] === 4);
  check('setup: no offer exists yet', S.offers.length === 0);

  A.guideCheck();
  check('guideCheck() forced a real offer into existence at beat 4\'s slot',
    S.offers.length > 0);
  check('...and beat 4 fired immediately, with something real to point at',
    S.ray.cur === 4, `S.ray.cur=${S.ray.cur}`);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
