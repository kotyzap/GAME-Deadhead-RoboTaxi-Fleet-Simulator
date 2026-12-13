/* The finale — the game's first success state.
 *
 * WHAT THIS PROTECTS
 *
 * Before v0.95.0 Deadhead could only end badly. `S.over` means bankruptcy
 * and nothing else; every city's cash goal was checked and written to
 * PROG.results[city].goalMet, and then read by absolutely nothing. A player
 * could clear all six cities and never be told once.
 *
 * Now clearing San Francisco's goal fires Paolo's closing message with the
 * signed contract. The rules that must not drift:
 *
 *   1. It does NOT end the game. Pavel's explicit call — reaching the goal
 *      opens the ending, it does not take the sim away. S.over must stay
 *      false and the clock must still be usable afterwards.
 *   2. It fires ONCE, ever (PROG.finale), and survives a reload.
 *   3. SF only, and only once actually hired — not on any other city's goal.
 *   4. The contract carries NO baked player facts. The photo ships with an
 *      EMPTY signature line and the name is live DOM on top of it. This is
 *      the exact mistake the job-ad poster made (it baked "you currently
 *      meet 0 of 9" into the art and had to be cropped), so it is asserted
 *      rather than trusted.
 *   5. A long display name still lands on the line rather than running off
 *      the page.
 *
 * Run: node test/finale.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const ROOT = path.join(__dirname, '..', '..');
const GAME = path.join(ROOT, 'deadhead.html');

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
  console.log('the finale (the first success state)');

  // ==== the asset actually exists, in BOTH places ===========================
  // A missing image is a silent 404 at runtime, not an error — the same
  // reason car-photos.test.js exists.
  ['finale-contract.jpg', path.join('deploy', 'public', 'finale-contract.jpg')]
    .forEach((rel) => {
      const p = path.join(ROOT, rel);
      check(`${rel} is present`, fs.existsSync(p) && fs.statSync(p).size > 10000);
    });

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

  const w = dom.window, A = w.DH_ACT1, S = w.DH;
  const $ = (id) => w.document.getElementById(id);
  check('DH_ACT1 exposes the finale surface',
    !!A && typeof A.checkFinale === 'function' && typeof A.contractHtml === 'function');
  if (!A) process.exit(1);

  const hire = () => {
    A.PROG().app = { met: {}, seen: {}, applied: 1, hired: true, offered: true, invited: true };
    A.REQS.forEach((r) => { A.PROG().app.met[r.id] = Date.now() });
  };
  const openSF = () => {
    hire();
    A.PROG().finale = null;
    A.newFleet('sf', { keepCompanyCash: true });
    S.ray.cur = null; S.ray.skipped = false;
    $('garage').hidden = true; $('report').hidden = true; $('dodge-incar').hidden = true;
  };

  // ==== 1. it does not fire early ===========================================
  openSF();
  S.cash = 100;
  check('not ready while short of the goal', A.finaleReady() === false);
  await new Promise((r) => setTimeout(r, 950));
  check('checkFinale() does nothing while short', A.checkFinale() === false);
  check('...and no card opened', S.ray.cur !== 'finale');

  // ==== 2. it fires on the goal =============================================
  const goal = A.CITIES.sf.goal.cash;
  S.cash = goal;
  check('ready exactly AT the goal, not only past it', A.finaleReady() === true);
  // v0.97.0: render() evaluates the application/finale too, so the live tick
  // loop can legitimately have done this work during an await. Assert the
  // OUTCOME rather than a manual call's return value, which now finds the
  // job already done and correctly reports 'nothing to do'.
  await new Promise((r) => setTimeout(r, 950));
  if (!A.PROG().finale) A.checkFinale();
  check('the finale fires', !!A.PROG().finale);
  check('Paolo\'s closing card is open', S.ray.cur === 'finale', String(S.ray.cur));
  check('PROG.finale latched', !!A.PROG().finale && typeof A.PROG().finale.t === 'number');

  // ==== 3. THE RULE: it does not end the game ===============================
  check('S.over is NOT set — the game continues', S.over === false);
  check('the run is not marked bankrupt or finished in any way',
    S.over === false && S.cash >= goal);

  // ==== 4. the contract: live name, nothing baked ===========================
  const txt = $('ray-text').innerHTML;
  check('the card shows the contract photo', /finale-contract\.jpg/.test(txt));
  check('the signature is live DOM, not part of the image', /class="sig"/.test(txt));
  const nm = A.playerName ? A.playerName() : null;
  if (nm) check('the signature carries the player\'s own name', txt.indexOf(nm) >= 0, nm);
  check('the photo is referenced with no baked query/variant of a name',
    !/finale-contract[^"']*\?/.test(txt));
  check('the card includes the career readback', /fin-sum/.test(txt) && /The record/.test(txt));
  check('Paolo stays ambivalent — he does not simply congratulate',
    /step down/i.test(txt));
  check('...and he is present, not a form letter',
    !/generated automatically/i.test(txt));

  // ==== 5. long names still fit =============================================
  const short = A.sigSize('Ada');
  const long = A.sigSize('Bartholomew Fitzwilliam-Chesterton');
  check('a long name is sized smaller than a short one', long < short, `${long} vs ${short}`);
  check('...and is never smaller than the readable floor', long >= 2.0);
  check('...nor larger than the line can hold', short <= 3.6);

  // ==== 5b. tap-to-enlarge (a photo in a thread opens) ======================
  A.PROG().finale = null;
  openSF();
  S.cash = goal;
  await new Promise((r) => setTimeout(r, 950));
  A.checkFinale();
  const lb = $('photolb');
  check('a lightbox element exists, outside .app', !!lb && !lb.closest('.app'));
  check('it starts closed', lb.hidden === true);
  $('ray-text').querySelector('.contract').dispatchEvent(
    new w.MouseEvent('click', { bubbles: true }));
  check('clicking the contract opens it full size', lb.hidden === false);
  check('...with the same live signature, not a flattened image',
    /class="sig"/.test(lb.innerHTML));
  lb.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  check('clicking again closes it', lb.hidden === true);
  A.rayDismiss();

  // ==== 6. one-shot, and it survives a reload ===============================
  A.rayDismiss();
  check('dismissing is safe — Paolo is not silenced', S.ray.skipped === false);
  await new Promise((r) => setTimeout(r, 950));
  check('it never fires a second time', A.checkFinale() === false);
  check('finaleReady() is false once latched', A.finaleReady() === false);

  const rec = { v: 5, unlocked: {}, results: {}, eggs: {}, achv: {}, achvSeen: {},
    app: A.PROG().app, finale: A.PROG().finale };
  A.PROG().finale = null;
  A.progApply(rec);
  check('PROG.finale round-trips through save/load', !!A.PROG().finale);

  // ==== 7. SF only, and hired only ==========================================
  A.PROG().finale = null;
  A.newFleet('austin', { keepCompanyCash: true });
  S.ray.cur = null;
  S.cash = 1e7;
  check('clearing a fortune in Austin does not fire the ending',
    A.finaleReady() === false);

  A.PROG().finale = null;
  A.PROG().app.hired = false;
  A.newFleet('sf', { keepCompanyCash: true });
  S.ray.cur = null;
  S.cash = goal * 2;
  check('being in SF without being hired does not fire it either',
    A.finaleReady() === false);

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
