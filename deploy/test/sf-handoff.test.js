/* The SF hand-off — northstarplan.md §8 step 9.
 *
 * WHAT THIS PROTECTS
 *
 * Before this release, cityUnlocked('sf') read exactly like every other
 * city — gateMet('shift1@orlando') plus a PROG.unlocked latch — even though
 * northstarplan.md §4's "tenth line" says relocating to SF is supposed to be
 * the FINAL requirement, gated on all nine others. A player could reach the
 * SF tab having cleared Orlando's first shift alone, with zero competencies
 * met, which makes the whole nine-requirement application cosmetic.
 *
 * This release makes the tenth line real:
 *   1. cityUnlocked('sf') now requires PROG.app.hired specifically — not
 *      the orlando shift gate, which only decides whether the (permanently
 *      padlocked) tab exists at all.
 *   2. The moment all 9 requirements are met, checkApp() fires a new
 *      one-shot "interview" ray card automatically (no click required).
 *   3. Accepting it ("Accept the job") is the ONLY place PROG.app.hired
 *      ever becomes true.
 *   4. Declining ("Not yet") must dismiss safely — never reach raySkip()
 *      and silence the whole tutorial/advice system — and must leave a way
 *      back in: clicking the still-locked SF tab re-opens the same card.
 *   5. progGates()'s generic "CITY unlocked" announcement must never fire
 *      for sf — that ladder crossing (shift1@orlando going true) is real
 *      internal bookkeeping, but announcing it would read as a bug the
 *      moment the still-padlocked tab got clicked.
 *
 * Run: node test/sf-handoff.test.js  (or: npm test)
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
  console.log('the SF hand-off (northstarplan.md §8 step 9)');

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
      window.confirm = () => true;
    },
  });
  await new Promise((r) => setTimeout(r, 60));

  const w = dom.window;
  const A = w.DH_ACT1;
  const S = w.DH;
  const $ = (id) => w.document.getElementById(id);

  check('DH_ACT1 exposes the hand-off surface',
    !!A && typeof A.appAllMet === 'function' &&
    typeof A.rayShowInterview === 'function' &&
    typeof A.interviewLetterHtml === 'function');
  if (!A) process.exit(1);

  const freshApp = () => ({ met: {}, seen: {}, applied: 0, hired: false, offered: false, invited: false });
  const meetAll = () => { A.REQS.forEach((r) => { A.PROG().app.met[r.id] = Date.now() }) };

  // ==== the gate itself ========================================================
  A.newFleet('austin');
  A.PROG().app = freshApp();
  check('appAllMet() is false with nothing met', A.appAllMet() === false);
  check('cityUnlocked(sf) is false with nothing met and not hired',
    A.cityUnlocked('sf') === false);

  // Even a fully-earned orlando gate + PROG.unlocked.sf must not open it —
  // that ladder crossing only ever decided whether the padlocked tab exists.
  A.PROG().unlocked.sf = true;
  check('cityUnlocked(sf) stays false even with PROG.unlocked.sf=true and the orlando gate satisfied',
    A.cityUnlocked('sf') === false);

  meetAll();
  check('appAllMet() is true once all 9 are met', A.appAllMet() === true);
  check('cityUnlocked(sf) is STILL false — 9/9 met is not the same as hired',
    A.cityUnlocked('sf') === false);

  A.PROG().app.hired = true;
  check('cityUnlocked(sf) is true once, and only once, hired is true',
    A.cityUnlocked('sf') === true);
  A.PROG().app.hired = false; // reset for the scenarios below

  // ==== progGates() must never announce SF ====================================
  // gateMet('shift1@orlando') going true is real bookkeeping (it's what lets
  // the padlocked tab exist at all — see cityUnlocked('sf') above) but it is
  // not the reveal, and must not fire the generic city-unlock card/log.
  A.newFleet('orlando');
  A.PROG().unlocked = { austin: true, dallas: true, miami: true, tampa: true, orlando: true, sf: false };
  A.PROG().results.orlando = { shiftDone: true };
  S.city = 'orlando'; S.shiftNo = 1; S.onClock = false;
  S.ray.cur = null; S.ray.skipped = false;
  $('garage').hidden = true; $('report').hidden = true; $('dodge-incar').hidden = true;
  A.progGates();
  check('progGates() promotes sf into PROG.unlocked silently',
    A.PROG().unlocked.sf === true);
  check('...but does NOT open a "San Francisco unlocked" ray card',
    S.ray.cur !== 'cityunlock');

  // ==== the automatic invitation ===============================================
  A.newFleet('orlando');
  A.PROG().app = freshApp();
  S.ray.cur = null; S.ray.skipped = false;
  $('garage').hidden = true; $('report').hidden = true; $('dodge-incar').hidden = true;
  meetAll();
  check('setup: 9/9 but not yet invited or hired',
    A.appAllMet() === true && !A.PROG().app.hired && !A.PROG().app.invited);
  // v0.97.0: render() evaluates the application/finale too, so the live tick
  // loop can legitimately have done this work during an await. Assert the
  // OUTCOME rather than a manual call's return value, which now finds the
  // job already done and correctly reports 'nothing to do'.
  // Wait past checkApp()'s ~1/sec wall-clock throttle. Since v0.97.0 render()
  // calls checkApp() too, so a tick-loop render can consume the throttle a
  // moment before an explicit call — and during this same wait the live loop
  // will usually fire the interview by itself, which IS the shipped
  // behaviour. Either route is fine; the assertion is on the outcome.
  await new Promise((r) => setTimeout(r, 950));
  if (S.ray.cur !== 'interview') A.checkApp();
  check('the interview fires automatically the moment 9/9 is true',
    S.ray.cur === 'interview', String(S.ray.cur));
  check('...and latches invited=true so it cannot repeat itself',
    A.PROG().app.invited === true);
  check('the letter reads 9 of 9, not a rejection',
    $('ray-text').innerHTML.indexOf('9 of 9') >= 0 &&
    $('ray-text').innerHTML.indexOf('unable to verify') === -1);

  // Re-running checkApp() must not re-show it or double-fire anything —
  // invited already latched, and hired is still false. A real wait past
  // checkApp()'s own ~1/sec wall-clock throttle (lastAppLiveCheck), so this
  // actually re-evaluates the guard instead of no-opping on the throttle
  // and passing for the wrong reason.
  S.ray.cur = null;
  await new Promise((r) => setTimeout(r, 950));
  A.checkApp();
  check('it does not repeat the automatic pop once invited is latched',
    S.ray.cur !== 'interview');

  // ==== accepting the job ======================================================
  A.rayShowInterview(); // reopen it directly, as the manual paths do
  check('setup: the interview card is showing', S.ray.cur === 'interview');
  $('ray-go').click();
  check('"Accept the job" is the only place hired becomes true',
    A.PROG().app.hired === true);
  check('the card closes on accept', S.ray.cur === null);
  check('cityUnlocked(sf) is true immediately after accepting',
    A.cityUnlocked('sf') === true);

  // ==== declining defers safely ================================================
  // rayShowInterview() directly rather than through checkApp() again — the
  // automatic-fire mechanism itself was already proven above, and checkApp()
  // throttles to ~1/sec of real wall-clock time (lastAppLiveCheck, shared
  // module state), which a second call microseconds later would just no-op
  // against. Calling the same function the automatic path calls is the
  // correct level to set up THIS scenario at, same as the "accepting"
  // section above does for its own second display.
  A.newFleet('orlando');
  A.PROG().app = freshApp();
  S.ray.cur = null; S.ray.skipped = false;
  $('garage').hidden = true; $('report').hidden = true; $('dodge-incar').hidden = true;
  meetAll();
  A.rayShowInterview();
  check('setup: interview showing again on a fresh 9/9 scenario', S.ray.cur === 'interview');
  check('S.ray.skipped is false before declining', S.ray.skipped === false);
  $('ray-skip').click();
  check('"Not yet" just closes the card', S.ray.cur === null);
  check('...and does NOT set S.ray.skipped (which would silence Paolo for good)',
    S.ray.skipped === false);
  check('...and hired stays false', A.PROG().app.hired === false);
  check('invited stayed latched from the earlier automatic pop',
    A.PROG().app.invited === true);
  check('cityUnlocked(sf) is still false after declining',
    A.cityUnlocked('sf') === false);

  // ==== the way back in: a locked SF-tab click re-opens the interview ==========
  A.renderCityTabs();
  const sfTab = w.document.querySelector('.citytab[data-city="sf"]');
  check('the SF tab exists and reads locked', !!sfTab && sfTab.getAttribute('aria-disabled') === 'true');
  sfTab.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  check('clicking the locked SF tab re-opens the interview card (9/9, not hired)',
    S.ray.cur === 'interview', String(S.ray.cur));
  check('...and does NOT open the generic lock bubble instead',
    $('lockmsg') === null || $('lockmsg').hidden !== false);
  A.rayDismiss();

  // ==== the manual "Apply now" path also distinguishes 9/9 from a rejection ===
  A.newFleet('austin');
  A.PROG().app = freshApp();
  A.PROG().app.offered = true;
  S.ray.cur = null; $('ray').hidden = true;
  $('garage').hidden = true; $('report').hidden = true;
  check('setup: not all met yet', A.appAllMet() === false);
  A.render();
  $('app-apply-btn').click();
  check('"Apply now" shows the REJECTION letter while short of 9/9',
    S.ray.cur === 'rejection');
  A.rayDismiss();

  meetAll();
  A.render();
  $('app-apply-btn').click();
  check('"Apply now" shows the INTERVIEW letter once all 9 are met',
    S.ray.cur === 'interview', String(S.ray.cur));

  // ==== the tenth line in the console panel / report ===========================
  A.PROG().app.hired = false;
  let html = A.appRowsHtml();
  check('the tenth line reads unmet before hiring',
    html.indexOf('Relocate to San Francisco') >= 0 && !/app-tenth ok/.test(html));
  A.PROG().app.hired = true;
  html = A.appRowsHtml();
  check('the tenth line flips to a real checkmark once hired',
    /app-tenth ok/.test(html) && html.indexOf('&#10003;') >= 0);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
