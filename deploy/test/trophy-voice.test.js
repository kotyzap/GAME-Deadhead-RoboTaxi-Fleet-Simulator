/* Paolo's trophy lines, and the count that was invisible.  v0.102.0
 *
 * WHAT THIS PROTECTS
 *
 * Pavel, 2026-07-31: "Trophy section is underrated. Maybe Paolo should send
 * some message when Trophy is achieved." Plus: "change the color of the number
 * of trophies. It is not visible."
 *
 * The design constraints are the interesting part, and each one is a check
 * below:
 *
 *   1. NO MODAL. A card pauses the sim; twenty-one of them is the chattiness
 *      v0.100.0 spent a release removing. These land in the Messages thread
 *      via paoloSay() and interrupt nothing — S.ray.cur must stay untouched.
 *   2. ONCE PER CAREER, FOR FREE. awardAchv() early-returns when
 *      PROG.achv[id] is set, so PROG.achv IS the latch. No second flag.
 *   3. THE MUTE SWITCH COVERS IT. storyplan.md §4.1 — muting Paolo has to
 *      silence this too, in the thread AND on the tile.
 *   4. THE LINE STAYS ON THE TILE. This is the half that answers
 *      "underrated": earned tiles carry his voice forever. Unearned ones must
 *      not, or it is a spoiler.
 *   5. NO INVENTED MONEY. §2.2's rule — he never names a cash figure that
 *      isn't pulled live. The hints carry the numbers; he reacts to meaning.
 *
 * Run: node test/trophy-voice.test.js  (or: npm test)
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
  console.log("Paolo's trophy lines + the trophy count colour");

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

  check('DH_ACT1 exposes paoloSay + renderAchvList',
    !!A && typeof A.paoloSay === 'function' && typeof A.renderAchvList === 'function');
  if (!A) process.exit(1);

  const PROG = () => A.PROG();
  const withLine = A.ACHV.filter((a) => a.paolo);
  const reset = () => {
    A.newFleet('austin');
    PROG().achv = {}; PROG().thread = []; PROG().achvTold = true;
    PROG().rayMuted = false; PROG().raySeen = {}; PROG().raySkipped = false;
    S.ray.cur = null;
  };

  // ==== the lines exist, and only on some ====================================
  check('some trophies carry a Paolo line', withLine.length > 0);
  check('...but NOT all of them — he only speaks where he has something to say',
    withLine.length < A.ACHV.length,
    `${withLine.length} of ${A.ACHV.length}`);
  check('both failure trophies are among them (the moments a toast was not enough)',
    withLine.some((a) => a.id === 'under-review') &&
    withLine.some((a) => a.id === 'repossessed'));

  // ==== 5. no invented money =================================================
  // §2.2 rule 3 / deadhead_paolo_numbers_2026_07: any $ figure in his mouth has
  // to be a live token, and these lines carry no tokens at all — so they must
  // carry no currency either.
  const withMoney = withLine.filter((a) => /\$|\bdollars?\b/i.test(a.paolo));
  check('no trophy line names a cash figure', withMoney.length === 0,
    withMoney.map((a) => a.id).join(','));

  // ==== 1. a line goes to the thread, and opens no card ======================
  reset();
  check('setup: thread is empty', PROG().thread.length === 0);
  const sent = A.awardAchv('repossessed');
  check('awardAchv returned true (freshly awarded)', sent === true);
  check('exactly one message landed in the thread', PROG().thread.length === 1,
    String(PROG().thread.length));
  const msg = PROG().thread[0];
  check("it is tagged achv:<id> so it is distinguishable from beats/advice",
    msg.cur === 'achv:repossessed', String(msg.cur));
  check('it carries the line', msg.html.indexOf('took one off me') >= 0);
  check('NO CARD OPENED — the sim was never paused', S.ray.cur === null,
    String(S.ray.cur));
  check('the ray element stayed hidden', $('ray').hidden === true);

  // ==== 2. once per career, no second flag ===================================
  const again = A.awardAchv('repossessed');
  check('awarding the same trophy again returns false', again === false);
  check('...and sends no second message', PROG().thread.length === 1,
    String(PROG().thread.length));
  // The latch really is PROG.achv, not a parallel structure.
  PROG().achv = {};
  A.awardAchv('repossessed');
  check('clearing PROG.achv is what re-arms it — PROG.achv IS the latch',
    PROG().thread.length === 2);

  // ==== a trophy with no line sends nothing ==================================
  reset();
  A.awardAchv('first-car');
  check('a trophy without a line sends no message at all',
    PROG().thread.length === 0, String(PROG().thread.length));
  check('...but is still awarded', A.achvHeld('first-car') === true);

  // ==== 3. the mute switch covers it =========================================
  reset();
  PROG().rayMuted = true;
  A.awardAchv('comeback');
  check('muted: no thread message', PROG().thread.length === 0);
  check('...but the trophy is still awarded (muting Paolo is not opting out of the game)',
    A.achvHeld('comeback') === true);

  // ==== 4. the tile keeps the line, earned only ==============================
  reset();
  A.awardAchv('grand-tour');
  A.renderAchvList();
  let html = $('tr-list').innerHTML;
  check('the earned tile shows Paolo\'s line', html.indexOf('tr-paolo') >= 0);
  check('...attributed to him', /—\s*Paolo/.test(html));
  const unearned = withLine.find((a) => a.id !== 'grand-tour' && !a.secret);
  check('an UNEARNED tile does not leak its line (spoiler)',
    html.indexOf(unearned.paolo.slice(0, 24)) === -1, unearned.id);

  // A secret trophy must not leak even its name before it is earned.
  const secret = A.ACHV.find((a) => a.secret && a.paolo);
  check('an unearned SECRET tile leaks neither name nor line',
    html.indexOf(secret.name) === -1 &&
    html.indexOf(secret.paolo.slice(0, 24)) === -1, secret.id);

  // Muted hides it on the tile too, not just in the thread.
  PROG().rayMuted = true;
  A.renderAchvList();
  check('muted: the tile hides the line as well',
    $('tr-list').innerHTML.indexOf('tr-paolo') === -1);
  PROG().rayMuted = false;

  // ==== the count that was invisible =========================================
  reset();
  A.awardAchv('first-car'); A.awardAchv('grand-tour');
  A.renderAchvList();
  const cnt = $('tr-count');
  check('the held count is wrapped in <b> so .gar-cash can colour it',
    !!cnt.querySelector('b'), cnt.innerHTML);
  check('...and the <b> holds the HELD number, not the total',
    cnt.querySelector('b').textContent === '2', cnt.innerHTML);
  check('the total is still shown beside it',
    cnt.textContent.indexOf('/ ' + A.ACHV.length) >= 0, cnt.textContent);

  // The CSS must give it a real colour, from a token, in one place.
  const src = fs.readFileSync(GAME, 'utf8');
  check('#tr-count b has its own colour rule', /#tr-count b\{[^}]*color:var\(/.test(src));
  check('...using a token, never a literal hex',
    !/#tr-count b\{[^}]*#[0-9a-f]{3,6}/i.test(src));
  check('.tr-paolo is styled from tokens too',
    /\.tr-a \.tr-paolo\{[^}]*var\(/.test(src) &&
    !/\.tr-a \.tr-paolo\{[^}]*#[0-9a-f]{3,6}/i.test(src));

  // ==== paoloSay() does not corrupt the real card recorder ===================
  // rayRecord() overwrites the last thread entry when rayMsgLive matches, so a
  // card-less message must NOT leave itself "live" or the next real card would
  // silently replace it.
  reset();
  A.awardAchv('black');
  const before = PROG().thread.length;
  A.rayShow(3);
  check('setup: a real card opened after the trophy message', S.ray.cur === 3);
  check('the card APPENDED rather than overwriting the trophy message',
    PROG().thread.length === before + 1, `${before} -> ${PROG().thread.length}`);
  check("...and the trophy message is still intact underneath",
    PROG().thread[before - 1].cur === 'achv:black');

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
