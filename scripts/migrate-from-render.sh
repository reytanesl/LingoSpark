#!/usr/bin/env bash
# Dump Render Postgres → restore into the local docker-compose Postgres.
#
# Usage (on your laptop or the new VM):
#   export RENDER_DATABASE_URL='postgres://…'   # External Database URL from Render
#   ./scripts/migrate-from-render.sh
#
# Requires: pg_dump, pg_restore (or psql), docker compose stack running.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="${ROOT}/deploy/backups"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP="${BACKUP_DIR}/lingospark-${STAMP}.dump"

if [[ -z "${RENDER_DATABASE_URL:-}" ]]; then
  echo "Set RENDER_DATABASE_URL to the Render External Database URL." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

echo "==> Dumping Render database…"
pg_dump "$RENDER_DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="$DUMP"
chmod 600 "$DUMP"
echo "    Wrote $DUMP"

echo "==> Waiting for local Postgres…"
cd "$ROOT"
docker compose up -d db
docker compose exec -T db \
  pg_isready -U "${POSTGRES_USER:-lingospark}" -d "${POSTGRES_DB:-lingospark}" >/dev/null

echo "==> Restoring into docker Postgres (drops existing objects in public)…"
docker compose exec -T db \
  pg_restore \
    --username="${POSTGRES_USER:-lingospark}" \
    --dbname="${POSTGRES_DB:-lingospark}" \
    --clean \
    --if-exists \
    --no-owner \
    --no-acl \
    < "$DUMP"

echo "==> Spot-check row counts…"
docker compose exec -T db \
  psql -U "${POSTGRES_USER:-lingospark}" -d "${POSTGRES_DB:-lingospark}" -c \
  "SELECT
     (SELECT count(*) FROM users) AS users,
     (SELECT count(*) FROM word_sets) AS word_sets,
     (SELECT count(*) FROM word_set_items) AS word_set_items;"

echo "Done. Keep $DUMP offline until you confirm production on the new host."
