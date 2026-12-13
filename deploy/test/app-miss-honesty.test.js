/* The application panel must never appear to reject a passing score.
 *
 * WHAT THIS PROTECTS
 *
 * Pavel's screenshot, 2026-07-31, reading his own hiring panel:
 *
 *     ✗ Safety held at or above 80, from a city's first shift to its last
 *       your best: 80
 *
 * 80 is at-or-above 80. Both halves were in fact correct and there were TWO
 * independent routes to the contradiction:
 *
 *   1. bestAppStat() ignored r.shiftDone, while compSafetyMet(),
 *      compAcceptMet() and compDeadheadMet() all require it. Safety starts
 *      every city at exactly 80 (S.safety=80 in newFleet()), so an unfinished
 *      city already carries safetyFloor:80 and it was printed as a best.
 *   2. The miss displays rounded to NEAREST while the predicates compare raw
 *      values. A safety floor of 79.6 printed as "80" and failed.
 *
 * THE INVARIANT, and it is the only thing this file really asserts:
 *
 *     no figure the panel prints may satisfy its own row's bar.
 *
 * Because the moment a hiring list appears to refuse a score it just called
 * sufficient, players stop reading it — and the entire application thread
 * (northstarplan.md, storyplan.md §5) depends on that list being believed.
 *
 * Run: node test/app-miss-honesty.test.js  (or: npm test)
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
  console.log('application panel — "your best" must never contradict the ✗');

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

  check('DH_ACT1 exposes the miss/predicate surface',
    !!A && typeof A.bestAppStat === 'function' && typeof A.compSafetyMet === 'function' &&
    typeof A.roundAwayHigh === 'function' && typeof A.roundAwayLow === 'function');
  if (!A) process.exit(1);

  const PROG = () => A.PROG();
  const reqMiss = (id) => A.reqById(id).miss();
  const reqMet = (id) => A.reqById(id).met();

  // ==== 1. THE EXACT SCREENSHOT ==============================================
  // A fresh Austin: one city record, safety at its starting 80, no completed
  // shift. Before the fix this printed "your best: 80" beside a failing row.
  A.newFleet('austin');
  PROG().results = { austin: { day: 1, shiftDone: false, safetyFloor: 80 } };
  check('setup: the record really does carry the starting safetyFloor of 80',
    PROG().results.austin.safetyFloor === 80);
  check('comp-safety is (correctly) NOT met without a completed shift',
    reqMet('comp-safety') === false);
  check('THE BUG: it no longer prints "80" beside that ✗',
    reqMiss('comp-safety') === 'no shift long enough to measure yet',
    String(reqMiss('comp-safety')));

  // ==== 2. an unfinished city never contributes any best ======================
  PROG().results = {
    austin: { day: 3, shiftDone: false, safetyFloor: 97, acceptFloor: 0.99,
              milesSum: 100, emptySum: 1 },
  };
  check('safety: an unfinished city contributes no best', reqMiss('comp-safety') === 'no shift long enough to measure yet');
  check('accept: an unfinished city contributes no best', reqMiss('comp-accept') === 'no shift long enough to measure yet');
  check('deadhead: an unfinished city contributes no best', reqMiss('comp-deadhead') === 'not yet measurable');
  check('...and none of those three rows is met either',
    !reqMet('comp-safety') && !reqMet('comp-accept') && !reqMet('comp-deadhead'));

  // ==== 3. rounding must never round INTO a pass =============================
  // Safety bar is ">= 80". 79.6 used to print as 80.
  PROG().results = { austin: { day: 3, shiftDone: true, safetyFloor: 79.6 } };
  check('comp-safety at 79.6 is not met', reqMet('comp-safety') === false);
  check('...and prints 79, not 80', reqMiss('comp-safety') === 79,
    String(reqMiss('comp-safety')));

  // Accept bar is ">= 0.85". 0.8496 used to print as 85%.
  PROG().results = { austin: { day: 3, shiftDone: true, acceptFloor: 0.8496 } };
  check('comp-accept at 0.8496 is not met', reqMet('comp-accept') === false);
  check('...and prints 84%, not 85%', reqMiss('comp-accept') === '84%',
    String(reqMiss('comp-accept')));

  // Deadhead bar is "<= REQ_DEADHEAD_MAX". Lower is better, so this one has to
  // round UP or a 35.4% miss prints as a passing 35%.
  const MAX = A.REQ_DEADHEAD_MAX;
  PROG().results = { austin: { day: 3, shiftDone: true, milesSum: 1000,
                               emptySum: (MAX + 0.4) * 10 } };
  check('comp-deadhead just over the bar is not met', reqMet('comp-deadhead') === false);
  check('...and prints the rounded-UP figure, above the bar',
    parseInt(String(reqMiss('comp-deadhead')), 10) > MAX,
    String(reqMiss('comp-deadhead')) + ' vs bar ' + MAX);

  // ==== 4. THE INVARIANT, stated generally ===================================
  // Every competency row: if the row is NOT met, the number it prints must not
  // itself clear the bar. Runs over REQS rather than a hardcoded list of four,
  // because hardcoded lists rot in this codebase (the achievements funnel bug).
  const bars = {
    'comp-safety':   (n) => n >= 80,
    'comp-accept':   (n) => n >= 85,
    'comp-profit':   (n) => n >= 3,
    'comp-deadhead': (n) => n <= MAX,
  };
  const comps = A.REQS.filter((r) => r.kind === 'comp');
  check('every competency in REQS has a bar declared in this test (nothing new slipped in)',
    comps.every((r) => !!bars[r.id]),
    'missing: ' + comps.filter((r) => !bars[r.id]).map((r) => r.id).join(','));

  const scenarios = [
    { name: 'fresh city, nothing done',
      rec: { day: 1, shiftDone: false, safetyFloor: 80 } },
    { name: 'unfinished but excellent',
      rec: { day: 4, shiftDone: false, safetyFloor: 99, acceptFloor: 0.99,
             profitStreak: 0, milesSum: 500, emptySum: 5 } },
    { name: 'finished, everything a hair under',
      rec: { day: 4, shiftDone: true, safetyFloor: 79.9, acceptFloor: 0.8499,
             profitStreak: 2, milesSum: 1000, emptySum: (MAX + 0.1) * 10 } },
  ];
  scenarios.forEach((sc) => {
    PROG().results = { austin: sc.rec };
    comps.forEach((r) => {
      if (r.met()) return;                       // a passing row may print anything
      const shown = r.miss();
      const n = parseFloat(String(shown));
      if (isNaN(n)) return;                      // "not yet measurable" — fine
      check(`[${sc.name}] ${r.id} prints ${shown}, which does NOT clear its bar`,
        !bars[r.id](n), `printed ${shown} but the bar would accept it`);
    });
  });

  // ==== 5. a genuine pass still reports itself ===============================
  // The fix must not make the panel pessimistic about real achievements.
  PROG().results = { austin: { day: 5, shiftDone: true, safetyFloor: 91,
                               acceptFloor: 0.93, profitStreak: 4,
                               milesSum: 1000, emptySum: 120 } };
  check('a finished, well-run city meets all four competencies',
    comps.every((r) => r.met()),
    'unmet: ' + comps.filter((r) => !r.met()).map((r) => r.id).join(','));
  check('bestAppStat still reads finished records', A.bestSafetyFloorStat() === 91);
  check('profit streak is reported as-is', A.bestProfitStreakStat() === 4);

  // ==== 6. the rounding helpers, directly ====================================
  check('roundAwayHigh rounds down (bar is a minimum)',
    A.roundAwayHigh(79.99) === 79 && A.roundAwayHigh(80) === 80);
  check('roundAwayLow rounds up (bar is a maximum)',
    A.roundAwayLow(35.01) === 36 && A.roundAwayLow(35) === 35);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
