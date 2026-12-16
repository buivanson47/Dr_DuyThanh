#!/usr/bin/env bash
# Chạy/dừng API, worker, web (bản đã build). API/DB chỉ ở 127.0.0.1; web theo WEB_HOST/WEB_PORT trong .env.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; RUN="$ROOT/.data/run"; mkdir -p "$RUN"
WEB_HOST="$(sed -n 's/^WEB_HOST=//p' "$ROOT/.env")"; WEB_HOST="${WEB_HOST:-127.0.0.1}"
WEB_PORT="$(sed -n 's/^WEB_PORT=//p' "$ROOT/.env")"; WEB_PORT="${WEB_PORT:-3100}"
alive() { [ -f "$RUN/$1.pid" ] && kill -0 "$(cat "$RUN/$1.pid")" 2>/dev/null; }
start_one() { # name dir cmd...
  local n=$1 d=$2; shift 2
  if alive "$n"; then echo "$n đang chạy"; return; fi
  ( cd "$d" || exit 1; exec setsid nohup "$@" >>"$RUN/$n.log" 2>&1 </dev/null ) &
  echo $! >"$RUN/$n.pid"; echo "đã chạy $n"
}
stop_one() { if alive "$1"; then kill -- "-$(cat "$RUN/$1.pid")" 2>/dev/null || kill "$(cat "$RUN/$1.pid")" 2>/dev/null; fi; rm -f "$RUN/$1.pid"; }
case "${1:-start}" in
  start)
    bash "$ROOT/scripts/db.sh" start
    start_one api "$ROOT/apps/api" node --env-file="$ROOT/.env" dist/main.js
    start_one worker "$ROOT/apps/api" node --env-file="$ROOT/.env" dist/worker.js
    start_one web "$ROOT/apps/web" env NEXT_TELEMETRY_DISABLED=1 "$ROOT/node_modules/.bin/next" start -H "$WEB_HOST" -p "$WEB_PORT"
    ;;
  stop) for n in web worker api; do stop_one "$n"; done; echo "đã dừng" ;;
  status) for n in api worker web; do if alive "$n"; then echo "$n: chạy"; else echo "$n: dừng"; fi; done ;;
esac
