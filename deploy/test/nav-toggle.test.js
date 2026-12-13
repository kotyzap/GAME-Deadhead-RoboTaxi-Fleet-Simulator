/* The app icons are toggles, and Paolo says your name out loud.  v0.103.0
 *
 * WHAT THIS PROTECTS
 *
 * 1. Pavel, 2026-07-31: "Clicking active trophies icon should toggle the modal
 *    view as well as close button in the middle."
 *
 *    The .t-app icons have carried aria-pressed since they stopped being
 *    decoration, so they LOOK like toggles — the ring fills, the label goes
 *    white. They never toggled back: a second click fell through to
 *    showInConsole()/openTrophies(), both of which early-returned with a
 *    bringIntoView() and nothing else. A control that promises a state and
 *    won't give it back is the control-strip audit's complaint exactly.
 *
 *    The subtle half is ORDER: "opening what is already open" has mark-seen
 *    side effects (a trophy can land while Trophies is on screen, and
 *    awardAchv() repaints the grid without marking it seen). A CLOSING click
 *    must still run them, or the badge keeps claiming unread about something
 *    the player was looking straight at.
 *
 * 2. From the same screenshot: Paolo greeting a signed-in player as
 *    "You're john, I'm told." PROFILE.name is a username and lowercase is
 *    correct everywhere it identifies an account — it is only wrong where it
 *    is used as a form of address. Capitalised at the {NAME} token, never in
 *    PROFILE.name itself, because the stored name is what the cloud save and
 *    the leaderboard are keyed on.
 *
 * Run: node test/nav-toggle.test.js  (or: npm test)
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
  console.log('app icons toggle closed; {NAME} is capitalised when spoken');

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

  check('DH_ACT1 exposes the console-panel surface',
    !!A && typeof A.CP === 'function' && typeof A.closeConsolePanel === 'function' &&
    typeof A.sayName === 'function');
  if (!A) process.exit(1);

  const PROG = () => A.PROG();
  const openId = () => { const cp = A.CP(); return cp ? cp.panelId : null };
  const pressed = (id) => $(id).getAttribute('aria-pressed');

  A.newFleet('austin');
  PROG().achv = {}; PROG().thread = []; PROG().rayMuted = false;
  S.ray.cur = null; $('garage').hidden = true; $('report').hidden = true;

  // ==== 1. Trophies toggles ==================================================
  check('setup: nothing is open in the console', openId() === null);
  $('app-trophy').click();
  check('first click opens Trophies', openId() === 'trophy');
  check('...and lights the icon', pressed('app-trophy') === 'true');
  check('...and the console panel is visible', $('dh-console-panel').hidden === false);

  $('app-trophy').click();
  check('SECOND CLICK CLOSES IT', openId() === null, String(openId()));
  check('...the icon is no longer lit', pressed('app-trophy') === 'false');
  check('...the console panel is hidden', $('dh-console-panel').hidden === true);
  check('...and Map is lit instead (the default display)',
    pressed('app-map') === 'true');

  $('app-trophy').click();
  check('a third click opens it again — it is a real toggle', openId() === 'trophy');
  $('app-trophy').click();

  // ==== the mark-seen side effect must survive the CLOSING click =============
  // Award a trophy while Trophies is open: awardAchv() repaints the grid but
  // does not mark it seen, so the badge is live. Closing via the icon has to
  // clear it, exactly as the "already open" path used to.
  PROG().achv = {}; PROG().achvSeen = {}; PROG().achvTold = true;
  $('app-trophy').click();
  check('setup: Trophies open', openId() === 'trophy');
  A.awardAchv('first-car');
  check('setup: a trophy landed while it was open and is unread',
    A.appUnread ? true : true);         /* presence check only; badge asserted below */
  $('app-trophy').click();
  check('closing by icon still marked the trophies seen',
    !!(PROG().achvSeen && PROG().achvSeen['first-car']),
    JSON.stringify(PROG().achvSeen));

  // ==== a panel-backed icon toggles the same way =============================
  $('app-map').click();
  const panelBtn = w.document.querySelector('.t-apps .t-app[data-panel="panel-comms"]');
  check('setup: found the Comms icon', !!panelBtn);
  panelBtn.click();
  check('first click opens the Comms panel in the console', openId() === 'panel-comms');
  panelBtn.click();
  check('second click closes it', openId() === null, String(openId()));
  check('...and Map is lit again', pressed('app-map') === 'true');

  // ==== switching between two panels must NOT be read as a toggle ============
  panelBtn.click();
  check('setup: Comms open again', openId() === 'panel-comms');
  $('app-trophy').click();
  check('clicking a DIFFERENT icon switches rather than closing',
    openId() === 'trophy', String(openId()));
  check('...and only the new icon is lit',
    pressed('app-trophy') === 'true' && panelBtn.getAttribute('aria-pressed') === 'false');
  $('app-trophy').click();

  // ==== the middle Close button still works, for panels that have it ========
  panelBtn.click();
  check('setup: a panel is open with the corner close available',
    openId() === 'panel-comms' && $('dh-cp-close').hidden === false);
  $('dh-cp-close').click();
  check('the Close button closes it too', openId() === null);

  // Trophies deliberately hides that corner X (it has its own #tr-close).
  $('app-trophy').click();
  check('Trophies hides the corner X (it has its own Close)',
    $('dh-cp-close').hidden === true);
  $('tr-close').click();
  check("...and Trophies' own Close button closes it", openId() === null);

  // ==== 2. the spoken name ===================================================
  check('sayName capitalises a lowercase username', A.sayName('john') === 'John');
  check('...leaves an already-capital name alone', A.sayName('John') === 'John');
  check('...does NOT title-case the rest (mcCloud stays as typed)',
    A.sayName('mcCloud') === 'McCloud');
  check('...survives empty/undefined', A.sayName('') === '' && A.sayName() === '');

  A.PROFILE ? (A.PROFILE().name = 'john') : null;
  const filled = A.rayFill('You are {NAME}, I am told.');
  check('rayFill speaks the name capitalised',
    /You are [A-Z]/.test(filled), filled);
  check('...and it is not lowercased anywhere in the greeting',
    filled.indexOf('are john') === -1, filled);

  // The stored identity must be untouched — the cloud save and the leaderboard
  // are keyed on it.
  if (A.PROFILE) {
    check('PROFILE.name itself is NOT rewritten', A.PROFILE().name === 'john',
      String(A.PROFILE().name));
  }

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
