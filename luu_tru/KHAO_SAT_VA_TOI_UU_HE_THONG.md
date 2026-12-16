# Khảo sát sản phẩm và tối ưu hệ thống phòng khám

Ngày khảo sát: 05/11/2026. Phạm vi: đối chiếu tài liệu công khai chính thức, không phải dùng thử có tài khoản hoặc kiểm toán sản phẩm.

## 1. Phương pháp và mức bằng chứng

- **Công bố tính năng:** website của nhà cung cấp mô tả tính năng. Chưa chứng minh chạy đúng với dữ liệu, quyền hoặc trường hợp ngoại lệ của phòng khám.
- **Tài liệu kỹ thuật/hướng dẫn:** chứng cứ chi tiết hơn về hành vi hoặc API; vẫn phải PoC với tài khoản/gói/version thực tế.
- **Bối cảnh:** tin tức hoặc trang giới thiệu chứng minh định hướng, không đủ để xác nhận từng module.
- **Chưa xác minh:** không thấy trong nguồn, trang lỗi hoặc nội dung không đúng trang dự kiến. Không đồng nghĩa sản phẩm không có.
- Không dùng giải thưởng, số khách hàng, tuyên bố tăng doanh thu hoặc nhãn HIPAA/GDPR làm chứng nhận đáp ứng pháp luật Việt Nam.
- Không đăng ký trial, gửi dữ liệu phòng khám, liên hệ sale, mua dịch vụ hoặc kiểm tra quyền tài khoản thật trong đợt khảo sát này.

## 2. Các sản phẩm đã đối chiếu

| Sản phẩm | Thị trường/phạm vi | Bằng chứng đọc được | Điều nên học | Điều chưa được xác minh |
| --- | --- | --- | --- | --- |
| NanoSoft | Việt Nam, y tế/thẩm mỹ | Trang chính thức nêu tùy biến theo đơn vị, audit, backup/phục hồi, CRM/Zalo OA | Tính địa phương, tách chuyên môn và vận hành, đào tạo/bàn giao | API cụ thể, hình thức self-host cho gói phòng khám, SLA/hợp đồng, tính pháp lý module |
| TDental | Việt Nam, nha khoa | Hồ sơ bệnh nhân, công đoạn điều trị, nhắc lịch/tái khám, công nợ, báo cáo, nhiều chi nhánh | Quản lý đợt điều trị và khoản thu theo tiến trình, không chỉ một dòng contact | Phù hợp phẫu thuật thẩm mỹ, API/hosting/consent/ảnh, quyền chi tiết |
| Cliniko | Quốc tế, practice management | Lịch/online booking, note template, hồ sơ chưa hoàn thiện, tài chính, báo cáo, import/export và API được liên kết | Lõi gọn, trải nghiệm staff, hồ sơ còn thiếu và khả năng thoát nhà cung cấp | Self-host, luật/chứng từ/kênh Việt Nam, đặc thù mổ/implant |
| Pabau | Quốc tế, clinic/medical aesthetics/cosmetic surgery | Calendar/booking, portal/forms, before-after, waitlist, inventory, payment/report, pre-post care được liên kết | Hành trình liền mạch trước-trong-sau dịch vụ, ảnh gắn hồ sơ, quản lý chỗ trống | Chi tiết TTL/công bằng waitlist, điều kiện API/gói/hosting, ký pháp định Việt Nam |
| FPT.eHospital | Việt Nam, bệnh viện; tham khảo ranh giới HIS | URL dự kiến dẫn tới tin sự kiện chính thức, mô tả quản trị tập trung và triển khai theo giai đoạn | Tách phạm vi bệnh viện khỏi CRM/phòng khám, kết nối theo hợp đồng | Không đủ bằng chứng để lập bảng từng tính năng hoặc đề nghị mua cho phòng khám nhỏ |
| Jane | Quốc tế, phòng khám ngoại trú/practice management | Trang features nêu lịch/nguồn lực, intake trước khám, chart/forms, thanh toán, báo cáo, integrations | Giảm việc lễ tân bằng chuẩn bị trước buổi khám; triển khai từng lớp | Self-host, API mở theo gói, luật và kênh Việt Nam, đặc thù phẫu thuật |
| Aesthetic Record | Quốc tế, aesthetics/medspa | Trang chính thức liệt kê EMR/photo, waitlist, cọc/hủy, chart sign-off/audit, tồn kho và CRM | Kết nối hồ sơ, ảnh, thanh toán và công việc; không quản lý ảnh rời rạc | Cơ chế khóa bản chốt/API/export, nhà cung cấp thanh toán tại Việt Nam, self-host và giá trị ký tại Việt Nam |
| OpenEMR | Mã nguồn mở, EHR/practice management | Wiki tính năng và trang chính thức: tự triển khai trên server, GPL, encounters/forms, portal, lịch/recall, phân quyền; có tiếng Việt | Lựa chọn PoC nếu cần nền hồ sơ thay vì tự viết toàn bộ EMR | Mức hoàn thiện bản dịch, luồng thẩm mỹ, nội địa hóa/chứng từ, pháp lý Việt Nam và chi phí vận hành thực tế |

Không xếp hạng số sao giả hoặc chấm điểm sản phẩm khi chưa có demo cùng một bộ tình huống. TDental và FPT.eHospital dùng làm đối chiếu kiến trúc/nghiệp vụ, không coi là thay thế trực tiếp phần mềm thẩm mỹ.

## 3. Nhận xét và giả thuyết cải tiến ban đầu

Tài liệu hiện tại đã có CRM/lịch/quyền/thu/AI, nhưng trước khám còn thiếu một luồng hoàn chỉnh cho biểu mẫu, checklist và độ sẵn sàng; lịch chờ, recall, vật tư theo ca cũng chưa thành use case rõ.

Giả thuyết cần kiểm chứng trong pilot: bổ sung **chuẩn bị trước khám + hàng đợi + việc tồn chuyên môn + recall** giảm nhập trùng và bỏ sót hiệu quả hơn ưu tiên chatbot tự trả lời hoặc KPI thưởng sâu.

Kiểm tra rẻ: chạy walkthrough một khách mới, một khách tái khám, một ca hoãn và một lịch vừa hủy; kiểm tra số lần nhập lại dữ liệu, người giữ trách nhiệm và task còn thiếu. Chỉ số hiệu quả đo baseline, không mặc định cải thiện phần trăm.

| Thay đổi đề xuất | Mức | Lý do/ràng buộc |
| --- | --- | --- |
| Biểu mẫu trước khám và checklist sẵn sàng | P0 phần vận hành; nội dung y khoa có gate | Học intake Pabau/Jane và patient forms Cliniko; khách khai không tự thành dữ liệu bác sĩ đã xác minh |
| Phân loại lịch tư vấn/tái khám/dịch vụ theo policy | P0 | Không sao chép auto-confirm mọi treatment của sản phẩm quốc tế vào lịch mổ |
| Waitlist cơ bản staff-assisted | P1 sớm khi có nhu cầu | Học Pabau; chỉ tư vấn phù hợp, offer không là confirmed; không spam cả danh sách |
| Recall/tái khám theo bác sĩ duyệt | P0 task; P1 automation | Học TDental/Pabau; không biến recall y khoa thành bán thêm tự động |
| Danh sách hồ sơ/task chưa hoàn thiện | P0 reference/task, P1 clinical record | Học Cliniko; không defer toàn bộ giá trị dùng cho bác sĩ tới cuối dự án |
| Tồn kho cơ bản và truy vết vật tư theo ca | P1 có điều kiện nhu cầu | Pabau mô tả SKU/tồn và trừ theo treatment/POS, nhưng nói nhu cầu hospital lot/expiry cần hệ chuyên dụng. Lô/implant là yêu cầu an toàn cần khảo sát riêng, không phải tính năng đã xác minh của Pabau |
| API/export và migration có bằng chứng | P0 nền tảng | Học Cliniko; định danh, file/version/consent/nguồn cần chuyển được, không chỉ CSV tên-số |
| AI/OpenRouter là lớp hỗ trợ tách biệt | P0 nháp/FAQ nội bộ | Không sao chép lời quảng bá AI chẩn đoán; kiểm soát dữ liệu/provider và review |

## 4. Nguồn đã đọc

| Mã | Nguồn chính thức | Nội dung dùng | Mức |
| --- | --- | --- | --- |
| SRC-01 | [NanoSoft](https://nanosoft.vn/) | Định hướng, tùy biến, audit/backup, CRM/Zalo | Công bố tính năng cấp nhà cung cấp |
| SRC-02 | [TDental](https://tdental.vn/) | Hồ sơ, công đoạn, lịch, công nợ, báo cáo | Công bố tính năng |
| SRC-03 | [Cliniko features](https://www.cliniko.com/features/) | Lịch, notes, tài chính, reporting, import/export/API link | Công bố tính năng |
| SRC-04 | [Pabau features](https://pabau.com/features/) | Module clinic/aesthetics, inventory/API link | Công bố tính năng |
| SRC-05 | [Pabau booking](https://pabau.com/features/online-booking-software/) | Booking/forms/payment/waitlist | Công bố workflow; không mặc định phù hợp lịch mổ |
| SRC-06 | [Pabau waitlist](https://pabau.com/features/waitlist-software/) | Lấp slot hủy, danh sách chờ | Công bố tính năng; không đọc được chi tiết hết hạn offer |
| SRC-07 | [Pabau photos](https://pabau.com/features/before-and-after-photo-software/) | Lưu/so sánh ảnh trong hồ sơ | Công bố tính năng; nhãn compliance chưa kiểm toán |
| SRC-08 | [Pabau portal](https://pabau.com/features/patient-portal-software/) | Self-service/forms/tài liệu/invoice | Công bố tính năng |
| SRC-09 | [FPT URL đã khảo sát](https://fpt-is.com/san-pham-dich-vu/fpt-ehospital/) | Thực tế nội dung trả về là tin sự kiện về eHospital | Bối cảnh, không trang spec sản phẩm |
| SRC-10 | [Cliniko API](https://docs.api.cliniko.com/developer-portal/) | REST/JSON/HTTPS; API key theo quyền user; 200 request/phút/user, 429/reset, pagination và UTC | Tài liệu kỹ thuật; không phải API đã gọi thử |
| SRC-11 | [Cliniko booking/scheduling](https://www.cliniko.com/features/appointments/) | Waitlist, lịch sử đổi lịch, ca riêng, privacy mode, rebooking, reminders | Công bố chi tiết tính năng |
| SRC-12 | [Cliniko health records](https://www.cliniko.com/features/health-records/) | Forms vào hồ sơ, draft notes, quyền practitioner, cảnh báo y khoa, PDF export | Công bố chi tiết; không xác nhận chữ ký Việt Nam |
| SRC-13 | [Pabau intake](https://pabau.com/features/patient-intake-software/) | Thu forms/consent/medical history trước hẹn | Công bố workflow; không coi một form là đồng thuận hợp lệ mọi trường hợp |
| SRC-14 | [Pabau inventory](https://pabau.com/features/inventory-management-software/) | SKU/barcode/tồn tối thiểu, trừ theo notes/POS; ranh giới lot/expiry hệ chuyên dụng | Công bố workflow và giới hạn phạm vi |
| SRC-15 | [Jane features](https://jane.app/features) | Intake, lịch/rooms/resources, documentation, payments/report | Công bố tính năng; chưa trial |
| SRC-16 | [Aesthetic Record](https://www.aestheticrecord.com/) | Danh mục EMR/photos, waitlist, deposit, chart sign-off/audit, inventory/CRM | Công bố cấp trang chủ; chưa xác minh chi tiết từng module |
| SRC-17 | [OpenEMR features](https://www.open-emr.org/wiki/index.php/OpenEMR_Features) | GPL, lịch/flow/recall, encounters/forms, portal, fine-grained permissions và tiếng Việt | Tài liệu dự án; chưa triển khai/thử quyền |
| SRC-18 | [OpenEMR hosting](https://www.open-emr.org/) | Download, on-premises và cloud deployment | Công bố phương án tự triển khai; không mặc định miễn phí vận hành |

URL KiotViet `/phan-mem-quan-ly-phong-kham/` và `moss.vn` trả lỗi 404 trong phiên; không dùng làm bằng chứng thiếu/có tính năng. Không lấy tuyên bố pháp lý trên blog vendor làm văn bản luật đã xác minh.

## 5. Tài liệu liên quan

- [Nghiệp vụ theo role](../TAI_LIEU_NGHIEP_VU_THEO_ROLE.md).
- [Kế hoạch triển khai](KE_HOACH_HE_THONG_PHONG_KHAM.md).

Các mục dưới đây là quyết định thiết kế đề xuất; phần hành vi bắt buộc nằm trong tài liệu nghiệp vụ, thời gian và gate nằm trong kế hoạch. Đây không phải hợp đồng mua phần mềm hoặc xác nhận chức năng đã chạy.

## 6. Chọn cách xây, mua và tích hợp

**Khuyến nghị:** tự xây lõi vận hành gọn trên server thuê riêng, giữ OpenRouter ở backend; hồ sơ pháp định tiếp tục ở nguồn đã được phòng khám phê duyệt. Chỉ tích hợp hoặc thay nguồn hồ sơ sau khi có nhu cầu, PoC và gate phù hợp. Không làm một HIS đầy đủ cho một phòng khám.

| Phương án | Phù hợp yêu cầu server riêng | Đánh đổi | Quyết định |
| --- | --- | --- | --- |
| Lõi custom CRM/lịch/task/thu, nguồn hồ sơ hiện hành | Có, cho lõi do mình triển khai | Cần dev/bảo trì; vẫn phải quản lý bàn giao và reference ngoài | Phương án mặc định cho P0 |
| Custom + phần mềm y khoa có hợp đồng tích hợp | Chỉ nếu điều kiện hosting/data/API đáp ứng; không mặc định vendor Việt Nam cho self-host | Giảm tự viết y khoa nhưng có mapping/sync/đối soát và phí license | PoC khi hồ sơ số bắt buộc hoặc đã có phần mềm |
| Tự host OpenEMR và phát triển/tích hợp thêm | Dự án công bố hỗ trợ on-premises | Thêm stack, upgrade/security, nội địa hóa, kiểm tra GPL và trải nghiệm thẩm mỹ | Một ứng viên PoC, không thay stack đã chọn chỉ vì miễn phí license |
| Dùng SaaS Cliniko/Pabau/Jane/Aesthetic Record | Chưa có bằng chứng đáp ứng yêu cầu tự host; không coi custom domain là server riêng | Có sẵn nhiều tính năng nhưng hosting, xuất dữ liệu, kênh/luật Việt Nam cần kiểm tra | Dùng làm benchmark; chỉ xét mua nếu chủ hệ thống đồng ý đổi yêu cầu hosting |

Không có thử nghiệm đủ để chọn một vendor thắng tuyệt đối. NanoSoft là ứng viên trao đổi nếu cần giải pháp trong nước; TDental không tự trở thành lựa chọn cho phẫu thuật thẩm mỹ. Mọi lời hứa API/export/self-host phải vào hợp đồng và demo, không chỉ email giới thiệu.

### 6.1. Nguồn dữ liệu chính và ranh giới

| Dữ liệu | Nguồn chính đề xuất | Quy tắc đồng bộ |
| --- | --- | --- |
| Contact/cơ hội/lịch/task | Lõi custom sau migration được duyệt | Một bên được ghi chính; mapping ID ngoài, không gộp bằng tên |
| Bệnh án/kết luận/chữ ký | Nguồn y khoa đang được phòng khám phê duyệt | P0 lưu reference và trạng thái bàn giao tối thiểu; không chép bệnh án vào ghi chú CRM |
| Thu/cọc/hoàn | Sổ giao dịch quản trị đã đối soát; provider là bằng chứng thanh toán nếu có | Webhook/reference idempotent, có chênh lệch cần xử lý; không cập nhật hai sổ thủ công vô hạn |
| Hóa đơn/kế toán pháp định | Phần mềm/chứng từ chuyên dụng được chọn | Mapping chứng từ và export có đối chiếu; dashboard quản trị không thay sổ pháp định |
| Hướng dẫn/chăm sóc/recall | Kế hoạch bác sĩ phê duyệt tại nguồn phù hợp | Task tham chiếu version, chủ trách nhiệm và outcome; không completion bằng việc đã gửi tin |

Tài liệu kỹ thuật Cliniko là một mẫu tốt cho contract API: quyền theo user, limit/pagination/UTC rõ. Với bất kỳ tích hợp nào, yêu cầu tương tự cộng retry/idempotency, mapping, audit, export tài liệu/consent và phương án ngắt tích hợp. Không suy ra vendor nào cũng có webhook hoặc API đủ mọi trường.

### 6.2. TCO và điều kiện quyết định

So sánh trong 36 tháng: chi phí xây/tùy biến + license + hạ tầng/backup/egress + AI/tin + tích hợp/migration/training + bảo trì/upgrade/on-call + chi phí thoát nhà cung cấp. Các khoảng dự trù hiện có nằm trong kế hoạch, không phải báo giá vendor; không cộng lặp SMS/AI khi đã nằm trong gói hạ tầng dịch vụ.

Trước chọn vendor hoặc OpenEMR: chạy cùng bộ demo, yêu cầu mẫu export đã lọc, kiểm tra hosting/backup/khóa mã hóa/đường nâng cấp, phạm vi hỗ trợ tiếng Việt, phân quyền và chữ ký. Chỉ chọn sau khi bác sĩ, quản lý, lễ tân và người triển khai đánh giá trực tiếp. Điều kiện hosting và an toàn là pass/fail trước khi so điểm giao diện/giá.

## 7. Kịch bản tối ưu và trách nhiệm

Các trạng thái/TTL/quy tắc dưới đây là thiết kế đề xuất cho hệ thống này, **không phải mô tả chính xác cách vendor triển khai**.

| Kịch bản | Luồng và handoff | Ngoại lệ cần chứng minh | Mức |
| --- | --- | --- | --- |
| Khách mới từ page | Nhân viên nhận/giao owner -> nhu cầu/cơ hội -> yêu cầu tư vấn -> confirm -> form/checklist hành chính trước khám -> check-in -> bác sĩ | Không phone vẫn có contact; Meta lỗi dùng Business Suite; khách khai y khoa không tự thành verified | P0; Meta theo gate |
| Khách chuẩn bị buổi khám | Khách mở link đúng scope hoặc điền tại quầy -> nhân viên đối chiếu hành chính -> bác sĩ rà thông tin y khoa khi module đủ gate | Form hết hạn/version cũ, số dùng chung, bỏ dở; không bắt marketing consent để khám | P0 hành chính, phần y khoa có gate |
| Lịch hủy và danh sách chờ | Nhân viên chọn người phù hợp với loại tư vấn/bác sĩ/thời gian -> offer có hạn -> khách đồng ý -> recheck/confirm transaction | Slot đã bị người khác nhận; offer hết hạn; không broadcast/spam và không tự offer lịch mổ | P1, staff-assisted |
| Buổi khám và hồ sơ còn thiếu | Check-in -> hàng đợi -> bác sĩ nhận -> khám -> kết quả/reference ở nguồn chính -> next action và task hồ sơ chưa đủ | Không có record/reference thì chưa coi đã bàn giao; check-in khác completed; nhân viên không ký thay | P0 reference/task; hồ sơ số P1 có gate |
| Ca hoãn/chuyển cơ sở | Bác sĩ quyết định chuyên môn -> nhân viên ghi reason/reference và điều phối -> nguồn lực/reminder/thu-cọc được xử lý theo policy | Paid không tự sẵn sàng; không giữ lịch cũ và mới xung đột; thay trọng yếu cần review | Điều phối P0; ca nhiều nguồn lực P1 |
| Sau dịch vụ và recall | Người có thẩm quyền xác nhận thực hiện -> plan chăm sóc -> task owner/deadline -> outcome -> tái khám do bác sĩ chỉ định | Không liên hệ được phải retry/escalate; case chưa ack không đóng; no-show tái khám còn next action | P0 task; automation P1 |
| Ảnh trước/sau | Capture đúng khách/episode/ngày/góc -> private -> bác sĩ/quyền được giao -> bản truyền thông riêng đủ consent/review | Không ảnh gốc cho content; không so ảnh sai đợt; rút consent chặn publish mới và task xử lý bản đã phát | P1 có gate |
| Vật tư quan trọng | Nguồn vật tư đã duyệt -> liên kết ca và chứng từ thực dùng theo policy -> đối soát/thu hồi khi cần | Không invent lot/expiry; nếu cần truy vết thì quyết định nguồn chính trước nhận ca thật, không đợi xây ERP | P1 hoặc dùng nguồn hiện hành |

**Bác sĩ cần có giá trị sử dụng sớm:** lịch, hàng đợi, case được giao, task hồ sơ chưa xong và kế hoạch tái khám/reference. Không đợi hoàn thành toàn bộ EMR, KPI thưởng hoặc AI scribe mới cho bác sĩ tham gia pilot.

## 8. Tối ưu phạm vi và lộ trình

- Giữ P0 nhỏ nhưng đầu cuối: contact/cơ hội -> lịch -> chuẩn bị hành chính -> check-in/handoff -> kết quả/reference -> thu/đối soát -> task chăm sóc/recall. Quản lý nhiều cơ hội trên cùng contact là dữ liệu nền P0, không để P1 mới thiết kế lại schema.
- Đưa thu/đối soát tối thiểu lên cùng bản vận hành đầu; inbox/AI chỉ sau hoặc song song trong phần năng lực đã chốt. Nếu PoC quyền trễ, không chặn pilot lõi.
- Thêm intake/checklist/task thiếu hồ sơ bằng cách ưu tiên hơn chatbot, chốt KPI thưởng và content sâu; không cộng mọi tính năng benchmark vào mốc cũ.
- Cổng khách đầy đủ, photos/hồ sơ số, waitlist automation, kho sâu và integrations bệnh viện vẫn P1/P2 có gate. Khách P0 dùng form/link bảo mật.
- Phương án 16-20 tuần chỉ áp dụng lõi gọn và pilot với nguồn bệnh án hiện hành. Nếu bắt buộc thay EMR/đồng thuận/ảnh/multi-resource từ đầu, cần khảo sát và ước lượng lại; dùng 24-32+ tuần làm khung dự trù chưa cam kết, thêm người có kinh nghiệm y khoa/QA/DevOps.
- Mỗi milestone cần một workflow chạy được và người ký nghiệm thu, không chỉ danh sách CRUD/màn hình. Sau pilot chọn tối đa 1-2 module theo lỗi/nhu cầu và ngân sách.

## 9. Bộ walkthrough và đo pilot

| Mã | Tình huống cho dev/vendor/người dùng | Pass mong đợi |
| --- | --- | --- |
| BM-01 | Lead page không số; nhập tiếp tại quầy | Một contact đúng mapping, không mất nguồn/owner; không nhập lại dữ liệu đã xác minh |
| BM-02 | Một khách có hai nhu cầu; số dùng chung | Hai cơ hội riêng, hồ sơ không lộ/gộp nhầm, thu và task đúng đợt |
| BM-03 | Đổi lịch sau khi form/reminder được tạo | Lịch/version và task/form đúng hiệu lực; không gửi reminder cũ |
| BM-04 | Hai người nhận một slot vừa hủy | Một confirm duy nhất; offer không là booked; offer hết hạn không giữ chỗ vô hạn |
| BM-05 | Khách đã check-in nhưng thiếu thông tin | Hàng đợi/task/owner rõ; bác sĩ biết phần chưa xác minh; không completed giả |
| BM-06 | Đã cọc nhưng bác sĩ hoãn ca | Clinical/operational gate độc lập; lịch/task/thu/refund có policy và history |
| BM-07 | Dịch vụ hoàn tất; khách không nghe điện thoại; quá hạn tái khám | Một bộ task, outcome thực, next action/escalation rõ; không đóng case bởi sent/delivered |
| BM-08 | Hồ sơ final/ảnh marketing bị sửa/rút consent | Amendment/bản gốc và quyền riêng; publish chặn hoặc workflow thu hồi có dấu vết |
| BM-09 | Token/API AI mất hoặc VPS phục hồi | Lõi/fallback hoạt động; restore cả file/key; không replay tiền/tin mù quáng |
| BM-10 | Export và chuyển sang hệ khác | ID/quan hệ/version/consent/file/reference đối chiếu được theo phạm vi hợp pháp, không chỉ CSV tên/số |

Đo baseline rồi so pilot trên nhóm tương đương: thời gian tạo contact + lịch; số trường phải nhập lại; tỷ lệ chuẩn bị hành chính trước hẹn; thời gian chờ từ arrived đến in_progress; task hồ sơ/recall quá hạn; no-show theo loại hẹn/cohort; chênh lệch đối soát; số lỗi gửi trùng; chi phí theo tháng/use case. Hiển thị mẫu số và ngoại lệ, không dùng số pilot nhỏ làm thưởng/phạt hoặc chứng minh chất lượng điều trị.

## 10. Quyết định cần chốt trước triển khai

1. Admin/Bác sĩ duyệt nguồn bệnh án chính, loại lịch công khai và nơi thực hiện từng dịch vụ.
2. Chốt biểu mẫu/checklist tối thiểu, ai rà hành chính/y khoa, next action khi thiếu; không làm form builder phức tạp P0.
3. Chốt người nhận recall/case theo ca, ngưỡng quá hạn và quy trình ngoài giờ; không hứa chat cấp cứu 24/7.
4. Chốt hosting/data/export và PoC nếu muốn tích hợp vendor/OpenEMR; không đổi yêu cầu server riêng vì một trang tính năng.
5. Chốt bản lõi gọn hay yêu cầu hồ sơ số từ đầu, người hỗ trợ, budget build/bảo trì và milestone ký nghiệm thu.
6. Nếu có implant/thuốc/vật tư cần truy vết, chốt nguồn và quy trình bắt buộc hiện hành trước vận hành ca; module kho sau không được tạo khoảng trống an toàn.