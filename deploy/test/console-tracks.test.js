/* Console grid tracks vs the panels that live in them.
 *
 * WHAT THIS PROTECTS
 *
 * `#stack-right` sizes its children with an explicit `grid-template-rows`
 * list — one track per panel, deliberately unequal, because Incidents says
 * "0 open" most of the day and Offers is the feed you actually work from.
 *
 * That list is POSITIONAL and has to be edited in step with the markup, and
 * it silently wasn't. From the moment the Application panel shipped
 * (v0.83.0) the stack held FOUR panels against THREE declared tracks, so:
 *
 *   Incidents   -> track 1 (.8fr)
 *   Messages    -> track 2 (.8fr)
 *   Application -> track 3 (1.4fr)   <- the share written FOR Offers
 *   Offers      -> implicit row from grid-auto-rows (1fr)
 *
 * A static nine-row checklist took the offer feed's space, and the offer
 * feed got the leftovers. Nothing errored; the layout just quietly became
 * the opposite of what the CSS comment said it was. Pavel caught the
 * symptom from a screenshot before anyone caught the cause.
 *
 * This is the same shape as the ACHV/REQS hardcoded-list rot
 * (deadhead_achv_leaderboard_2026_07): a list that must be kept in step
 * with something else, with nothing checking that it is. So: check it.
 *
 * Run: node test/console-tracks.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const TARGETS = [
  path.join(__dirname, '..', '..', 'deadhead.html'),
  path.join(__dirname, '..', 'public', 'index.html'),
];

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

/* minmax(0,1.8fr) contains a comma, so a naive split on ',' is wrong.
   Count top-level track entries instead: whitespace-separated, with
   parenthesised groups treated as one. */
function countTracks(value) {
  let depth = 0, n = 0, inTok = false;
  for (const ch of value.trim()) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) { inTok = false; continue }
    if (!inTok) { n++; inTok = true }
  }
  return n;
}

(async () => {
  console.log('console grid tracks vs panels');

  for (const file of TARGETS) {
    const label = path.relative(process.cwd(), file);
    const src = fs.readFileSync(file, 'utf8');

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
      },
    });
    await new Promise((r) => setTimeout(r, 60));
    const d = dom.window.document;

    ['stack-right', 'stack-left'].forEach((id) => {
      const el = d.getElementById(id);
      check(`${label}: #${id} exists`, !!el);
      if (!el) return;
      /* Direct children only — a panel nested inside another element is not
         a grid item of this stack. */
      const panels = [].slice.call(el.children)
        .filter((c) => c.classList.contains('panel'));
      const m = src.match(new RegExp('#' + id + '\\{grid-template-rows:([^}]*)\\}'));
      check(`${label}: #${id} declares grid-template-rows`, !!m);
      if (!m) return;
      const tracks = countTracks(m[1]);
      check(`${label}: #${id} has one track per panel (${tracks} tracks, ${panels.length} panels)`,
        tracks === panels.length,
        'a panel was added or removed without updating grid-template-rows — ' +
        'the extra panel silently falls through to grid-auto-rows');
    });

    /* The intent, not just the arithmetic: whatever the numbers are, Offers
       must not end up with a SMALLER share than Application or Incidents.
       That is the specific inversion this file exists because of. */
    const m = src.match(/#stack-right\{grid-template-rows:([^}]*)\}/);
    if (m) {
      const el = d.getElementById('stack-right');
      const panels = [].slice.call(el.children).filter((c) => c.classList.contains('panel'));
      const nums = (m[1].match(/([\d.]+)fr/g) || []).map((x) => parseFloat(x));
      const iOffers = panels.findIndex((p) => p.id === 'panel-offers');
      check(`${label}: Offers is still in the right stack`, iOffers >= 0);
      if (iOffers >= 0 && nums.length === panels.length) {
        const others = nums.filter((_, i) => i !== iOffers);
        check(`${label}: Offers gets the largest share (${nums[iOffers]}fr vs ${others.join('/')}fr)`,
          others.every((v) => nums[iOffers] > v),
          'Offers is the feed the player works from; it must not be out-sized ' +
          'by a static checklist');
      }
    }

    /* THE TWO WINGS ARE NOT THE SAME SHAPE, and `.wing` styles both.
       v0.97.0 shrank the shared rule to give Offers more room — right for the
       RIGHT wing (Books on top) and a regression on the LEFT, where the top
       panel is the Fleet roster, whose table got clipped to a single
       half-visible row. Pavel caught it from a screenshot.
       So: the tightening must be scoped to #wing-right, and the shared rule
       must stay neutral. Asserted as relationships rather than literals, so
       retuning the numbers is free and inverting the intent is not. */
    const wingLeft = src.match(/\.wing\{display:grid;[\s\S]{0,900}?grid-template-rows:([^;]*);/);
    check(`${label}: .wing declares two rows`, !!wingLeft);
    if (wingLeft) {
      const nums = (wingLeft[1].match(/([\d.]+)fr/g) || []).map((x) => parseFloat(x));
      check(`${label}: the SHARED .wing rule is not tightened (the Fleet roster lives here)`,
        nums.length === 2 && nums[0] >= 1,
        `${nums.join(' / ')} — shrinking this squeezes the Fleet roster, not just Books`);
    }
    const wingRight = src.match(/#wing-right\{grid-template-rows:([^}]*)\}/);
    check(`${label}: #wing-right tightens its own top row only`, !!wingRight);
    if (wingRight) {
      const nums = (wingRight[1].match(/([\d.]+)fr/g) || []).map((x) => parseFloat(x));
      check(`${label}: Books gives the stack below it the room (${nums.join(' / ')})`,
        nums.length === 2 && nums[1] > nums[0] * 2);
    }
    /* And the ids the scoping depends on must actually be on the markup —
       a rule targeting an id nothing carries is silently inert. */
    check(`${label}: the two wings are individually addressable`,
      !!d.getElementById('wing-left') && !!d.getElementById('wing-right'));
    check(`${label}: the Fleet roster is the left wing's top panel`,
      (d.getElementById('wing-left').querySelector('.panel') || {}).id === 'panel-fleet');
    check(`${label}: Books is the right wing's top panel`,
      (d.getElementById('wing-right').querySelector('.panel') || {}).id === 'panel-books');

    dom.window.close();
  }

  console.log(failures ? `\n${failures} failure(s)` : '\nall good');
  process.exit(failures ? 1 : 0);
})();
