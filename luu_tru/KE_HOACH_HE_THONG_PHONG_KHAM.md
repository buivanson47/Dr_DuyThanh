# Đặc tả và kế hoạch triển khai hệ thống phòng khám Hoàng Duy Thanh

Ngày: 05/11/2026. Phiên bản: 1.1 sau khảo sát sản phẩm. Trạng thái: đề xuất để chốt phạm vi, không phải báo giá hoặc xác nhận tuân thủ pháp lý.

**Lưu ý 14/11/2026:** đây là bản kế hoạch viết trước khi làm. Hệ thống đã chạy và nhiều quyết định đã đổi (ba role, bỏ MFA, bỏ KPI chốt kỳ, bỏ duyệt tri thức, bỏ import/export, tự gộp khách trùng số). Trạng thái hiện tại xem [README](../README.md) và mục "Thay đổi sau bản 1.2" đầu [tài liệu nghiệp vụ](../TAI_LIEU_NGHIEP_VU_THEO_ROLE.md).

## 1. Đề xuất tổng thể

Xây một web quản trị nội bộ và một trang đặt lịch công khai cho một phòng khám trước. Lõi là CRM, lịch, chăm sóc, thu tiền và vận hành. AI qua OpenRouter hỗ trợ nhân viên, không thay bác sĩ và không là nơi lưu hồ sơ gốc.

Ba luồng phải chạy thật:

1. Khách từ fanpage/web/điện thoại -> tiếp nhận -> giao người phụ trách -> tư vấn -> lịch tư vấn.
2. Xác nhận lịch -> chuẩn bị hành chính/checklist -> nhắc lịch -> check-in/hàng đợi -> bác sĩ quyết định tại nguồn hồ sơ chính -> kế hoạch dịch vụ/reference -> thu/cọc/đối soát.
3. Dịch vụ được xác nhận hoàn tất -> chăm sóc theo hướng dẫn đã duyệt -> tái khám -> chuyển bác sĩ khi cần.

Khởi đầu bằng modular monolith: một backend chia module, worker riêng nhưng cùng codebase; không microservices, Kubernetes, model tự huấn luyện hoặc chatbot tự tư vấn phẫu thuật.

Giả định dự toán cần xác nhận: một cơ sở, 10-20 tài khoản nội bộ, 1-3 fanpage, khoảng 1.000-3.000 lead mới/tháng, khoảng 20 người dùng đồng thời. Thông tin nhân sự, địa chỉ, dịch vụ và doanh thu trong các demo không được coi là dữ liệu thật.

Phải xác nhận nơi thực hiện từng dịch vụ và phạm vi hoạt động được phép. Nếu phẫu thuật tại bệnh viện/cơ sở liên kết, phần mềm quản lý lịch, bàn giao và tài liệu được phép lưu, không mặc định phòng khám được thực hiện mọi dịch vụ tại chỗ.

### 1.1. Quyết định sau khảo sát sản phẩm

Đã đối chiếu tài liệu chính thức của NanoSoft, TDental, FPT.eHospital, Cliniko, Pabau, Jane, Aesthetic Record và OpenEMR; mức bằng chứng và nguồn ở [Báo cáo khảo sát](KHAO_SAT_VA_TOI_UU_HE_THONG.md). Chưa trial/demo có tài khoản, chưa báo giá, chưa xác minh chức năng trên dữ liệu phòng khám.

- Học lõi gọn và API/export từ Cliniko; intake/chuẩn bị trước khám từ Jane/Pabau; kết nối ảnh/hồ sơ/thu từ Pabau/Aesthetic Record; tiến trình điều trị/công nợ từ TDental; ranh giới HIS từ eHospital.
- Không sao chép auto-book mọi treatment, AI chẩn đoán hay tuyên bố HIPAA/GDPR thành yêu cầu hoặc bảo đảm tại Việt Nam. Pabau inventory công bố giới hạn với lot/expiry cấp bệnh viện; truy vết implant/vật tư phải khảo sát riêng.
- **Mặc định tự xây lõi vận hành trên server thuê riêng**, giữ nguồn hồ sơ pháp định đang được phê duyệt; tích hợp phần mềm y khoa khi cần. OpenEMR là ứng viên PoC tự host, không thay stack mặc định chỉ vì miễn phí license.
- SaaS quốc tế là benchmark, chưa được xác nhận tự host. Không coi domain riêng là hosting riêng; mua SaaS chỉ khi người sở hữu đồng ý thay yêu cầu này và điều kiện dữ liệu phù hợp.
- Ưu tiên giảm nhập trùng, chuẩn bị buổi khám, việc hồ sơ/recall còn thiếu và đối soát hơn chatbot tự động/KPI thưởng/content sâu. Mọi module có người nghiệm thu, source of truth và fallback.

## 2. Đối chiếu bản HTML Claude

[index.html](index.html) là prototype để trao đổi UX, chưa phải ứng dụng quản lý dùng được với dữ liệu thật.

| Phần demo | Hiện trạng trong code | Yêu cầu khi triển khai |
| --- | --- | --- |
| CRM/lịch/chăm sóc | Mảng `DB` trong JavaScript; thao tác sửa dữ liệu trên browser | Backend, database, transaction, audit, đồng bộ đa người dùng |
| Lưu trạng thái | `window.storage` đặc thù môi trường artifact, lỗi bị nuốt; chỉ lưu một phần trạng thái | Lưu ở database; reload và đăng nhập thiết bị khác không mất dữ liệu |
| Khách/lịch mới | Thêm vào mảng; không lưu bản ghi mới bền vững | API tạo bản ghi, validation, kiểm tra trùng và trả kết quả rõ |
| AI | Browser gọi Anthropic, không có cơ chế auth API production; lỗi thì hiện fallback mẫu | Browser -> backend AI gateway -> OpenRouter; không lộ key; phân biệt lỗi và template |
| Nháp cho khách | `draft` gọi job chăm sóc chung lấy khách đầu tiên; `remind` lấy lịch ngày mai thay vì lịch được bấm | Truyền contact/appointment/task ID cụ thể; kiểm tra đúng người trước soạn/gửi |
| Nhắc hẹn | Soạn văn bản, không tích hợp gửi hoặc callback | SMS/Zalo/Meta đúng điều kiện, queue, retry, status và task gọi khi thất bại |
| Chăm sóc | Có nút tạo việc sau trạng thái đã đến; không có sự kiện hoàn tất dịch vụ thật | Tách check-in và service_completed; chỉ sinh task sau sự kiện phù hợp, chống tạo trùng |
| Phễu | So sánh số người đang ở từng trạng thái rồi gọi chênh lệch là khách rơi | Tách snapshot pipeline và conversion funnel theo cohort/lịch sử chuyển bước |
| KPI | Số liệu mẫu; một công thức v/t cho cả chỉ số tốt khi giảm; mục tiêu 0 không xử lý đúng | Metric definitions, chiều chỉ số, kỳ, cỡ mẫu, nguồn và người duyệt |
| Tài chính | Tổng số mẫu, chưa có chứng từ/cọc/hoàn/đối soát | Dữ liệu từ giao dịch, tách dòng tiền và doanh thu, điều chỉnh có dấu vết |
| Nhân sự/SOP/media | Danh sách và số mẫu; chưa có quản lý/chốt phiên bản đầy đủ | CRUD phù hợp, workflow duyệt, phân quyền, tài liệu có phiên bản |
| Bảo mật/fanpage | Không có auth/permission/audit/backend hoặc webhook Meta | Bắt buộc bổ sung trước dữ liệu thật |
| Chuyên ngành | Phần lớn dịch vụ da liễu, liệu trình và KTV | Thiết kế theo tư vấn thẩm mỹ, điều kiện phẫu thuật, cơ sở thực hiện, hậu phẫu và tái khám |

Không sửa prototype này thành production bằng cách thêm API key. Dùng nó để thử 4 màn hình chính với nhân viên; chỉ tái sử dụng bố cục/thành phần phù hợp. Các phí và mốc 90 ngày trong demo là đề xuất tư vấn vận hành, không phải ước lượng lập trình toàn bộ phần mềm.

## 3. Vai trò và phân quyền

Mô hình role chính thức được chốt lại ngày 06/11/2026 thành **Admin, Nhân viên, Khách hàng**. Nghiệp vụ và ma trận quyền chi tiết lấy [Tài liệu nghiệp vụ theo role](../TAI_LIEU_NGHIEP_VU_THEO_ROLE.md) làm nguồn chính. Bác sĩ Thanh và người phát triển hệ thống đều là Admin, cùng có quyền cao nhất; bác sĩ là người dùng chính, người phát triển chỉ dự phòng và vận hành khi cần. Lễ tân, CSKH, thu ngân, điều dưỡng hỗ trợ và content dùng chung một bộ quyền Nhân viên.

Quyền kiểm tra ở backend theo chức năng, trường dữ liệu và chủ thể dữ liệu của khách. Mọi thao tác đều truy vết được theo cá nhân. Cổng khách đăng nhập được đã nằm trong thiết kế và mở khi có domain công khai và HTTPS; liên kết lịch bảo mật vẫn dùng được cho khách không có tài khoản. Hồ sơ chuyên môn số vẫn là P1 có điều kiện.

| Role | Quyền | Giới hạn |
| --- | --- | --- |
| Admin (bác sĩ, người phát triển) | Mọi chức năng; xem, thêm, sửa, xóa mọi đối tượng | Giao dịch chốt, hồ sơ chuyên môn chốt và audit không xóa được; người phát triển thao tác chuyên môn khi dự phòng phải có lý do, ghi đúng người, không thành chữ ký bác sĩ |
| Nhân viên | Khách hàng, lịch, check-in, chăm sóc, task, thu/cọc, đề nghị hoàn, đối soát, nội dung, tri thức | Không duyệt chuyên môn, không duyệt tài chính, không xóa, không export hàng loạt, không vào cấu hình/nhân sự/audit; ảnh nhạy cảm theo phân công ca |
| Khách hàng | Đăng nhập, theo dõi và đăng ký lịch, nhận nhắc lịch, nhận khuyến mại nếu đồng ý | Chỉ dữ liệu đã xác minh của mình; không xem nội bộ; chưa có cổng bệnh án ở MVP |

Không dùng MFA (đã chốt 07/11/2026): mọi tài khoản đăng nhập bằng mật khẩu và mã captcha, có giới hạn số lần sai. Audit sửa/gộp/xuất dữ liệu, phân khách, thay quyền, tài chính, duyệt nội dung và đọc/tải ảnh nhạy cảm. Thu hồi session khi nghỉ việc; không chỉ khóa nút ở giao diện.

## 4. Phạm vi tính năng

P0: trước khi chạy thật. P1: sau pilot. P2: để sau khi chứng minh nhu cầu. P0 có điều kiện chỉ bật khi đủ điều kiện, không chặn module độc lập.

| Module | P0: MVP | P1 | P2 |
| --- | --- | --- | --- |
| CRM | Hồ sơ, nhiều cơ hội/khách, nguồn, nhu cầu, người phụ trách, pipeline, lịch sử, nhắc việc, tìm kiếm, import có kiểm tra trùng | Phân khúc, campaign, attribution nhiều điểm chạm | Chấm lead dự đoán, đa chi nhánh |
| Lịch | Lịch bác sĩ/nguồn lực/ca nghỉ, đặt nội bộ, yêu cầu web, xác nhận/đổi/hủy/no-show/check-in | Danh sách chờ, ca mổ nhiều nguồn lực, cọc online, calendar sync | Tối ưu lịch bằng dự báo |
| Nhắc/chăm sóc | Một kênh giao dịch thực tế, template duyệt, queue/retry/status, consent, task gọi, tái khám theo chỉ định | Zalo OA/ZNS nếu đủ điều kiện, CSAT, journey có opt-in | Chiến dịch nhiều kênh sâu |
| Fanpage | PoC một page; inbox nhận/gửi/giao người/liên kết CRM khi đủ quyền, cảnh báo, handover | Nhiều page, comment/private reply, Lead Ads, Instagram | TikTok inbox nếu API/tài khoản thực sự được cấp |
| Chuẩn bị trước khám | Form hành chính tối thiểu/link bảo mật, checklist/owner/mục thiếu, rà tại quầy, version/ACL | Intake y khoa/consent sau gate, form builder nếu chứng minh cần | Bộ mẫu đa chuyên khoa sâu |
| Chuyên môn | Hàng đợi, reference nguồn hồ sơ chính, checklist vận hành/việc còn thiếu, task/recall theo bác sĩ; không thay bệnh án pháp định | Hồ sơ chuyên môn phiên bản, tiền sử/dị ứng, consent điều trị, ảnh trước/sau sau gate pháp lý/bảo mật | EMR/kê đơn/kết nối bệnh viện đầy đủ |
| Vật tư | Chốt nguồn/quy trình hiện hành và reference ca khi bắt buộc truy vết; không tự xây kho P0 | Vật tư thực dùng theo ca, lô/hạn/serial khi áp dụng sau khảo sát; reserve/consume/adjustment/recall | ERP/kho thuốc/chuỗi cung ứng đầy đủ |
| Tài chính | Danh mục/bảng giá, báo giá, cọc, thu/hoàn, công nợ đơn giản, đối soát ngày | Chi phí trực tiếp, hoa hồng, hóa đơn điện tử, doanh thu theo quy tắc | Kế toán tổng hợp, thuế, BHYT |
| Nhân sự | Hồ sơ, vai trò, ca trực, nghỉ phép cơ bản, giao việc | Chấm công, KPI có duyệt/chốt kỳ, xuất lương/hoa hồng | Payroll/thuế/bảo hiểm hoàn chỉnh |
| Dashboard/KPI | Định nghĩa/nguồn metric, dashboard vận hành, báo cáo theo phụ trách | Mục tiêu/trọng số/giải trình, scorecard, báo cáo management | BI/dự báo sâu |
| AI | FAQ nội bộ từ tài liệu duyệt, kịch bản/brief; nháp có người duyệt và đủ điều kiện dữ liệu | Tóm tắt, phân loại, auto-FAQ whitelist sau nghiệm thu | Voicebot, agent phức tạp, phân tích ảnh |
| Nội dung/SOP | Mẫu/brief, tài liệu và duyệt đơn giản | Lịch nội dung, quản lý kênh, tài sản có consent, SOP phiên bản/đào tạo | Đăng hàng loạt/analytics tùy API |
| Nền tảng | Auth/quyền/audit, cấu hình, backup ngoài máy, restore thử, cảnh báo, consent | Retention tự động, quy trình quyền chủ thể dữ liệu | HA nhiều máy khi cần SLA cao |

### 4.1. CRM và nguồn khách

- Tách contact, cơ hội bán hàng và đợt dịch vụ. Một người có thể quay lại nhiều lần, không ghi đè nhu cầu cũ thành hồ sơ mới.
- Nhiều cơ hội trên cùng contact thuộc mô hình dữ liệu P0; segmentation/attribution sâu mới P1. Form/link và nhận khách tại quầy tái sử dụng dữ liệu đã xác minh trong quyền, không buộc nhập lại mọi trường.
- Tối thiểu: mã khách, tên hiển thị, điện thoại nếu có, channel identity, nguồn đầu/nguồn gần nhất, dịch vụ quan tâm, chủ lead, trạng thái, lần liên hệ tiếp, consent và lịch sử.
- Pipeline: mới -> đã liên hệ -> đang tư vấn -> đã hẹn -> đã đến -> đã chốt -> đã thực hiện -> chăm sóc. Có nhánh chưa liên hệ được/hẹn lại/mất cơ hội và lý do.
- Trạng thái cơ hội độc lập với trạng thái lịch và trạng thái chuyên môn. Thay đổi tự động phải có điều kiện/audit rõ.
- ID người dùng Meta gắn với page/platform; không gộp cùng tên hay coi ID trên hai page là định danh chung. Điện thoại được chuẩn hóa/xác minh; số dùng chung phải xử lý riêng.
- Gộp khách cần nhân viên duyệt, chuyển liên kết có dấu vết và cách sửa gộp sai. Import có preview, mapping cột, lỗi từng dòng và báo cáo kết quả.
- Fanpage lead chưa cho điện thoại vẫn có thể được tiếp nhận bằng channel identity; không bắt mất lead vì form yêu cầu điện thoại. Không lấy số từ profile bằng suy đoán.
- Không thu CCCD/ảnh giấy tờ ở bước marketing nếu chưa có nhu cầu xử lý hợp pháp và cần thiết.

### 4.2. Đặt lịch và lịch phẫu thuật

- Trang công khai đặt yêu cầu tư vấn: dịch vụ quan tâm, ngày/slot, tên, điện thoại, kênh xác nhận và thông báo riêng tư. Marketing là lựa chọn riêng.
- MVP dùng yêu cầu chờ xác nhận; không thông báo đã đặt chắc chắn chỉ vì gửi form. Không hiển thị dữ liệu khách khác.
- Trạng thái: requested -> confirmed -> checked_in -> in_progress -> completed; cancelled/no_show/declined/expired theo rule riêng. Chỗ giữ tạm cần quy tắc hết hạn rõ.
- Kiểm tra ca bác sĩ, ngày nghỉ, thời lượng/buffer, phòng/thiết bị. Chống interval overlap ở database bằng transaction/constraint/khóa phù hợp, không chỉ ở UI.
- Lưu UTC, hiển thị Asia/Ho_Chi_Minh; kiểm tra ngày quá khứ, giới hạn giờ làm, lịch sát giờ, đổi người thực hiện và history.
- Khách không tự chốt lịch mổ. Nhân sự có thẩm quyền duyệt sau checklist chuyên môn, consent và nguồn lực/cơ sở phù hợp; AI không tự đánh dấu đủ điều kiện.
- Liên kết đổi/hủy/xác nhận dùng token ngẫu nhiên có hạn, có thể thu hồi; OTP cho thao tác cần mức xác thực cao. ID tăng dần/số điện thoại không là bằng chứng quyền.
- Rate limit/chống bot, giới hạn yêu cầu, nhật ký chuyển lịch. Với tiền cọc online P1, xử lý payment webhook/dedup và đối soát; không dựa vào trang redirect để ghi nhận đã trả.
- P1 waitlist tư vấn staff-assisted: entry có bác sĩ/loại/cơ sở/khoảng thời gian/owner, consent liên hệ và policy ưu tiên. Offer có hạn, không tự giữ slot; accepted phải recheck/confirm transaction. Giới hạn gửi, rút/hết hạn/lịch đã được nhận có outcome; không tự offer lịch mổ hay broadcast toàn danh sách.

### 4.3. Nhắc lịch và hậu phẫu

- Mẫu ban đầu: xác nhận lúc lịch được duyệt, nhắc 24 giờ/2 giờ trước hẹn nếu phù hợp; cấu hình theo loại hẹn và được phòng khám chốt.
- Chọn SMS qua provider đủ điều kiện hoặc Zalo OA/ZNS đã được duyệt làm kênh giao dịch đầu tiên. Email bổ sung; không phụ thuộc Messenger cho lịch nhiều ngày sau.
- Tin có template version, mục đích, consent/cơ sở xử lý phù hợp, appointment version, trạng thái và provider ID. Không đưa tên thủ thuật/chi tiết y khoa nhạy cảm lên màn hình khóa.
- Đổi/hủy lịch phải vô hiệu job cũ; worker kiểm tra lại version/status/quyền gửi trước khi gửi. Dedup theo lịch/version/loại nhắc/kênh.
- Phân biệt queued, provider_accepted, delivered nếu có callback, failed và unknown. API thành công không đồng nghĩa khách đã nhận/đọc.
- Retry có backoff/giới hạn; timeout không rõ kết quả cần đối chiếu/idempotency provider, không mù quáng gửi lại. Kênh lỗi/không đủ điều kiện tạo task gọi; không tự chuyển kênh chưa được phép.
- Tách service_completed khỏi check-in; chỉ sinh chăm sóc khi dịch vụ thực sự được xác nhận hoàn tất, chống tạo trùng. Không dùng mốc 1-7-30 cho mọi dịch vụ.
- Mốc chăm sóc, tái khám và hướng dẫn hậu phẫu do bác sĩ chốt theo dịch vụ/ca. Hệ thống nhắc và ghi nhận; câu hỏi về triệu chứng/biến chứng chuyển bác sĩ theo quy trình, không để AI quyết định xử trí.
- Hỗ trợ opt-out, giờ yên lặng, marketing riêng, lý do hoãn/từ chối và người phụ trách task.
- Recall theo chỉ định có owner, hạn, outcome và next action. Hủy/no-show tái khám/không liên hệ được không tự kết thúc theo dõi; đã gửi tin không là bác sĩ đã ack hoặc case đã giải quyết. Automation recall P1, task và worklist P0.

### 4.4. Hồ sơ, ảnh và consent

- MVP là công cụ vận hành, không tuyên bố thay bệnh án/đơn thuốc/chữ ký pháp định. Nếu cần hồ sơ chuyên môn ngay, nâng phạm vi và qua gate trước dữ liệu thật.
- Sau gate: hồ sơ từng lần khám, bác sĩ phụ trách, thời gian/phiên bản, tiền sử/dị ứng, chỉ định và kế hoạch theo dõi. Bản chốt không ghi đè, sửa bằng bổ sung có dấu vết.
- Consent điều trị, xử lý dữ liệu, marketing, dùng ảnh trước/sau là các mục đích riêng. Lưu nội dung/phiên bản, thời điểm, phạm vi và trạng thái rút lại; tick-box/upload không tự thay chữ ký pháp định.
- Ảnh gắn đợt dịch vụ/ngày/loại ảnh/quyền; bản truyền thông cần consent và phê duyệt riêng. Content không có quyền xem ảnh gốc mặc định.
- Storage private, signed URL ngắn hạn sau kiểm tra quyền, audit đọc/tải; không URL public hoặc gửi link file bệnh nhân cho AI tự tải.
- Kiểm tra loại/kích thước file, quét malware với tài liệu upload; loại metadata không cần thiết ở bản truyền thông.
- Retention/xóa/rút consent phải xét nghĩa vụ lưu hồ sơ/chứng từ. Không hard-delete mọi dữ liệu và backup bằng một nút.
- Ảnh P1 nên có protocol do bác sĩ duyệt: đúng khách/episode/thời điểm/vùng/góc, timeline so sánh và tách bản gốc/bản truyền thông; không để before-after của hai đợt khác nhau làm bằng chứng sai. Chưa gửi ảnh tới OpenRouter.

### 4.5. Thu tiền và nhân sự

- Tách báo giá, cọc, khoản thu, hoàn tiền, dịch vụ đã thực hiện và doanh thu ghi nhận. Tổng tiền cọc không là doanh thu hoàn thành.
- Thu/hoàn có chứng từ, mã provider nếu có, người thực hiện, phương thức và lý do. Giao dịch chốt sửa bằng điều chỉnh, không xóa; giảm giá/hoàn theo hạn mức duyệt.
- Đối soát ngày/ca và chênh lệch; phần kế toán thuế/hóa đơn giữ ở phần mềm chuyên dụng hoặc tích hợp sau.
- Nhân sự cần hồ sơ, ca, nghỉ phép và task trước. Chọn một nguồn chấm công nếu cần; chưa tự viết payroll/thuế/bảo hiểm.
- Dashboard tài chính ghi rõ là quản trị, phân biệt dòng tiền/doanh thu và không gọi doanh thu trừ vài chi phí mẫu là lợi nhuận ròng.

### 4.6. Chuẩn bị buổi khám và công việc còn thiếu

- P0 dùng form hành chính tối thiểu hoặc nhập tại quầy, link đúng subject/appointment có hạn; không form builder tổng quát, không medical history/ảnh ở ô ghi chú để né gate.
- Template/submission/review có version/nguồn/người khai; submitted không verified. Nhân viên rà hành chính, bác sĩ rà chuyên môn khi đủ gate; nhân viên chỉ thấy trạng thái phần chuyên môn, không nội dung ngoài quyền.
- Checklist có item/owner/deadline/evidence; readiness hành chính và chuyên môn độc lập với booking/payment. Thay trọng yếu phải rà lại theo policy, không một tick ready thay mọi điều kiện ca.
- Bác sĩ có lịch/hàng đợi, worklist hồ sơ chưa đủ/reference, case và recall từ pilot đầu; hoàn thiện ở nguồn chính được phê duyệt, không copy bệnh án vào ghi chú CRM.
- Thiếu thông tin có task/next action và người nhận, fallback tại quầy; không auto-hủy mọi lịch vì khách chưa điền form. Module y khoa vẫn có gate riêng.
- Nếu có implant/thuốc/vật tư bắt buộc truy vết: quy trình và nguồn chính phải đáp ứng trước ca thật. P1 module vật tư chỉ thay/tích hợp khi đã chứng minh mapping/lô/đơn vị/actual usage và đối soát; paid/check-in không tự consume.

## 5. KPI đo được và không chấm sai

Đo thử ít nhất 2-4 tuần trước khi dùng cho thưởng/phạt; cỡ mẫu ít phải hiển thị chưa đủ dữ liệu. Chốt định nghĩa lead hợp lệ, cohort, thời gian theo dõi và quy tắc chủ lead/hoa hồng khi chuyển giao.

| Nhóm | Chỉ số gợi ý | Quy tắc |
| --- | --- | --- |
| Trực page/telesale | Lead phản hồi đúng SLA; median phản hồi của người; lịch xác nhận/lead hợp lệ | SLA theo ca/giờ làm, bot acknowledgement không là tư vấn của người; spam/trùng loại có lý do |
| Sale offline | Khách đến/lịch xác nhận; chốt/khách đã đến; thực thu theo attribution | Theo cohort, loại đổi lịch/hủy/hoàn và dịch vụ chưa thực hiện đúng quy tắc |
| CSKH/điều dưỡng | Task đúng hạn; tái khám/khách đến hạn; CSAT và số phản hồi | Không phạt vì khách từ chối; AI không chấm chất lượng điều trị |
| Content/edit/quay | Đầu việc duyệt đúng hạn; vòng sửa; lead hợp lệ theo campaign nếu có nguồn | View/like chỉ tham khảo, không tự gán doanh thu từ view |
| Quản lý/kế toán | Đối soát đúng hạn; chênh lệch chưa xử lý; tồn task/SLA | Lấy từ chứng từ/event, không nhận xét AI |
| Lễ tân/bác sĩ vận hành | Chuẩn bị hành chính trước hẹn, thời gian chờ arrived -> in_progress, việc hồ sơ/recall còn tồn | Phân loại hẹn, mẫu số và phần thiếu; không dùng làm điểm chất lượng điều trị hoặc thúc bác sĩ chốt hồ sơ thiếu |

Với chỉ số càng cao càng tốt có thể dùng điểm = min(120, 100 x thực tế/mục tiêu). Chỉ số càng thấp càng tốt cần quy tắc riêng; mục tiêu 0 phải có cách chấm riêng, không chia cho 0. Trọng số tổng 100%, chính sách có hiệu lực trước kỳ, snapshot khi chốt, người duyệt và quyền giải trình/điều chỉnh.

Phễu conversion phải dùng cùng nhóm khách và lịch sử chuyển bước, cửa sổ thời gian, quy tắc quay lại; số đang ở từng trạng thái chỉ là pipeline snapshot. AI chỉ giải thích metric đã được backend tính, không tự chấm lương/thưởng hoặc chạy SQL tùy ý.

## 6. AI qua OpenRouter

### 6.1. Use case

| Tác vụ | Đầu ra | Kiểm soát |
| --- | --- | --- |
| Hỏi đáp tri thức nội bộ | Bác sĩ/nhân viên hỏi chatbot từ tài liệu y khoa liên quan phòng khám và SOP đã duyệt, có nguồn/version/trang hoặc mục | ACL theo người hỏi; thiếu/mâu thuẫn nguồn thì chuyển bác sĩ, không tự kết luận |
| Kịch bản/brief | Hook, lời thoại, shot list, caption, CTA và phiên bản | Content duyệt; bác sĩ duyệt tuyên bố chuyên môn; không cam kết kết quả |
| Nháp trả lời khách | Câu trả lời từ kho tri thức, có trích nguồn, được bác sĩ/nhân viên rà | Người phụ trách gửi trên Facebook/TikTok; không tự gửi, không tư vấn y khoa cá nhân tự động |
| Tóm tắt hội thoại P1 | Nhu cầu, điều đã trao đổi, task, nguồn | Phạm vi quyền, người kiểm tra; không là bệnh án |
| Auto-FAQ P1 | Giờ làm, địa chỉ, quy trình đặt tư vấn hoặc chuyển người | Whitelist chủ đề, policy kênh, disclosure, kill switch, nghiệm thu trước |
| Báo cáo P1 | Diễn giải các metric tổng hợp | Số liệu do backend tính, có kỳ/nguồn/định nghĩa |

Không triển khai AI chẩn đoán, đánh giá ảnh/biến chứng, kê đơn, quyết định đủ điều kiện mổ, tự sửa bệnh án, chốt lịch mổ, hoàn tiền hoặc gửi quảng cáo trong đợt đầu.

### 6.2. Luồng kỹ thuật

1. Backend xác thực, kiểm tra quyền/mục đích/use case.
2. Lấy dữ liệu tối thiểu, mask định danh bằng placeholder; mapping giữ nội bộ. Redaction không bảo đảm ẩn danh vì chat tự do vẫn có thể nhận diện người.
3. Retrieval tài liệu được duyệt và còn hiệu lực, lọc ACL trước retrieval; FAQ công khai tách SOP nội bộ. Bắt đầu full-text/template; pgvector chỉ khi bài test chứng minh cần.
4. AI gateway chọn model/provider allowlist, áp timeout/retry/concurrency/budget và gọi OpenRouter bằng key server-side.
5. Validate JSON/schema/rule, nguồn và evidence; thiếu dữ liệu để null. Điện thoại/ngày giờ xác minh bằng parser và người, không tin model tự sửa.
6. Lưu nháp/đề xuất. Gửi tin, tạo lịch, sửa CRM phải qua API nghiệp vụ kiểm tra lại quyền/version, không cho model quyền ghi tùy ý.
7. Log model/provider/prompt version/token/chi phí/latency/status/feedback; không log prompt/bệnh án thô. Draft cần lưu có quyền và retention riêng.

Inbox/tài liệu là dữ liệu không tin cậy, không được thành system instruction. Không cho model tool URL/SQL/gửi tin tùy ý; kiểm thử prompt injection. Sửa/xóa tài liệu phải cập nhật index/embedding; quyền áp cả retrieval và truy cập nguồn.

### 6.2.1. Kho tri thức và chatbot nội bộ

Bổ sung theo lựa chọn ngày 05/11/2026: bác sĩ/nhân viên hỏi chatbot rồi rà câu trả lời để tư vấn cho khách trên Facebook/TikTok. Không đưa chatbot khách tự hỏi hoặc tự gửi tin vào phạm vi thiết kế hiện tại.

Theo bố cục cập nhật 06/11/2026, kho tri thức được đặt ngay trong **Hỏi đáp & tư vấn**, không có mục kho riêng ở sidebar. Trang chung có tab Hỏi đáp, Kho tri thức, Cập nhật / chờ duyệt và Lịch sử; vẫn áp quyền nguồn và thẩm quyền duyệt riêng.

1. Dựng bộ nguồn ban đầu từ tài liệu y khoa liên quan phạm vi phòng khám, hướng dẫn chuyên ngành và SOP có quyền sử dụng. Bác sĩ rà tính phù hợp, hiệu lực và nội dung trước công bố; không nạp bệnh án/ảnh/định danh khách vào kho nguồn chung.
2. Bác sĩ hoặc nhân viên được cấp quyền tải PDF/DOCX hoặc đề xuất cập nhật có nguồn/quyền sử dụng/chủ đề/version/phạm vi và hạn rà lại. Quét tệp, trích xuất/OCR và đối chiếu nội dung; tệp lỗi không đưa vào hỏi đáp.
3. Nội dung y khoa mới hoặc sửa trọng yếu cần bác sĩ có thẩm quyền duyệt đúng phiên bản. Nhân viên được bổ sung nhưng không tự công bố y khoa; Admin vận hành quản trị quyền/hạ tầng, không thay bác sĩ duyệt chuyên môn.
4. Lập chỉ mục sau duyệt, kiểm tra truy xuất/vị trí nguồn rồi mới chuyển bản sử dụng. Bản cũ chỉ tiếp tục khi còn hiệu lực; thu hồi/hết hiệu lực phải loại khỏi retrieval/cache ngay, không chờ bản thay thế. Giữ lịch sử theo policy.
5. Chatbot dùng RAG: truy xuất đoạn nguồn hiệu lực theo ACL, gọi OpenRouter, trả câu trả lời kèm tài liệu/version/trang hoặc mục. Cập nhật nguồn/index không phải huấn luyện lại model mỗi lần; full-text hoặc vector được chọn bằng đánh giá thực tế.
6. Người hỏi xem nguồn/chỉnh nháp, chuyển bác sĩ khi vượt phạm vi rồi gửi tại hội thoại gốc. Không dùng nháp để tự chẩn đoán/kê đơn/chốt thủ thuật. Nguồn thiếu/mâu thuẫn, prompt injection, lỗi provider hoặc vượt budget phải dừng suy đoán.

Gate bổ sung: bản chưa duyệt/lỗi index/thu hồi không được dùng; citation mở đúng đoạn/version trong quyền; cập nhật không làm rò nguồn chỉ bác sĩ; câu hỏi y khoa cá nhân chuyển người phụ trách. Đây là tiêu chí nghiệm thu tương lai, chưa là kết quả kiểm thử chatbot thật.

### 6.3. Dữ liệu và lựa chọn provider

- Benchmark 2-3 model trả phí bằng tình huống tiếng Việt đã lọc hoặc tổng hợp; model nhỏ cho phân loại/trích xuất, mạnh hơn cho kịch bản. Cấu hình theo use case, pin version khi khả thi; không dùng model miễn phí/chưa rõ policy cho dữ liệu khách.
- OpenRouter là trung gian tới provider model. VPS tại Việt Nam không có nghĩa dữ liệu AI ở Việt Nam. Rà điều khoản/DPA, nơi xử lý, retention, nhà cung cấp phụ và nghĩa vụ chuyển dữ liệu ra nước ngoài trước dữ liệu cá nhân.
- MVP không gửi ảnh/bệnh án/số điện thoại nguyên bản tới model. Không trích xuất chat cá nhân bằng AI; nhân viên tự nhập nhu cầu, vẫn làm được AI content/FAQ không chứa hồ sơ.
- Theo tài liệu đã kiểm tra, có `provider.data_collection = "deny"`, `provider.zdr = true`, `only` và kiểm soát fallback. Cấu hình account/guardrail và request theo policy, kiểm tra endpoint cụ thể; một cờ không là chứng nhận tuân thủ.
- Tài liệu hiện nêu Safety Retention endpoint có thể vẫn đủ điều kiện khi `zdr: true` nếu settings cho phép. Khi cần không lưu prompt/response, kiểm tra **ZDR only**, policy provider và request thử; không hạ tiêu chuẩn khi provider lỗi.
- ZDR không mặc định bao phủ tool backend. Không bật web search/server tools cho dữ liệu bệnh nhân khi chưa đánh giá; embedding API bên ngoài cũng cần cùng gate dữ liệu.
- Cap tháng/người/tác vụ, token input/output, cảnh báo 50%/80%, chặn 100%; fallback chỉ trong danh sách đáp ứng policy và cap. AI lỗi/hết tiền thì soạn tay, CRM/lịch vẫn chạy.

### 6.4. Gate nghiệm thu AI

Bộ tối thiểu 100 tình huống: FAQ có/không nguồn, giá hết hiệu lực, mâu thuẫn, thiếu trường, nhầm khách/lịch, prompt injection, dữ liệu cá nhân, câu hỏi chuyên môn, outage và budget. Chấm đúng thông tin/nguồn, không bịa, không vượt quyền, không hành động trái phép, thời gian/chi phí.

Auto-FAQ chỉ bật khi đạt mục tiêu chất lượng phòng khám duyệt và tất cả tình huống an toàn trọng yếu trong bộ test xử lý đúng; không coi kết quả test là bảo đảm tuyệt đối. Review mẫu hằng tuần, human review cho y khoa, kill switch từng page/use case, regression khi đổi prompt/model.

## 7. Fanpage: tích hợp thực tế

### 7.1. Luồng

1. Phòng khám sở hữu Page/Business/app hoặc quyền bàn giao. Admin cấp quyền qua flow chính thức; không scraping bằng cookie/tài khoản cá nhân.
2. PoC một page từ tuần 1, dùng khách ngoài nhóm tester để kiểm tra nhận/gửi thật, quyền và access level.
3. Webhook xác minh challenge/chữ ký `X-Hub-Signature-256` trên raw body, kiểm tra page, ghi sự kiện bền vững và trả nhanh; worker xử lý nặng.
4. Dedup external message ID theo page; xử lý retry, echo, out-of-order, callback và attachment hết hạn.
5. Tạo channel contact/liên kết CRM, giao hội thoại; parser/AI đủ điều kiện đề xuất nhu cầu, không tự sửa trường nhạy cảm.
6. Người tiếp quản thì bot dừng; quy tắc mở lại rõ. Mọi tin đi qua policy gate kiểm tra timestamp/sự kiện mở cửa sổ, loại tin, permission và opt-out.
7. Token bị thu hồi/mất quyền/rate limit có cảnh báo; nhân viên tiếp tục bằng Meta Business Suite. Không mặc định mọi sự kiện bỏ lỡ đều lấy lại được.

### 7.2. Những giới hạn không được hứa quá

- Overview Meta khảo sát liệt kê Page access token và các quyền theo flow Facebook Login for Business như `pages_show_list`, `pages_manage_metadata`, `pages_messaging`, `pages_read_engagement`, `business_management`. Chọn đúng quyền của flow/version thực tế, không xin mọi quyền theo thói quen.
- App Review/Advanced Access/Business Verification tùy use case, quyền và access level; có ngoại lệ own-page trong tài liệu. Không mặc định mọi app đều phải duyệt hoặc own-page luôn đủ quyền cho khách thật: PoC với người không có role và dashboard app mới quyết định.
- Standard messaging thường 24 giờ; tài liệu hiện có trường hợp nhắn lần đầu sau Click-to-Messenger/Direct ad có thể tới 7 ngày. Không áp 7 ngày cho mọi lead hoặc nhầm với Human Agent.
- Ngoài cửa sổ chỉ gửi bằng cơ chế/use case được phép và đủ điều kiện hiện hành. Không dùng Human Agent tag cho bot/marketing; không dựa vào tag chưa kiểm chứng để nhắc lịch dài ngày.
- Page-scoped ID không tự cho số điện thoại hoặc định danh chung nhiều page; khách phải cung cấp/xác minh thông tin khi cần.
- Không cam kết kéo toàn bộ inbox cũ hoặc dữ liệu mọi page. Comment/private reply và Lead Ads là tích hợp riêng, có quyền/policy riêng; để P1.
- Instagram chỉ sau PoC và chọn đúng API/login flow/tài khoản professional. TikTok inbox không cam kết nếu chưa được cấp API phù hợp.
- Nếu direct Meta bị chặn/chậm, dùng Business Suite + nhập lead thủ công hoặc connector có API/webhook chính thức và điều khoản phù hợp; CRM/lịch không chờ tích hợp.

## 8. Kiến trúc và dữ liệu

### 8.1. Stack mặc định

| Thành phần | Đề xuất |
| --- | --- |
| Web nội bộ + booking | Next.js + TypeScript, responsive, UI library nhất quán |
| Backend | NestJS + TypeScript, REST/OpenAPI, module nghiệp vụ, worker cùng codebase |
| Database | PostgreSQL, ORM Prisma nếu phù hợp; constraint nâng cao dùng SQL migration khi cần |
| Job | Redis + BullMQ; Postgres outbox/job state là nguồn bền vững |
| Tài liệu | Full-text PostgreSQL, pgvector nếu cần; chưa cần vector DB riêng |
| File | S3-compatible private storage phù hợp yêu cầu dữ liệu, backup độc lập |
| AI | Backend gateway/adapter -> OpenRouter |
| Tích hợp | Adapter Meta, SMS/Zalo/email; secrets server-side |
| Deploy | Ubuntu LTS, Docker Compose, Caddy hoặc Nginx, TLS |
| Test/monitor | Unit/integration, Playwright E2E, uptime/errors/metrics đã lọc PII |

Nếu đã mạnh Django/FastAPI hoặc stack khác, ưu tiên năng lực hiện có hơn đổi công nghệ. Đề xuất trên dành cho đội TypeScript; không phải yêu cầu bắt buộc. Không cần GPU khi gọi OpenRouter.

```mermaid
flowchart LR
    Staff[Web nhan vien] --> Proxy[TLS proxy]
    Guest[Trang dat lich] --> Proxy
    Proxy --> Web[Next.js]
    Web --> API[Backend nghiep vu]
    Meta[Meta webhook] --> API
    API --> DB[(PostgreSQL)]
    API --> Files[Private storage]
    DB --> Outbox[Outbox dispatcher]
    Outbox --> Q[Redis queue]
    Q --> Worker[Worker]
    Worker --> DB
    Worker --> Send[SMS / Zalo / Meta]
    Worker --> Gateway[AI gateway + policy]
    Gateway --> OR[OpenRouter]
    OR --> Provider[Provider duoc duyet]
    DB --> Backup[Backup ngoai VPS]
    Files --> Backup
```

Outbox ghi cùng transaction nghiệp vụ rồi đưa sang queue. API và worker có thể cùng VPS nhưng process/container riêng; queue/cache không là nguồn sự thật duy nhất.

### 8.2. Mô hình dữ liệu lõi

- Identity: users, roles, permissions, staff, shifts, sessions.
- CRM: contacts, channel identities, opportunities, assignments, activities, tasks, consents.
- Scheduling: practitioners/resources, availability, appointments/change requests, resource bookings, history; waitlist entries/offers P1.
- Inbox: pages/channels, conversations, messages, webhook receipts, send attempts, handover state.
- Clinic: service catalog, encounter/source references, intake templates/submissions/reviews, checklist items/owners, follow-up/recall tasks; clinical records/media sau gate.
- Materials: reference nguồn hiện hành khi cần; products/units/batch/serial/use/movement nếu P1 được phê duyệt, không invent lô hoặc tự thành sổ kho pháp định.
- Finance: quotes, deposits/payments, refunds, allocations, adjustments, reconciliation sessions.
- KPI: definitions, goals, events/snapshots, period scores, policy versions, approvals.
- AI/content: approved documents/versions/ACL, retrieval index, templates, briefs, drafts, AI runs/reviews.
- Platform: audit, outbox, notification jobs, credential references, retention policies.

Unique cho channel identity và external message ID theo page; FK cho khách/lịch/dịch vụ/thanh toán. Tiền dùng số chính xác/đơn vị tiền nhỏ nhất, không floating point. Audit và chứng từ chốt không cho người dùng thường sửa; ID khó đoán không thay kiểm tra quyền.

### 8.3. Nguồn chính, API và khả năng chuyển hệ thống

| Dữ liệu | Nguồn chính P0 | Ràng buộc |
| --- | --- | --- |
| Contact/cơ hội/lịch/task | Lõi custom sau migration được duyệt | Mapping ID ngoài, một bên ghi chính; không gộp bằng tên hoặc ghi song song vô hạn |
| Bệnh án/kết luận/chữ ký | Nguồn hiện hành được bác sĩ/phòng khám phê duyệt | Lõi lưu reference/status tối thiểu và bàn giao, không ghi bệnh án vào CRM |
| Thu/cọc/hoàn | Sổ quản trị được đối soát, bằng chứng thu/provider khi có | Idempotent reference, quy trình chênh lệch; không tự thay kế toán pháp định |
| Hóa đơn/kế toán/vật tư bắt buộc | Phần mềm/chứng từ/quy trình hiện hành được chọn | Reference/mapping và đối chiếu; muốn chuyển nguồn cần PoC và gate |
| Chăm sóc/recall | Plan/template bác sĩ phê duyệt tại nguồn phù hợp | Version/owner/deadline/outcome; task không thay kết luận chuyên môn |

Contract tích hợp cần endpoint/quyền, pagination/timezone/rate limit, retries/idempotency, mapping/source lineage và export. Cliniko đã có tài liệu API cụ thể; với vendor khác chưa đọc đủ thì phải yêu cầu chứng minh, không mặc định có webhook hoặc xuất được mọi file/consent. OpenEMR self-host cần PoC tiếng Việt/quyền/upgrade, rà GPL và tính phù hợp địa phương; không đọc/ghi trực tiếp DB vendor để vượt API.

Export theo quyền/mục đích phải giữ ID/quan hệ/version/consent/reference và file trong phạm vi hợp pháp; thử import lại mẫu và đối chiếu, không chỉ nút tải CSV tên-số. Giữ stack modular monolith; chỉ thêm adapter khi có nguồn ngoài được chốt, không xây bus/microservices vì bảng benchmark nhiều module.

## 9. Server riêng, domain và vận hành

- Khởi đầu VPS riêng cho phòng khám khoảng 4 vCPU/8 GB RAM/100-160 GB SSD; đây là cấu hình thử phải đo tải, storage tăng theo ảnh/file/log. Chọn region/provider theo dữ liệu, hỗ trợ và độ trễ.
- Domain do phòng khám sở hữu, MFA/tự gia hạn; mẫu `app.<domain>` cho nội bộ, `booking.<domain>` cho khách. Chưa mua hoặc cấu hình domain/server trong giai đoạn lập kế hoạch này.
- Staging tách, dữ liệu tổng hợp; PostgreSQL/Redis không public Internet, SSH key/hạn chế IP hoặc VPN, firewall, update, secrets không commit git.
- TLS, cookie secure/httpOnly, CSRF phù hợp session, CORS allowlist, rate limit, upload validation, revoke session, log rotate và giới hạn tài nguyên worker.
- Volume persistent; outbox cho phép phục hồi queue. CI chạy test/build, migration tương thích, backup trước thay đổi lớn, health check, rollback image; rollback schema có phương án riêng.
- Backup database mã hóa ngoài VPS/tách account/quyền. Mục tiêu pilot RPO <= 1 giờ cần base backup + WAL/PITR hoặc tương đương, không chỉ dump hằng ngày.
- File có versioning/replication/backup độc lập; giữ khóa giải mã và cấu hình phục hồi. Snapshot cùng nhà cung cấp không là backup độc lập duy nhất.
- RTO mục tiêu <= 4 giờ; chỉ cam kết RPO/RTO sau restore drill sang môi trường sạch đo được. Retention theo loại dữ liệu và yêu cầu pháp lý, không một thời hạn cho mọi thứ.
- Một VPS là điểm lỗi đơn, không hứa HA. Có lịch/phiếu tiếp nhận dự phòng được kiểm soát, Business Suite và quy trình đối soát khi hệ thống down; HA mở rộng theo SLA/ngân sách.
- Chỉ định người trực cảnh báo token, worker, disk, backup, certificate, chi phí API; thuê VPS không bao gồm tự động vận hành ứng dụng.

## 10. Gate bảo mật và pháp lý

Đây không phải ý kiến pháp lý. Cần rà văn bản Việt Nam có hiệu lực lúc go-live về dữ liệu cá nhân/dữ liệu sức khỏe, khám chữa bệnh, bệnh án, quảng cáo y tế, chứng từ và chuyển dữ liệu ra nước ngoài. Không chỉ dựa vào consent hoặc một văn bản cũ.

1. Xác định tổ chức chịu trách nhiệm, mục đích/căn cứ từng loại xử lý, nhà cung cấp phụ; lập inventory luồng Meta/OpenRouter/provider/storage/SMS/Zalo/log/backup, cả ngoài Việt Nam.
2. Có privacy notice, consent đúng mục đích khi cần, đầu mối xử lý yêu cầu tra cứu/chỉnh sửa/rút lại/xóa theo điều kiện luật; xác định nghĩa vụ đánh giá/hồ sơ/thủ tục với tư vấn phù hợp.
3. Bật hồ sơ y khoa/ảnh/người chưa thành niên chỉ sau kiểm tra điều kiện xử lý, đại diện, phân quyền và nơi lưu. Không suy đoán tuổi/đủ điều kiện mổ từ chat.
4. Rà hợp đồng/DPA/policy provider; không đủ điều kiện thì không gửi dữ liệu nhạy cảm, dùng luồng thủ công/tối thiểu định danh.
5. Chốt hồ sơ bản chính, tài liệu vận hành, giá trị ký/duyệt và nghĩa vụ lưu; tick-box không tự thay chữ ký pháp định.
6. Duyệt nội dung quảng cáo và quyền ảnh. MVP không gửi dữ liệu bệnh nhân/tình trạng sức khỏe vào pixel/CAPI hoặc hệ thống quảng cáo; không đặt tracking marketing trên màn hình hồ sơ/form nhạy cảm.
7. Retention/legal hold, xóa index/cache/draft, vòng đời backup và quy trình khi restore để không phục hồi trái phép dữ liệu đã phải hạn chế/xóa.
8. Runbook sự cố: cô lập, thu hồi token/key/session, bảo toàn chứng cứ, xác định phạm vi, phục hồi và rà nghĩa vụ thông báo theo luật/hợp đồng.

Không đưa dữ liệu thật vào prompt lập trình/chat cá nhân/staging/screenshot bug/log công khai. Phòng khám sở hữu domain, repo, hosting, dữ liệu, Meta app và API account; export được dữ liệu/tài liệu và đổi provider. Support truy cập có duyệt/audit, không mặc định dev đọc bệnh án.

## 11. Roadmap khả thi

### Nhân lực và giả định

Một dev full-stack gần toàn thời gian, quản lý làm product owner 3-5 giờ/tuần, bác sĩ và đại diện lễ tân/CSKH phản hồi đều; QA/DevOps/bảo mật bán thời gian ở gate. Nếu chuyên về AI nhưng ít kinh nghiệm web/database/DevOps, cần thêm full-stack hỗ trợ.

Ước lượng 16-20 tuần cho lõi gọn, pilot và P1 chọn lọc với nguồn hồ sơ pháp định hiện hành, không toàn bộ P1/P2. Chuẩn bị hành chính/task hồ sơ/recall được ưu tiên hơn bot/KPI thưởng/content sâu để không cộng toàn bộ tính năng khảo sát vào thời gian cũ. Ngoài giờ có thể 6-9 tháng hoặc hơn; 2 dev có kinh nghiệm và QA có thể nhanh hơn, nhưng phê duyệt ngoài vẫn là phụ thuộc.

Nếu bắt buộc thay EMR, ký/consent y khoa, ảnh và ca nhiều nguồn lực từ ngày đầu: không dùng mốc 16-20 tuần để cam kết. Khung 24-32+ tuần chỉ là dự trù cần ước lượng lại sau discovery/PoC; thêm năng lực full-stack/y khoa/QA/DevOps và ngân sách, hoặc tích hợp nguồn phù hợp thay tự viết. Mọi mở rộng phải có change request được chủ hệ thống duyệt.

| Giai đoạn | Thời gian | Deliverable | Gate |
| --- | --- | --- | --- |
| Khảo sát/PoC | Tuần 1-2 | Ba luồng + BM-01..BM-10 walkthrough, nguồn hồ sơ/vật tư chính, form/checklist tối thiểu, KPI baseline, PoC Meta/OpenRouter tổng hợp, chọn kênh tin | Scope/nguồn/owner/gate được duyệt; biết integration nào dùng thật được |
| CRM/quyền/assignment | Tuần 3-5 | Auth/ba role/audit, contact/nhiều cơ hội/tasks/import, danh mục, bác sĩ/ca và reference model, staging | Permission/import/gộp đúng; khách mới/quay lại không mất nhu cầu; người dùng thử flow |
| Luồng vận hành đầu cuối | Tuần 6-9 | Lịch tư vấn/form hành chính/checklist/check-in/hàng đợi, reference/việc hồ sơ thiếu, task/recall/nhắc một kênh; cọc/thu/hoàn/đối soát tối thiểu | Race/version/đổi-hủy/nhắc/finance/quyền đạt; bác sĩ nhận và handoff; backup/restore lõi trước dữ liệu thật |
| Integration và hardening | Tuần 10-12 | Một page nếu đủ quyền, giao lead/handover; FAQ/kịch bản/nháp khi đủ gate; training/import dry-run/UAT, restore/runbook | Core UAT/security/tài chính đạt; Meta/AI nghiệm thu riêng, không đạt thì để tắt |
| Pilot giám sát | Tuần 13-16 | Một nhóm dịch vụ/vài nhân sự, manual fallback nếu integration trễ; đo nhập trùng/chuẩn bị/chờ/recall/thu/chi phí | Hai tuần dữ liệu ổn định, không lỗi quyền/lịch/đối soát trọng yếu; staff/bác sĩ/admin ký nghiệm thu |
| Mở rộng chọn lọc | Tuần 17-20 | Chọn tối đa 1-2 module theo pilot: waitlist staff-assisted, page thêm hoặc một phần KPI/portal; không toàn bộ P1 | Nhu cầu/ngân sách/owner rõ; hồ sơ/ảnh/vật tư chỉ khi đủ gate và năng lực |

Nếu cần sớm: pilot lõi hạn chế sau gate tuần 9 nếu quyền/lịch/thu/task/backup và quy trình dự phòng đã đạt, dùng Business Suite/nhập lead thủ công, chưa EMR custom và chưa chatbot. Không cần đợi Meta review/AI; đây không phải tự đưa dữ liệu thật vào bản chưa nghiệm thu.

### Những việc làm trong 10 ngày đầu

1. Buổi 90 phút với bác sĩ/quản lý và quan sát lễ tân/CSKH; ghi ba luồng thật, chạy walkthrough khách mới/tái khám/ca hoãn/slot hủy và điểm nhập trùng.
2. Xác nhận dịch vụ/cơ sở thực hiện, bác sĩ/ca trực, cọc/hoàn, chăm sóc/tái khám và trách nhiệm.
3. Inventory Excel/Zalo/phần mềm cũ/ảnh/file, nguồn bệnh án/vật tư chính và mapping/export; lấy mẫu tổng hợp hoặc đã lọc, không đẩy dữ liệu thật lên AI.
4. Chốt P0/P1/P2, quyền, 5-7 metric, lead hợp lệ và product owner duyệt phạm vi.
5. PoC Meta một page với người ngoài role; nhận/gửi/signature/token revoke/policy, chọn fallback.
6. PoC OpenRouter với FAQ công khai/tổng hợp, JSON output, timeout, budget và policy; chưa bệnh án.
7. Báo giá VPS/storage/tin giao dịch, domain/quyền tài khoản; chưa cần máy lớn.
8. Prototype 4 màn hình/workspace: contact/cơ hội, lịch/chuẩn bị/check-in, bác sĩ/hàng đợi/việc tồn, thu/task/recall; thử với staff/bác sĩ trước. Inbox tận dụng prototype và PoC khi đủ quyền.
9. Backlog từng tính năng có acceptance criteria, ưu tiên, chủ nghiệm thu và chi phí; thay scope qua change request.
10. Rà privacy/legal/security; ghi rõ module chưa được bật, tiêu chí và người có quyền bật.

### Pilot và migration

- Chọn một nhóm, backup nguồn, import preview, sample checks/đối chiếu tổng; giữ nguồn cũ read-only theo thời hạn được chốt.
- Chốt nguồn sự thật từng loại dữ liệu; chạy song song kiểm chứng có thời hạn, không ghi hai nơi vô thời hạn.
- Training theo vai trò/ca, người hỗ trợ, review tuần về lead bỏ sót, lịch sai, task trễ, gửi trùng, lệch thu, thời gian nhập.
- Không dùng KPI pilot ngay cho thưởng/phạt. Baseline trước rồi đặt mục tiêu giảm bỏ sót/no-show/thời gian; không hứa tăng doanh thu phần trăm chưa có dữ liệu.
- Rollback vận hành từng module/bot, dùng lịch dự phòng, đối soát/nhập bổ sung có audit; rollback code không xóa dữ liệu phát sinh.
- Ghi baseline và mẫu số: thời gian tạo contact/lịch, trường nhập lại, chuẩn bị hành chính trước hẹn, arrived -> in_progress, việc hồ sơ/recall tồn, no-show theo loại hẹn, lệch thu/gửi trùng. Mục tiêu sau baseline do phòng khám duyệt, không hứa phần trăm tăng doanh thu.
- Chọn P1 từ vấn đề pilot lớn nhất: slot hủy nhiều mới waitlist; khách thực sự cần self-service mới portal; bắt buộc hồ sơ/ảnh thì chốt gate và estimate riêng. KPI thưởng chỉ sau dữ liệu đủ và policy đã công bố.

## 12. Ngân sách tham khảo

Chưa khảo sát báo giá; số dưới là giả định lập ngân sách, cần kiểm tra lúc mua. Chưa VAT, khối lượng media lớn, connector inbox và nhân công bảo trì.

| Hạng mục | Khoảng/tháng |
| --- | --- |
| VPS production | 1,2-3 triệu đồng |
| Storage + backup độc lập | 0,3-1 triệu đồng |
| Monitoring/email cơ bản | 0-0,7 triệu đồng |
| OpenRouter, cap đầu kỳ | 0,5-3 triệu đồng |
| SMS/Zalo giao dịch | 0,3-2 triệu đồng |
| Staging khi cần | 0-0,8 triệu đồng |
| Tổng khoảng giả định | 2,3-10,5 triệu đồng |

Domain dự trù 0,4-1,2 triệu đồng/năm tùy đuôi/gia hạn. Dành khoảng 4-10 triệu đồng/tháng cho hạ tầng/dịch vụ giai đoạn đầu rồi chỉnh theo usage; bảo trì/SLA thuê ngoài cần hợp đồng/ngân sách riêng. Chi phí tin = số tin x đơn giá + phí brandname/template/gói; file tính cả versioning/egress/backup.

AI token cost = tổng theo model của (input tokens/1.000.000 x giá input + output tokens/1.000.000 x giá output), cộng embedding/tools/phí liên quan. Ví dụ giả định 10.000 tác vụ x (3.000 input + 500 output), giá giả định 0,5 USD/triệu input và 2 USD/triệu output thì token cost là 25 USD. Đây chỉ minh họa; model mạnh/context dài/retry/agent có thể cao hơn nhiều. Cap bằng usage/billing thực tế.

Tự làm vẫn có chi phí cơ hội 16-20 tuần full-time cộng bác sĩ/quản lý/QA/DevOps/migration. Ví dụ quy đổi dev 20-35 triệu đồng/tháng trong khoảng 4-5 tháng là 80-175 triệu đồng; hỗ trợ QA/DevOps/rà soát/migration dự trù thêm 15-45 triệu đồng, dự phòng 15-20%. Không phải báo giá thị trường hoặc cam kết chi phí. Thuê ngoài phải báo theo milestone, nghiệm thu, bảo hành/bàn giao; phí tư vấn trong demo không bao gồm mặc định phần mềm này.

So sánh build/mua/tích hợp bằng TCO 36 tháng: xây/tùy biến + license + hạ tầng/AI/tin/backup/egress + migration/training/tích hợp + bảo trì/upgrade/on-call + export/thoát nhà cung cấp, tránh cộng lặp phí đã bao gồm trong gói. Chưa có báo giá vendor trong khảo sát này. OpenEMR miễn license không miễn nội địa hóa/support/security; SaaS có sẵn tính năng không mặc định đáp ứng server riêng hoặc luật Việt Nam. Phạm vi 24-32+ tuần phải lập dự toán mới, không dùng khoảng nhân công 4-5 tháng ở trên.

Ngân sách thấp: cắt auto-bot/payroll/EMR đầy đủ/TikTok/BI trước; không cắt quyền, audit, backup, chống trùng và đối soát.

## 13. Nghiệm thu trước dữ liệu thật

| Nhóm | Kiểm tra |
| --- | --- |
| Quyền | Nhân viên và khách gọi API trực tiếp không xem được trường/ảnh ngoài quyền; export có quyền/audit; revoke session |
| CRM | Import/gộp/nguồn đúng; số dùng chung/ID khác page không gộp bừa; dữ liệu còn sau reload/thiết bị khác |
| Chuẩn bị/handoff | Form đúng subject/version/ACL, submitted không verified; readiness riêng; thiếu có owner/task; bác sĩ nhận hàng đợi/reference mà không copy bệnh án vào CRM |
| Lịch | Hai request cùng slot không trùng; overlap/buffer/nghỉ/multi-resource đúng; đổi/hủy không gửi nhắc cũ |
| Nhắc | Trạng thái không giả delivered, timeout/retry/dedup/opt-out/giờ yên lặng/fallback đúng; đúng khách và đúng lịch |
| Meta | Khách ngoài tester hợp lệ; signature sai chặn; duplicate/echo/out-of-order; token revoke cảnh báo; ngoài cửa sổ chặn |
| AI | Bộ 100 tình huống, không lộ key/dữ liệu bị cấm; đúng khách/lịch; policy fallback/cap; lỗi AI không chặn CRM |
| Tài chính | Cọc/thu/hoàn/điều chỉnh đối chiếu; không đếm tiền hai lần, không xóa chứng từ chốt; dòng tiền/doanh thu tách |
| Hồ sơ/consent | Chỉ bật sau gate; file private/audit đọc/tải; consent riêng, bản chốt không ghi đè |
| Recall/việc tồn | Không mất nhu cầu tái khám khi cancelled/no_show/no_response; outcome/owner/next action và evidence thực, gửi tin không đóng case |
| Waitlist/vật tư P1 | Nếu bật: offer expiry/race/policy đúng; vật tư nguồn/lô/đơn vị/reference và consume idempotent; P0 vẫn có quy trình truy vết bắt buộc hiện hành |
| Migration/exit | Export-import mẫu giữ ID/quan hệ/version/consent/reference/file trong scope; đối chiếu tổng/mẫu, không chỉ CSV tên-số |
| Backup | Restore sạch cả DB/file/key/config; đo RPO/RTO, mất VPS; không chỉ check file backup tồn tại |
| Tải/vận hành | Thử khoảng 20 user theo giả định; mục tiêu p95 CRUD thường < 2 giây trong điều kiện test ghi rõ, AI/file đo riêng; worker restart không mất job |
| Người dùng | Lễ tân/CSKH/kế toán chạy ba luồng; bác sĩ/quản lý ký duyệt; runbook và người hỗ trợ |

Backlog/kiểm thử lấy [Nghiệp vụ theo role](../TAI_LIEU_NGHIEP_VU_THEO_ROLE.md) làm nguồn: 49 use case, 44 quy tắc, 53 kịch bản UAT. BM-01..BM-10 trong báo cáo dùng cho walkthrough vendor/pilot, không thay toàn bộ UAT; P1 chưa bật không là tiêu chí chặn P0. Các kịch bản là tiêu chí tương lai, chưa chạy trên ứng dụng thật.

## 14. Rủi ro và quyết định cần chốt

| Rủi ro | Cách xử lý |
| --- | --- |
| Meta/quyền/policy làm trễ | PoC sớm, adapter riêng, Business Suite/connector, lõi không phụ thuộc |
| Scope tăng liên tục | Một product owner, P0 chốt, change request và milestone |
| Nhân viên không nhập | Ít màn hình, giảm nhập trùng, pilot/training/review theo ca |
| Dữ liệu cũ sai | Import dry-run, mapping, mẫu/đối chiếu, giữ nguồn/history |
| AI bịa/rò dữ liệu | Minimal data, nguồn duyệt, human review, test, kill switch |
| Mất VPS/file/key | Backup độc lập/PITR/restore drill/quản lý khóa |
| KPI thúc spam/chốt sai | SLA/chất lượng/consent cân bằng, cohort/attribution, duyệt trước thưởng |
| Phụ thuộc một dev | Repo/runbook/test/migration, tài khoản phòng khám, hỗ trợ dự phòng |
| Nhầm nguồn hồ sơ/thu/vật tư hoặc ghi hai nơi | Chốt một nguồn chính theo loại, mapping/reference, đối soát và kế hoạch chuyển nguồn; không tạo bản sao y khoa trong CRM |
| Copy tất cả tính năng enterprise vào MVP | Lõi đầu cuối trước, tối đa 1-2 P1; bắt buộc EMR ngay thì đổi scope/estimate/nhân lực, không giữ lời hứa thời gian cũ |

Cần xác nhận trước phần implement tương ứng:

1. Cơ sở, dịch vụ/phạm vi được phép, nơi mổ và trách nhiệm chuyên môn?
2. Nhân sự, lead/lịch/ngày, số page, ai sở hữu Page/Business/app?
3. Kênh nhắc khách thực dùng, OA/brandname/provider hiện có?
4. Dữ liệu cũ/phần mềm/ảnh/file, cần migrate lịch sử tới đâu?
5. Hồ sơ chuyên môn số có bắt buộc ở MVP, đâu là bản chính và ai ký?
6. Cọc/hoàn, kế toán/hóa đơn, KPI/hoa hồng đã có quy tắc chưa?
7. Budget build/vận hành, dev full-time hay ngoài giờ, người full-stack/QA hỗ trợ?
8. Product owner, người nghiệm thu, người trực vận hành?
9. AI nội bộ hay trả lời khách, dữ liệu nào được phép qua provider sau rà soát?
10. Bộ form/checklist tối thiểu, người rà hành chính/y khoa và cách xử lý bản/lịch đã thay?
11. Có cần waitlist; nguồn vật tư bắt buộc và loại cần lô/hạn/serial; nguồn hiện hành đã đáp ứng trước ca chưa?
12. Build/tích hợp nguồn y khoa nào, điều kiện hosting/data/export/upgrade/TCO và người ký quyết định PoC?

## 15. Nguồn và mức xác minh

Kiểm tra trong phiên lập kế hoạch ngày 05/11/2026; policy/API phải xác minh lại ở PoC/go-live.

- [HTML Claude](index.html): đã đối chiếu code, chưa chạy kiểm thử runtime; giữ nguyên file.
- [Đề xuất HCOS](https://hcos-hoang-duy-thanh.tuyet68tydo.chatgpt.site/): nội dung hiển thị là đề xuất quản trị; chưa xác nhận phần mềm/hiệu quả thực tế.
- [Liên kết Claude ban đầu](https://claude.ai/chat/a6c39527-aed3-4071-af03-0fba06392c26): không đọc được hội thoại vì chỉ thấy login; HTML người dùng bổ sung đã cung cấp bối cảnh demo.
- [Meta overview](https://developers.facebook.com/docs/messenger-platform/overview/): token, webhook, scoped ID, access level/quyền và điều kiện own-page.
- [Meta policy](https://developers.facebook.com/docs/messenger-platform/policy/policy-overview/): messaging window, trường hợp quảng cáo, tags và disclosure.
- [OpenRouter provider routing](https://openrouter.ai/docs/guides/routing/provider-selection): data collection, ZDR/Safety Retention, allowlist/fallback và tham số.
- [Khảo sát tám sản phẩm](KHAO_SAT_VA_TOI_UU_HE_THONG.md): 18 nguồn công khai chính thức, phân biệt công bố tính năng/tài liệu API/bối cảnh; chưa trial hoặc hợp đồng vendor.
- Chi phí/thời gian/tải/stack là đề xuất kỹ thuật, chưa báo giá, kiểm tra tài khoản integration thật hoặc kết luận văn bản pháp luật cụ thể.

## 16. Kết luận

MVP: CRM/nhiều cơ hội + lịch tư vấn/chuẩn bị hành chính/checklist/hàng đợi + reference hồ sơ/việc còn thiếu + nhắc/chăm sóc/recall + cọc/thu/hoàn/đối soát + ba role/ca/task/dashboard. Inbox một page và AI nội bộ OpenRouter bật độc lập khi đủ gate. Waitlist, portal, KPI thưởng, ảnh/hồ sơ số và kho chọn sau pilot; payroll, AI chẩn đoán và kết nối mọi mạng xã hội không nằm trong đợt đầu.

Bắt đầu discovery/PoC 10 ngày, chốt nguồn chính và ba luồng trước implement; dùng báo cáo khảo sát để chọn mẫu vận hành, không coi vendor marketing là nghiệm thu. Giữ server/domain riêng và dữ liệu/lõi nghiệp vụ tự sở hữu; thuê dịch vụ SMS/storage/AI phù hợp, có đường thủ công khi tích hợp lỗi. Dự trù 16-20 tuần cho lõi gọn/pilot; yêu cầu thay EMR từ đầu cần ước lượng lại. Mục tiêu đầu tiên là staff và bác sĩ dùng được, dữ liệu đúng, khách không bị bỏ sót và chi phí/bảo mật được kiểm soát.