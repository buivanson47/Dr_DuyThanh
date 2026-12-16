#!/usr/bin/env bash
# Diễn tập khôi phục sang DB tạm và đối chiếu số bản ghi; KHÔNG đụng DB đang chạy. Dùng: restore-drill.sh <file.tar.enc>
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; set -a; . "$ROOT/.env"; set +a
F="${1:?Cần đường dẫn file backup}"; KEY="$ROOT/.data/backup.key"; WORK="$(mktemp -d)"; TMP="clinic_restore_$$"
ADMIN="${DATABASE_URL%/clinic}/postgres"; TARGET="${DATABASE_URL%/clinic}/$TMP"
cleanup() { psql "$ADMIN" -q -c "DROP DATABASE IF EXISTS $TMP" || true; rm -rf "$WORK"; }; trap cleanup EXIT
T0=$(date +%s)
openssl enc -d -aes-256-cbc -pbkdf2 -pass "file:$KEY" -in "$F" -out "$WORK/b.tar"
tar -C "$WORK" -xf "$WORK/b.tar"
psql "$ADMIN" -q -c "CREATE DATABASE $TMP"
pg_restore --dbname="$TARGET" --no-owner "$WORK/db.dump"
for t in Contact Appointment Payment AuditLog KnowledgeChunk; do
  printf '%-16s bản gốc=%s  bản khôi phục=%s\n' "$t" "$(psql "$DATABASE_URL" -Atc "select count(*) from \"$t\"")" "$(psql "$TARGET" -Atc "select count(*) from \"$t\"")"
done
psql "$TARGET" -Atc "SELECT 'Exclusion constraint: ' || count(*) FROM pg_constraint WHERE conname='resource_booking_no_overlap'"
psql "$TARGET" -Atc "SELECT 'Audit trigger: ' || count(*) FROM pg_trigger WHERE tgname='audit_no_change'"
echo "File trong bản backup: $(find "$WORK" -name '*.bin' | wc -l)"
echo "Thời gian khôi phục DB: $(( $(date +%s) - T0 )) giây (chưa gồm dựng lại máy chủ)"
