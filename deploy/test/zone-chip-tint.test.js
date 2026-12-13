/* OFFERS zone-chips deadhead tint — see the render() hook that colors
 * #zone-chips and the previewDeadhead()/maxZoneSpan() comments above
 * assign() in deadhead.html.
 *
 * WHAT THIS PROTECTS
 *
 * previewDeadhead(lat,lng) is a READ-ONLY mirror of assign()'s own two-pass
 * car selection (idle-nearest, then busy-queue-end-scoring), used to tint
 * each zone chip green->red by "how far would the car that'd actually get
 * dispatched have to deadhead to reach a ride here right now". It must:
 *   1. Pick the same idle car assign() would pick, when one qualifies.
 *   2. Fall through to the same busy-car queue-end scoring assign() uses
 *      when no idle car qualifies, and report that car's ACTUAL deadhead
 *      (dist from queueEndPoint(c) to the target), not the raw score.
 *   3. Return Infinity when no car in the fleet could take the ride at all.
 *   4. NEVER mutate S.cars/c.queue/c.state — it runs every render() tick
 *      purely to color a chip, and assign()'s own side effects (ride.car,
 *      c.queue.push, c.state flips) must not leak in from a preview.
 *
 * maxZoneSpan() just needs to be a sane positive number scaling the tint to
 * this city's own geography.
 *
 * Run: node test/zone-chip-tint.test.js  (or: npm test)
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
  console.log('zone-chip deadhead tint');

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

  check('DH_ACT1 exposes the tint surface',
    !!A && typeof A.previewDeadhead === 'function' &&
    typeof A.maxZoneSpan === 'function' && typeof A.dist === 'function' &&
    typeof A.queueEndPoint === 'function');
  if (!A) { process.exit(1) }

  function fresh() {
    A.newFleet('austin');
    S.ray.skipped = true;
    S.cash = 100000; A.PROG().companyCash = 100000;
    S.onClock = true;
    S.offers.length = 0; S.rides.length = 0;
    $('garage').hidden = true;
    return S;
  }
  const zs = A.zones();

  // ==== maxZoneSpan =========================================================
  fresh();
  check('maxZoneSpan is a sane positive number for a multi-zone city',
    zs.length >= 2 && A.maxZoneSpan() > 0 && isFinite(A.maxZoneSpan()));

  // ==== 1. idle car picked when one qualifies ==============================
  fresh();
  A.acquire('cab', 'buy');
  A.acquire('cab', 'buy');
  const [c1, c2] = S.cars;
  c1.state = 'idle'; c1.lat = zs[0].lat; c1.lng = zs[0].lng; c1.soc = 90;
  c2.state = 'idle'; c2.lat = zs[1].lat; c2.lng = zs[1].lng; c2.soc = 90;

  const target = zs.length > 2 ? zs[2] : zs[1];
  const expectedIdle = Math.min(
    A.dist(c1.lat, c1.lng, target.lat, target.lng),
    A.dist(c2.lat, c2.lng, target.lat, target.lng));
  const got = A.previewDeadhead(target.lat, target.lng);
  check('previewDeadhead matches assign()\'s own nearest-idle pick',
    Math.abs(got - expectedIdle) < 1e-9, `got ${got}, expected ${expectedIdle}`);

  // ==== 2. falls through to busy-car queue-end scoring =====================
  fresh();
  A.acquire('cab', 'buy');
  A.acquire('cab', 'buy');
  const [d1, d2] = S.cars;
  const far = zs[0], near = zs.length > 2 ? zs[2] : zs[1];
  d1.state = 'onTrip'; d1.route = [[far.lat, far.lng]];
  d1.lat = near.lat; d1.lng = near.lng;   // physically close RIGHT NOW...
  d2.state = 'onTrip'; d2.route = [[near.lat, near.lng]];
  d2.lat = far.lat; d2.lng = far.lng;     // ...but ends up far once free

  const targetPt = { lat: near.lat, lng: near.lng };
  const expEnd1 = A.queueEndPoint(d1), expEnd2 = A.queueEndPoint(d2);
  const expDh1 = A.dist(expEnd1[0], expEnd1[1], targetPt.lat, targetPt.lng);
  const expDh2 = A.dist(expEnd2[0], expEnd2[1], targetPt.lat, targetPt.lng);
  // d2's queue-end (route end = "near") should be the ~0 deadhead winner —
  // same car assign() would queue this onto, per smart-dispatch.test.js.
  const dhResult = A.previewDeadhead(targetPt.lat, targetPt.lng);
  check('setup: d2 (route ends AT the target) has near-zero real deadhead',
    expDh2 < expDh1, `expDh1=${expDh1} expDh2=${expDh2}`);
  check('previewDeadhead falls through to busy-car scoring and matches the winning car\'s real queue-end distance',
    Math.abs(dhResult - expDh2) < 1e-6, `got ${dhResult}, expected ${expDh2}`);

  // ==== 3. no eligible car at all ===========================================
  fresh();
  check('an empty fleet has no dispatch possible at all',
    S.cars.length === 0);
  check('previewDeadhead returns Infinity when nothing in the fleet could take the ride',
    !isFinite(A.previewDeadhead(zs[0].lat, zs[0].lng)));

  fresh();
  A.acquire('cab', 'buy');
  const [onlyCar] = S.cars;
  onlyCar.state = 'charging';   // neither idle nor dispatched/onTrip
  check('previewDeadhead returns Infinity when every car is ineligible (e.g. charging)',
    !isFinite(A.previewDeadhead(zs[0].lat, zs[0].lng)));

  // ==== 4. never mutates state ==============================================
  fresh();
  A.acquire('cab', 'buy');
  A.acquire('cab', 'buy');
  const [e1, e2] = S.cars;
  e1.state = 'onTrip'; e1.route = [[zs[0].lat, zs[0].lng]]; e1.queue = [];
  e2.state = 'idle'; e2.lat = zs[1].lat; e2.lng = zs[1].lng;
  const before = JSON.stringify(S.cars);
  A.previewDeadhead(zs[2] ? zs[2].lat : zs[0].lat, zs[2] ? zs[2].lng : zs[0].lng);
  const after = JSON.stringify(S.cars);
  check('previewDeadhead never mutates S.cars (byte-identical before/after)', before === after);

  console.log(failures === 0
    ? 'All zone-chip-tint checks passed.'
    : `${failures} zone-chip-tint check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1) });
