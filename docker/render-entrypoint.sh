#!/bin/sh
set -eu

export PORT="${PORT:-10000}"
export BACKEND_PORT="${BACKEND_PORT:-4000}"
export PYTHON_SERVICE_URL="${PYTHON_SERVICE_URL:-http://127.0.0.1:8000}"
export STORAGE_ROOT="${STORAGE_ROOT:-/tmp/data-analysis-agent/storage}"
export UPLOADS_ROOT="${UPLOADS_ROOT:-$STORAGE_ROOT/uploads}"
export DATASETS_ROOT="${DATASETS_ROOT:-$STORAGE_ROOT/datasets}"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is required before startup." >&2
  exit 1
fi

mkdir -p \
  "$STORAGE_ROOT" \
  "$UPLOADS_ROOT" \
  "$DATASETS_ROOT" \
  /var/log/supervisor \
  /etc/nginx/conf.d

envsubst '${PORT}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

node /app/scripts/run-prisma.cjs migrate deploy --schema /app/backend/prisma/schema.prisma

exec /usr/bin/supervisord -c /etc/supervisor/render-supervisord.conf
