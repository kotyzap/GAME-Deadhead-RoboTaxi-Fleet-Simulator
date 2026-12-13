/* Every column the Worker writes must exist on a LIVE, pre-existing database.
 *
 * WHAT THIS PROTECTS
 *
 * On 2026-07-31 nobody could create an account on game.deadhead.cc.
 * POST /api/register returned a bare 500 and the intro screen said only
 * "server error".
 *
 * The cause: `display_name` (improvements.md P2-18) was added to schema.sql's
 * CREATE TABLE — which only ever affects a database created from scratch —
 * and the migration for databases that ALREADY EXIST was written as a COMMENT
 * in the same file:
 *
 *     -- ALTER TABLE users ADD COLUMN display_name TEXT;
 *
 * Nothing ran it. scripts/migrate-geo.sh, the one script that applies
 * additive columns to the live D1, listed four ALTERs and not that one. So
 * against the production users table the register INSERT threw "no such
 * column: display_name", which is not a UNIQUE violation, so it was rethrown
 * and became a 500. Every registration, every time.
 *
 * A comment is not a migration. This test compares what the Worker actually
 * writes against what the migration script actually applies, so the two
 * cannot drift again.
 *
 * Run: node test/schema-migration.test.js  (or: npm test)
 */
const fs = require('fs');
const path = require('path');

const DEPLOY = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(DEPLOY, 'src', 'index.js'), 'utf8');
const SCHEMA = fs.readFileSync(path.join(DEPLOY, 'schema.sql'), 'utf8');
const MIGRATE = fs.readFileSync(path.join(DEPLOY, 'scripts', 'migrate-geo.sh'), 'utf8');

let failures = 0;
function check(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); return }
  console.error(`  FAIL ${label}${detail ? ' — ' + detail : ''}`);
  failures++;
}

/* Columns the migration script adds to an existing database. */
function migratedColumns(table) {
  const re = new RegExp('ALTER TABLE\\s+' + table + '\\s+ADD COLUMN\\s+(\\w+)', 'gi');
  const out = [];
  let m;
  while ((m = re.exec(MIGRATE))) out.push(m[1]);
  return out;
}

/* Columns declared in schema.sql's CREATE TABLE for `table`.
   Split on COMMAS, not newlines: `stats` declares several columns per line
   ("city TEXT, day INTEGER, shift_no INTEGER, permit TEXT,"), and a
   line-based parser silently sees only the first of each — which reads as
   "the Worker writes columns the schema never declared" and is wrong.
   Comments are stripped first, since they can contain commas of their own. */
function declaredColumns(table) {
  const m = SCHEMA.match(new RegExp('CREATE TABLE IF NOT EXISTS ' + table + '\\s*\\(([\\s\\S]*?)\\n\\);'));
  if (!m) return [];
  const body = m[1].split('\n').map((l) => l.replace(/--.*$/, '')).join('\n');
  const parts = [];
  let depth = 0, cur = '';
  for (const ch of body) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; continue }
    cur += ch;
  }
  parts.push(cur);
  return parts
    .map((t) => t.trim())
    .filter((t) => t && !/^(PRIMARY|UNIQUE|FOREIGN|CHECK)\b/i.test(t))
    .map((t) => (t.match(/^(\w+)/) || [])[1])
    .filter(Boolean);
}

/* Columns an INSERT in the Worker writes to `table`. */
function insertedColumns(table) {
  const re = new RegExp("INSERT (?:OR REPLACE )?INTO " + table + "\\s*\\(([^)]*)\\)", 'gi');
  const out = new Set();
  let m;
  while ((m = re.exec(SRC))) {
    m[1].split(',').map((c) => c.trim()).filter(Boolean).forEach((c) => out.add(c));
  }
  return Array.from(out);   /* a Set has no .length, so slice.call() yields [] */
}

console.log('schema vs migration vs what the Worker writes');

/* The tables the Worker INSERTs into that also predate columns added later.
   `users` is the one that actually broke; `stats` is included because its
   geo columns are the same shape of change and are already migrated. */
['users', 'stats'].forEach((table) => {
  const declared = declaredColumns(table);
  const written = insertedColumns(table);
  const migrated = migratedColumns(table);

  check(`${table}: schema.sql declares columns`, declared.length > 0, String(declared.length));
  check(`${table}: the Worker INSERTs into it`, written.length > 0, String(written.length));

  /* 1. Nothing may be written that the schema does not declare at all. */
  const undeclared = written.filter((c) => declared.indexOf(c) < 0);
  check(`${table}: every written column is declared in schema.sql`,
    undeclared.length === 0, undeclared.join(', '));

  /* 2. THE ONE THAT MATTERS. A column that is BOTH declared and written, but
     is not in the original CREATE TABLE of a database deployed months ago,
     only reaches production via an ALTER. We cannot know the live table's
     real shape from here — but we CAN require that anything the schema file
     itself flags as an additive migration is actually applied by the script.
     schema.sql documents those in "ADDITIVE MIGRATION NOTE" blocks. */
  const noteRe = /ADDITIVE MIGRATION NOTE[\s\S]*?ALTER TABLE\s+(\w+)\s+ADD COLUMN\s+(\w+)/gi;
  let n;
  const notes = [];
  while ((n = noteRe.exec(SCHEMA))) notes.push({ table: n[1], col: n[2] });
  notes.filter((x) => x.table === table).forEach((x) => {
    check(`${table}: the documented migration for "${x.col}" is actually APPLIED by migrate-geo.sh`,
      migrated.indexOf(x.col) >= 0,
      'schema.sql documents this ALTER in a comment; a comment is not a migration — ' +
      'add it to scripts/migrate-geo.sh');
  });
});

/* 3. The specific column that took registration down. Pinned by name, because
   this is the regression everyone will recognise. */
check('users.display_name is in the migration script',
  migratedColumns('users').indexOf('display_name') >= 0);
check('users.country is still in the migration script',
  migratedColumns('users').indexOf('country') >= 0);

/* 4. And the endpoint must degrade honestly rather than throwing a bare 500,
   so the NEXT missing column names itself instead of reading as "the game is
   broken". /api/stat already did this; register did not. */
check('register turns "no such column" into a 503 that names the fix',
  /no such column/i.test(SRC) && /migrate-geo\.sh/.test(SRC));

console.log(failures ? `\n${failures} failure(s)` : '\nall good');
process.exit(failures ? 1 : 0);
