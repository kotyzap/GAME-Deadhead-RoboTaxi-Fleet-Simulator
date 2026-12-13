/* Deadhead miles — the metric the game is named after.
 *
 * WHAT THIS PROTECTS
 *
 * northstarplan.md §4 wants a `comp-deadhead` requirement ("deadhead mileage
 * held under target") on the SF job application. That needs a number the game
 * never tracked: how many of a shift's miles were driven with nobody aboard.
 *
 * drive(c, km) is the single choke point every mile in the sim passes through
 * — fleet driving, dispatch legs, charger runs — and c.state is live at call
 * time, so counting is one predicate there. This test exists because the
 * failure mode is INVISIBLE: if the predicate is wrong, or a ledger is missing
 * the key, the panel shows a plausible-looking percentage that is simply not
 * true, and nothing throws. Exactly the car-photos.test.js argument (a 404
 * degrades silently), applied to a number instead of an image.
 *
 * The four things that must hold:
 *
 *   1. A mile driven with a passenger aboard ('onTrip') is NOT deadhead.
 *   2. Every other driving state IS — including 'toCharge'. Charger runs are
 *      deliberately in scope: when you send a car to charge is a real
 *      decision with a real cost, and excluding it would remove the
 *      interesting half of the metric.
 *   3. Both ledgers move together. S.d.empty (the shift) and c.d.empty (the
 *      car) are written on the same call, and appendHistoryRow()'s perModel
 *      roll-up sums the car side. If they can drift, Books and the admin
 *      Cars view disagree and there is no way to tell which lied.
 *   4. Old saves and old HISTORY rows read as 0, not NaN. defaultDayLedger()
 *      zero-fills on restore (the P1-6 lesson: one missing S.d key made
 *      render() throw on every tick with nothing on screen to explain it),
 *      and HISTORY is capped but never migrated, so pre-0.82.0 rows are still
 *      in the array.
 *
 * Run: node test/deadhead-miles.test.js  (or: npm test)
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
  console.log('deadhead miles');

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

  check('DH_ACT1 exposes the deadhead surface',
    !!A && typeof A.deadheadPct === 'function' && typeof A.drive === 'function');
  if (!A || typeof A.drive !== 'function') { process.exit(1) }

  function fresh() {
    A.newFleet('austin');
    S.ray.skipped = true;
    S.cash = 100000; A.PROG().companyCash = 100000;
    S.onClock = true;
    S.offers.length = 0; S.rides.length = 0;
    $('garage').hidden = true;
    A.acquire('cab', 'buy');
    return S.cars[0];
  }

  // ==== 1. the ledgers exist, zeroed ========================================
  let c = fresh();
  check('S.d ships an empty counter, zeroed', S.d.empty === 0, String(S.d.empty));
  check("a car's own ledger ships one too", c.d.empty === 0, String(c.d.empty));

  // ==== 2. a laden mile is not deadhead =====================================
  c.state = 'onTrip';
  A.drive(c, 10);
  check('driving with a passenger aboard adds miles', S.d.miles > 0, String(S.d.miles));
  check('...but adds NO deadhead', S.d.empty === 0, String(S.d.empty));
  check('...on the car ledger either', c.d.empty === 0, String(c.d.empty));
  const laden = S.d.miles;

  // ==== 3. every other driving state IS deadhead ============================
  // 'idle' is repositioning, 'dispatched' is driving to a pickup, 'toCharge'
  // is a charger run. All three are miles nobody paid for.
  ['idle', 'dispatched', 'toCharge'].forEach(function (st) {
    const before = S.d.empty;
    c.state = st;
    A.drive(c, 10);
    check(`'${st}' miles count as deadhead`, S.d.empty > before,
      `${before} -> ${S.d.empty}`);
  });

  check('the charger run specifically is in scope (deliberate, see drive())',
    S.d.empty >= laden * 2.9, `empty ${S.d.empty} vs one leg ${laden}`);

  // ==== 4. both ledgers move together =======================================
  check('shift and car ledgers agree for a single-car fleet',
    Math.abs(S.d.empty - c.d.empty) < 1e-9,
    `S.d ${S.d.empty} vs c.d ${c.d.empty}`);
  check('deadhead never exceeds distance driven', S.d.empty <= S.d.miles,
    `${S.d.empty} / ${S.d.miles}`);

  // ==== 5. the ratio ========================================================
  // Three empty legs of 10km against one laden leg of 10km: 75%.
  check('deadheadPct is a whole-number percent of the right pair',
    A.deadheadPct(S.d) === 75, String(A.deadheadPct(S.d)));
  check('deadheadPct is unitless — same answer whatever uSys() says',
    A.deadheadPct({ miles: 400, empty: 100 }) === 25);

  // ==== 6. degenerate and legacy input ======================================
  check('a ledger that has not moved reads 0, not NaN',
    A.deadheadPct({ miles: 0, empty: 0 }) === 0);
  check('a pre-0.82.0 row with no empty key reads 0, not NaN',
    A.deadheadPct({ miles: 120 }) === 0);
  check('junk input does not throw or return NaN',
    A.deadheadPct(null) === 0 && A.deadheadPct(undefined) === 0);

  // ==== 7. a save written before this field loads clean =====================
  // The P1-6 failure: restore() must zero-fill a key added after the save was
  // written, or every render() tick throws with a blank screen and no clue.
  // snapshot/restore live on DH_SAVE, not DH_ACT1.
  const SAVE = w.DH_SAVE;
  // snapshot() wraps the game state in .s, and restore() takes the WHOLE
  // wrapper (it rejects anything without .s) — so strip the key inside .s but
  // hand the outer object over.
  const snap = SAVE && SAVE.snapshot ? JSON.parse(JSON.stringify(SAVE.snapshot())) : null;
  if (snap && snap.s && snap.s.d) {
    delete snap.s.d.empty;
    if (snap.s.cars) snap.s.cars.forEach(function (x) { if (x.d) delete x.d.empty });
    let threw = null;
    try { SAVE.restore(snap); A.render() } catch (e) { threw = e }
    check('restoring a save with no empty key does not throw', !threw,
      threw && threw.message);
    check('...and the key comes back zero-filled rather than undefined',
      S.d.empty === 0, String(S.d.empty));
  } else {
    console.log('  skip restore round-trip — snapshot() not exposed');
  }

  // ==== 8. it reaches the shift ledger and the panels =======================
  fresh();
  c = S.cars[0];
  c.state = 'dispatched';
  A.drive(c, 20);
  const row = A.appendHistoryRow ? A.appendHistoryRow() : null;
  if (row) {
    check('the history row carries empty as MILES, not a ratio',
      typeof row.empty === 'number' && row.empty > 1,
      `empty ${row.empty} of ${row.miles}`);
    check('...and it matches the shift ledger it was built from',
      Math.abs(row.empty - S.d.empty) < 1e-9);
    const m = row.models && row.models[c.model];
    check("the per-model roll-up carries it too (admin's Cars view reads this)",
      !!m && Math.abs(m.empty - c.d.empty) < 1e-9,
      m ? `model ${m.empty} vs car ${c.d.empty}` : 'no per-model bucket');
  } else {
    console.log('  skip history row — appendHistoryRow() not exposed');
  }

  // ==== 9. the Books readout exists and is not stranded =====================
  const el = $('bk-empty');
  check('Books has a deadhead readout', !!el);
  const grid = el && el.closest('.metrics');
  // v0.124.5: one row of four (Pavel: free the height for Messages).
  check('...in a 4-track grid, so all four metrics sit on one row',
    !!grid && grid.classList.contains('c4'),
    grid ? grid.className : 'no .metrics ancestor');

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
