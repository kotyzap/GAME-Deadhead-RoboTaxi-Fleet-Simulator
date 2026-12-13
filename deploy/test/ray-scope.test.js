/* Beat scope: which of Paolo's lessons may be taught twice.  storyplan.md §4
 *
 * WHAT THIS PROTECTS
 *
 * Pavel, playing his own game (2026-07-31): "I really do not need to see
 * message about Book, Incidents in advanced cities."
 *
 * That was a bug report, not a preference. S.ray.seen is rebuilt to [] by
 * newFleet() on EVERY city switch — deliberately, see the note on PROG.thread
 * and deadhead_garage_welcome_2026_07, which is the same reset causing a
 * different bug — and S.ray.guided is false once day one is done. So arriving
 * in Dallas left an empty seen-list and rayCheck() re-fired every beat whose
 * predicate still held: the first completed ride re-taught the take rate
 * (beat 6), the first wedged car re-taught incidents (beat 11). Beat 15's own
 * source comment claimed "nothing in this file re-fires a seen beat" — true
 * within a city, false across one.
 *
 * ALL FIFTEEN RAY BEATS ARE RUN-SCOPED: every one teaches a mechanic that does
 * not vary by city. The per-city things live elsewhere in PROG already
 * (garageWelcomed, compPromoUsed, promoUsed) and this must not disturb them.
 *
 * Four things this file has to prove:
 *   1. A dismissed beat stays dismissed across newFleet()'s wipe of S.ray.seen.
 *   2. Skipping the tutorial in one city does not restart it in the next.
 *   3. The Paolo mute switch silences the fifteen teaching beats and his
 *      unprompted advice, and NOT the story-critical cards.
 *   4. The guided Austin day still works — the whole point of the fix is that
 *      it changes nothing about a first run.
 *
 * Run: node test/ray-scope.test.js  (or: npm test)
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
  console.log('RAY beat scope — run-scoped lessons, and the Paolo switch');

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

  check('DH_ACT1 exposes the beat-scope surface',
    !!A && typeof A.raySeen === 'function' && typeof A.markRaySeen === 'function' &&
    typeof A.raySkippedEver === 'function' && typeof A.rayMuted === 'function' &&
    typeof A.syncRayBtn === 'function');
  if (!A) process.exit(1);

  const PROG = () => A.PROG();

  // ==== 1. the actual bug =====================================================
  // Beat 6 is the take-rate lesson ("ten eighty on the meter, eight ten in your
  // pocket") — one of the two Pavel named. Teach it in Austin, then arrive in
  // Dallas exactly as newFleet() leaves things.
  A.newFleet('austin');
  S.ray.cur = 6;
  A.rayDismiss();
  check('setup: beat 6 is seen in Austin', A.raySeen(6) === true);
  check('...and was banked on PROG, not only on S', PROG().raySeen[6] === true);

  A.newFleet('dallas', { keepCompanyCash: true });
  S.cash = 1e6; PROG().companyCash = 1e6;
  check('setup: the city switch really did wipe S.ray.seen (the cause of the bug)',
    S.ray.seen.length === 0);
  check('THE BUG: beat 6 is still seen in Dallas — the take rate is not re-taught',
    A.raySeen(6) === true);
  // rayShow() is the one door every scripted beat comes through, so a seen beat
  // being refused there is the whole guarantee.
  S.ray.cur = null;
  A.rayShow(6);
  check('rayShow(6) refuses to put it back on screen', S.ray.cur !== 6, String(S.ray.cur));

  // Beat 11 — the other one Pavel named. Same proof, via rayCheck()'s own
  // predicate rather than a direct call, because that is how it actually fired.
  A.newFleet('austin');
  S.ray.cur = 11;
  A.rayDismiss();
  A.newFleet('miami', { keepCompanyCash: true });
  S.cash = 1e6; PROG().companyCash = 1e6;
  check('beat 11 (incidents) is still seen in Miami', A.raySeen(11) === true);

  // ==== every beat is covered, not just the two that were reported ===========
  // Guards against the hardcoded-list rot that has bitten this codebase before
  // (the achievements funnel bug): reads RAY's own length rather than 15.
  A.newFleet('austin');
  A.RAY.forEach((b) => { S.ray.cur = b.n; A.rayDismiss(); });
  const allSeenInAustin = A.RAY.every((b) => A.raySeen(b.n));
  check('all ' + A.RAY.length + ' beats can be marked seen', allSeenInAustin);
  A.newFleet('orlando', { keepCompanyCash: true });
  S.cash = 1e6; PROG().companyCash = 1e6;
  check('...and ALL of them survive a city switch',
    A.RAY.every((b) => A.raySeen(b.n)),
    'unseen after switch: ' + A.RAY.filter((b) => !A.raySeen(b.n)).map((b) => b.n).join(','));

  // ==== the per-city latches must be untouched ================================
  // This fix moves beats to PROG; it must not accidentally make the things that
  // are SUPPOSED to repeat per city stop repeating.
  S.cash = 1e6; PROG().companyCash = 1e6;
  A.openGarage();
  check('setup: Orlando got its per-city garage welcome', A.garageWelcomed('orlando') === true);
  check('garageWelcomed is still a per-CITY latch — Tampa has NOT been welcomed by it',
    A.garageWelcomed('tampa') === false);

  // ==== 2. skipping survives a city switch ====================================
  A.newFleet('austin');
  PROG().raySeen = {}; PROG().raySkipped = false;
  S.ray.cur = 3;
  A.raySkip();
  check('setup: raySkip() set the within-city flag', S.ray.skipped === true);
  check('...and banked it on PROG', PROG().raySkipped === true);
  A.newFleet('tampa', { keepCompanyCash: true });
  S.cash = 1e6; PROG().companyCash = 1e6;
  check('the city switch wiped S.ray.skipped', S.ray.skipped === false);
  check('THE BUG: raySkippedEver() still true — the tutorial does not restart in Tampa',
    A.raySkippedEver() === true);
  S.ray.cur = null;
  A.rayShow(4);
  check('...and rayShow() honours it', S.ray.cur !== 4);

  // ==== 3. the mute switch ====================================================
  A.newFleet('austin');
  PROG().raySeen = {}; PROG().raySkipped = false; S.ray.skipped = false;
  PROG().rayMuted = true;
  S.ray.cur = null;
  A.rayShow(7);
  check('muted: a teaching beat does not open', S.ray.cur !== 7, String(S.ray.cur));
  check('rayMuted() agrees', A.rayMuted() === true);
  // The story cards do not route through RAY[] and must be unaffected — muting
  // the tutor is not opting out of the plot.
  check('rayShowInterview is NOT gated on the mute (progression would be unreachable)',
    /function rayShowInterview\(\)\{(?![\s\S]{0,200}rayMuted\(\))/.test(
      fs.readFileSync(GAME, 'utf8').replace(/\n/g, '')));
  PROG().rayMuted = false;
  S.ray.cur = null;
  A.rayShow(7);
  check('unmuted: the same beat opens normally', S.ray.cur === 7);

  // ==== the switch is a real control, not a decorative aria-pressed flipper ===
  // deadhead_control_audit_2026_07: settings that are not written to the save,
  // and aria-pressed attributes that fight render(), were both real bugs here.
  A.rayDismiss();
  PROG().unlocked.dallas = true;
  A.syncRayBtn();
  check('the row is visible once a second city is unlocked', $('set-row-ray').hidden === false);
  const before = !!PROG().rayMuted;
  $('raytoggle').click();
  check('clicking the switch flips PROG.rayMuted (the single source of truth)',
    !!PROG().rayMuted === !before);
  check('...and the button label follows the state',
    $('raytoggle-tag').textContent === (PROG().rayMuted ? 'Off' : 'On'));
  check('...and aria-pressed follows it too',
    $('raytoggle').getAttribute('aria-pressed') === (PROG().rayMuted ? 'false' : 'true'));
  $('raytoggle').click();
  check('clicking again returns to the original state', !!PROG().rayMuted === before);

  // The row must NOT be offered during the scripted Austin day — a brand-new
  // player cannot make an informed choice about a narrator they have not met.
  PROG().unlocked = { austin: true };
  A.syncRayBtn();
  check('the row is hidden while Austin is the only city', $('set-row-ray').hidden === true);

  // ==== the save round trip ===================================================
  // Both fields must appear in progSave()'s payload AND be read back by
  // progApply(). The two v0.94.0 fields that shipped written-but-never-read
  // (compPromoUsed, garageWelcomed) are why this is checked explicitly.
  PROG().raySeen = { 6: true, 11: true };
  PROG().raySkipped = true;
  PROG().rayMuted = true;
  const src = fs.readFileSync(GAME, 'utf8');
  check('progSave() lists raySeen', /raySeen:PROG\.raySeen/.test(src));
  check('progSave() lists raySkipped', /raySkipped:PROG\.raySkipped/.test(src));
  check('progSave() lists rayMuted', /rayMuted:PROG\.rayMuted/.test(src));
  A.progApply({ v: A.PROG_V, raySeen: { 9: true }, raySkipped: false, rayMuted: false });
  check('progApply() reads raySeen back', PROG().raySeen[9] === true);
  check('progApply() reads raySkipped back', PROG().raySkipped === false);
  check('progApply() reads rayMuted back', PROG().rayMuted === false);
  // An old record has none of these fields; absence must read as "nothing taught
  // yet" rather than clobbering with undefined.
  PROG().raySeen = { 6: true };
  A.progApply({ v: 5 });
  check('a pre-feature record leaves raySeen intact rather than undefining it',
    !!PROG().raySeen && PROG().raySeen[6] === true);

  // ==== 4. a first run is unchanged ===========================================
  PROG().raySeen = {}; PROG().raySkipped = false; PROG().rayMuted = false;
  A.newFleet('austin');
  check('a genuinely fresh Austin run is still guided', S.ray.guided === true);
  S.ray.seen = []; S.ray.cur = null;
  A.openGarage();
  check('...and beat 1 still fires', S.ray.cur === 1);
  A.rayDismiss();
  check('dismissing it advances the guided day', S.ray.dayIdx >= 1);
  check('...and S.ray.seen is still populated within the city too (nothing reads it stale)',
    S.ray.seen.indexOf(1) >= 0);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
