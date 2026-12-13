/* "Reset account" server route — DELETE /api/account/reset.
 *
 * WHAT THIS PROTECTS
 *
 * Before this route existed, there was no bulk delete: a player asking to
 * fully wipe an account (every save, every city's autosave, achievements,
 * profile, history) had to be deleted one slot at a time via
 * DELETE /api/save/:slot, and nothing in the client ever actually did that
 * — see cloud.js's doAccountReset(). The route itself is a single
 * `DELETE FROM saves WHERE user_id = ?`, deliberately not an enumeration of
 * slot names (SLOTS/'progress'/'profile'/'history'/'auto:<city>') the way
 * slotAllowed() has to be — the saves table's PRIMARY KEY is
 * (user_id, slot) (schema.sql), so keying on user_id alone is correct for
 * every slot shape that exists today AND any added later with no matching
 * update to this file. The two things worth actually testing are exactly
 * the two ways a "delete everything" query can go wrong: leaving something
 * of the target account behind, or taking something of ANOTHER account
 * with it.
 *
 * Same discipline as worker.test.js/slot-allowed.test.js: the DELETE
 * statement is extracted from the real src/index.js and run against a real
 * schema.sql database (node:sqlite), not hand-copied into this file, and
 * the route's placement/guard is checked against the live source text.
 *
 * Run: node test/account-reset.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const SRC = path.join(__dirname, '..', 'src', 'index.js');
const SCHEMA = path.join(__dirname, '..', 'schema.sql');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
  failures++;
}

const src = fs.readFileSync(SRC, 'utf8');

console.log('DELETE /api/account/reset');

/* ---------------- part 1: the route exists, is DELETE, and needs a session --- */
{
  check("the route matches path '/api/account/reset'",
    /p === '\/api\/account\/reset'/.test(src));
  check("the route requires method === 'DELETE'",
    /p === '\/api\/account\/reset' && method === 'DELETE'/.test(src));

  // It must sit AFTER "everything past here needs a session" (the same
  // `const user = await currentUser(...); if (!user) return bad(...)` gate
  // /api/saves and /api/save/:slot already rely on) — an unauthenticated
  // bulk-delete of an arbitrary account would be a very different bug.
  const gateAt = src.indexOf('everything past here needs a session');
  const routeAt = src.indexOf("p === '/api/account/reset'");
  check('the route is defined after the session-required gate',
    gateAt !== -1 && routeAt !== -1 && routeAt > gateAt,
    'gateAt=' + gateAt + ' routeAt=' + routeAt);

  // The delete itself must be scoped to user.id, not a bare DELETE FROM saves.
  const routeBlockM = src.match(
    /if \(p === '\/api\/account\/reset' && method === 'DELETE'\) \{[\s\S]*?\n  \}/
  );
  check('found the route body', !!routeBlockM);
  if (routeBlockM) {
    check('the DELETE is bound to user.id',
      /DELETE FROM saves WHERE user_id = \?/.test(routeBlockM[0]) &&
      /\.bind\(user\.id\)/.test(routeBlockM[0]));
    check("the route responds { ok: true }", /return json\(\{ ok: true \}\);/.test(routeBlockM[0]));
  }
}

/* ---------------- part 2: the actual DELETE, run for real ---------------- */
{
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(SCHEMA, 'utf8'));

  const now = Date.now();
  db.prepare(`INSERT INTO users (id, username, pw, created) VALUES (?,?,?,?)`)
    .run('user-a', 'alice', 'hash-a', now);
  db.prepare(`INSERT INTO users (id, username, pw, created) VALUES (?,?,?,?)`)
    .run('user-b', 'bob', 'hash-b', now);

  // Every slot shape the app actually writes, for BOTH accounts — the fold
  // list slot-allowed.test.js already asserts against, restated here as
  // fixture rows rather than re-derived, since this part is about the SQL,
  // not the whitelist.
  const slots = ['auto', 'slot1', 'slot2', 'slot3', 'progress', 'profile',
    'history', 'auto:austin', 'auto:dallas', 'auto:sf'];
  const insertSave = db.prepare(
    `INSERT INTO saves (user_id, slot, version, ts, payload) VALUES (?,?,1,?,'{}')`
  );
  for (const uid of ['user-a', 'user-b']) {
    for (const slot of slots) insertSave.run(uid, slot, now);
  }

  const countFor = (uid) =>
    db.prepare('SELECT COUNT(*) AS n FROM saves WHERE user_id = ?').get(uid).n;

  check('fixture: user-a starts with one row per slot',
    countFor('user-a') === slots.length);
  check('fixture: user-b starts with one row per slot',
    countFor('user-b') === slots.length);

  // The exact statement text lifted from the route, run against the same
  // in-memory DB — this is what /api/account/reset actually executes.
  const stmtM = src.match(/DELETE FROM saves WHERE user_id = \?/);
  check('found the exact DELETE statement text in src/index.js', !!stmtM);
  const sql = stmtM ? stmtM[0] : 'DELETE FROM saves WHERE user_id = ?';

  db.prepare(sql).run('user-a');

  check('every slot for the reset account (user-a) is gone',
    countFor('user-a') === 0);
  check('EVERY slot shape is gone, not just the four player-visible ones', (() => {
    const remaining = db.prepare('SELECT slot FROM saves WHERE user_id = ?').all('user-a');
    return remaining.length === 0;
  })());
  check("the OTHER account (user-b) is completely untouched",
    countFor('user-b') === slots.length);
  check("user-b's rows are byte-for-byte the same slots as before", (() => {
    const rows = db.prepare('SELECT slot FROM saves WHERE user_id = ? ORDER BY slot').all('user-b')
      .map((r) => r.slot);
    return JSON.stringify(rows) === JSON.stringify([...slots].sort());
  })());

  // The users row and any other table must be untouched — this endpoint
  // only ever deletes saves, never the account itself (doAccountReset()
  // relies on that: it calls /api/logout separately right after).
  check('the users table is untouched (both accounts still exist)',
    db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 2);

  db.close();
}

console.log('');
if (failures) {
  console.error(failures + ' account-reset check(s) FAILED');
  process.exit(1);
}
console.log('All account-reset checks passed.');
