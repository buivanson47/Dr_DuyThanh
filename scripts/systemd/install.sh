#!/usr/bin/env bash
# Cài các unit systemd --user của phòng khám. Không dừng hay khởi động lại bản đang chạy.
# Cần linger để chạy khi không ai đăng nhập: loginctl show-user "$USER" -p Linger (đang là yes).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"; DEST="$HOME/.config/systemd/user"; mkdir -p "$DEST"
for f in "$DIR"/*.service "$DIR"/*.target "$DIR"/*.timer; do ln -sf "$f" "$DEST/$(basename "$f")"; done
systemctl --user daemon-reload
systemctl --user enable --now clinic-backup.timer
for u in clinic-db clinic-api clinic-worker clinic-web; do systemctl --user enable "$u.service"; done
systemctl --user enable clinic.target   # tự chạy khi máy khởi động
echo "Đã cài. Chuyển bản đang chạy sang systemd: bash scripts/run.sh stop && systemctl --user start clinic.target"
