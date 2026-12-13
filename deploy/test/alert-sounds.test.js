/* Alert sounds (v0.124.11).
 *
 * WHAT THIS PROTECTS
 *   1. A blocked car's alarm repeats every CFG.blockBeepSec REAL seconds,
 *      at most CFG.blockBeepMax times, then stays quiet.
 *   2. No repeats once the player has taken control of that car.
 *   3. A new Paolo card pings (sndMsg) exactly once.
 *   4. The sound toggle silences both.
 * Run: node test/alert-sounds.test.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const GAME = path.join(__dirname, '..', '..', 'deadhead.html');
let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`); failures++;
}
const html = fs.readFileSync(GAME, 'utf8');
(async () => {
  console.log('alert-sounds');
  const freqs = [];           /* every oscillator the game starts, by frequency */
  const dom = new JSDOM(html
    .replace(/<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com[^>]*><\/script>/i, '')
    .replace(/<script[^>]+src=["']cloud\.js["'][^>]*><\/script>/i, '')
    .replace(/<link[^>]+href=["']https:\/\/[^"']*["'][^>]*>/gi, ''), {
    url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w) {
      w.matchMedia = w.matchMedia || function (q) { return { matches: false, media: q,
        addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } };
      w.fetch = () => Promise.reject(new Error('offline in test'));
      const param = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
      w.AudioContext = function () {
        return { currentTime: 0, state: 'running', destination: {}, resume() {},
          createOscillator() {
            return { type: '', frequency: { setValueAtTime(f) { freqs.push(f) } },
              connect() {}, start() {}, stop() {} };
          },
          createGain() { return { gain: param, connect() {} } } };
      };
    },
  });
  await new Promise((r) => setTimeout(r, 60));
  const w = dom.window, A = w.DH_ACT1, S = w.DH, $ = (id) => w.document.getElementById(id);
  const count = (f) => freqs.filter((x) => x === f).length;
  const tick = A.CFG.tickMs / 1000;
  /* n real seconds of ticks, 1 sim-second each. Synchronous, so the second
     pulse of each alarm (a setTimeout) has not fired: 220 Hz count == alarms. */
  function runReal(sec) { for (let i = 0; i < Math.round(sec / tick); i++) A.step(1) }

  A.newFleet('austin');
  S.ray.skipped = true; S.ray.dodgeSeen = true; S.soundOn = true;
  S.cash = 100000; A.PROG().companyCash = 100000;
  $('garage').hidden = true; $('report').hidden = true;
  A.acquire('cab', 'buy');
  const c = S.cars[0];
  S.onClock = true;            /* cars only step on the clock */

  c.state = 'blocked'; c.blocked = 0; c.needs = 500; c.ride = null;
  freqs.length = 0;
  runReal(A.CFG.blockBeepSec * A.CFG.blockBeepMax + 10);
  check('alarm repeats exactly blockBeepMax times', count(220) === A.CFG.blockBeepMax,
    'got ' + count(220));

  c.blocked = 0; S.soundOn = false; freqs.length = 0;
  runReal(A.CFG.blockBeepSec + 1);
  check('sound toggle off: no alarm', freqs.length === 0, 'got ' + freqs.length);
  S.soundOn = true;

  c.blocked = 0; A.render();
  $('inc-alert').click();
  check('dodge opened for the car', A.dodgeState() && A.dodgeState().car === c);
  freqs.length = 0;
  runReal(A.CFG.blockBeepSec + 1);
  check('no repeats while the player has control', count(220) === 0, 'got ' + count(220));

  /* Paolo card ping */
  A.newFleet('austin');
  S.soundOn = true;
  const P = A.PROG(); P.raySeen = {}; P.raySkipped = false; P.rayMuted = false;
  S.ray.skipped = false; S.ray.seen = [];
  await new Promise((r) => setTimeout(r, 450));   /* clear the 400 ms ping guard */
  freqs.length = 0;
  const before = (P.thread || []).length;
  A.rayShow(2);
  check('rayShow() recorded a new message', (P.thread || []).length === before + 1);
  check('...and pinged once', count(720) === 1, 'got ' + count(720));
  S.soundOn = false; freqs.length = 0;
  await new Promise((r) => setTimeout(r, 450));
  A.rayDismiss(); A.rayShow(3);
  check('sound toggle off: no ping', count(720) === 0, 'got ' + count(720));

  if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1) }
  console.log('\nall passed'); process.exit(0);
})();
