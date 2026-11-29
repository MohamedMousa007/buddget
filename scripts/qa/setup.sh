#!/usr/bin/env bash
# Rebuilds the QA database: stub auth + extensions (base.sql), the live public/private schema snapshot, config seed rows.
# Refresh schema.live.sql with schema-snapshot.sql whenever a migration changes what the admin code touches.
set -euo pipefail
cd "$(dirname "$0")"
export PGHOST="${PGHOST:-/var/tmp/pgqa}" PGPORT="${PGPORT:-54329}" PGUSER=postgres
psql -qc "drop database if exists qa" -c "create database qa" -c 'alter database qa set search_path = "$user", public, extensions' >/dev/null
export PGDATABASE=qa PGOPTIONS="-c check_function_bodies=off -c search_path=public,extensions"
psql -q -v ON_ERROR_STOP=1 -f base.sql -f schema.live.sql -f seed.sql
echo "qa database ready"
