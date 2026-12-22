#!/bin/sh
set -eu
if [ -n "${RENDER_DATABASE_URL:-}" ]; then
  # Render supplies a PostgreSQL URI. JDBC receives credentials separately.
  case "$RENDER_DATABASE_URL" in
    postgres://*@*/*|postgresql://*@*/*) ;;
    *) echo 'Invalid Render PostgreSQL connection string' >&2; exit 1 ;;
  esac
  : "${DB_USERNAME:?Missing database user}" "${DB_PASSWORD:?Missing database password}"
  export DB_URL="jdbc:postgresql://${RENDER_DATABASE_URL##*@}"
  unset RENDER_DATABASE_URL
fi
exec java -jar /app/app.jar "$@"
