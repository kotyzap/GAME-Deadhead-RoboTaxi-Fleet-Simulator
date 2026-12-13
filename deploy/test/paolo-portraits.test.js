/* Paolo's per-city portraits (v0.123.0).
 *
 * WHAT THIS PROTECTS
 *
 * Every city in the arc shows a photograph of Paolo standing beside a robotaxi
 * there. Four of them (Dallas, Miami, Orlando, Tampa) render through
 * showCityArrival(); Austin and SF cannot, because that function is gated
 * `S.city!=='austin' && S.city!=='sf'` — Austin has its own scripted RAY
 * tutorial and SF is the finale. So those two portraits reach the player by
 * two OTHER routes:
 *
 *   Austin -> RAY beat 1 (`pic:'austin'`), the beat where he introduces
 *             himself by name, plus the on-demand tutorial replay.
 *   SF     -> rayFinale(), backing up "I drove out here to watch you sign it".
 *
 * That makes three independent call sites reading one table, which is exactly
 * the shape that rots quietly. The specific failures this is here to catch:
 *
 *   1. A missing image file. A 404 on an <img> is silent at runtime — the same
 *      reason car-photos.test.js and finale.test.js exist. Both locations are
 *      checked: the repo root (what deadhead.html resolves against when opened
 *      directly) and deploy/public/ (what the Worker serves). Copying to one
 *      and forgetting the other is the easy mistake.
 *   2. A CITY_PAOLO_PHOTO key that names a file that does not exist, or a city
 *      in CITIES with no entry at all.
 *   3. Beat 1 losing its `pic`/`picAlt`, or naming a key that is not in the
 *      table — `pic` is a table key, not a path, so a typo is not visible as a
 *      broken image in a diff.
 *   4. tutShow() drifting from rayShow(): the replay silently dropping the
 *      portrait would make the replayed beat 1 a different beat from the one
 *      the player was shown.
 *   5. rayFoot() forgetting to clear .photo. It is the one choke point every
 *      card mode passes through to reset the pic slot; if it clears `hidden`
 *      but not the class, the ko-fi QR renders under a photograph's 3:4 crop
 *      with image-rendering:auto the first time it opens after the finale —
 *      i.e. a QR that may not scan.
 *
 * Run: node test/paolo-portraits.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const GAME = path.join(ROOT, 'deadhead.html');
const html = fs.readFileSync(GAME, 'utf8');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
  failures++;
}

console.log("Paolo's per-city portraits");

// ==== the table ============================================================
// Parsed out of the source rather than imported: deadhead.html is one big
// inline script with no module boundary, and every other test in this suite
// reads it as text for the same reason.
const tableSrc = (html.match(/const CITY_PAOLO_PHOTO=\{([\s\S]*?)\n\};/) || [])[1];
check('CITY_PAOLO_PHOTO is declared', !!tableSrc);

const entries = {};
if (tableSrc) {
  const re = /(\w+):\s*\{\s*src:\s*'([^']+)'\s*,\s*cap:\s*'((?:[^'\\]|\\.)*)'\s*\}/g;
  let m;
  while ((m = re.exec(tableSrc))) entries[m[1]] = { src: m[2], cap: m[3] };
}

// Every city the game actually has must be covered. Read CITIES' own keys so
// this cannot go stale the way a hardcoded city list has before (the
// achievements-funnel bug).
const cityIds = [];
{
  const citiesSrc = (html.match(/const CITIES=\{([\s\S]*?)\n\};/) || [])[1] || '';
  // top-level keys only: `  austin:{` at one indent level
  const re = /\n  (\w+):\s*\{/g;
  let m;
  while ((m = re.exec(citiesSrc))) cityIds.push(m[1]);
}
check('CITIES parsed', cityIds.length >= 6, `found ${cityIds.length}`);
cityIds.forEach((id) => {
  check(`CITY_PAOLO_PHOTO covers ${id}`, !!entries[id]);
});
check('no portrait entry for a city that does not exist',
  Object.keys(entries).every((k) => cityIds.includes(k)),
  'stray: ' + Object.keys(entries).filter((k) => !cityIds.includes(k)).join(', '));

// ==== the files, in BOTH places ============================================
Object.keys(entries).forEach((id) => {
  const file = entries[id].src;
  [file, path.join('deploy', 'public', file)].forEach((rel) => {
    const p = path.join(ROOT, rel);
    const ok = fs.existsSync(p) && fs.statSync(p).size > 20000;
    check(`${rel} is present`, ok,
      fs.existsSync(p) ? `only ${fs.statSync(p).size} bytes` : 'missing');
  });
  check(`${id} has a caption`, (entries[id].cap || '').length > 8);
});

// ==== beat 1 carries the Austin portrait ===================================
const beat1 = (html.match(/\{n:1,[\s\S]*?\n  \{n:2,/) || [])[0] || '';
const picKey = (beat1.match(/\n\s*pic:'(\w+)'/) || [])[1];
check('RAY beat 1 declares a pic', !!picKey, 'none found');
check('beat 1 pic is the austin key', picKey === 'austin', String(picKey));
check('beat 1 pic key exists in the table', !!entries[picKey]);
check('beat 1 declares picAlt', /picAlt:/.test(beat1));
// The alt must not be the caption. Reusing one string for both is the trap
// rayPhoto()'s separate `alt` argument exists to prevent.
if (picKey && entries[picKey]) {
  const alt = (beat1.match(/picAlt:\s*'((?:[^'\\]|\\.)*)'/) || [])[1] || '';
  check('beat 1 picAlt is not just the caption', alt && alt !== entries[picKey].cap);
}

// ==== rayPhoto, and the three call sites ===================================
check('rayPhoto() exists', /function rayPhoto\(p, alt\)\{/.test(html));
check('rayPhoto sets .photo', /slot\.classList\.add\('photo'\)/.test(html));

const rayShowSrc = (html.match(/function rayShow\(n\)\{[\s\S]*?\n\}/) || [])[0] || '';
check('rayShow() renders a beat pic',
  /if\(b\.pic\) rayPhoto\(CITY_PAOLO_PHOTO\[b\.pic\], b\.picAlt\)/.test(rayShowSrc));
// Ordering matters: rayFoot() resets the slot, so a rayPhoto() call BEFORE it
// would be silently undone.
check('rayShow calls rayPhoto after rayFoot',
  rayShowSrc.indexOf('rayFoot(') < rayShowSrc.indexOf('rayPhoto('));

const tutShowSrc = (html.match(/function tutShow\(\)\{[\s\S]*?\n\}/) || [])[0] || '';
check('tutShow() renders a beat pic too (replay parity)',
  /if\(b\.pic\) rayPhoto\(CITY_PAOLO_PHOTO\[b\.pic\], b\.picAlt\)/.test(tutShowSrc));
check('tutShow calls rayPhoto after rayFoot',
  tutShowSrc.indexOf('rayFoot(') < tutShowSrc.indexOf('rayPhoto('));

const finaleSrc = (html.match(/function rayFinale\(\)\{[\s\S]*?\n\}/) || [])[0] || '';
check('rayFinale() shows the SF portrait',
  /rayPhoto\(CITY_PAOLO_PHOTO\.sf,/.test(finaleSrc));
check('rayFinale no longer force-hides the pic slot',
  !/\$\('ray-pic'\)\.hidden=true/.test(finaleSrc));
check('rayFinale calls rayPhoto after rayFoot',
  finaleSrc.indexOf('rayFoot(') < finaleSrc.indexOf('rayPhoto('));

// ==== the QR cannot inherit photo mode =====================================
const footSrc = (html.match(/function rayFoot\(go, skip, count\)\{[\s\S]*?\n\}/) || [])[0] || '';
check("rayFoot() clears .photo",
  /classList\.remove\('photo'\)/.test(footSrc));
check("rayFoot() still hides the pic slot", /\$\('ray-pic'\)\.hidden=true/.test(footSrc));
// rayCoffee is the QR path; it must go through rayFoot and must not set .photo.
const coffeeSrc = (html.match(/function rayCoffee\(\)\{[\s\S]*?\n\}/) || [])[0] || '';
check('rayCoffee() does not set photo mode', !/classList\.add\('photo'\)/.test(coffeeSrc));

// ==== photo-mode CSS undoes the QR-specific rules ==========================
const photoCss = (html.match(/#ray #ray-pic\.photo img\{[\s\S]*?\}/) || [])[0] || '';
check('.photo CSS exists', !!photoCss);
check('.photo restores image-rendering', /image-rendering:auto/.test(photoCss));
check('.photo uses a portrait crop', /aspect-ratio:3\/4/.test(photoCss));
check('.photo uses object-fit:cover', /object-fit:cover/.test(photoCss));

if (failures) {
  console.error(`\n${failures} portrait check(s) failed.`);
  process.exit(1);
}
console.log('\nAll portrait checks passed.');
