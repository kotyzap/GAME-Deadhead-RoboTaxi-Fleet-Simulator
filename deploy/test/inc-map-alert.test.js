/* Incident alert on the map (v0.124.5).
 *
 * WHAT THIS PROTECTS
 * Below 1500px the map sits on top and the Incidents panel is a long scroll
 * below it, so a blocked car used to blink where a phone player could not
 * see it. #inc-alert is a pill on the map that opens the same "Take control"
 * flow as the panel card. Asserted:
 *   1. hidden with nothing blocked; shown with the car id when one is;
 *   2. names the MOST overdue car and counts the rest;
 *   3. a click opens the dodge camera for that car (same as the panel card);
 *   4. the CSS keeps it above #map-lock (1100) and below the dodge view (1200),
 *      and only in the stacked layout (<=1499px).
 *   5. Books' metrics are one row of four (same release).
 * Run: node test/inc-map-alert.test.js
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
  console.log('inc-map-alert');
  const dom = new JSDOM(html
    .replace(/<script[^>]+src=["']https:\/\/cdnjs\.cloudflare\.com[^>]*><\/script>/i, '')
    .replace(/<script[^>]+src=["']cloud\.js["'][^>]*><\/script>/i, '')
    .replace(/<link[^>]+href=["']https:\/\/[^"']*["'][^>]*>/gi, ''), {
    url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w) {
      w.matchMedia = w.matchMedia || function (q) { return { matches: false, media: q,
        addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } };
      w.fetch = () => Promise.reject(new Error('offline in test'));
    },
  });
  await new Promise((r) => setTimeout(r, 60));
  const w = dom.window, A = w.DH_ACT1, S = w.DH, $ = (id) => w.document.getElementById(id);

  A.newFleet('austin');
  S.ray.skipped = true; S.ray.dodgeSeen = true;
  S.cash = 100000; A.PROG().companyCash = 100000;
  $('garage').hidden = true; $('report').hidden = true;
  A.acquire('cab', 'buy'); A.acquire('cab', 'buy');
  const [c1, c2] = S.cars;

  const pill = $('inc-alert');
  check('#inc-alert exists inside the map wrapper',
    !!pill && !!pill.closest('#map-wrap'));
  A.render();
  check('hidden while nothing is blocked', pill.hidden === true);

  c1.state = 'blocked'; c1.blocked = 20; c1.needs = 90;
  c2.state = 'blocked'; c2.blocked = 70; c2.needs = 90;
  A.render();
  check('shown once a car is blocked', pill.hidden === false);
  check('names the MOST overdue car', pill.dataset.car === c2.id && pill.textContent.includes(c2.id),
    pill.textContent);
  check('...and counts the others', /\+1 more/.test(pill.textContent), pill.textContent);
  check('offers Take control', /Take control/.test(pill.textContent));

  pill.click();
  check('a click opens the dodge camera (same flow as the panel card)',
    $('dodge-incar').hidden === false);
  check('...for that car', $('dodge-car-id').textContent === c2.id,
    $('dodge-car-id').textContent);

  c1.state = 'idle'; c2.state = 'idle';
  A.render();
  check('hidden again once nothing is blocked', pill.hidden === true);

  // ---- CSS contract -------------------------------------------------------
  check('base rule keeps it off desktop', /#inc-alert\{display:none\}/.test(html));
  const m = html.match(/@media \(max-width:1499px\)\{\s*#inc-alert:not\(\[hidden\]\)\{[^}]*z-index:(\d+)/);
  check('shown only in the <=1499px stacked layout', !!m);
  const z = m ? +m[1] : 0;
  check('z-index above #map-lock (1100) and below the dodge camera (1200)',
    z > 1100 && z < 1200, String(z));

  // ---- Books one row --------------------------------------------------------
  const grid = $('bk-empty').closest('.metrics');
  check('Books metrics use the one-row c4 grid', grid.classList.contains('c4'));
  check('...four cells in it', grid.querySelectorAll('.metric').length === 4);

  console.log(failures === 0 ? 'All inc-map-alert checks passed.' : `${failures} check(s) failed.`);
  process.exit(failures === 0 ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1) });
