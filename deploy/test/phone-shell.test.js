/* Phone shell.  v0.125.0
 *
 * WHAT THIS PROTECTS
 *
 * Player feedback, Dec 2026: on a phone "some blocks are hidden" — panels,
 * the accident window and offers kept ending up below the fold of a long
 * scrolling stack. The shell (body.pshell, <=760px) removes the fold: the
 * map is the screen, a status bar on top, offer bar and six tabs at the
 * bottom, and each panel is ONE bottom sheet at a time.
 *
 * 1. Desktop is untouched: no .pshell, flashSection() still pulses.
 * 2. Phone: tabs open/close a sheet, only one at a time, and the panel is
 *    shown WHERE IT LIVES (never reparented — every id and listener stays).
 * 3. The status bar drives the real controls (speed, pause) rather than
 *    keeping state of its own.
 * 4. The tutorial can still ring its targets: a target inside a panel opens
 *    that sheet; a topbar control maps to its status-bar stand-in.
 * 5. showInConsole()/flashSection() route to a sheet instead of the console
 *    overlay, and a new message only badges the Paolo tab.
 *
 * Run: node test/phone-shell.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const GAME = path.join(__dirname, '..', '..', 'deadhead.html');
const HTML = fs.readFileSync(GAME, 'utf8');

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
async function boot(phone) {
  const dom = new JSDOM(loadableScript(HTML), {
    url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(window) {
      window.matchMedia = function (q) {
        return { matches: phone && /max-width:\s*760px/.test(q), media: q, addEventListener() {},
          removeEventListener() {}, addListener() {}, removeListener() {} };
      };
      window.fetch = () => Promise.reject(new Error('offline in test'));
    },
  });
  await new Promise((r) => setTimeout(r, 60));
  return dom.window;
}

(async () => {
  console.log('phone shell: map + status bar + tabs + one sheet at a time');

  /* ---- 1. desktop untouched ---- */
  let w = await boot(false);
  let A = w.DH_ACT1;
  let $ = (id) => w.document.getElementById(id);
  check('desktop: body has no .pshell', !w.document.body.classList.contains('pshell'));
  A.flashSection('panel-books');
  check('desktop: flashSection still pulses the panel', $('panel-books').classList.contains('nav-highlight'));
  check('desktop: no sheet state', !w.document.querySelector('.ps-on'));
  w.close();

  /* ---- 2. phone ---- */
  w = await boot(true);
  A = w.DH_ACT1;
  $ = (id) => w.document.getElementById(id);
  const S = w.DH;
  const tab = (k) => w.document.querySelector('#ps-tabs button[data-ps="' + k + '"]');
  const sheets = () => Array.from(w.document.querySelectorAll('.ps-on')).map((e) => e.id || e.className);
  check('phone: body has .pshell', w.document.body.classList.contains('pshell'));
  check('phone: six tabs', w.document.querySelectorAll('#ps-tabs button').length === 6);

  const fleetHome = $('panel-fleet').parentNode;
  tab('panel-fleet').click();
  check('Fleet tab opens the Fleet sheet', $('panel-fleet').classList.contains('ps-on'));
  check('the panel was not moved', $('panel-fleet').parentNode === fleetHome);
  check('Fleet tab is pressed', tab('panel-fleet').getAttribute('aria-pressed') === 'true');
  check('body.ps-sheet is set', w.document.body.classList.contains('ps-sheet'));
  tab('panel-books').click();
  check('only one sheet at a time', sheets().length === 1 && $('panel-books').classList.contains('ps-on'), sheets().join(','));
  tab('panel-books').click();
  check('tapping the active tab closes it', sheets().length === 0 && tab('map').getAttribute('aria-pressed') === 'true');
  check('body.ps-sheet is cleared', !w.document.body.classList.contains('ps-sheet'));

  tab('more').click();
  check('More opens the More sheet', $('ps-more').classList.contains('ps-on'));
  w.document.querySelector('#ps-more button[data-ps="panel-platforms"]').click();
  check('More > Platforms opens Platforms', sheets().length === 1 && $('panel-platforms').classList.contains('ps-on'));
  check('a sheet reached through More lights More', tab('more').getAttribute('aria-pressed') === 'true');
  tab('map').click();
  check('Map tab closes any sheet', sheets().length === 0);

  /* ---- 3. status bar drives the real controls ---- */
  A.setSpeed(8); A.render();
  $('ps-speed').click();
  check('speed button: 8x -> 4x', S.speed === 4, 'speed=' + S.speed);
  $('ps-speed').click();
  check('speed button: 4x -> 8x', S.speed === 8, 'speed=' + S.speed);
  $('ps-pause').click();
  check('pause button pauses', S.speed === 0);
  A.render();
  check('pause shows pressed, speed label keeps the last speed',
    $('ps-pause').getAttribute('aria-pressed') === 'true' && $('ps-speed').textContent === '8×', $('ps-speed').textContent);
  $('ps-pause').click();
  check('pause again resumes at the previous speed', S.speed === 8, 'speed=' + S.speed);
  A.render();
  check('cash mirrors the topbar', $('ps-cash').textContent === $('tb-cash').textContent && $('ps-cash').textContent !== '');
  check('clock button mirrors the real one', $('ps-clock').textContent === $('clock').textContent);

  /* ---- 4. tutorial targets ---- */
  A.raySpot('panel-platforms');
  check('spot on a panel opens its sheet', $('panel-platforms').classList.contains('ps-on'));
  A.raySpotClear();
  /* jsdom has no layout (offsetParent is always null), so the ring itself
     cannot be asserted here — the mapping raySpotEl() uses can. */
  check('a spot on #clock maps to the status-bar stand-in', A.psReveal($('clock')) === $('ps-clock'));
  check('a spot on the cash box maps to the status-bar cash', A.psReveal($('tb-cash-box')) === $('ps-city'));
  A.psOpen(null);

  /* ---- 5. routing ---- */
  A.showInConsole('panel-rapid', 'Energy', '#i-bolt');
  check('showInConsole opens a sheet, not the console overlay',
    $('panel-rapid').classList.contains('ps-on') && $('dh-console-panel').hidden);
  A.flashSection('panel-incidents');
  check('flashSection opens that sheet', sheets().length === 1 && $('panel-incidents').classList.contains('ps-on'));
  A.psOpen(null);
  A.psBadge('panel-comms');
  check('a new message badges the Paolo tab', tab('panel-comms').classList.contains('ps-new'));
  tab('panel-comms').click();
  check('opening Paolo clears the badge', !tab('panel-comms').classList.contains('ps-new'));
  w.close();

  /* ---- static ---- */
  check('message arrival badges instead of opening', /if\(psOn\(\)\) psBadge\('panel-comms'\); else flashSection\('panel-comms'\)/.test(HTML));
  check('shell CSS keeps layout containers as display:contents', /body\.pshell \.ops,[\s\S]{0,200}display:contents/.test(HTML));
  check('render() ends by painting the status bar', /psRender\(\);[^\n]*\n\}/.test(HTML));

  if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1) }
  console.log('\nall phone-shell checks passed');
  process.exit(0);
})();
