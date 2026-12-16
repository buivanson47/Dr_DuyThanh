# Bộ thiết kế giao diện Dr. Duy Thanh

Ngày thiết kế: 05/11/2026. Cập nhật bố cục: 06/11/2026. Trạng thái: đã xuất 39 ảnh thiết kế, chưa triển khai ứng dụng hoặc chatbot thật.

**Lưu ý 14/11/2026:** ứng dụng đã được triển khai sau ngày thiết kế và giao diện thật đã khác nhiều so với các ảnh này (bố cục nội bộ đơn giản hơn, khu bác sĩ còn ba mục, không còn các màn duyệt tri thức, KPI chốt kỳ, quản lý model AI, chăm sóc & recall). Bộ ảnh chỉ còn giá trị tham khảo nhận diện.

## Xem nhanh

- [00-NHAN_DIEN_VA_COMPONENTS.png](00-NHAN_DIEN_VA_COMPONENTS.png): ảnh nguồn, màu, font và UI components.
- [01-TONG_QUAN_KHACH_HANG.png](01-TONG_QUAN_KHACH_HANG.png): 5 trang Khách hàng.
- [02-TONG_QUAN_NHAN_VIEN.png](02-TONG_QUAN_NHAN_VIEN.png): 10 ảnh Nhân viên, gồm các tab kho tri thức/chatbot trong cùng mục Hỏi đáp & tư vấn.
- [03-TONG_QUAN_BAC_SI.png](03-TONG_QUAN_BAC_SI.png): 7 ảnh Bác sĩ, gồm các tab duyệt tri thức/chatbot trong cùng mục Hỏi đáp & tư vấn.
- [04-TONG_QUAN_ADMIN.png](04-TONG_QUAN_ADMIN.png): 8 trang Admin.

## 1. Phạm vi bàn giao

Chỉ ảnh PNG và tài liệu thiết kế; không tạo frontend/backend, không thay đổi prototype hoặc hồ sơ nghiệp vụ hiện có. Các ảnh được render như bản vẽ giao diện tĩnh; dữ liệu người dùng, lịch, tiền và KPI đều là dữ liệu minh họa, không phải dữ liệu bệnh nhân hoặc chỉ số thực tế.

Thiết kế bám [Nghiệp vụ theo role](../../TAI_LIEU_NGHIEP_VU_THEO_ROLE.md), nhưng áp dụng quyết định mới: nhân viên tư vấn trên Facebook/TikTok; hệ thống quản lý khách, lịch, task và lịch sử đồng bộ. Không thiết kế inbox gửi tin thay nền tảng gốc.

**Cập nhật 06/11/2026:** nghiệp vụ đã chốt ba role Admin, Nhân viên, Khách hàng; các ảnh dưới đây được vẽ trước quyết định này và chưa vẽ lại. Khi đọc: màn BS-xx là khu vực bác sĩ của Admin bác sĩ; màn AD-02 không còn bước gán nhóm nhân viên; cổng khách cần thêm màn đăng ký/đăng nhập/liên kết hồ sơ, thông báo và nhắc lịch (UC-KH-01, UC-KH-11), khuyến mại (UC-KH-12) mà hiện chưa có ảnh.

## 2. Nhận diện và mức xác minh

Nguồn nhận diện duy nhất: [441214245_122093762702331630_3540729249946602887_n.png](441214245_122093762702331630_3540729249946602887_n.png), tệp người dùng cung cấp. Giữ nguyên ảnh gốc; logo và chân dung trong mockup được cắt từ ảnh này. Không truy cập Facebook thêm sau yêu cầu của người dùng.

- Ảnh nguồn thể hiện xanh ngọc đậm, trắng ngà, champagne, tên DR. DUY THANH dạng serif và bác sĩ áo trắng.
- Bảng màu phía dưới là màu thiết kế lấy cảm hứng từ ảnh, không phải brand guideline được bác sĩ xác nhận.
- Không lấy ảnh bệnh nhân/trước-sau/ca điều trị để trang trí. Các tuyên bố kinh nghiệm/số khách trong ảnh nguồn là tài liệu tham chiếu, không phải thông tin được kiểm chứng.
- Facebook giữ trạng thái cần xác minh loại tài khoản/quyền API; TikTok chưa kết nối. Lịch sử đồng bộ minh họa không phải dữ liệu API thật.
- Hotline 0369308333 là thông tin tham khảo từ trao đổi trước, cần phòng khám xác nhận; lịch, địa điểm, dịch vụ và giá trong ảnh đều minh họa.

| Token | Màu đề xuất | Dùng cho |
| --- | --- | --- |
| Brand | #0D5B56 | Nút chính, nhấn điều hướng, chi tiết nhận diện |
| Brand dark | #032F32 | Logo chữ/rail nội bộ, điểm nhấn chữ |
| Mint | #E8F4EF | Trạng thái chọn và nền nhẹ |
| Ivory | #FFF7E8 | Chữ thương hiệu trên nền tối |
| Champagne | #C6AF7A | Đường nhấn, nhãn thương hiệu; không dùng chữ nhỏ thiếu tương phản |
| Canvas | #F5F7F6 | Nền làm việc sáng |
| Surface | #FFFFFF | Bảng, form và nội dung chính |
| Text | #20332F | Nội dung và số liệu |
| Muted | #6C7C76 | Metadata/nhãn phụ |
| Border | #DFE7E3 | Phân vùng, đường bảng |
| Info | #326F9D | Kênh Facebook và thông tin |
| Warning | #966122 | Chờ rà/xác minh/quá hạn cần xử lý |
| Danger | #A44646 | Lỗi, từ chối, cảnh báo |

Typography đề xuất: Be Vietnam Pro cho giao diện tiếng Việt; Prata cho tên thương hiệu/tiêu đề nhận diện khách hàng. Không dùng tiêu đề marketing lớn trong dashboard; không letter spacing âm. Bảng/form dày vừa đủ, nút và badge ổn định kích thước, bán kính tối đa 8px. Icon từ Lucide, không tự vẽ SVG minh họa.

## 3. Danh mục màn hình desktop

30 ảnh desktop đã xuất, rộng 1440px, gồm các trạng thái tab của cùng trang. Danh mục ảnh và kích thước thực tế ở mục 7; chụp toàn trang nên chiều cao thay đổi theo nội dung.

| Mã | Role | Màn hình | Nghiệp vụ chính |
| --- | --- | --- | --- |
| KH-01 | Khách hàng | Đặt lịch tư vấn | UC-KH-03: nhu cầu/ngày/giờ/liên hệ, request chờ xác nhận, không tự chốt mổ |
| KH-02 | Khách hàng | Lịch của tôi và chuẩn bị trước khám | UC-KH-04/UC-KH-10: lịch đúng chủ thể, đổi/hủy, form/checklist tự khai |
| KH-03 | Khách hàng | Chăm sóc và tài liệu | UC-KH-05/UC-KH-07/UC-KH-08: bản đã công bố, tái khám, phản hồi chuyển bác sĩ |
| KH-04 | Khách hàng | Báo giá, thanh toán và yêu cầu hỗ trợ | UC-KH-06/UC-KH-09: cọc/thực thu/còn lại, hoàn là yêu cầu riêng, không trả tiền giả |
| KH-05 | Khách hàng | Tài khoản và quyền riêng tư | UC-KH-01/UC-KH-02/UC-KH-09: liên kết/xác minh, consent riêng, session/yêu cầu dữ liệu |
| NV-01 | Nhân viên | Việc hôm nay | UC-NV-01/UC-NV-10/UC-NV-11: task/ca/bàn giao, SLA và KPI cá nhân |
| NV-02 | Nhân viên | CRM và cơ hội | UC-NV-02/UC-NV-04: contact khác nhu cầu, source/owner/next action |
| NV-03 | Nhân viên | Chi tiết khách và lịch sử đồng bộ | UC-NV-03/UC-NV-04: timeline từ nền tảng, attribution chưa rõ, mở hội thoại gốc; không composer gửi tin |
| NV-04 | Nhân viên | Lịch, check-in và chuẩn bị | UC-NV-05/UC-NV-06/UC-NV-13: xác nhận slot, hàng đợi, phần hành chính/clinical readiness tách |
| NV-05 | Nhân viên | Chăm sóc, recall và case | UC-NV-07/UC-NV-08: owner/deadline/outcome, ack bác sĩ và next action |
| NV-06 | Nhân viên | Thu ngân và đối soát | UC-NV-09/UC-NV-10: thu/cọc/chứng từ, refund pending, người duyệt độc lập |
| NV-07 | Nhân viên | AI nội bộ và nội dung | UC-NV-12: OpenRouter/nguồn duyệt/nháp, bác sĩ duyệt tuyên bố chuyên môn; không auto-chat |
| NV-08 | Nhân viên | Danh sách chờ và vật tư theo ca | UC-NV-14/UC-NV-15: offer có hạn không là booking; source/ref vật tư, P1 có gate |
| BS-01 | Bác sĩ | Hôm nay và hàng đợi | UC-BS-01/UC-BS-09: lịch cá nhân, case chờ ack và việc hồ sơ tồn |
| BS-02 | Bác sĩ | Lần khám và hồ sơ nguồn | UC-BS-02/UC-BS-07/UC-BS-10: reference, dữ liệu tự khai/chưa rà, bản gốc/amendment, không copy vào sale note |
| BS-03 | Bác sĩ | Kế hoạch dịch vụ và checklist | UC-BS-03/UC-BS-04: clinical approval, nguồn lực/cơ sở/consent, thực hiện khác check-in/paid |
| BS-04 | Bác sĩ | Case chuyên môn và kế hoạch tái khám | UC-BS-05/UC-BS-06: ack người thật, plan/version/owner/deadline, không bot xử trí |
| BS-05 | Bác sĩ | Duyệt tài liệu và công việc còn thiếu | UC-BS-08/UC-BS-10: review theo version, sửa trọng yếu duyệt lại, hồ sơ/recall tồn |
| AD-01 | Admin | Tổng quan vận hành | UC-AD-11: nguồn/cohort/việc cần quyết định, tài chính quản trị không là kế toán pháp định |
| AD-02 | Admin | Nhân sự, quyền và ca | UC-AD-02/UC-AD-06: đúng ba role, khóa/thu hồi/bàn giao |
| AD-03 | Admin | Dịch vụ, nguồn lực và biểu mẫu | UC-AD-01/UC-AD-04/UC-AD-14: policy/version, lịch bác sĩ, template/readiness, admin không duyệt y khoa |
| AD-04 | Admin | Phê duyệt tài chính | UC-AD-05: cọc/dòng tiền/hoàn khác nhau, request/duyệt theo cá nhân, đối soát |
| AD-05 | Admin | KPI và chốt kỳ | UC-AD-07: definition/source/cohort/mẫu số, giải trình/snapshot; không tự gán người gửi khi API thiếu |
| AD-06 | Admin | Kênh và đồng bộ | UC-AD-03/UC-AD-08: xác minh Page/profile/TikTok API, inbound/outbound/lag/errors, không giả trạng thái đã kết nối |
| AD-07 | Admin | OpenRouter, nguồn và nội dung | UC-AD-09/UC-AD-10: allowlist/budget/retention, corpus/reviewer, không key hoặc bệnh án/ảnh trong prompt |
| AD-08 | Admin | Nhật ký hệ thống | UC-AD-13: thao tác của nhân viên, bác sĩ và tài khoản khác, có bộ lọc, chỉ xem. Ảnh thiết kế là bản cũ |

| Mã bổ sung | Role | Màn hình | Nghiệp vụ chính |
| --- | --- | --- | --- |
| NV-09 | Nhân viên | Hỏi đáp & tư vấn: tab Kho tri thức | UC-NV-12: bộ nguồn y khoa ban đầu, PDF/DOCX, version/OCR/review/index, không tự duyệt y khoa |
| NV-10 | Nhân viên | Hỏi đáp & tư vấn: tab Hỏi đáp | UC-NV-12: trả lời có nguồn/version/trang hoặc mục, người rà rồi gửi ở Facebook/TikTok |
| BS-06 | Bác sĩ | Hỏi đáp & tư vấn: tab Cập nhật / chờ duyệt | UC-BS-08: tải nguồn, rà bản mới, duyệt/từ chối/thu hồi, phạm vi và hạn hiệu lực |
| BS-07 | Bác sĩ | Hỏi đáp & tư vấn: tab Hỏi đáp | UC-BS-08: nguồn trong quyền, mở citation, rà chuyên môn trước tư vấn |

## 4. Mobile và ảnh tổng quan

- Mobile: đặt tư vấn Khách, việc hôm nay Nhân viên, hàng đợi Bác sĩ, tổng quan Admin.
- Một ảnh bảng nhận diện/UI components và bốn ảnh contact sheet theo role để so sánh toàn bộ trang.
- Viewport desktop 1440 x 1024; mobile 390 x 844. Ảnh toàn trang gồm nội dung cuộn, kích thước thực tế ở mục 7. Có 4 bản mobile đại diện, chưa là bộ mobile của mọi trang.
- Khách ưu tiên nội dung và form trực tiếp; internal ưu tiên navigation ổn định, bảng/task/calendar, không landing page hay hero marketing.

## 5. Kiểm tra đã thực hiện

- Nhận diện từ ảnh bác sĩ, không dùng màu xanh Facebook làm màu thương hiệu.
- Render một trang trước, kiểm tra ảnh bác sĩ/font/icon/layout rồi mới xuất cả bộ.
- Đọc lại 39 PNG để kiểm tra định dạng/chiều rộng/pixel không trống; font và ảnh đã tải, document/control được kiểm tra không tràn ngang.
- Xem trực tiếp mẫu desktop/mobile, kho tri thức/chatbot/duyệt tài liệu; sửa metadata dính tên và calendar sai hàng giờ. Kiểm tra tự động không thay usability/accessibility hoặc kiểm tra mọi tình huống chữ dài.
- Kiểm tra màn hình kênh không hứa TikTok hoặc Facebook profile đã có API; lịch request không tự confirmed; user không ký y khoa, không full medical record ở role sale/content; AI chỉ nháp.
- Tên tài liệu/citation/câu trả lời trong ảnh đều minh họa; chưa nạp kho y khoa thật, chạy AI/API/OpenRouter/UAT hoặc restore drill.

## 6. Ranh giới sử dụng

Đây là bản thiết kế để bác sĩ/quản lý/nhân viên duyệt bố cục và hành trình. Các nút, biểu đồ, số liệu, sự kiện đồng bộ và giao dịch trong PNG không phải chức năng đã hoạt động. Cổng khách đầy đủ, hồ sơ số, ảnh y khoa, waitlist và vật tư có phần P1/gate như tài liệu nghiệp vụ. Sau duyệt thiết kế mới triển khai code và kiểm thử quyền/API thật.

### 6.1. Luồng AI được chọn

Sidebar của Nhân viên/Bác sĩ chỉ có một mục **Hỏi đáp & tư vấn**. Các tab bên trong là **Hỏi đáp**, **Kho tri thức**, **Cập nhật / chờ duyệt**, **Lịch sử**. NV-09/NV-10 và BS-06/BS-07 là ảnh của những trạng thái tab trong cùng mục, không phải các trang kho tri thức riêng. Quyền xem/cập nhật/duyệt vẫn tách theo cá nhân và role.

Khách chưa dùng chatbot trực tiếp. Bác sĩ/nhân viên hỏi nội bộ, xem nguồn/chỉnh nháp rồi tư vấn tại Facebook/TikTok; chatbot không tự gửi tin.

1. Bộ nguồn ban đầu: tài liệu y khoa liên quan phòng khám, hướng dẫn chuyên ngành và SOP có quyền sử dụng; bác sĩ rà trước công bố.
2. Cập nhật: bác sĩ/nhân viên có quyền tải PDF/DOCX, bổ sung metadata/nguồn/version, rà OCR và gửi duyệt. Không bệnh án/ảnh/định danh khách trong kho chung.
3. Duyệt: bác sĩ duyệt y khoa đúng bản, phạm vi và hiệu lực; Admin vận hành quản trị quyền/hạ tầng, không thay bác sĩ duyệt chuyên môn.
4. Sử dụng: lập chỉ mục và kiểm tra thành công rồi mới dùng bản mới. Thu hồi/hết hiệu lực loại khỏi retrieval/cache, không chờ bản thay thế.
5. Hỏi đáp RAG qua OpenRouter: trả lời từ đoạn nguồn trong quyền, có tài liệu/version/trang hoặc mục. Không cần huấn luyện lại model mỗi lần sửa tài liệu.
6. Không đủ/mâu thuẫn nguồn hoặc cần đánh giá y khoa cá nhân: chuyển bác sĩ, không suy đoán/chẩn đoán/kê đơn/chốt thủ thuật.

## 7. Danh mục ảnh đã lưu

| Ảnh PNG | Kích thước |
| --- | --- |
| [KH-01-dat-lich-tu-van.png](KH-01-dat-lich-tu-van.png) | 1440 x 1136 |
| [KH-02-lich-va-chuan-bi.png](KH-02-lich-va-chuan-bi.png) | 1440 x 1143 |
| [KH-03-cham-soc-va-tai-lieu.png](KH-03-cham-soc-va-tai-lieu.png) | 1440 x 1118 |
| [KH-04-thanh-toan-va-ho-tro.png](KH-04-thanh-toan-va-ho-tro.png) | 1440 x 1056 |
| [KH-05-tai-khoan-va-rieng-tu.png](KH-05-tai-khoan-va-rieng-tu.png) | 1440 x 1024 |
| [NV-01-viec-hom-nay.png](NV-01-viec-hom-nay.png) | 1440 x 1024 |
| [NV-02-crm-va-co-hoi.png](NV-02-crm-va-co-hoi.png) | 1440 x 1024 |
| [NV-03-chi-tiet-khach-va-dong-bo.png](NV-03-chi-tiet-khach-va-dong-bo.png) | 1440 x 1196 |
| [NV-04-lich-check-in-chuan-bi.png](NV-04-lich-check-in-chuan-bi.png) | 1440 x 1024 |
| [NV-05-cham-soc-recall-case.png](NV-05-cham-soc-recall-case.png) | 1440 x 1070 |
| [NV-06-thu-ngan-doi-soat.png](NV-06-thu-ngan-doi-soat.png) | 1440 x 1024 |
| [NV-07-ai-noi-bo-noi-dung.png](NV-07-ai-noi-bo-noi-dung.png) | 1440 x 1121 |
| [NV-08-danh-sach-cho-vat-tu.png](NV-08-danh-sach-cho-vat-tu.png) | 1440 x 1041 |
| [NV-09-kho-tri-thuc-tai-tai-lieu.png](NV-09-kho-tri-thuc-tai-tai-lieu.png) | 1440 x 1335 |
| [NV-10-chatbot-hoi-dap-tu-van.png](NV-10-chatbot-hoi-dap-tu-van.png) | 1440 x 1103 |
| [BS-01-hom-nay-hang-doi.png](BS-01-hom-nay-hang-doi.png) | 1440 x 1024 |
| [BS-02-lan-kham-ho-so-nguon.png](BS-02-lan-kham-ho-so-nguon.png) | 1440 x 1116 |
| [BS-03-ke-hoach-checklist.png](BS-03-ke-hoach-checklist.png) | 1440 x 1024 |
| [BS-04-case-ke-hoach-tai-kham.png](BS-04-case-ke-hoach-tai-kham.png) | 1440 x 1114 |
| [BS-05-duyet-tai-lieu-viec-ton.png](BS-05-duyet-tai-lieu-viec-ton.png) | 1440 x 1024 |
| [BS-06-duyet-cap-nhat-tri-thuc.png](BS-06-duyet-cap-nhat-tri-thuc.png) | 1440 x 1161 |
| [BS-07-chatbot-hoi-dap-tu-van.png](BS-07-chatbot-hoi-dap-tu-van.png) | 1440 x 1103 |
| [AD-01-tong-quan-van-hanh.png](AD-01-tong-quan-van-hanh.png) | 1440 x 1024 |
| [AD-02-nhan-su-quyen-ca.png](AD-02-nhan-su-quyen-ca.png) | 1440 x 1024 |
| [AD-03-dich-vu-nguon-luc-bieu-mau.png](AD-03-dich-vu-nguon-luc-bieu-mau.png) | 1440 x 1024 |
| [AD-04-phe-duyet-tai-chinh.png](AD-04-phe-duyet-tai-chinh.png) | 1440 x 1024 |
| [AD-05-kpi-chot-ky.png](AD-05-kpi-chot-ky.png) | 1440 x 1024 |
| [AD-06-kenh-dong-bo.png](AD-06-kenh-dong-bo.png) | 1440 x 1127 |
| [AD-07-openrouter-nguon-noi-dung.png](AD-07-openrouter-nguon-noi-dung.png) | 1440 x 1249 |
| [AD-08-audit-rieng-tu-phuc-hoi.png](AD-08-audit-rieng-tu-phuc-hoi.png) | 1440 x 1032 |
| [KH-01-dat-lich-tu-van-mobile.png](KH-01-dat-lich-tu-van-mobile.png) | 390 x 1060 |
| [NV-01-viec-hom-nay-mobile.png](NV-01-viec-hom-nay-mobile.png) | 390 x 956 |
| [BS-01-hom-nay-hang-doi-mobile.png](BS-01-hom-nay-hang-doi-mobile.png) | 390 x 950 |
| [AD-01-tong-quan-van-hanh-mobile.png](AD-01-tong-quan-van-hanh-mobile.png) | 390 x 954 |
| [00-NHAN_DIEN_VA_COMPONENTS.png](00-NHAN_DIEN_VA_COMPONENTS.png) | 1440 x 1024 |
| [01-TONG_QUAN_KHACH_HANG.png](01-TONG_QUAN_KHACH_HANG.png) | 1800 x 2258 |
| [02-TONG_QUAN_NHAN_VIEN.png](02-TONG_QUAN_NHAN_VIEN.png) | 1800 x 3821 |
| [03-TONG_QUAN_BAC_SI.png](03-TONG_QUAN_BAC_SI.png) | 1800 x 3026 |
| [04-TONG_QUAN_ADMIN.png](04-TONG_QUAN_ADMIN.png) | 1800 x 2984 |