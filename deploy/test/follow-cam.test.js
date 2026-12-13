/* Ride-along camera — cameraplan.md §1.3, generalised.
 *
 * WHAT THIS PROTECTS
 *
 * cameraplan.md scoped follow-cam as a San Francisco feature. It shipped for
 * every city instead, on Pavel's reasoning (2026-07-31): dispatch is
 * automatic — pickCar() chooses the vehicle and the player's only inputs are
 * Accept and Decline — so watching one car is a LENS, not a LEVER. It cannot
 * advantage anything, so there is no reason to gate it. SF is simply where a
 * one-car fleet is permanent rather than temporary.
 *
 * The rules that must not drift:
 *   1. A single-car fleet rides along by DEFAULT, in any city — Austin's
 *      opening morning as much as SF. Once only: turning it off must stick,
 *      including across a reload.
 *   2. Recenter is the off switch, and selecting a car (map pin OR Fleet
 *      roster row) is the way back on.
 *   3. Car-follow and area-follow are mutually exclusive — you cannot frame
 *      the whole service area and one moving car at once.
 *   4. Following a car that stops existing must not freeze the camera.
 *   5. It is a VIEW ONLY. Nothing about following a car may touch cash,
 *      dispatch, or any car's state — the property that makes it safe to
 *      ship everywhere.
 *
 * Run: node test/follow-cam.test.js  (or: npm test)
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
  console.log('the ride-along camera');

  const src = fs.readFileSync(GAME, 'utf8');

  // ==== source-level guarantees =============================================
  // Leaflet is absent in jsdom (the CDN script is stripped), so `map` is null
  // and the actual panning cannot be exercised here. These assert the parts
  // that would silently rot instead.
  check('car-follow yields to a real drag, not to a zoom',
    /map\.on\('dragstart',function\(\)\{[\s\S]{0,200}setCamFollow\(null\)/.test(src));
  check('...and area-follow still yields to both, as before',
    /map\.on\('dragstart zoomstart',function\(\)/.test(src));
  check('programmatic moves are guarded by followSuppress',
    /function camSnap\([\s\S]{0,2600}followSuppress=true;[\s\S]{0,2600}followSuppress=false/.test(src));
  check('the follow zoom is street level, not district level',
    /const CAM_ZOOM=1[67];/.test(src));
  // Smoothing applies at EVERY sim speed now, 20x included. The first version
  // eased only at <=4x on the theory that a fast car jumps too far per tick to
  // animate; Pavel reported the result as "skipping fast in 20x". The theory
  // was wrong — the pan duration IS the tick interval, so the animation draws
  // the interval the car just moved through rather than chasing it. Snapping
  // was the stutter. A speed condition here would be a regression.
  check('smoothing is NOT gated on sim speed any more',
    !/S\.speed<=4/.test(src));
  // 0.124.9: the pan must last one PAINT gap (drawMap runs every 200 ms via
  // the acc>=200 gate), not one tick (CFG.tickMs is 100). At tickMs the map
  // glided for half of each gap and stood still for the rest.
  check('the pan duration is the paint gap (200 ms), not the 100 ms tick',
    /panTo\(at,\{animate:true,duration:0\.2,/.test(src) && /acc>=200/.test(src));
  check('...and it is linear — eased pans read as a pulse per tick',
    /easeLinearity:1/.test(src));
  check('a genuine teleport still cuts rather than sliding across the map',
    /teleport=moved>\d+/.test(src));
  check('the player keeps their zoom once they touch it',
    /camAutoZoom=null/.test(src) && /live!==camAutoZoom/.test(src));
  check('Recenter turns car-follow off',
    /if\(S\.camFollow\) setCamFollow\(null\);\s*\n\s*setFollow\(true\)/.test(src));
  check('clicking a Fleet roster row rides along',
    /tr\.dataset\.car; setCamFollow\(tr\.dataset\.car\)/.test(src));
  check('clicking a map pin rides along',
    /m\.on\('click',function\(\)\{ S\.sel=c\.id; setCamFollow\(c\.id\)/.test(src));

  // ==== boot ================================================================
  const dom = new JSDOM(loadableScript(src), {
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

  const w = dom.window, A = w.DH_ACT1, SV = w.DH_SAVE, S = w.DH;
  const $ = (id) => w.document.getElementById(id);
  check('DH_ACT1 exposes the camera surface',
    !!A && typeof A.setCamFollow === 'function' && typeof A.camCar === 'function');
  if (!A) process.exit(1);

  // 20x pulls back on purpose. Apparent speed on screen is ground speed times
  // pixels-per-metre, and every zoom level doubles the latter — so at street
  // zoom a car at 20x genuinely does cross the viewport in seconds, however
  // smoothly it is drawn. Pavel: "on 20x do not zoom that much, unzoom so it
  // will be smoother."
  check('camZoomFor() exists and pulls back as the clock speeds up',
    typeof A.camZoomFor === 'function');
  if (typeof A.camZoomFor === 'function') {
    check('1x and 4x both ride at street level',
      A.camZoomFor(1) === A.CAM_ZOOM && A.camZoomFor(4) === A.CAM_ZOOM);
    check('20x is pulled back several levels',
      A.camZoomFor(20) <= A.CAM_ZOOM - 2,
      `${A.camZoomFor(20)} vs ${A.CAM_ZOOM}`);
    check('the zoom never increases with speed',
      A.camZoomFor(1) >= A.camZoomFor(4) && A.camZoomFor(4) >= A.camZoomFor(20));
  }

  check('the Follow control exists, beside Recenter', !!$('dh-follow') && !!$('dh-recenter'));
  check('it starts unpressed', $('dh-follow').getAttribute('aria-pressed') === 'false');

  // ==== 0. the two buttons must never say the same thing ====================
  // Pavel, from a screenshot: "when you click Follow, both got blue. When you
  // click recenter, both get black and white." The accent rules were
  // inverted between the two buttons — Recenter lit while NOT following,
  // Follow lit WHILE following — and because engaging either mode disengages
  // the other, they always changed together and the colour meant nothing.
  // One rule for both now: accented (aria-pressed="true") = the mode you are
  // in, and they are mutually exclusive.
  {
    const css = src.match(/#dh-recenter\[aria-pressed="(true|false)"\]\{background:var\(--accent\)/);
    const cssF = src.match(/#dh-follow\[aria-pressed="(true|false)"\]\{background:var\(--accent\)/);
    check('both map buttons accent on the SAME aria-pressed value',
      !!css && !!cssF && css[1] === cssF[1], css && cssF ? `${css[1]} vs ${cssF[1]}` : 'rule missing');
    check('...and that value is "true" — accented means the mode is on',
      !!css && css[1] === 'true');
  }

  // ==== 1. one car rides along by default, in ANY city ======================
  A.newFleet('austin');
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  A.render();
  check('no cars: nothing to follow', S.camFollow === null);
  check('...and the control is disabled', $('dh-follow').disabled === true);

  A.acquire('saloon', 'rent');
  A.render();
  check('a ONE-car fleet rides along automatically — in Austin, not just SF',
    S.camFollow === S.cars[0].id, String(S.camFollow));
  check('the control shows it', $('dh-follow').getAttribute('aria-pressed') === 'true');
  check('area-follow was switched off — the two are exclusive',
    A.followingFleet ? A.followingFleet() === false : true);

  // ==== 2. Recenter is the off switch, and it STICKS ========================
  $('dh-recenter').click();
  check('Recenter stops the ride-along', S.camFollow === null);
  A.render();
  check('...and the auto-engage does NOT force it back on', S.camFollow === null);
  A.render();
  check('...still off a tick later', S.camFollow === null);

  // ==== 3. selecting a car is the way back on ===============================
  A.setCamFollow(S.cars[0].id);
  check('following again', S.camFollow === S.cars[0].id);

  // ==== 4. the Follow button toggles ========================================
  $('dh-follow').click();
  check('the button turns it off', S.camFollow === null);
  $('dh-follow').click();
  check('...and back on, falling back to the selected car',
    S.camFollow === S.cars[0].id);

  // ==== 5. a car that stops existing must not freeze the camera =============
  const gone = S.cars[0].id;
  A.setCamFollow(gone);
  S.cars.length = 0;
  A.render();
  check('following a car that no longer exists clears itself',
    S.camFollow === null);
  check('camCar() is null rather than throwing', A.camCar() === null);

  // ==== 6. it is a VIEW ONLY ================================================
  A.newFleet('dallas', { keepCompanyCash: true });
  S.cash = 1e6; A.PROG().companyCash = 1e6;
  A.acquire('saloon', 'rent');
  A.acquire('cab', 'rent');
  const cashBefore = S.cash;
  const stateBefore = S.cars.map((c) => c.id + ':' + c.state).join(',');
  A.setCamFollow(S.cars[1].id);
  A.render();
  A.setCamFollow(null);
  A.render();
  check('following changes no cash', S.cash === cashBefore);
  check('following changes no car state',
    S.cars.map((c) => c.id + ':' + c.state).join(',') === stateBefore);
  check('a TWO-car fleet does not auto-engage — one car is the trigger',
    S.camFollow === null);

  // ==== 7. it survives a save/restore, and validates on the way back ========
  A.setCamFollow(S.cars[0].id);
  const snap = SV.snapshot();
  check('the followed car is saved', snap.s.camFollow === S.cars[0].id);
  check('the one-shot latch is saved too', snap.s.camInit === true);
  SV.restore(snap);
  check('it comes back on restore', S.camFollow === snap.s.camFollow);

  const bogus = JSON.parse(JSON.stringify(snap));
  bogus.s.camFollow = 'NO-SUCH-CAR';
  SV.restore(bogus);
  check('a followed car missing from the save is dropped, not restored',
    S.camFollow === null);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
