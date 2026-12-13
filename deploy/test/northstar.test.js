/* The Supervising Driver application — northstarplan.md.
 *
 * WHAT THIS PROTECTS
 *
 * Nine requirements (5 experience, 4 competency), a permanent PROG.app
 * record, a console panel, and Paolo's ad beat chained onto the very first
 * city-unlock card a player ever sees. This test exists because the failure
 * modes here are the same shape as achievements' (silent, not a crash):
 *
 *   - a REQS id with no server/admin counterpart rots invisibly, same as
 *     ACHV's own funnel bug (deadhead_achv_leaderboard_2026_07)
 *   - comp-profit's city-scoping bug (a good shift in Miami satisfying a
 *     streak actually built in Dallas) would satisfy the requirement for
 *     the WRONG reason and never be noticed, because it still shows a ✓
 *   - the retroactive-grant migration either fires for the wrong records
 *     or not at all, and both failures look identical from the panel (some
 *     number of ✓s), not a thrown error
 *   - the ad re-firing on a second city unlock would nag every returning
 *     player once per city, forever, and nothing would flag it as a bug
 *     rather than a design choice
 *
 * Run: node test/northstar.test.js  (or: npm test)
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

function boot() {
  return new JSDOM(loadableScript(fs.readFileSync(GAME, 'utf8')), {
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
}

(async () => {
  console.log('the application (northstarplan.md)');

  // ==== server whitelist parity =============================================
  // The 'progress' slot itself is whitelisted wholesale (deploy/src/index.js
  // slotAllowed()), unlike ACHV_IDS/sanitizeAchv which gate a NARROWER
  // /api/stat leaderboard field. PROG.app is not reported to /api/stat this
  // release (northstarplan.md task #2 finding), so there is no id list to
  // check parity against yet — asserted here so that if one is ever added,
  // this comment is the reminder to test it, not silence about it.
  const idxSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.js'), 'utf8');
  check("the 'progress' slot is unconditionally whitelisted (no server change needed for PROG.app)",
    /slot === 'progress'/.test(idxSrc));

  // ==== boot, REQS shape =====================================================
  let dom = boot();
  await new Promise((r) => setTimeout(r, 60));
  let w = dom.window, A = w.DH_ACT1, S = w.DH;
  const $ = (id) => w.document.getElementById(id);

  check('DH_ACT1 exposes the application surface',
    !!A && Array.isArray(A.REQS) && typeof A.checkApp === 'function' &&
    typeof A.appMet === 'function' && typeof A.rayShowRejection === 'function');
  if (!A) process.exit(1);

  check('REQS has exactly 9 requirements', A.REQS.length === 9, String(A.REQS.length));
  check('5 are experience, 4 are competency',
    A.REQS.filter((r) => r.kind === 'exp').length === 5 &&
    A.REQS.filter((r) => r.kind === 'comp').length === 4);
  check('every REQS id is unique',
    new Set(A.REQS.map((r) => r.id)).size === A.REQS.length);
  check('every competency has a miss()',
    A.REQS.filter((r) => r.kind === 'comp').every((r) => typeof r.miss === 'function'));

  A.newFleet('austin');
  S.ray.day1Done = true; S.ray.guided = false; S.ray.skipped = false;

  check('nothing is met on a fresh run', A.checkApp() === 0 && A.appMetList().length === 0);
  check('exp-austin is unmet before any shift', A.reqById('exp-austin').met() === false);

  // ==== comp-profit: the city-scoping bug the tuning pass found ============
  // Two good shifts logged for Dallas, then one for Miami: Miami's OWN
  // streak must be 1, not 3 — reading the wrong city's PROG.results would
  // let 2 (Dallas) + 1 (Miami) satisfy a "3 IN ONE CITY" requirement.
  const PROG = A.PROG();
  PROG.results.dallas = { shiftDone: true, profitStreak: 2, milesSum: 100, emptySum: 20, safetyFloor: 80, acceptFloor: 0.9 };
  PROG.results.miami = { shiftDone: true, profitStreak: 1, milesSum: 50, emptySum: 10, safetyFloor: 80, acceptFloor: 0.9 };
  check('comp-profit reads a SINGLE city\'s streak, not a sum across cities',
    A.reqById('comp-profit').met() === false,
    'streak 2 (Dallas) + 1 (Miami) must not satisfy "3 in one city"');
  PROG.results.miami.profitStreak = 3;
  check('...and correctly passes once ONE city genuinely reaches 3',
    A.reqById('comp-profit').met() === true);
  delete PROG.results.dallas; delete PROG.results.miami;

  // ==== comp-accept / comp-safety / comp-deadhead reuse real numbers ========
  PROG.results.austin = PROG.results.austin || {};
  Object.assign(PROG.results.austin, { shiftDone: true, safetyFloor: 79, acceptFloor: 0.84 });
  check('comp-safety fails one point under its bar', A.reqById('comp-safety').met() === false);
  check('comp-accept fails one point under its bar', A.reqById('comp-accept').met() === false);
  PROG.results.austin.safetyFloor = 80; PROG.results.austin.acceptFloor = 0.85;
  check('comp-safety passes exactly at 80 (the value every city starts at)',
    A.reqById('comp-safety').met() === true);
  check("comp-accept passes exactly at 0.85 (volumeMult()'s own excellent tier)",
    A.reqById('comp-accept').met() === true);
  PROG.results.austin.milesSum = 100; PROG.results.austin.emptySum = 35;
  check('comp-deadhead passes exactly at the (provisional) 35% ceiling',
    A.reqById('comp-deadhead').met() === true);
  PROG.results.austin.emptySum = 36;
  check('...and fails one mile past it', A.reqById('comp-deadhead').met() === false);
  PROG.results.austin.emptySum = 35;

  // ==== met latches — a later dip must not un-tick it ========================
  // awardApp() directly, not checkApp() — checkApp() throttles to ~1/sec of
  // real wall-clock time (by design, same as checkAchievements()), and this
  // test's own earlier checkApp() call a few lines up would otherwise
  // silently absorb this one and evaluate nothing.
  check('comp-safety not yet latched', !A.appMet('comp-safety'));
  A.awardApp('comp-safety');
  check('comp-safety latched', A.appMet('comp-safety'));
  PROG.results.austin.safetyFloor = 10; // a later, worse floor — should not matter
  check('...and STAYS latched after the underlying value gets worse',
    A.appMet('comp-safety') === true);

  // ==== miss() figures ========================================================
  const freshMiss = A.reqById('comp-profit').miss;
  check('miss() never throws and returns a value for an unmet competency',
    typeof freshMiss() !== 'undefined');

  // ==== retroactive grant for existing saves =================================
  // A save written before PROG.app existed (r.app entirely absent) that has
  // at least one finished shift anywhere should have its 4 competencies
  // granted once, silently — Pavel's explicit call (2026-07-31): a returning
  // player must not open a brand-new panel to find themselves BEHIND where a
  // new player starts.
  //
  // Driven via progApply(record) directly rather than Store.put()+progLoad()
  // — jsdom has no real indexedDB, so Store always rejects here (see
  // promo-transfer.test.js's identical note), and progLoad()'s own .then()
  // body (now factored out as progApply(), specifically so it CAN be called
  // directly) would otherwise never run under test at all. Reusing the one
  // boot() from above rather than a second JSDOM instance — this whole
  // suite never runs two at once (see northstarplan's own dev notes on
  // exactly this crash), so PROG.results/PROG.app are reset by hand between
  // the two sub-cases instead.
  {
    A.PROG().results = { austin: { shiftDone: true, day: 3, bestCash: 9000, goalMet: false } };
    A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false };
    const oldRecord = {
      v: 5, unlocked: { austin: true, dallas: true }, last: 'dallas',
      results: { austin: { shiftDone: true, day: 3, bestCash: 9000, goalMet: false } },
      eggs: {}, achv: {}, achvSeen: {},
      // app deliberately OMITTED — this is the pre-existing-save shape
    };
    A.progApply(oldRecord);
    const PROG2 = A.PROG();
    check('a pre-existing save (no r.app at all) gets the 4 competencies granted once it has a finished shift',
      ['comp-accept', 'comp-safety', 'comp-profit', 'comp-deadhead'].every((id) => !!(PROG2.app && PROG2.app.met && PROG2.app.met[id])));
    check('...but experience requirements are NOT granted — they read gateMet() for real, independent of the migration',
      typeof PROG2.app.met['exp-austin'] === 'undefined',
      'exp-austin should only ever be set by checkApp(), not the migration');
  }
  {
    // A genuinely brand-new player (no PROG.results at all) must get NOTHING
    // for free — the migration is for RETURNING players only.
    A.PROG().results = {};
    A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false };
    const oldRecord = { v: 5, unlocked: { austin: true }, last: 'austin', results: {}, eggs: {}, achv: {}, achvSeen: {} };
    A.progApply(oldRecord);
    const PROG3 = A.PROG();
    check('a brand-new player (no finished shift anywhere) gets NOTHING granted',
      Object.keys((PROG3.app && PROG3.app.met) || {}).length === 0);
  }

  // ==== the ad: fires once, off the FIRST city-unlock card ===================
  // Reuses the ONE dom/A/S/$ from the top of this file rather than a fresh
  // JSDOM instance per scenario — this suite (like the rest of the test
  // directory) only ever boots the game once per file; PROG/S are reset by
  // hand between scenarios instead. (A second simultaneous JSDOM instance
  // was tried here first and produced an unrelated, intermittent "storage
  // unavailable" crash from bootResume()'s own migrateAutoKey() — a jsdom/vm
  // multi-instance timing issue, not a game bug, and not worth chasing when
  // every other test in the suite already avoids it by construction.)
  A.newFleet('austin');
  S.ray.day1Done = true; S.ray.guided = false; S.ray.skipped = false;
  A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false };

  S.ray.cur = 'cityunlock';
  $('ray').hidden = false;
  check('offered starts false', !A.PROG().app.offered);
  $('ray-go').click();
  check('first "Got it" on a city-unlock card hands off to the ad (card 1)', S.ray.cur === 'appoffer1');
  check('...and latches offered=true immediately', A.PROG().app.offered === true);
  $('ray-go').click();
  check('card 1 -> card 2 on "Look closer"', S.ray.cur === 'appoffer2');
  check("card 2's caption is LIVE, not baked (0 met so far)",
    $('ray-pic-cap').textContent.indexOf('meet 0') >= 0);
  $('ray-go').click();
  check('"I\'ll apply" shows the rejection letter', S.ray.cur === 'rejection');
  check('applied count incremented', A.PROG().app.applied === 1);
  const letter = $('ray-text').innerHTML;
  check('the letter names the real count', letter.indexOf('meet 0 of 9') >= 0, letter.slice(0, 80));
  $('ray-go').click();   // dismiss the letter
  // rayDismiss() ends with rayCheck() — and the moment PROG.app.applied>0,
  // beat 15 (Paolo's one opinion, §5) is the only other opportunistic beat
  // ready on a freshly reset fleet, so it surfaces immediately rather than
  // returning to a blank card. That is the intended reversal, not a bug: he
  // sent the ad, and the instant the player commits to it he says his piece.
  check("dismissing the letter surfaces Paolo's one opinion next (beat 15), not a blank card",
    S.ray.cur === 15, String(S.ray.cur));
  A.rayDismiss();
  check('dismissing THAT clears ray.cur for good', S.ray.cur === null);

  check('the letter does not render a rejection body at 9/9',
    (function () {
      A.REQS.forEach((r) => { A.PROG().app.met[r.id] = Date.now() });
      const full = A.rejectionLetterHtml();
      return full.indexOf('unable to verify') === -1;
    })());

  // Second city-unlock (Miami, Tampa, ...): must NOT re-offer the ad, since
  // PROG.app.offered is already true from the first one above.
  S.ray.cur = 'cityunlock';
  $('ray').hidden = false;
  $('ray-skip').click();
  check('a SECOND city-unlock card does not re-trigger the ad once offered=true',
    S.ray.cur === null);

  // "I'll think about it" defers without a letter or an applied count.
  A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false };
  S.ray.cur = 'cityunlock';
  $('ray').hidden = false;
  $('ray-go').click();   // -> appoffer1
  $('ray-go').click();   // -> appoffer2
  $('ray-skip').click(); // "I'll think about it"
  check('"I\'ll think about it" just closes the card', S.ray.cur === null);
  check('...with no rejection letter and no applied count', A.PROG().app.applied === 0);
  check('...but offered stays true (the ad itself never comes back)', A.PROG().app.offered === true);

  // ==== console panel ========================================================
  A.render();
  check('the Application nav button exists', !!$('app-application'));
  A.PROG().app.offered = false;
  A.render();
  check('Apply-now is hidden before the ad has ever been offered', $('app-apply-btn').hidden === true);
  $('app-application').click();
  check('clicking it opens the console panel', $('cb-title').textContent === 'Application');
  check('the tag reads N/9', /^\d\/9$/.test($('app-tag').textContent), $('app-tag').textContent);
  A.PROG().app.offered = true;
  A.render();
  check('Apply-now appears once the ad has been offered', $('app-apply-btn').hidden === false);

  // ==== shift report re-dress (northstarplan.md §5) ==========================
  // appReportHeaderHtml() / appReportWideHtml() are pure string-builders
  // gated on PROG.app.offered and S.shiftNo===1 — no render cycle needed,
  // and calling shiftReport() repeatedly against different S states is the
  // same pattern report-beat-timing.test.js already uses.
  A.newFleet('austin');
  S.cash = 100000; A.PROG().companyCash = 100000;
  $('garage').hidden = true;
  S.offers.length = 0; S.rides.length = 0;
  S.ray.skipped = false; S.ray.guided = false; S.ray.day1Done = true;
  S.ray.seen = []; S.ray.cur = null;

  A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false };
  check('header is empty before the ad has ever been offered',
    A.appReportHeaderHtml() === '');
  check('wide block is empty before the ad has ever been offered',
    A.appReportWideHtml() === '');

  A.PROG().app.offered = true;
  S.onClock = false; S.shiftNo = 1; S.d.done = 3;
  const header1 = A.appReportHeaderHtml();
  check('header appears once offered, even before ANY requirement is met',
    header1.indexOf('rp-app-head') >= 0 && header1.indexOf('Shift 1') >= 0);
  check('header reports 0 of 9 on a fresh application', header1.indexOf('0 of 9') >= 0, header1);

  const wide1 = A.appReportWideHtml();
  check('wide block appears on this city\'s first shift-off (shiftNo===1) once offered',
    wide1.indexOf('rp-app-wide') >= 0);
  check('wide block reuses appRowsHtml() — same 9 rows as the console panel',
    wide1.indexOf('Relocate to San Francisco') >= 0);

  S.shiftNo = 2;
  check('wide block disappears on a LATER shift in the same city (only the first counts)',
    A.appReportWideHtml() === '');
  check('header still appears on later shifts (every report, not just the first)',
    A.appReportHeaderHtml().indexOf('Shift 2') >= 0);

  // Austin's OWN first shift-off, before the ad has ever fired: neither piece
  // should appear, even though shiftNo===1 — offered is what gates both.
  A.PROG().app.offered = false;
  S.shiftNo = 1;
  check("Austin's own first shift-off shows no header before the ad exists",
    A.appReportHeaderHtml() === '');
  check("...and no wide block either", A.appReportWideHtml() === '');

  // shiftReport() itself actually wires both pieces into #rp-body.
  A.PROG().app.offered = true;
  S.shiftNo = 1;
  A.shiftReport();
  const rpBody1 = $('rp-body').innerHTML;
  check('shiftReport() prepends the header and appends the wide block into #rp-body',
    rpBody1.indexOf('rp-app-head') >= 0 && rpBody1.indexOf('rp-app-wide') >= 0);

  S.shiftNo = 2;
  A.shiftReport();
  const rpBody2 = $('rp-body').innerHTML;
  check('a later shift-off keeps the header but drops the wide block',
    rpBody2.indexOf('rp-app-head') >= 0 && rpBody2.indexOf('rp-app-wide') === -1);

  // ==== Paolo's one opinion about the job (northstarplan.md §5, beat 15) =====
  // Ready only once the player has actually applied — not merely once the ad
  // has been offered/seen. Seeing the poster doesn't earn his opinion; taking
  // the job seriously enough to apply does.
  check('RAY has a 15th beat — Paolo\'s opinion',
    A.RAY.some((b) => b.n === 15));
  A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: true };
  check('beat 15 is not ready on offered alone (no application filed yet)',
    A.rayReady(15) === false);
  A.PROG().app.applied = 1;
  check('...but is ready the instant the player has applied at least once',
    A.rayReady(15) === true);

  // rayCheck() actually surfaces it, and only once (raySeen() latches like
  // every other beat — nothing in this file re-fires a seen one). Beats 1-14
  // are marked seen first — rayCheck() picks the first UNSEEN ready beat in
  // array order, and this test file's shared S has left several of them
  // both unseen and ready from earlier scenarios.
  S.ray.seen = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  /* PROG.raySeen has to be cleared alongside S.ray.seen (storyplan.md §4,
     shipped 2026-07-31). Beats are now banked on PROG so they survive a city
     switch — which means this file's OWN earlier scenario (line ~229, where
     dismissing the rejection letter surfaced beat 15 and the test dismissed
     it) permanently latched 15, and rewinding S alone no longer rewinds it.
     The behaviour is correct and is exactly what §4 set out to guarantee; it
     is this fixture that was relying on the old within-city-only memory. */
  A.PROG().raySeen = {};
  S.ray.cur = null;
  $('garage').hidden = true; $('report').hidden = true; $('dodge-incar').hidden = true;
  A.rayCheck();
  check('rayCheck() surfaces beat 15 once the player has applied',
    S.ray.cur === 15, String(S.ray.cur));
  check("its spot is the Application panel — the thing he's skeptical of",
    A.RAY.filter((b) => b.n === 15)[0].spot === 'panel-application');
  A.rayDismiss();
  check('dismissing it marks it seen', A.raySeen(15));
  S.ray.cur = null;
  A.rayCheck();
  check('...and it never fires again for the rest of the run', S.ray.cur !== 15);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
