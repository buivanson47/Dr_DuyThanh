# Hệ thống phòng khám Dr. Duy Thanh

Monorepo npm workspaces. Chi tiết chạy và tích hợp: [README.md](README.md). Trả lời người dùng bằng tiếng Việt.

## Cấu trúc

- `apps/api`: NestJS + Prisma + PostgreSQL (cụm riêng ở `.data/pg`, cổng 55433). Mỗi nghiệp vụ một tệp trong `src/modules`, phần dùng chung trong `src/core` (quyền: `rbac.ts`, gọi AI: `ai.ts`). Worker: `src/worker.ts`.
- `apps/web`: Next.js App Router, gọi API qua `/api` cùng origin. Nội dung site công khai: `src/lib/site-content.ts`. Mẫu giao diện nội bộ: `src/components/shell.tsx`, `ui.tsx`, `src/app/globals.css`.
- `scripts/`: `db.sh`, `run.sh` (api, worker, web), `backup.sh`, `restore-drill.sh`, `systemd/` (unit `systemd --user`, sao lưu 02:30 hằng ngày).

## Lệnh

```bash
npm test                                   # test tích hợp API trên DB clinic_test, khoảng 1 phút, không gọi AI thật
(cd apps/api && npx tsc --noEmit)          # kiểm tra kiểu API
(cd apps/web && npx tsc --noEmit)          # kiểm tra kiểu web
npm run build && systemctl --user restart clinic-api clinic-worker clinic-web   # đưa thay đổi lên bản đang chạy (xem README, mục Triển khai)
```

## Quy tắc bắt buộc

- Bản production chạy trên chính máy này (web `10.144.13.112:8765`, API `127.0.0.1:4100`) và dùng `apps/web/.next`. Không chạy `next dev` trực tiếp trong `apps/web`; chỉ dùng `npm run dev:web` (build vào `.next-dev`). Hỏi trước khi build lại hoặc khởi động lại production.
- Không đọc hay in `.env`, `.data/backup.key`, `.data/seed-credentials.txt`. Không chạy `seed -- --reset` trên DB `clinic`.
- Thay đổi schema đi qua migration mới trong `apps/api/prisma/migrations`; không sửa migration đã chạy.
- Thử AI thật: dùng DB `clinic_test`, tổng chi phí dưới 0,1 USD. Cấu hình model ở `AI_FEATURE_DEFAULTS` và bảng `AiFeature`, lý do chọn ở [CHOT_MODEL_AI.md](CHOT_MODEL_AI.md).
- Không nới các chốt chuyên môn ở API: câu hỏi y khoa gắn với người cụ thể không gọi model, nháp gửi khách không nêu liều, câu trả lời không có trích dẫn hợp lệ bị loại, thao tác chuyên môn của Admin vận hành phải có lý do dự phòng.
- Giao diện: không thêm hộp cảnh báo tĩnh, bước duyệt, hay tính năng đã bỏ (danh sách ở mục "Thay đổi sau bản 1.2" đầu [TAI_LIEU_NGHIEP_VU_THEO_ROLE.md](TAI_LIEU_NGHIEP_VU_THEO_ROLE.md)). Site công khai chỉ dùng ảnh thật, không nhắc giá.

## Tài liệu lớn, chỉ đọc khi cần

`TAI_LIEU_NGHIEP_VU_THEO_ROLE.md` (144 KB) viết trước khi làm, `luu_tru/` chứa kế hoạch, khảo sát và bộ ảnh thiết kế cũ; code là nguồn đúng khi hai bên khác nhau. Tìm theo mã (`BR-xxx`, `UC-xx-xx`, `DEC-xx`) bằng grep thay vì đọc cả tệp.
