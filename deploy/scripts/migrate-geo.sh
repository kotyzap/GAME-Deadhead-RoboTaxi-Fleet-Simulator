#!/usr/bin/env bash
# Deadhead — bring an existing live D1 up to the current schema.
#
# Named for the geo columns it originally carried (adminplan.md §3.5); it is
# now the one place every additive column migration lives, because the
# alternative turned out to be a comment in schema.sql that nothing runs.
#
# WHY A SCRIPT: D1/SQLite has no `ADD COLUMN IF NOT EXISTS`, so these cannot
# live in schema.sql's CREATE TABLE for an existing database — they have to be
# applied once, by hand, and re-running them on an already-migrated database
# errors with "duplicate column name". That error is HARMLESS and this script
# treats it as success, so it is safe to run twice.
#
# RUN THIS BEFORE `npm run deploy`, not after. The Worker being deployed writes
# country/region/tz in the POST /api/stat INSERT; against a database without
# those columns every finished shift fails with "no such column" (the API turns
# that into a 503 naming the fix, but no telemetry is recorded meanwhile).
#
# Cost: zero ongoing. D1 bills ROWS WRITTEN, not columns, so three more columns
# on an INSERT that already happens is free. There is deliberately NO INDEX on
# any of them — see the geo block in schema.sql.
#
# Usage:  cd deploy && bash scripts/migrate-geo.sh
#         cd deploy && bash scripts/migrate-geo.sh --local   # the wrangler dev DB
set -uo pipefail

DB="deadhead-db"
TARGET="--remote"
WHERE="the LIVE (remote) database"
if [ "${1:-}" = "--local" ]; then
  TARGET="--local"
  WHERE="the local wrangler dev database"
fi

echo "Applying geo columns to ${WHERE}: ${DB}"
echo

apply() {
  local sql="$1"
  printf '  %-58s ' "${sql}"
  local out
  # 2>&1 so wrangler's "duplicate column name" lands in $out rather than on the
  # terminal, where it looks like a failure when it is the already-done case.
  if out="$(npx wrangler d1 execute "${DB}" ${TARGET} --yes --command "${sql}" 2>&1)"; then
    echo "ok"
  elif printf '%s' "${out}" | grep -qi 'duplicate column name'; then
    echo "already there"
  else
    echo "FAILED"
    echo
    printf '%s\n' "${out}"
    exit 1
  fi
}

# These two predate the geo work and were documented in schema.sql the same
# way display_name was — as a comment. They may well already be applied by
# hand on the live database, which is exactly why they are safe to list here:
# apply() treats "duplicate column name" as success. The point is that the
# script, not a comment, is now the record of what production needs.
apply "ALTER TABLE stats ADD COLUMN models TEXT;"
apply "ALTER TABLE stats ADD COLUMN achv TEXT;"
apply "ALTER TABLE stats ADD COLUMN country TEXT;"
apply "ALTER TABLE stats ADD COLUMN region TEXT;"
apply "ALTER TABLE stats ADD COLUMN tz TEXT;"
apply "ALTER TABLE users ADD COLUMN country TEXT;"
# improvements.md P2-18. THIS WAS THE MISSING ONE, and it took the whole
# registration endpoint down on the live site (2026-07-31): schema.sql adds
# display_name to CREATE TABLE, which only helps a database created from
# scratch, and documented the ALTER for existing databases in a COMMENT that
# no script ran. /api/register INSERTs display_name unconditionally, so
# against an unmigrated users table every single registration threw
# "no such column: display_name" -> not a UNIQUE violation -> rethrown -> 500.
# A comment is not a migration. If a column is added to a table that already
# exists in production, it belongs in this file on the same commit.
apply "ALTER TABLE users ADD COLUMN display_name TEXT;"

echo
echo "Done. Verify with:"
echo "  npx wrangler d1 execute ${DB} ${TARGET} --command \"PRAGMA table_info(stats);\""
echo
echo "Then deploy:  npm run deploy"
echo "After the first new shift, check the admin's Data health panel — the"
echo "\"No country (pre-geo rows)\" count should stop growing."
