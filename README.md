# Hệ thống vận hành phòng khám Dr. Duy Thanh

Bản P0 theo [tài liệu nghiệp vụ](TAI_LIEU_NGHIEP_VU_THEO_ROLE.md), [kế hoạch](luu_tru/KE_HOACH_HE_THONG_PHONG_KHAM.md) và [thiết kế](luu_tru/THIET_KE_GIAO_DIEN/README.md). Thư mục `luu_tru/` giữ tài liệu viết trước khi làm (kế hoạch, khảo sát, bộ ảnh thiết kế, bản mẫu `index.html`), chỉ để tham khảo.
Dữ liệu hiện tại là **dữ liệu tổng hợp**. Chưa dùng dữ liệu bệnh nhân thật trước khi qua các gate ở mục cuối.

## Cấu trúc

- `apps/api`: NestJS + Prisma + PostgreSQL. Module nghiệp vụ trong `src/modules`, quyền trong `src/core/rbac.ts`, worker trong `src/worker.ts`.
- `apps/web`: Next.js, gọi API qua `/api` cùng origin.
- `scripts/`: `db.sh` (PostgreSQL riêng, cổng 55433), `run.sh`, `backup.sh`, `restore-drill.sh`, `systemd/` (unit `systemd --user` cho DB, API, worker, web và lịch sao lưu).

## Chạy

```bash
npm install
npm run db:start                # lần đầu tự tạo cụm DB và .env
# lần đầu: tạo database "clinic" rồi:
npm run db:migrate && npm run db:seed
npm run build
bash scripts/run.sh start       # API 127.0.0.1:4100; web theo WEB_HOST/WEB_PORT trong .env
```

Tài khoản mẫu và mật khẩu sinh ngẫu nhiên nằm ở `.data/seed-credentials.txt` (tệp chỉ đúng ngay sau lần seed; mật khẩu đã đổi sau đó thì không còn khớp). `npm run seed -w apps/api -- --reset` **xoá sạch** dữ liệu rồi tạo lại.

Site công khai: `/`, `/gioi-thieu`, `/tong-quan`, `/dich-vu`, `/cau-hoi`, `/lien-he`, `/rieng-tu`, `/dat-lich`. Đăng nhập: `/dang-nhap`, chọn Khách hàng (đăng nhập hoặc đăng ký bằng số điện thoại, vào cổng `/tai-khoan`) hoặc Bác sĩ / Nhân viên (`?loai=noi-bo`, tài khoản do Admin cấp). Khách không có tài khoản theo dõi lịch qua liên kết bảo mật `/k/<token>`.

## Ba role

- **Admin:** quyền cao nhất. Admin bác sĩ (`isDoctor`) mở khu bác sĩ trước; Admin vận hành thao tác chuyên môn khi dự phòng phải nhập lý do (header `X-Backup-Reason`), được ghi đúng người và không mở cổng chuyên môn cho tới khi bác sĩ xác nhận. Admin vận hành không duyệt nội dung chuyên môn.
- **Nhân viên:** một bộ quyền chung, không chia nhóm. Quyền nằm ở `src/core/rbac.ts`.
- **Khách hàng:** tài khoản mới chưa liên kết chỉ thấy yêu cầu do chính nó tạo. Hồ sơ mở sau khi liên kết verified (liên kết bảo mật phòng khám cấp, hoặc nhân viên đối chiếu ở `/nhan-vien/khach-hang?tab=tai-khoan`).

Xóa theo mục 2.4 tài liệu nghiệp vụ: `POST /api/admin/records/:type/:id/delete`. Khuyến mại mặc định tắt (DEC-03) và chưa có giao diện; API `promotions` và worker gửi chiến dịch vẫn giữ. Giờ làm và ngày nghỉ của bác sĩ (quyết định giờ trống khi khách đặt lịch) đặt ở Admin › Dịch vụ.

Nội dung site công khai nằm ở `apps/web/src/lib/site-content.ts`. Tiểu sử bác sĩ ở `DOCTOR`, `STATS`, `CAREER`, `VIEWS`. Kênh liên hệ ở `FACEBOOK`, `TIKTOK`: để `href` rỗng thì nút của kênh đó tự ẩn.

## Phát triển

Web production (`next start`) dùng thư mục `apps/web/.next`. `npm run dev:web` build vào `.next-dev` nên không ghi đè bản đang chạy; không chạy `next dev` trực tiếp trong `apps/web`. Đưa thay đổi lên production: `npm run build`, rồi `systemctl --user restart clinic-api clinic-worker clinic-web` (hoặc `bash scripts/run.sh stop && bash scripts/run.sh start` nếu chưa chuyển sang systemd).

## Kiểm thử

```bash
npm test                        # tích hợp API trên DB clinic_test
CHROME=<chrome> node apps/web/e2e/flow.mjs    # luồng đầu cuối, cần seed mới và API chạy với CAPTCHA_DISABLED=true, OPENROUTER_API_KEY= (AI tắt)
CHROME=<chrome> node apps/web/e2e/sweep.mjs   # duyệt mọi trang, desktop + mobile
```

## Bật tích hợp

- **AI:** đặt `OPENROUTER_API_KEY` trong `.env`, khởi động lại là chạy: AI mặc định bật, cap 40 USD/tháng. Không có màn hình quản lý: model, provider, `max_tokens` nằm ở `AI_FEATURE_DEFAULTS` trong `apps/api/src/core/ai.ts` và migration; dừng khẩn cấp hoặc đổi cap bằng cách sửa bảng `AiPolicy`. Không có key: hỏi đáp chỉ trả đoạn trong tài liệu, kịch bản báo AI chưa sẵn sàng. Tài liệu tải lên ở `/hoi-dap` không cần duyệt: OCR và lập chỉ mục chạy ở worker, nên cần worker đang chạy. Ảnh gửi trong chat lưu ở `FILE_STORAGE_DIR/chat`, chỉ chủ hội thoại xem được.
- **SMS/Zalo:** chưa có nhà cung cấp. `smsAdapter` trong `src/worker.ts` là chỗ cắm. Khách có tài khoản nhận nhắc lịch trong web, chưa đọc trước giờ hẹn 3 tiếng thì sinh việc gọi; khách không có tài khoản chuyển thẳng thành việc gọi. Web push cần HTTPS, chưa làm. Khi có OTP nên xác thực số lúc đăng ký: hiện dùng thử đăng ký rồi đăng nhập vẫn có thể dò số đã có tài khoản, mới chỉ giới hạn tần suất.
- **Kênh mạng xã hội:** Admin → Kênh mạng xã hội để thêm, sửa, xóa kênh và nhập khoá API. Worker cập nhật số liệu mỗi giờ (tên, người theo dõi, bài đăng, lượt thích). Facebook và Instagram dùng Page access token (`pages_read_engagement`, thêm `instagram_basic` cho Instagram); YouTube dùng API key; TikTok dùng client key, client secret và refresh token (`user.info.basic`, `user.info.profile`, `user.info.stats`), refresh token phải lấy từ một lần cấp quyền OAuth ngoài hệ thống vì trang này chưa có màn hình đăng nhập TikTok. Khoá được mã hoá bằng `CHANNEL_SECRET_KEY` trong `.env`; khoá này không nằm trong bản backup DB, mất thì phải nhập lại khoá API. Facebook có thêm quyền `pages_messaging` thì worker đọc hộp thư Messenger mỗi phút (Conversations API, không cần webhook nên không cần HTTPS công khai; lần đầu lấy 7 ngày gần nhất): người nhắn mới thành hồ sơ khách nguồn Facebook kèm cơ hội và việc "Liên hệ lần đầu", danh tính lưu PSID, tên, ảnh đại diện và link hội thoại; mọi tin nhắn của khách và của trang ghi vào lịch sử trao đổi, không trùng. Không tự gộp với khách đã có (BR-005). Thiếu quyền thì trang Kênh báo lỗi và 15 phút mới thử lại. Hệ thống chưa gửi tin: nhân viên vẫn trả lời trên Facebook (DEC-10), nút "Mở hội thoại" ở hồ sơ khách dẫn tới đúng cuộc trò chuyện.

## Triển khai hiện tại

**Dịch vụ và sao lưu (14/11/2026):** `bash scripts/systemd/install.sh` đã cài các unit `systemd --user` (tài khoản đã bật linger). `clinic.target` tự chạy DB, API, worker, web khi máy khởi động và tự chạy lại khi tiến trình lỗi; `clinic-backup.timer` sao lưu lúc 02:30 mỗi ngày, giữ 14 ngày. Chuyển bản đang chạy từ `run.sh` sang systemd: `bash scripts/run.sh stop && systemctl --user start clinic.target`. Sau đó không dùng `run.sh start` nữa vì sẽ trùng cổng. Xem trạng thái: `systemctl --user status clinic.target`, log: `journalctl --user -u clinic-api`.

Web: `http://10.144.13.112:8765` (mạng nội bộ, HTTP chưa mã hoá). Cấu hình `WEB_HOST`, `WEB_PORT` trong `.env`. UFW cần mở 8765/tcp cho dải nội bộ:

```bash
sudo ufw allow proto tcp from 10.0.0.0/8 to 10.144.13.112 port 8765 comment 'Clinic web internal'
```

## Đưa ra Internet (chưa thực hiện)

Máy hiện tại đang chạy hệ thống OCR ở cổng 80, nên chưa sửa nginx. Khi có domain: thêm server block riêng, bật HTTPS, đặt `COOKIE_SECURE=true`, proxy về `127.0.0.1:3100` với `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`.

## Trước khi dùng dữ liệu thật

1. Cấu hình `BACKUP_REMOTE` (lịch chạy hằng ngày đã có), lưu `.data/backup.key` và `CHANNEL_SECRET_KEY` ngoài máy và diễn tập khôi phục trên máy sạch. Bản hiện tại là dump theo lịch, chưa đạt RPO ≤ 1 giờ nếu không chạy mỗi giờ.
2. Đã có service tự khởi động lại (`scripts/systemd/`); cần chuyển bản đang chạy sang systemd như mục Triển khai hiện tại.
3. Thay danh mục dịch vụ, giá, giờ làm, nội dung tri thức minh hoạ bằng dữ liệu phòng khám đã duyệt; chốt các quyết định DEC-01..16.
4. Rà pháp lý dữ liệu sức khoẻ, thông báo riêng tư và điều khoản provider AI/SMS.
