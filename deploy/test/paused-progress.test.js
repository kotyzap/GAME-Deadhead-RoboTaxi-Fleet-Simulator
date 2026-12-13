/* Progress must tick while the clock is stopped.
 *
 * WHAT THIS PROTECTS
 *
 * Pavel, from a screenshot (2026-07-31): he clocked off his first Austin
 * shift, the Live feed said "Dallas unlocked", and the Application panel
 * still showed an X against "Commercial dispatch experience — Austin".
 * Two readouts of the identical fact — gateMet('shift1@austin') — visibly
 * disagreeing on screen.
 *
 * The cause was that they ran on two different clocks:
 *
 *   progGates()  <- render()        ... runs every tick, paused or not
 *   checkApp()   <- checkUnlocks()  <- step()  ... SKIPPED while paused
 *
 * The tick loop only calls step() when `S.running && S.speed > 0`. Clocking
 * off pauses the sim, so the single moment the experience requirement
 * becomes true is also the moment the code that notices it stops running.
 * It stayed unticked until the player started the clock again.
 *
 * Two things are asserted here:
 *   1. Clocking off ticks the requirement, with the sim paused, no step().
 *   2. A city unlock ANNOUNCEMENT is not lost when the guard is up. It used
 *      to fire or not fire in one instant, and a city unlocking while the
 *      shift report is open — the likeliest moment there is, since clocking
 *      off is what satisfies the gate — meant the player was never told at
 *      all. The job ad chained onto that card went with it.
 *
 * Run: node test/paused-progress.test.js  (or: npm test)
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
  console.log('progress ticks while paused');

  const src = fs.readFileSync(GAME, 'utf8');
  check('render() evaluates the application, not only step()/checkUnlocks()',
    /progGates\(\); progTrack\(\);[\s\S]{0,1400}checkApp\(\); checkFinale\(\);/.test(src));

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

  const w = dom.window, A = w.DH_ACT1, S = w.DH;
  const $ = (id) => w.document.getElementById(id);
  if (!A) process.exit(1);

  // ---- 1. clock off, stay paused, and the requirement must tick -----------
  A.newFleet('austin');
  A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false, invited: false };
  A.PROG().results = {};
  A.PROG().unlocked = { austin: true };
  S.ray.skipped = true;                  // keep Paolo out of this scenario
  $('garage').hidden = true; $('report').hidden = true; $('dodge-incar').hidden = true;

  // Exactly the state clocking off leaves behind: a finished shift, and a
  // STOPPED sim. Nothing here calls step().
  S.shiftNo = 1; S.onClock = false; S.running = false; S.speed = 0;
  S.workedSec = A.CFG.realShiftSec;      // a REAL first shift (improve01236 #10)

  check('setup: the gate is genuinely satisfied',
    A.gateMet('shift1@austin') === true);
  check('setup: the sim really is stopped', S.running === false && S.speed === 0);
  check('setup: the requirement has not been awarded yet',
    A.appMet('exp-austin') === false);

  await new Promise((r) => setTimeout(r, 950));   // clear checkApp()'s throttle
  A.render();                                     // the tick a paused game DOES get

  check('THE FIX: clocking off ticks the requirement with the clock stopped',
    A.appMet('exp-austin') === true);
  check('...and the city unlock is recorded in the same pass',
    A.PROG().unlocked.dallas === true);
  check('...so the two readouts of the same fact now agree',
    A.appMet('exp-austin') === A.gateMet('shift1@austin'));

  const rows = A.appRowsHtml();
  check('the Application panel shows it ticked, not crossed',
    rows.indexOf('&#10003;') >= 0);

  // ---- 2. a blocked unlock announcement is deferred, not lost -------------
  A.newFleet('austin');
  A.PROG().app = { met: {}, seen: {}, applied: 0, hired: false, offered: false, invited: false };
  A.PROG().results = {};
  A.PROG().unlocked = { austin: true };
  S.ray.skipped = false; S.ray.cur = null; S.ray.guided = false; S.ray.day1Done = true;
  S.shiftNo = 1; S.onClock = false; S.running = false; S.speed = 0;
  S.workedSec = A.CFG.realShiftSec;      // a REAL first shift (improve01236 #10)

  // The shift report is open — the single likeliest moment for a city to
  // unlock, because clocking off is what satisfies the gate.
  $('report').hidden = false;
  A.progGates();
  check('the unlock is recorded even with the report open',
    A.PROG().unlocked.dallas === true);
  check('...but the card is NOT stolen from the report', S.ray.cur !== 'cityunlock');

  // Player closes the report. The announcement must still be waiting.
  $('report').hidden = true;
  A.progGates();
  check('THE FIX: the announcement arrives once the report closes',
    S.ray.cur === 'cityunlock', String(S.ray.cur));

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
