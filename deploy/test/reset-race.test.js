/* The reset-then-reload race — "Reset everything" wiped storage correctly,
 * then its own reload silently undid it.
 *
 * WHAT THIS PROTECTS
 *
 * Pavel caught this LIVE on the deployed game (2026-07-31): he clicked
 * "Reset everything", the modal showed the Auto slot as genuinely empty,
 * but after the reload Dallas was STILL unlocked and the intro showed a
 * "Resume" prompt instead of a fresh boot.
 *
 * Root cause: doAccountReset() (cloud.js) calls wipeLocal() then
 * location.reload() — but a reload fires pagehide, beforeunload, and
 * visibilitychange('hidden') as part of its OWN teardown, and every one of
 * those was still wired to write the page's LIVE in-memory PROG/S state
 * (still showing every city unlocked — wipeLocal() only clears STORAGE,
 * never the running variables) straight back into the store that had just
 * been emptied a few milliseconds earlier. The wipe was never the bug; the
 * reload's own unload handlers resurrecting it was.
 *
 * RESETTING is the fix: a single flag, set at the very start of
 * wipeLocal() (before either storage clear even runs), checked by both
 * autosave() (which pagehide/visibilitychange/the 30s interval/
 * autosaveSoon() all funnel through) and the beforeunload handler's direct
 * localStorage write (which does NOT go through autosave() and needed its
 * own guard).
 *
 * jsdom has no real indexedDB (Store.get/put always reject here — same
 * note as promo-transfer.test.js), which is actually useful for testing
 * autosave()'s guard: a normal (non-resetting) autosave() call reaches
 * Store.put(), which rejects, which logs a console.warn — a clean, directly
 * observable signal that the guarded early-return did NOT fire. Once
 * RESETTING is true, autosave() must return before ever reaching that
 * Store.put() call, so the warning must NOT appear.
 *
 * Run: node test/reset-race.test.js  (or: npm test)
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
  console.log('the reset-then-reload race (RESETTING guard)');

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
  const SAVE = w.DH_SAVE;

  check('DH_SAVE exposes the reset-race surface',
    !!SAVE && typeof SAVE.wipeLocal === 'function' &&
    typeof SAVE.resetting === 'function' && typeof SAVE.autosave === 'function');
  if (!SAVE) process.exit(1);

  A.newFleet('austin');
  check('RESETTING starts false on a fresh boot', SAVE.resetting() === false);

  // ==== negative control: autosave() genuinely reaches Store.put() when ===
  // NOT resetting (jsdom's Store always rejects, logging a warning we can
  // observe) — confirms the harness itself can tell the two cases apart.
  let warned = 0;
  const realWarn = w.console.warn;
  w.console.warn = function (...args) {
    if (String(args[0] || '').indexOf('autosave failed') >= 0) warned++;
    return realWarn.apply(w.console, args);
  };
  await SAVE.autosave('probe');
  await new Promise((r) => setTimeout(r, 20));
  check('autosave() reaches Store.put() (and warns) when NOT resetting — the negative control',
    warned > 0, 'warned=' + warned);

  // ==== the actual fix: wipeLocal() flips RESETTING immediately ===========
  // RESETTING is set BEFORE LocalStore.wipe() even runs (see wipeLocal()'s
  // own comment) specifically so it's already true regardless of whether
  // the underlying IndexedDB call itself succeeds — and in this harness it
  // never does (jsdom has no real indexedDB; see the earlier note), so the
  // rejection here is expected and irrelevant to what this test checks.
  try { await SAVE.wipeLocal() } catch (e) { /* expected in jsdom, see above */ }
  check('wipeLocal() sets RESETTING true even though the underlying wipe rejects in this harness',
    SAVE.resetting() === true);

  // ==== autosave() (pagehide's own call path) must now no-op silently =====
  warned = 0;
  await SAVE.autosave('pagehide');
  await new Promise((r) => setTimeout(r, 20));
  check('autosave(\'pagehide\') is a silent no-op once RESETTING is true — no Store.put() attempted',
    warned === 0, 'warned=' + warned);

  // ==== beforeunload's direct localStorage write must also be silenced ====
  // (this path does not go through autosave() at all, and needed its own
  // separate guard — the whole reason this bug had two independent causes,
  // not one).
  const EMERGENCY_KEY = 'dh_emergency_snapshot';
  check('wipeLocal() already removed the emergency snapshot key',
    w.localStorage.getItem(EMERGENCY_KEY) === null);
  w.dispatchEvent(new w.Event('beforeunload'));
  check('beforeunload does NOT resurrect the emergency snapshot once RESETTING is true',
    w.localStorage.getItem(EMERGENCY_KEY) === null);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
