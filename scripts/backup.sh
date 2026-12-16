#!/usr/bin/env bash
# Backup mã hoá DB + file. Cần đưa bản ra NGOÀI máy chủ mới đạt yêu cầu tài liệu (BACKUP_REMOTE do bạn cấu hình).
# Khoá giải mã: .data/backup.key (tự sinh lần đầu) — phải lưu một bản ngoài máy, mất khoá là mất backup.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; set -a; . "$ROOT/.env"; set +a
OUT="${BACKUP_DIR:-$ROOT/.data/backups}"; KEY="$ROOT/.data/backup.key"; mkdir -p "$OUT"; chmod 700 "$OUT"
[ -f "$KEY" ] || (umask 077; openssl rand -hex 32 >"$KEY")
TS="$(date -u +%Y%m%dT%H%M%SZ)"; FILE="$OUT/clinic-$TS.tar.enc"; WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
pg_dump --dbname="$DATABASE_URL" --format=custom --no-owner --file="$WORK/db.dump"
tar -C "$WORK" -cf "$WORK/bundle.tar" db.dump
[ -d "${FILE_STORAGE_DIR:-}" ] && tar -C "$FILE_STORAGE_DIR" -rf "$WORK/bundle.tar" .
openssl enc -aes-256-cbc -pbkdf2 -salt -pass "file:$KEY" -in "$WORK/bundle.tar" -out "$FILE"
LOC="$FILE"; KIND="local"
if [ -n "${BACKUP_REMOTE:-}" ]; then scp -q "$FILE" "$BACKUP_REMOTE/" && LOC="$BACKUP_REMOTE" && KIND="offsite"; fi
SIZE=$(stat -c %s "$FILE")
psql "$DATABASE_URL" -q -c "INSERT INTO \"BackupRun\"(id,kind,status,location,\"sizeBytes\",note) VALUES (gen_random_uuid(),'$KIND','ok','$(basename "$LOC")',$SIZE,'db+files')"
find "$OUT" -name 'clinic-*.tar.enc' -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
echo "OK $KIND $FILE ($SIZE bytes)"
