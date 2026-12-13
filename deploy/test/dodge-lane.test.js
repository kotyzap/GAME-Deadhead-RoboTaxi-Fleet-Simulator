/* Take control: you cannot win by driving straight.  v0.125.0
 *
 * Pavel, 2026-12-13: "many times I was able to go straight for 8 seconds.
 * Make sure there is at least one car in the center lane."
 *
 * Runs the real spawn code out of deadhead.html 2000 times with a player who
 * never steers, and once with a player who always sits in a side lane.
 *
 * Run: node test/dodge-lane.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', '..', 'deadhead.html'), 'utf8');
let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`); failures++;
}
console.log('take control: the player\'s lane always gets traffic');
const m = html.match(/const mine=DODGE\.spawned===0[\s\S]*?DODGE\.obstacles\.push\(\{lane:ln, y:-24,\s*paint:[^\n]*\n/);
check('spawn block found', !!m);
check('a new run starts its counters at zero', /spawned:0, sinceMine:0,/.test(html));
if (m) {
  const spawn = new Function('DODGE', 'DODGE_TRAFFIC', m[0]);
  function run(lane, n) {
    const D = { lane, obstacles: [], spawned: 0, sinceMine: 0 };
    for (let i = 0; i < n; i++) spawn(D, [0, 1, 2, 3]);
    return D.obstacles.map((o) => o.lane);
  }
  let firstOk = true, gapOk = true, varied = false;
  for (let r = 0; r < 2000; r++) {
    for (const lane of [1, 0]) {
      const ls = run(lane, 7);           /* ~7 spawns in an 8 s run */
      if (ls[0] !== lane) firstOk = false;
      let gap = 0;
      ls.forEach((l) => { gap = l === lane ? 0 : gap + 1; if (gap > 2) gapOk = false });
      if (ls.some((l) => l !== lane)) varied = true;
    }
  }
  check('the first car is always in the player\'s lane', firstOk);
  check('the player\'s lane is never skipped more than twice running', gapOk);
  check('other lanes still get traffic', varied);
}
if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1) }
console.log('\nall dodge-lane checks passed');
