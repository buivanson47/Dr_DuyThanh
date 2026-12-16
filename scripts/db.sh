#!/usr/bin/env bash
# Cụm PostgreSQL riêng của dự án (không đụng PostgreSQL hệ thống/OCR). Dữ liệu ở .data/pg, cổng 55433.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
DATA="$ROOT/.data/pg"; PORT=55433; SOCK="$ROOT/.data"
case "${1:-start}" in
  start)
    if [ ! -f "$DATA/PG_VERSION" ]; then
      mkdir -p "$DATA"; chmod 700 "$DATA"
      PW="$(openssl rand -hex 24)"
      PWF="$(mktemp)"; printf '%s' "$PW" > "$PWF"
      "$BIN/initdb" -D "$DATA" -U clinic --pwfile="$PWF" --auth=scram-sha-256 -E UTF8 --locale=C.UTF-8 >/dev/null
      rm -f "$PWF"
      if [ ! -f "$ROOT/.env" ]; then
        umask 077
        cat > "$ROOT/.env" <<EOF
DATABASE_URL=postgresql://clinic:$PW@127.0.0.1:$PORT/clinic
API_PORT=4100
WEB_PORT=3100
OPENROUTER_API_KEY=
FILE_STORAGE_DIR=$ROOT/.data/files
COOKIE_SECURE=false
CHANNEL_SECRET_KEY=$(openssl rand -hex 32)
EOF
      fi
    fi
    "$BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1 || "$BIN/pg_ctl" -D "$DATA" -l "$ROOT/.data/pg.log" -w -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$SOCK" start
    ;;
  stop) "$BIN/pg_ctl" -D "$DATA" -m fast stop ;;
  status) "$BIN/pg_ctl" -D "$DATA" status ;;
esac
