#!/bin/sh
set -eu
DG_SOCKET=$(mktemp -d /tmp/dg-test-XXXXXXXX)
export DG_SOCKET
initdb -D "$DG_SOCKET/db" --locale=C -E UTF8 -A trust >/dev/null
pg_ctl -D "$DG_SOCKET/db" -l "$DG_SOCKET/log" -o "-h '' -k $DG_SOCKET -p 5458" -w start
trap 'pg_ctl -D "$DG_SOCKET/db" -m fast -w stop' EXIT
node tests/local.cjs
