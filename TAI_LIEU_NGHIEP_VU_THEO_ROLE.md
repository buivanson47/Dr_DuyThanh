# Tài liệu nghiệp vụ hệ thống quản lý phòng khám Hoàng Duy Thanh

Phiên bản: 1.2 - Chốt mô hình ba role theo quyết định ngày 06/11/2026. Bản trước: 1.1 ngày 05/11/2026.

Role chính thức: **Admin, Nhân viên, Khách hàng**.

Tài liệu mô tả sản phẩm mục tiêu và hành vi của từng role, không chỉ các màn hình demo. Các chính sách và mức SLA chưa được phòng khám xác nhận được ghi là đề xuất/cấu hình. Đây không phải xác nhận tuân thủ pháp luật hay hướng dẫn điều trị.

Bản cập nhật đối chiếu [Khảo sát và tối ưu hệ thống](luu_tru/KHAO_SAT_VA_TOI_UU_HE_THONG.md): bổ sung chuẩn bị trước khám, việc thiếu hồ sơ, recall có trách nhiệm, danh sách chờ và ranh giới vật tư. Đây là nghiệp vụ đề xuất cho phòng khám, không phải mọi chức năng vendor đã được thử nghiệm.

**Thay đổi ở bản 1.2:**

- Bỏ role Bác sĩ. Bác sĩ Thanh và người phát triển hệ thống đều là Admin, cùng có quyền cao nhất. Bác sĩ là người dùng chính; người phát triển chỉ dự phòng và vận hành khi cần.
- Gộp 6 nhóm quyền thành một nhóm Nhân viên chung.
- Khách hàng có tài khoản đăng nhập để theo dõi và đăng ký lịch, nhận nhắc lịch và nhận khuyến mại nếu đồng ý. Domain công khai bổ sung sau, không chặn phần thiết kế.

Code đã chạy theo mô hình ba role, một nhóm Nhân viên, cổng khách và khuyến mại từ bản cập nhật ngày 07/11/2026. Liên kết bảo mật vẫn dùng được cho khách không có tài khoản.

**Thay đổi sau bản 1.2, đã áp dụng trong code (cập nhật 14/11/2026).** Các mục dưới đây thay cho nội dung tương ứng ở phần sau của tài liệu; phần thân chưa viết lại:

- **Gộp khách (thay BR-005, UC-AD-03):** trùng số điện thoại thì hồ sơ tự gộp; nhân viên gộp tay và sửa thông tin được. Đã bỏ import, export và ẩn hồ sơ (08/11/2026).
- **Tri thức và kịch bản:** tài liệu tải lên tự OCR và lập chỉ mục, không còn bước duyệt; kịch bản lưu khi bấm Đồng ý, không còn "Gửi rà soát"; Hỏi đáp không còn "Chuyển bác sĩ", "Báo cần sửa"; không có màn hình quản lý model AI (07/11/2026).
- **Đã bỏ:** trích xuất lead bằng AI, trang "Chăm sóc & recall" của nhân viên (recall chỉ còn ở khu bác sĩ), KPI và chốt kỳ, ca nghỉ, MFA.
- **Dịch vụ không niêm yết giá:** báo giá nhập tay ở Thu ngân, website không nhắc phí (07/11/2026).
- **Khu bác sĩ** còn ba mục: Hôm nay, Kế hoạch dịch vụ, Case & tái khám (08/11/2026).
- **Khuyến mại:** đã gỡ giao diện ở khu nhân viên và cổng khách (14/11/2026); API và worker gửi chiến dịch vẫn giữ, mặc định tắt.
- **Hỏi đáp chuyên môn (14/11/2026):** câu hỏi kiến thức chung về liều, triệu chứng, chẩn đoán, xử trí được tra tài liệu và trả lời; chỉ chuyển bác sĩ khi gắn với người cụ thể. Tài liệu do bác sĩ tải lên hoặc đưa nhân viên tải, không có bước duyệt trên hệ thống.
- **Nội dung truyền thông:** không còn luồng gửi duyệt, duyệt chuyên môn, duyệt vận hành, ghi phát hành.
- **Giờ làm bác sĩ:** Admin đặt giờ làm theo tuần và ngày nghỉ ở Admin › Dịch vụ.

## 1. Phạm vi và nguyên tắc

### 1.1. Mục tiêu

- Không bỏ sót khách từ web, fanpage, hotline, giới thiệu và tiếp nhận trực tiếp.
- Quản lý trọn luồng từ nhu cầu, lịch tư vấn, khám, dịch vụ đến chăm sóc/tái khám.
- Phân định ai làm, ai duyệt, dữ liệu nào được xem và chứng cứ hoàn thành.
- Đo hiệu quả vận hành/KPI từ dữ liệu nghiệp vụ, không từ số minh họa hoặc AI tự đánh giá.
- AI qua OpenRouter hỗ trợ thông tin và nội dung; người có thẩm quyền chịu trách nhiệm quyết định.
- Phòng khám sở hữu dữ liệu, domain và tài khoản vận hành; triển khai trên server thuê riêng.

### 1.2. Phạm vi giai đoạn

| Mức | Ý nghĩa | Chức năng |
| --- | --- | --- |
| P0 | Cần cho phiên bản vận hành đầu | Tài khoản/quyền, CRM/nhiều cơ hội, lịch tư vấn, chuẩn bị hành chính/checklist, hàng đợi/reference hồ sơ và việc còn thiếu, task/recall, nhắc một kênh thực tế, thu/cọc/đối soát, nhân sự cơ bản, dashboard, AI nội bộ có duyệt |
| P0 có điều kiện | Chỉ bật khi điều kiện được nghiệm thu | Inbox Meta và gửi tin đúng quyền/policy; xử lý chat cá nhân qua AI khi đủ điều kiện dữ liệu |
| Cổng khách | Đã thiết kế; mở cho khách khi có domain công khai và HTTPS | Tài khoản khách, lịch của tôi, đăng ký lịch, thông báo trong web, nhắc lịch, lựa chọn nhận thông báo. Sau đó thêm web push, SMS/Zalo khi có nhà cung cấp, và khuyến mại |
| P1 | Mở rộng sau khi lõi ổn định | Tài liệu và chăm sóc trên cổng khách, hồ sơ chuyên môn số, ảnh trước/sau, danh sách chờ staff-assisted, vật tư theo ca nếu cần, KPI chốt thưởng, ca dịch vụ nhiều nguồn lực, thanh toán online, nội dung/SOP đầy đủ |
| P1 có điều kiện | Cần gate chuyên biệt | Hồ sơ/đồng thuận có giá trị pháp lý phù hợp, auto-FAQ, tích hợp hóa đơn và dịch vụ ngoài |
| P2/ngoài đợt đầu | Chưa triển khai theo tài liệu này | Payroll/thuế/BHYT đầy đủ, đóng gói thành app di động (dùng chung API và tài khoản của web), đa chi nhánh sâu, AI chẩn đoán/kê đơn/đọc ảnh, tự chốt lịch mổ |

Khách vẫn có thể đặt/xác nhận lịch bằng form và liên kết bảo mật mà không cần tài khoản; khách có tài khoản dùng thêm cổng khách. Khách chưa đăng nhập chỉ là trạng thái truy cập công khai, không phải role thứ tư.

P0 chỉ thu thông tin hành chính cần thiết trước buổi khám; medical history/consent điều trị trên form cần gate và bác sĩ duyệt riêng. Nguồn bệnh án/chứng từ pháp định và nguồn vật tư bắt buộc hiện hành không bị thay bằng ghi chú CRM. Nếu phải thay hồ sơ số ngay từ đầu, cần đổi phạm vi/ước lượng trước triển khai.

### 1.3. Quy tắc về ba role

| Role | Ai dùng | Phạm vi |
| --- | --- | --- |
| **Admin** | Bác sĩ Thanh; người phát triển hệ thống | Quyền cao nhất: dùng mọi chức năng, xem/thêm/sửa/xóa mọi đối tượng theo mục 2.4 |
| **Nhân viên** | Lễ tân, telesale, CSKH, thu ngân, điều dưỡng hỗ trợ, content | Một bộ quyền chung cho mọi chức năng nhân viên, không tách nhóm |
| **Khách hàng** | Người sử dụng dịch vụ | Dữ liệu đã xác minh của chính mình; theo dõi và đăng ký lịch, nhận thông báo |

Hai tài khoản Admin có quyền như nhau, chỉ khác cách sử dụng:

| Tài khoản | Người dùng | Cách sử dụng |
| --- | --- | --- |
| **Admin bác sĩ** | BS. Hoàng Duy Thanh | Người dùng chính; thực hiện toàn bộ nghiệp vụ chuyên môn và quản trị. Được đánh dấu là bác sĩ và liên kết với nguồn lực bác sĩ trên lịch |
| **Admin vận hành** | Người phát triển hệ thống | Dự phòng và vận hành khi cần: hạ tầng, cấu hình, sự cố, hỗ trợ dữ liệu |

- **Cách đọc tài liệu:** "Bác sĩ" là người thực hiện chuyên môn, tức Admin bác sĩ, không còn là một role. Các mã UC-BS được giữ để truy vết.
- **Thao tác chuyên môn:** Admin vận hành về kỹ thuật có thể thao tác khi dự phòng, nhưng phải nhập lý do, ghi đúng tên người thực hiện và không được hiển thị như kết luận hoặc chữ ký của bác sĩ. Giá trị chuyên môn và pháp lý vẫn thuộc về bác sĩ.
- **Tên vị trí:** lễ tân, CSKH, thu ngân... chỉ là chức danh để mô tả công việc, không quyết định quyền.
- **Tài khoản cá nhân:** mỗi người một tài khoản, không dùng chung, kể cả hai Admin.
- **Dữ liệu y khoa/ảnh nhạy cảm:** Admin vận hành chỉ truy cập khi cần cho vận hành hoặc hỗ trợ, có ghi mục đích và audit; nội dung chuyên môn đã chốt không bị sửa.
- **Thêm bác sĩ:** nếu sau này có bác sĩ thứ hai, cần quyết định lại trước khi cấp tài khoản (DEC-02), không mặc định cho quyền Admin.
- **Khách hàng:** lead từ fanpage chưa có tài khoản vẫn là bản ghi khách tiềm năng, không tự trở thành tài khoản đăng nhập.
- **Hệ thống, worker và AI:** là thành phần tự động theo quy tắc, không là role nghiệp vụ hoặc người phê duyệt.

### 1.4. Các thực thể không được nhập làm một

| Thực thể | Ý nghĩa |
| --- | --- |
| Tài khoản | Danh tính đăng nhập, session, role/quyền; không đồng nghĩa hồ sơ khách |
| Contact/khách | Người được tiếp nhận, thông tin liên hệ và định danh kênh |
| Cơ hội | Một nhu cầu dịch vụ cụ thể; một khách có nhiều cơ hội |
| Hội thoại | Chuỗi trao đổi theo page/kênh; gắn contact sau khi xác minh |
| Lịch hẹn | Thời gian, loại hẹn, bác sĩ/nguồn lực, địa điểm, trạng thái |
| Lần khám | Tiếp xúc chuyên môn thực tế và bác sĩ phụ trách |
| Đợt dịch vụ | Kế hoạch dịch vụ đã được duyệt, có thể gồm nhiều lần thực hiện |
| Task chăm sóc | Công việc được giao theo lịch/hướng dẫn cụ thể |
| Thanh toán | Tiền thu/cọc/hoàn và phân bổ; khác doanh thu ghi nhận |
| Hồ sơ chuyên môn | Nội dung do người có thẩm quyền lập/chốt; không phải ghi chú sale |
| Consent | Đồng thuận/cho phép theo mục đích, phiên bản và phạm vi |
| Form submission/checklist | Bản khách tự khai theo mẫu/version và từng việc cần đối chiếu; không tự là kết luận đã xác minh |
| Waitlist entry/offer | Nhu cầu slot tư vấn và đề nghị có hạn; khác booking confirmed và không tự giữ nguồn lực |
| Recall | Nhu cầu tái khám theo kế hoạch bác sĩ, có thời hạn/owner/next action; khác chiến dịch marketing |
| Thông báo khách | Tin gửi tới một khách theo sự kiện (nhắc lịch, đổi lịch, chăm sóc); có kênh, trạng thái gửi và đã đọc |
| Chiến dịch khuyến mại | Nội dung marketing gửi tới nhóm khách đã đồng ý; khác thông báo dịch vụ và khác recall |
| Vật tư/reference ca | Liên kết nguồn quản lý vật tư/chứng từ và ca thực dùng; không phải sổ kho pháp định mới mặc nhiên |

## 2. Quyền truy cập và trách nhiệm

### 2.1. Ma trận quyền tổng thể

Ký hiệu: **Của mình** = chỉ dữ liệu đã xác minh thuộc khách đó; **Toàn bộ** = toàn phòng khám, có audit. Quyền chuyên môn của Admin được dùng theo mục 1.3; thêm/sửa/xóa theo mục 2.4.

| Nghiệp vụ | Khách hàng | Nhân viên | Admin |
| --- | --- | --- | --- |
| Hồ sơ cá nhân/contact | Xem/sửa trường cho phép của mình | Xem và cập nhật toàn bộ contact | Toàn bộ, gồm gộp, phân khách, xóa/ẩn |
| CRM/cơ hội | Không xem nội bộ | Xem toàn bộ, tiếp nhận và tư vấn; mỗi cơ hội có một người phụ trách | Toàn bộ, phân khách, import/export, báo cáo |
| Inbox | Trao đổi hội thoại của mình | Nhận/gửi hội thoại; chuyển yêu cầu chuyên môn cho bác sĩ | Toàn bộ, kết nối page, phân luồng |
| Lịch tư vấn | Xem/đăng ký/xác nhận/đổi của mình | Tạo/xác nhận/đổi/check-in toàn bộ | Toàn bộ, quy tắc/nguồn lực; bác sĩ nhận khám |
| Lịch thủ thuật/mổ | Gửi nhu cầu, xác nhận lịch được đề nghị | Điều phối sau khi bác sĩ duyệt | Bác sĩ duyệt chuyên môn; duyệt vận hành |
| Form/checklist trước khám | Khai/xem bản của mình, chưa tự verified | Đối chiếu hành chính, không chốt y khoa | Cấu hình mẫu; bác sĩ rà và chốt phần chuyên môn |
| Waitlist tư vấn P1 | Đồng ý/rút, phản hồi offer của mình | Lập/chọn/gửi offer đúng policy, confirm sau recheck | Quy tắc ưu tiên/hạn/giới hạn gửi; bác sĩ chốt giới hạn loại hẹn |
| Hồ sơ còn thiếu/recall | Bổ sung thông tin, nhận hướng dẫn được duyệt | Task/nhắc/next action, không ký hồ sơ | Điều phối; bác sĩ hoàn thiện hồ sơ và duyệt kế hoạch |
| Vật tư/reference theo ca | Không xem sổ kho nội bộ | Ghi theo nguồn/quy trình, theo phân công ca | Nguồn/policy/đối soát; bác sĩ xử lý ca có vấn đề; không suy lô từ AI |
| Kết luận/chỉ định | Xem bản được công bố của mình | Không kết luận/ký; nhập dữ liệu hỗ trợ theo phân công ca | Bác sĩ lập/chốt/sửa bổ sung |
| Ảnh nhạy cảm | Upload/xem bản của mình khi module được bật | Chỉ theo phân công ca, có audit | Bác sĩ xem/lập/chốt; Admin vận hành chỉ khi cần, có mục đích và audit; không tự công bố |
| Chăm sóc/tái khám | Nhận hướng dẫn duyệt, phản hồi | Thực hiện task, chuyển bác sĩ | Điều phối, SLA, báo cáo; bác sĩ duyệt kế hoạch, trả lời chuyên môn |
| Nhắc lịch/thông báo | Nhận và xem của mình, chọn kênh | Xem trạng thái gửi, gọi khi kênh lỗi | Cấu hình mẫu, kênh, thời điểm nhắc |
| Khuyến mại | Nhận nếu đã đồng ý, tắt bất cứ lúc nào | Soạn nháp chiến dịch | Duyệt, gửi, xem báo cáo; bác sĩ duyệt tuyên bố chuyên môn |
| Báo giá/thu tiền | Xem khoản của mình; thanh toán P1 | Xem toàn bộ, lập báo giá, thu/cọc, đề nghị hoàn, đối soát | Bảng giá, duyệt điều chỉnh/hoàn, đối soát |
| Nhân sự/ca/chấm công | Không | Hồ sơ/lịch/chấm công của mình | Toàn bộ |
| KPI | Không xem nội bộ | Xem số liệu/giải trình của mình | Cấu hình, duyệt/chốt, giải trình, báo cáo; AI không chấm điều trị |
| AI hỏi đáp | FAQ công khai của mình | SOP được phép, nháp cho khách đang xử lý | Toàn bộ tài liệu, cấu hình provider/budget |
| Content/SOP | Xem nội dung công khai | Soạn và quản lý nội dung, tải tài liệu | Bác sĩ duyệt tuyên bố chuyên môn/SOP; duyệt vận hành, xuất bản |
| Xuất dữ liệu | Yêu cầu/bản được cấp của mình | Không export hàng loạt | Export có mục đích và audit |
| Nhật ký hệ thống/tích hợp | Không | Không, trừ trạng thái tác vụ cần thiết | Toàn bộ; nhật ký chỉ xem; không hiển thị secret thô |

### 2.2. Một nhóm Nhân viên chung

Mọi nhân viên có cùng một bộ quyền, gồm toàn bộ chức năng trước đây của lễ tân, CSKH, thu ngân, hỗ trợ chuyên môn, content và tri thức. Admin không cần gán nhóm khi tạo tài khoản.

| Nhân viên được | Nhân viên không được |
| --- | --- |
| Xem và cập nhật toàn bộ khách hàng, cơ hội, lịch, check-in | Kết luận, ký, duyệt chuyên môn hoặc tự đánh dấu đủ điều kiện |
| Chăm sóc, task, recall, rà hành chính trước khám | Phê duyệt tài chính, gồm giảm giá, điều chỉnh và hoàn tiền |
| Xem tài chính, lập báo giá, thu/cọc, đề nghị hoàn, đối soát | Xóa dữ liệu, export hàng loạt |
| Soạn nội dung, tải tài liệu tri thức, hỏi đáp tri thức | Cấu hình hệ thống, quản lý nhân sự, xem audit, xem KPI người khác |

Đánh đổi đã chấp nhận: gộp nhóm đơn giản hóa vận hành nhưng mọi nhân viên thấy toàn bộ khách và tài chính, nên nhật ký hệ thống là lớp kiểm soát chính cho thao tác thay đổi dữ liệu; việc xem không được ghi. "Người phụ trách" vẫn dùng để biết ai chịu trách nhiệm (BR-006), không còn giới hạn quyền xem. Ảnh nhạy cảm và dữ liệu hỗ trợ chuyên môn vẫn theo phân công từng ca.

### 2.3. Quyền sở hữu, xác minh và xung đột lợi ích

- Số điện thoại xác thực chỉ chứng minh quyền kiểm soát số, không tự chứng minh người đó là mọi bệnh nhân dùng số này. Liên kết hồ sơ cũ/nhạy cảm cần quy trình xác minh bổ sung.
- Khi số điện thoại dùng chung, số tái cấp hoặc hồ sơ trùng, không tự hiện hồ sơ y khoa; tạo yêu cầu đối chiếu. Quan hệ đại diện/người giám hộ được lưu và xác minh riêng.
- Người tạo yêu cầu hoàn/điều chỉnh tài chính không tự duyệt yêu cầu của chính mình, kiểm tra theo cá nhân, không chỉ theo tài khoản. Quy trình thường là nhân viên lập, Admin bác sĩ duyệt; Admin tự lập thì Admin còn lại duyệt.
- Chuyển người phụ trách phải chuyển task chưa xong, lưu lịch sử và thu hồi quyền cũ theo phạm vi; không làm mất SLA hoặc đổi nguồn khách.
- Quyền đặc biệt/truy cập khẩn có lý do, thời hạn, phạm vi, audit và review sau; không là cơ chế bỏ qua quyền ký chuyên môn.

### 2.4. Thêm, sửa, xóa của Admin

Admin xem, thêm, sửa, xóa được mọi đối tượng. Riêng dữ liệu phải giữ để truy vết, "xóa" được thực hiện theo cách dưới đây, áp dụng cho cả hai Admin:

| Loại dữ liệu | Cách xử lý |
| --- | --- |
| Danh mục, dịch vụ, nội dung, tài liệu, cấu hình, task | Thêm, sửa, xóa; đối tượng đang được tham chiếu thì ngừng dùng thay vì xóa hẳn |
| Tài khoản | Thêm, sửa, khóa, thu hồi phiên; bàn giao việc trước khi khóa (BR-032) |
| Khách hàng, cơ hội, lịch hẹn | Thêm, sửa, hủy, ẩn có lý do; xóa hẳn theo yêu cầu của khách và thời hạn lưu trữ (BR-033) |
| Giao dịch tài chính đã chốt | Không xóa; điều chỉnh hoặc hủy có lý do và version (BR-019) |
| Hồ sơ chuyên môn đã chốt | Không ghi đè; bổ sung phiên bản mới có lý do (BR-011) |
| Nhật ký hệ thống | Chỉ xem; không sửa hay xóa (BR-035) |

## 3. Luồng phối hợp đầu cuối

```mermaid
flowchart TD
    A[Khach gui nhu cau / nhan vien tiep nhan] --> B[CRM va phan nguoi phu trach]
    B --> C[Tu van hanh chinh va yeu cau lich]
    C --> D[Nhan vien xac nhan lich kha dung]
    D --> E[Khach xac nhan va nhan nhac lich]
    E --> E1[Form hanh chinh / checklist va task phan thieu]
    E1 --> F[Check-in va doi chieu danh tinh]
    F --> G[Bac si kham va ket luan]
    G --> H{Co ke hoach dich vu duoc duyet?}
    H -->|Khong / hoan| I[Theo doi / hen lai / dong co hoi]
    H -->|Co| J[Dieu phoi nguon luc va dong thuan]
    J --> K[Thu / coc theo chinh sach]
    K --> L[Nguoi co tham quyen xac nhan thuc hien]
    L --> M[Ke hoach cham soc bac si duyet]
    M --> N[Nhan vien theo doi va khach phan hoi]
    N --> O{Can chuyen bac si?}
    O -->|Co| P[Bac si tiep nhan va xu ly]
    O -->|Khong| Q[Tai kham / hoan tat theo doi]
```

Admin theo dõi và điều phối xuyên suốt; các bước của bác sĩ do Admin bác sĩ thực hiện. Sơ đồ không hàm ý tiền cọc là điều kiện đủ để làm dịch vụ, hoặc check-in là đã thực hiện. Thứ tự thu tiền cụ thể theo chính sách dịch vụ; gate chuyên môn/cơ sở/consent không bị bỏ qua.

### 3.1. Điểm bàn giao

| Bàn giao | Bên giao | Bên nhận | Dữ liệu phải có | Được coi hoàn tất khi |
| --- | --- | --- | --- | --- |
| Lead mới | Hệ thống/nhân viên tiếp nhận | Nhân viên phụ trách | Nguồn, channel identity, nhu cầu nếu có, thời điểm | Có owner hoặc hàng đợi chưa phân và cảnh báo |
| Lịch đã xác nhận | Nhân viên | Khách và bác sĩ | Thời gian, địa điểm, loại hẹn, version | Booking lưu thành công; thông báo theo dõi riêng |
| Chuẩn bị trước khám | Khách/nhân viên | Nhân viên đối chiếu, bác sĩ khi cần | Mẫu/version, câu trả lời tự khai, trạng thái đối chiếu, mục thiếu và owner | Hành chính đã rà; phần chuyên môn có bác sĩ nhận, không mọi tick tự đủ điều kiện |
| Khách đến | Nhân viên | Bác sĩ | Định danh đã đối chiếu, mục đích, consent cần thiết | Bác sĩ nhận vào hàng đợi/lần khám |
| Kế hoạch dịch vụ | Bác sĩ | Nhân viên điều phối | Quyết định được duyệt, điều kiện, địa điểm/phạm vi | Người nhận chấp nhận task; lịch chưa tự được chốt |
| Hoàn tất dịch vụ | Người có thẩm quyền | Nhân viên/bác sĩ theo dõi | Ca thực tế, người thực hiện, thời điểm, hướng dẫn duyệt | Task hậu dịch vụ sinh đúng version, không trùng |
| Phản hồi cần chuyên môn | Nhân viên/hệ thống theo rule | Bác sĩ trực/phụ trách | Nội dung gốc, khách, đợt dịch vụ, thời điểm, liên hệ | Có acknowledgement của người nhận, không chỉ gửi thông báo |
| Cuối ca | Nhân viên | Nhân viên ca sau/admin | Task tồn, lịch chưa xác nhận, chênh lệch thu | Người nhận xác nhận bàn giao; SLA giữ nguyên |
| Hồ sơ/recall còn thiếu | Bác sĩ/nguồn hồ sơ được duyệt | Người được giao và bác sĩ phụ trách | Encounter/episode/reference, việc thiếu, hạn và next action | Kết quả/reference đã đối chiếu; không chỉ đóng notification |

## 4. Nghiệp vụ role Khách hàng

### 4.1. Không gian sử dụng

Không cần đăng nhập: trang dịch vụ, đặt tư vấn, liên kết bảo mật để xác nhận/đổi. Đăng nhập cổng khách: lịch của tôi, đăng ký lịch, thông báo và nhắc lịch, khuyến mại nếu đồng ý, lựa chọn riêng tư, yêu cầu hỗ trợ. P1: tài liệu được công bố, thanh toán, chăm sóc.

Giao diện hiện là web, thiết kế theo mobile trước. Sau này đóng gói thành app bằng cùng API và tài khoản, chỉ thêm kênh thông báo đẩy của app, không đổi nghiệp vụ. Domain công khai và HTTPS bổ sung sau; khách bên ngoài chỉ dùng được cổng này khi đã có chúng.

Khách chỉ thấy dữ liệu của mình đã được xác minh; không thấy ghi chú nội bộ, pipeline sale, lương/KPI, khách khác hoặc nội dung chuyên môn chưa công bố. Người đại diện chỉ thấy đúng phạm vi được xác minh, không dùng chung hồ sơ đăng nhập tùy ý.

### UC-KH-01. Đăng ký, đăng nhập và liên kết hồ sơ

**Mức/Chủ thể:** Cổng khách; Khách hàng. Liên kết bảo mật vẫn dùng được khi không có tài khoản.

**Điều kiện:** Khách chấp nhận điều khoản/thông báo riêng tư; đồng ý marketing tách riêng và không bắt buộc.

**Luồng chính:**
1. Khách đăng ký bằng số điện thoại, họ tên và mật khẩu; có giới hạn số lần thử và không tiết lộ số đã có tài khoản hay chưa.
2. Tài khoản mới ở trạng thái `chưa liên kết`: chỉ thấy các yêu cầu do chính tài khoản đó tạo, không thấy hồ sơ cũ dù trùng số điện thoại.
3. Khách yêu cầu liên kết hồ sơ bằng một trong hai cách: mở liên kết bảo mật phòng khám đã cấp khi đặt lịch, hoặc được nhân viên đối chiếu tại quầy/qua điện thoại.
4. Hệ thống lưu bằng chứng và chuyển liên kết sang `verified`; trường hợp số dùng chung, trùng hồ sơ hoặc người đại diện chuyển nhân viên xử lý.
5. Khách vào cổng trong phạm vi đã xác minh, xem thiết bị/session và có thể đăng xuất.

**Kết quả:** Tài khoản role Khách hàng; liên kết contact có bằng chứng, trạng thái pending/verified và audit.

**Ngoại lệ:** Quên mật khẩu: khi chưa có nhà cung cấp SMS/Zalo, nhân viên xác minh rồi cấp liên kết đặt lại có hạn; có nhà cung cấp thì dùng OTP. Sai mật khẩu nhiều lần, số dùng chung/tái cấp, trùng hồ sơ, hồ sơ bị hạn chế: chuyển xác minh, không bypass.

**Nghiệm thu:** Đăng ký bằng số điện thoại không tự mở hồ sơ có sẵn; không tạo được role Nhân viên/Admin qua đăng ký công khai; session hết hiệu lực bị chặn ở backend; đổi ID không xem được dữ liệu khách khác.

### UC-KH-02. Quản lý thông tin và lựa chọn riêng tư

**Mức/Chủ thể:** Cổng khách; Khách hàng đã xác minh. Lựa chọn consent trên form đặt lịch vẫn áp dụng.

**Điều kiện:** Có quyền đối với contact; trường được sửa tách khỏi kết luận/hồ sơ đã chốt.

**Luồng chính:**
1. Khách xem thông tin liên hệ, kênh nhận nhắc lịch, consent theo từng mục đích và phiên bản.
2. Sửa trường cho phép; thay số/email qua xác minh lại, không làm mất quyền hồ sơ bằng thao tác chưa xác minh.
3. Thay lựa chọn marketing/sử dụng ảnh hoặc gửi yêu cầu rút consent.
4. Hệ thống lưu lịch sử, cập nhật quy tắc gửi; yêu cầu ảnh/dữ liệu phức tạp tạo case cho admin.

**Kết quả:** Thông tin đã xác minh cập nhật; consent/version/lịch sử và case nếu cần.

**Ngoại lệ:** Thay định danh có xung đột; cần giữ chứng từ/bệnh án; job tin đang gửi; consent của người đại diện cần xác minh; không tuyên bố xóa được mọi dữ liệu ngay.

**Nghiệm thu:** Tắt marketing không bị diễn giải thành hủy dịch vụ hoặc xóa lịch; thay thông tin định danh không sửa nội dung y khoa; lần gửi sau kiểm tra consent hiện hành.

### UC-KH-03. Gửi yêu cầu lịch tư vấn

**Mức/Chủ thể:** P0; Khách hàng, kể cả truy cập công khai theo quy tắc form. Khách đã đăng nhập được điền sẵn thông tin và thấy yêu cầu trong "Lịch của tôi".

**Điều kiện:** Dịch vụ tư vấn đang mở, có lịch/nguồn lực phù hợp; có thông báo riêng tư và kênh liên hệ cần thiết.

**Luồng chính:**
1. Khách chọn nhu cầu tư vấn, cơ sở, ngày/slot khả dụng; không thấy tên người đặt khác.
2. Nhập tên, liên hệ, ghi chú tối thiểu và lựa chọn nhận thông báo; không yêu cầu ảnh/CCCD ở form marketing.
3. Hệ thống chống spam, xác minh liên hệ theo chính sách, kiểm tra lại lịch tại thời điểm gửi.
4. Tạo yêu cầu `requested`, liên kết contact sau kiểm tra trùng, giao task xác nhận cho nhân viên.
5. Khách nhận mã/yêu cầu và thông báo đang chờ xác nhận, không phải lịch chắc chắn.

**Kết quả:** Appointment request, nguồn web, task người phụ trách và thông báo theo dõi được.

**Ngoại lệ:** Slot vừa hết; đã có yêu cầu tương tự; quá khứ/ngoài giờ; provider tin lỗi; không xác minh được liên hệ; không tự tạo lịch mổ.

**Nghiệm thu:** Hai yêu cầu không tạo confirmed booking trùng; tin lỗi không xóa yêu cầu; nếu giữ chỗ tạm thì có thời hạn và giải phóng rõ.

### UC-KH-04. Xác nhận, xin đổi và hủy lịch

> Khách không tự hủy trong hệ thống: khách gọi hoặc nhắn phòng khám qua Facebook, Zalo, nhân viên hủy trong hệ thống.

**Mức/Chủ thể:** P0 qua link bảo mật; cổng khách qua tài khoản Khách hàng.

**Điều kiện:** Lịch thuộc khách, token/session còn hiệu lực; trạng thái cho phép hành động.

**Luồng chính:**
1. Khách mở lịch, xem thời gian/cơ sở/trạng thái/version và chính sách áp dụng.
2. Xác nhận tham dự hoặc đề nghị ngày khác; yêu cầu đổi chưa làm mất lịch cũ trừ khi chính sách giữ chỗ nói rõ.
3. Nhân viên kiểm tra lịch thay thế, gửi đề nghị; chỉ cập nhật booking sau khi đủ xác nhận và transaction thành công.
4. Nếu hủy, khách gửi lý do; hủy tự động khi trong điều kiện, ngoài điều kiện chuyển người xử lý.
5. Hệ thống cập nhật history/version, vô hiệu nhắc cũ và thông báo bên liên quan.

**Kết quả:** Lịch và yêu cầu thay đổi có trạng thái rõ; tiền cọc xử lý theo nghiệp vụ riêng.

**Ngoại lệ:** Token hết hạn, lịch đã bắt đầu/hoàn tất, sát giờ, lịch mổ cần duyệt lại, slot mới mất, cọc không tự hoàn khi hủy.

**Nghiệm thu:** Người biết ID không đổi lịch được; xin đổi không tự hủy lịch hiện tại; không gửi tin theo version cũ sau thay đổi hợp lệ.

### UC-KH-05. Trao đổi với phòng khám và FAQ AI

**Mức/Chủ thể:** P0 kênh hỗ trợ; auto-FAQ P1 có điều kiện; Khách hàng.

**Điều kiện:** Kênh được kết nối hợp lệ, policy/consent phù hợp; AI chỉ dùng tài liệu công khai duyệt.

**Luồng chính:**
1. Khách gửi câu hỏi trên web/kênh tích hợp; hệ thống ghi hội thoại và nhận diện phạm vi công khai/cá nhân.
2. FAQ tự động nếu được bật chỉ trả lời giờ làm, địa chỉ, quy trình tư vấn và thông tin được công bố, kèm disclosure phù hợp.
3. Câu hỏi cá nhân/chuyên môn hoặc khách yêu cầu người thật được chuyển nhân viên/bác sĩ theo quy tắc.
4. Khách thấy tình trạng tiếp nhận và kênh liên hệ phòng khám; người nhận xác nhận tiếp quản, bot dừng.

**Kết quả:** Hội thoại có owner/handover, thông điệp đã gửi hoặc trạng thái không gửi được.

**Ngoại lệ:** AI lỗi/hết budget, ngoài cửa sổ Meta, spam, thiếu người trực, câu hỏi ngoài tài liệu; dùng hỗ trợ người thật, không giả fallback là AI thành công.

**Nghiệm thu:** Khách không nhận kết luận/chỉ định tự sinh; hỏi thông tin khách khác bị từ chối; bot không gửi song song khi nhân viên tiếp quản.

### UC-KH-06. Xem báo giá, khoản thu và thanh toán

**Mức/Chủ thể:** P0 nhận báo giá/chứng từ qua kênh bảo mật; portal/payment online P1; Khách hàng.

**Điều kiện:** Báo giá thuộc khách, version/hiệu lực rõ; provider thanh toán được chọn nếu online.

**Luồng chính:**
1. Khách xem hạng mục, giá, giảm giá duyệt, tổng dự kiến, khoản đã thu/cọc, còn phải trả và điều kiện hoàn.
2. Chọn phương thức được phép; hệ thống tạo payment intent/reference, không cho khách tự sửa số tiền phía browser.
3. Provider xử lý; hệ thống nhận webhook/xác minh và đối soát trước ghi nhận payment.
4. Khách thấy paid/pending/failed/unknown đúng thực tế, xem biên nhận theo loại chứng từ được cấp.

**Kết quả:** Payment/ref và phân bổ vào báo giá/đợt dịch vụ; lịch/chuyên môn vẫn theo gate riêng.

**Ngoại lệ:** Redirect thành công nhưng chưa webhook; trả thiếu/thừa; webhook trùng; payment đến sau hủy; người khác trả hộ; tạo case đối soát, không ghi paid tùy tiện.

**Nghiệm thu:** Một giao dịch không ghi thu hai lần; khoản cọc không mặc định là doanh thu hoàn thành; thông tin ngân hàng/secret không lộ.

### UC-KH-07. Nhận tài liệu và hướng dẫn chăm sóc đã duyệt

**Mức/Chủ thể:** P1 có điều kiện hồ sơ/portal; Khách hàng đã xác minh.

**Điều kiện:** Tài liệu thuộc khách, được người có thẩm quyền công bố; không gồm ghi chú nội bộ hoặc bản nháp.

**Luồng chính:**
1. Khách mở đợt dịch vụ/lần khám, xem tài liệu được phát hành, lịch tái khám và liên hệ hỗ trợ.
2. Xem/tải qua quyền hiện hành và signed URL ngắn hạn, ghi nhận truy cập cần thiết.
3. Hướng dẫn chăm sóc hiển thị version đã bác sĩ duyệt; bản mới thông báo thay đổi, lưu lịch sử.
4. Khách có thể xác nhận đã đọc; đây không tự thay consent điều trị hoặc chữ ký pháp định.

**Kết quả:** Khách tiếp cận bản được công bố, read acknowledgement riêng, audit phù hợp.

**Ngoại lệ:** Tài liệu bị thu hồi/chưa duyệt, quyền đại diện hết hiệu lực, link hết hạn, thiết bị dùng chung; yêu cầu xác minh lại/hỗ trợ.

**Nghiệm thu:** Không hiển thị nháp/ghi chú sale; link hết hạn bị chặn; người khác không truy cập qua thay ID; tải không tạo URL public.

### UC-KH-08. Phản hồi sau dịch vụ và yêu cầu tái khám

**Mức/Chủ thể:** P0 qua kênh hỗ trợ; portal/upload nhạy cảm P1 có điều kiện; Khách hàng.

**Điều kiện:** Có contact/đợt dịch vụ phù hợp; quy trình chuyển bác sĩ và giờ/kênh hỗ trợ đã được duyệt.

**Luồng chính:**
1. Khách nhận task/thông báo chăm sóc tối thiểu, gửi phản hồi và yêu cầu liên hệ hoặc tái khám.
2. Nội dung/ảnh nếu được phép lưu gắn đúng khách/đợt dịch vụ; xác minh trước gắn vào hồ sơ nhạy cảm.
3. Hệ thống/nhân viên chuyển nội dung cần chuyên môn theo rule đã duyệt, không dùng AI để kết luận an toàn.
4. Bác sĩ nhận, phản hồi/đề nghị tái khám; nhân viên điều phối lịch và ghi nhận khách được liên hệ.

**Kết quả:** Case chăm sóc, acknowledgement người nhận, task hoặc lịch tái khám; nội dung chuyên môn do bác sĩ chốt.

**Ngoại lệ:** Ngoài giờ/không có bác sĩ nhận, kênh lỗi, thông tin thiếu; hiển thị chỉ dẫn liên hệ khẩn đã duyệt và cảnh báo không dùng chat chờ xử lý cấp cứu. Không tự hứa bác sĩ trực 24/7.

**Nghiệm thu:** Không đóng case chỉ vì gửi tin thành công; phản hồi cần chuyên môn có owner/ack/escalation; AI không đưa xử trí cá nhân.

### UC-KH-09. Gửi phản ánh, yêu cầu hoàn hoặc quyền dữ liệu

> Chưa triển khai: hệ thống chưa có kênh gửi và xử lý yêu cầu khách; khách liên hệ phòng khám qua điện thoại. Khách muốn huỷ lịch thì gọi hoặc nhắn phòng khám qua Facebook, Zalo; nhân viên huỷ trong hệ thống.

**Mức/Chủ thể:** P0 nhân viên tiếp nhận; portal P1; Khách hàng.

**Điều kiện:** Xác minh theo mức nhạy cảm; chính sách tiếp nhận/retention và hoàn đã công bố phù hợp.

**Luồng chính:**
1. Khách gửi loại yêu cầu, mô tả, reference lịch/thanh toán nếu có; không yêu cầu cung cấp dữ liệu thừa.
2. Hệ thống tạo ticket/mã, thời gian tiếp nhận, người xử lý và hạn theo chính sách đã chốt.
3. Nhân viên/admin rà hồ sơ; chuyên môn chuyển bác sĩ, hoàn sang approval tài chính, dữ liệu sang quy trình quyền dữ liệu.
4. Khách được cập nhật trạng thái và kết quả/lý do; yêu cầu bổ sung hoặc khiếu nại tiếp được lưu riêng.

**Kết quả:** Ticket có lịch sử, quyết định, bằng chứng và thông báo; không mặc định được hoàn/xóa ngay.

**Ngoại lệ:** Không đúng chủ thể, nghĩa vụ lưu hồ sơ/chứng từ, yêu cầu tranh chấp, tiền chưa đối soát, rút consent ảnh đã xuất bản; tạo các task xử lý phù hợp, không hứa thu hồi mọi bản sao bên ngoài.

**Nghiệm thu:** Yêu cầu hủy lịch không tự duyệt hoàn; dữ liệu người khác không được trả; trạng thái và lý do từ chối/giới hạn truy vết được.

### UC-KH-10. Chuẩn bị thông tin trước buổi khám

**Mức/Chủ thể:** P0 form hành chính/link; phần y khoa P1 có gate; Khách hàng hoặc đại diện đã xác minh đúng phạm vi.

**Điều kiện:** Lịch/yêu cầu thuộc khách, mẫu hiệu lực, quyền/link có hạn; chỉ thu dữ liệu cần thiết và thông báo mục đích.

**Luồng chính:**
1. Khách mở yêu cầu chuẩn bị, thấy thời gian/địa điểm và các trường hành chính được phép; dữ liệu đã xác minh được điền sẵn trong quyền.
2. Điền/xác nhận từng trường; P0 không đưa bệnh án/ảnh vào ô ghi chú tự do để né gate.
3. Gửi bản khai theo template version; hệ thống ghi thời điểm, người khai và trạng thái submitted, không tự verified.
4. Nhân viên đối chiếu hành chính; khi module y khoa bật, bác sĩ rà riêng phần chuyên môn theo UC-NV-13.
5. Khách sửa/bổ sung bằng bản mới có history hoặc được hỗ trợ tại quầy nếu không thể dùng link.

**Kết quả:** Submission/checklist và task phần còn thiếu; gửi form không là confirm lịch, clinical clearance hoặc đồng thuận mọi mục đích.

**Ngoại lệ:** Link hết hạn/thu hồi, lịch đổi version, số dùng chung, khách không sử dụng được form, mẫu mới, đại diện chưa xác minh; chuyển xác minh/tại quầy, không lộ bản cũ ngoài quyền.

**Nghiệm thu:** Không đọc form người khác bằng sửa ID; marketing opt-in riêng không bắt buộc để khám; bản khách tự khai giữ nguồn/version và không tự thành dữ liệu bác sĩ đã xác minh.

### UC-KH-11. Theo dõi lịch và nhận nhắc lịch

**Mức/Chủ thể:** Cổng khách; Khách hàng đã xác minh. Không cần đồng ý marketing vì đây là thông báo dịch vụ.

**Điều kiện:** Lịch thuộc khách; lịch ở trạng thái còn hiệu lực; có ít nhất một kênh nhận.

**Luồng chính:**
1. Khách mở "Lịch của tôi", xem lịch sắp tới và đã qua, trạng thái, thời gian, địa điểm, việc cần chuẩn bị.
2. Khi lịch được xác nhận, đổi hoặc hủy, hệ thống tạo thông báo cho khách theo đúng version lịch.
3. Worker tạo nhắc lịch theo thời điểm cấu hình (đề xuất 24 giờ và 2 giờ trước hẹn), kiểm tra lại lịch, version và kênh ngay lúc gửi.
4. Hệ thống gửi theo thứ tự kênh khả dụng: thông báo trong web; web push hoặc đẩy của app khi đã bật; SMS/Zalo khi có nhà cung cấp.
5. Khách đọc, xác nhận tham dự hoặc xin đổi lịch ngay từ thông báo; thao tác đi theo UC-KH-04.

**Kết quả:** Thông báo có kênh, thời điểm, trạng thái gửi và đã đọc; lịch sử xem lại được trong tài khoản.

**Ngoại lệ:** Khách chưa mở web, không bật thông báo đẩy hoặc kênh lỗi: tạo task gọi cho nhân viên trước giờ hẹn. Web push cần HTTPS; trên iPhone khách phải thêm web vào màn hình chính. Lịch tạo sát giờ: gửi một nhắc, không dồn hai tin.

**Nghiệm thu:** Lịch đã hủy/đổi không còn nhắc theo version cũ; đã gửi không bị coi là đã đọc; nội dung trên màn hình khóa không chứa chi tiết y khoa; khách tắt khuyến mại vẫn nhận nhắc lịch.

### UC-KH-12. Nhận thông báo khuyến mại

**Mức/Chủ thể:** Cổng khách, bật sau nhắc lịch; Khách hàng đã đồng ý. Admin duyệt và gửi; Nhân viên soạn nháp.

**Điều kiện:** Khách đồng ý marketing theo mục đích và version riêng; nội dung đã qua duyệt theo BR-031.

**Luồng chính:**
1. Nhân viên hoặc Admin soạn chiến dịch: nội dung, thời hạn, nhóm khách, kênh, thời điểm gửi.
2. Nội dung có tuyên bố chuyên môn hoặc hình ảnh khách hàng chuyển bác sĩ duyệt; Admin duyệt vận hành.
3. Lúc gửi, worker kiểm tra lại đồng ý marketing, giờ yên lặng và giới hạn tần suất; khách không đạt bị bỏ qua và ghi lý do.
4. Khách xem khuyến mại ở mục riêng, tách khỏi thông báo lịch; có thể mở để đăng ký lịch hoặc tắt nhận ngay tại đó.

**Kết quả:** Chiến dịch có người duyệt, danh sách nhận theo snapshot, trạng thái từng người nhận và lượt đã đọc.

**Ngoại lệ:** Khách rút đồng ý khi job đang chờ; khuyến mại hết hạn; sửa nội dung sau khi duyệt; chưa có kênh ngoài web: chỉ hiển thị trong web, không chuyển thành task gọi.

**Nghiệm thu:** Khách chưa đồng ý không nhận tin; sửa nội dung trọng yếu phải duyệt lại; không chọn nhóm nhận theo dữ liệu sức khỏe khi chưa qua gate; recall và nhắc lịch không bị dùng làm kênh khuyến mại; điều khoản ưu đãi không hứa kết quả điều trị.

## 5. Nghiệp vụ role Nhân viên

### 5.1. Không gian sử dụng và một ca làm

Nhân viên đăng nhập thấy việc hôm nay, inbox, khách hàng và lịch toàn phòng khám, cùng một menu chung. Đầu ca nhận bàn giao; trong ca tiếp nhận/tư vấn/xác nhận/chăm sóc; cuối ca bàn giao task và đối soát nếu có thu tiền.

Mọi nhân viên được làm các chức năng dưới đây, không kiểm tra theo nhóm. Task, hội thoại và ca vẫn được giao cho từng người để rõ trách nhiệm. Admin quản lý quyền, bác sĩ duyệt chuyên môn; Nhân viên không tự nâng quyền hoặc thay kết luận.

### UC-NV-01. Nhận ca và xem danh sách công việc

**Mức/Chủ thể:** P0; Nhân viên có ca hoặc assignment.

**Điều kiện:** Tài khoản hoạt động, quyền hiện hành, ca làm/phạm vi được cấu hình.

**Luồng chính:**
1. Nhân viên đăng nhập, xem ca, lịch hẹn, inbox chưa trả lời, task tới hạn/quá hạn trong quyền.
2. Nhận bàn giao có task tồn và lưu acknowledgement.
3. Ưu tiên theo thời hạn/loại task đã cấu hình; mở từng việc, nhận trách nhiệm nếu hàng đợi cho phép.
4. Hệ thống lưu owner/thời điểm nhận, không reset thời điểm lead/task phát sinh.

**Kết quả:** Danh sách cá nhân và bàn giao được xác nhận; task có người chịu trách nhiệm.

**Ngoại lệ:** Không ca nhưng được phân công đặc biệt; người cũ nghỉ; nhiều người claim đồng thời; quyền bị thu hồi giữa ca.

**Nghiệm thu:** Claim đồng thời chỉ một owner hợp lệ; task ngoài quyền không lộ; nhận ca không xóa SLA đã quá hạn.

### UC-NV-02. Tiếp nhận khách và tạo cơ hội

**Mức/Chủ thể:** P0; Nhân viên.

**Điều kiện:** Có quyền tạo contact/cơ hội; nguồn đầu vào hợp lệ.

**Luồng chính:**
1. Tìm bằng tên/liên hệ/channel identity trong phạm vi; ghi nhận chưa xác minh nếu chỉ thông tin khách tự cung cấp.
2. Tạo contact tối thiểu hoặc chọn bản đã xác minh; không gộp tự động khi chỉ cùng tên/số dùng chung.
3. Tạo cơ hội nhu cầu, nguồn/campaign nếu có, ghi chú hành chính và thời điểm cần liên hệ.
4. Giao owner theo rule hoặc hàng đợi; log hoạt động và task liên hệ đầu.

**Kết quả:** Contact/cơ hội/task/nguồn; chưa có tài khoản khách nếu khách chưa đăng ký.

**Ngoại lệ:** Chưa điện thoại nhưng có page identity; bản trùng; khách từ chối thêm thông tin; spam/không phù hợp cần lý do và quyền phân loại.

**Nghiệm thu:** Lead fanpage không mất vì thiếu số; không tự suy bệnh lý; nguồn đầu không bị sửa thành nguồn mới khi khách quay lại.

### UC-NV-03. Xử lý inbox và nháp AI

**Mức/Chủ thể:** P0 có điều kiện Meta/AI dữ liệu; Nhân viên trực page.

**Điều kiện:** Page/kênh kết nối, conversation thuộc phạm vi, còn quyền gửi; tài liệu mẫu hiện hành.

**Luồng chính:**
1. Nhân viên nhận hội thoại, xem lịch sử được phép và contact liên kết.
2. Dùng mẫu duyệt hoặc yêu cầu AI soạn nháp gắn conversation/contact cụ thể, đầu vào tối thiểu được phép.
3. Kiểm tra đúng khách, nội dung, giá/nguồn và phần cần chuyển bác sĩ; chỉnh sửa rồi gửi.
4. Backend kiểm tra policy kênh tại lúc gửi, lưu trạng thái/provider ID; cập nhật SLA phản hồi của người khi có gửi hợp lệ.
5. Tạo/cập nhật nhu cầu hoặc task từ thông tin có bằng chứng; trường đã xác minh không bị ghi đè bởi AI.

**Kết quả:** Message/audit, nháp và người duyệt, cơ hội/task nếu có; human handover khiến bot dừng.

**Ngoại lệ:** Ngoài cửa sổ Meta, token revoke, provider timeout, người khác tiếp quản, AI sai/ngừng; chuyển task/kênh được phép, không tự gửi bằng tag trái policy.

**Nghiệm thu:** Nháp cho A không dùng lịch/ảnh/tên B; API key không ở browser; bot acknowledgement không tính SLA người; không gửi trùng do retry mù quáng.

### UC-NV-04. Tư vấn hành chính và theo dõi cơ hội

**Mức/Chủ thể:** P0; Nhân viên được giao.

**Điều kiện:** Có cơ hội/owner, bảng giá/thông tin công khai hiệu lực.

**Luồng chính:**
1. Liên hệ khách, trao đổi địa điểm/quy trình tư vấn/chi phí dự kiến được phép; không cam kết kết quả.
2. Ghi nội dung thực trao đổi, kết quả liên hệ và nguồn; không đánh dấu đã liên hệ chỉ vì mở hồ sơ.
3. Cập nhật trạng thái hợp lệ, nhu cầu, lịch liên hệ tiếp; trường hợp chuyên môn chuyển bác sĩ.
4. Đóng mất cơ hội phải có lý do; nhu cầu mới tạo cơ hội mới thay vì sửa mất lịch sử cũ.

**Kết quả:** Activity/pipeline/task có bằng chứng và timestamps.

**Ngoại lệ:** Không nghe máy, không muốn liên hệ, người dùng khác trả lời, mâu thuẫn thông tin; lưu đúng kết quả, không tự gán đã tư vấn thành công.

**Nghiệm thu:** Không chuyển sang dịch vụ hoàn tất bằng một cập nhật sale; opt-out chặn chiến dịch; giao lại lead giữ lịch sử/phân bổ KPI.

### UC-NV-05. Xác nhận và điều phối lịch

**Mức/Chủ thể:** P0 lịch tư vấn; nhiều nguồn lực P1; Nhân viên.

**Điều kiện:** Có quyền booking, nhu cầu và thông tin liên hệ cần thiết; ca/phòng/bác sĩ khả dụng.

**Luồng chính:**
1. Mở yêu cầu, đối chiếu khách/loại hẹn/cơ sở và hỏi khung giờ phù hợp.
2. Kiểm tra thời lượng, buffer, nguồn lực, nghỉ và điều kiện xác nhận.
3. Confirm bằng transaction hoặc gửi đề nghị khung khác; tạo reminder job và thông báo.
4. Đổi/hủy theo chính sách và history/version; yêu cầu lịch dịch vụ chuyên môn phải có duyệt bác sĩ trước xác nhận vận hành.

**Kết quả:** Booking không trùng, version/historical changes và nhiệm vụ nhắc/kênh lỗi riêng.

**Ngoại lệ:** Bác sĩ nghỉ đột xuất, slot mất, khách không xác nhận, mất liên hệ, lịch mổ chưa đủ gate; không cưỡng ép trùng slot hoặc bỏ qua chuyên môn.

**Nghiệm thu:** Confirmation không dựa vào UI check; thay lịch cũ có audit; notification thất bại không đổi confirmed thành chưa tồn tại.

### UC-NV-06. Check-in, hàng đợi và ghi nhận hành chính

**Mức/Chủ thể:** P0; Nhân viên.

**Điều kiện:** Khách tới cơ sở, quyền check-in; quy trình định danh/consent phù hợp.

**Luồng chính:**
1. Tìm lịch/contact, đối chiếu danh tính đủ mức; khách walk-in tạo lịch/lần tiếp nhận đúng quy tắc nguồn lực.
2. Ghi giờ đến, trạng thái check-in, người tiếp nhận, dữ liệu hành chính cần thiết.
3. Tạo hoặc đưa lần khám vào hàng đợi của bác sĩ; bác sĩ nhận thì cập nhật trạng thái tương ứng.
4. Khách muộn/không đến/hủy được xử lý riêng theo chính sách, báo bên liên quan.

**Kết quả:** Attendance và queue item, không tự tạo kết luận hoặc xác nhận đã làm dịch vụ.

**Ngoại lệ:** Nhầm hồ sơ, khách không có lịch, khách đại diện, bác sĩ chưa sẵn sàng, hệ thống down; dùng quy trình tiếp nhận dự phòng và nhập đối soát sau.

**Nghiệm thu:** Check-in không sinh thu tiền/chăm sóc hậu phẫu tự động; no-show có điều kiện thời điểm và lý do, có audit sửa nhầm.

### UC-NV-07. Hỗ trợ lần khám/dịch vụ theo phân công

**Mức/Chủ thể:** Checklist vận hành P0; hồ sơ/ảnh P1 có điều kiện; Nhân viên được phân công theo ca.

**Điều kiện:** Có assignment, quyền trường/ảnh cụ thể; module nhạy cảm qua gate; chỉ làm trong phạm vi công việc được phép.

**Luồng chính:**
1. Nhận checklist hỗ trợ từ kế hoạch được duyệt, kiểm tra đúng khách/ca/cơ sở.
2. Nhập dữ liệu hỗ trợ có nguồn, đánh dấu việc thực hiện hoặc chưa đủ, upload ảnh nếu được phép.
3. Gửi bác sĩ kiểm tra/chốt phần chuyên môn; phần nhân viên không tự thành kết luận/chỉ định.
4. Chỉ xác nhận bước vận hành mình được giao; sự kiện hoàn tất dịch vụ theo người có thẩm quyền đã cấu hình.

**Kết quả:** Checklist/evidence/actor/time và dữ liệu chờ duyệt phù hợp.

**Ngoại lệ:** Thiếu consent, sai người, dữ liệu mâu thuẫn, cần hủy/hoãn; dừng bước liên quan và chuyển bác sĩ, không tự đánh dấu đạt.

**Nghiệm thu:** Nhân viên không ký chuyên môn qua API; ảnh chỉ nhân viên được phân công ca xem; task chưa đủ gate không hoàn tất bằng sửa trạng thái tùy ý.

### UC-NV-08. Chăm sóc, nhắc tái khám và chuyển bác sĩ

**Mức/Chủ thể:** P0; Nhân viên được giao.

**Cập nhật 07/11/2026:** Đã bỏ trang "Chăm sóc & recall" của nhân viên theo quyết định của chủ dự án. Việc chăm sóc xử lý tại "Việc hôm nay"; recall chỉ còn hiển thị ở "Case & tái khám" của bác sĩ, nhân viên chưa có nơi xem hay ghi kết quả recall (mục 6 và BR-042 chưa được đáp ứng đầy đủ).

**Điều kiện:** Task có khách/đợt dịch vụ, thời hạn, owner, hướng dẫn/template bác sĩ duyệt nếu liên quan y khoa.

**Luồng chính:**
1. Nhận task, xem thông tin tối thiểu và hướng dẫn hiệu lực.
2. Gọi/nhắn qua kênh hợp lệ, ghi kết quả và bằng chứng thực hiện.
3. Không liên hệ được thì retry/hoãn có lý do theo chính sách; không đánh dấu hoàn thành như đã chăm sóc thành công.
4. Nội dung cần chuyên môn chuyển bác sĩ, theo dõi acknowledgement và escalation.
5. Hẹn tái khám theo đề nghị chuyên môn; đóng task khi điều kiện hoàn tất được đáp ứng, case chuyên môn vẫn mở nếu chưa giải quyết.
6. Recall chưa có booking, bị hủy hoặc no-show vẫn có owner/next action và deadline theo plan; contacted/declined/no_response có bằng chứng, không biến thành marketing hoặc xóa việc tồn.

**Kết quả:** Task/activity/case/lịch liên quan; outcome phân biệt contacted/no_response/declined/escalated.

**Ngoại lệ:** Khách từ chối, ngoài giờ, bác sĩ không nhận, kênh lỗi; chuyển owner/admin và chỉ dẫn liên hệ đã duyệt, không tự tư vấn xử trí.

**Nghiệm thu:** Bấm đã làm phải có outcome; gửi tin không là resolved case; không sửa lịch chăm sóc bác sĩ đã duyệt một cách tùy ý.

### UC-NV-09. Lập báo giá, thu/cọc và đề nghị hoàn

> Hệ thống chỉ có lập báo giá (giảm tối đa 10%) và thu/cọc; hoàn tiền xử lý ngoài hệ thống.

**Mức/Chủ thể:** P0; Nhân viên.

**Điều kiện:** Có quyền, contact/báo giá/version, bảng giá hợp lệ; hạn mức giảm giá và quy tắc chứng từ.

**Luồng chính:**
1. Lập báo giá theo nhu cầu/kế hoạch hợp lệ; giảm giá ngoài quyền chuyển admin duyệt.
2. Ghi khoản thực thu/cọc với phương thức/reference/chứng từ và phân bổ; xác minh nguồn tiền theo quy trình.
3. Khách yêu cầu hoàn thì lập refund request, lý do, số tiền khả dụng, bằng chứng; không tự ghi hoàn thành.
4. Admin độc lập duyệt; người được giao thực hiện hoàn và đối soát trạng thái thực tế.

**Kết quả:** Quote/payment/refund request/audit; số dư đúng, chứng từ chốt không bị xóa.

**Ngoại lệ:** Trả thiếu/thừa, cọc nhầm đợt, thu hộ, receipt trùng, provider unknown, refund đang pending; tạo điều chỉnh/đối soát, chặn hoàn vượt khả dụng.

**Nghiệm thu:** Người yêu cầu không tự duyệt; khoản hoàn pending được giữ khỏi yêu cầu hoàn khác; không ghi thu/hoàn hai lần bằng retry.

### UC-NV-10. Bàn giao cuối ca và đối soát

**Mức/Chủ thể:** P0; Nhân viên.

**Điều kiện:** Có ca/task; đối soát cần số thực tế.

**Luồng chính:**
1. Tổng hợp inbox/lead/task chưa xong, lịch chưa xác nhận, case cần bác sĩ và trạng thái kênh.
2. Với người thu tiền trong ca, đối chiếu tiền/chứng từ theo phương thức và thực tế, ghi chênh lệch/lý do.
3. Gửi bàn giao cho ca sau/admin; người nhận acknowledgement, chuyển owner hợp lệ.
4. Chốt ca khi đạt điều kiện hoặc để pending discrepancy cho admin, không sửa số giao dịch để khớp giả.

**Kết quả:** Handover/reconciliation session, task xử lý chênh lệch, lịch sử người giao/nhận.

**Ngoại lệ:** Ca sau chưa có người, thiếu tiền/reference, downtime; escalation admin và sổ dự phòng đối soát sau.

**Nghiệm thu:** Đổi ca không mất task/SLA; ca có chênh lệch không tự coi đã khớp; bàn giao không export thông tin nhạy cảm ngoài quyền.

### UC-NV-11. Ca trực, nghỉ phép, chấm công và KPI cá nhân

**Mức/Chủ thể:** Ca/task P0; chấm công/KPI chốt P1; Nhân viên.

**Điều kiện:** Hồ sơ nhân sự liên kết tài khoản, lịch/chính sách kỳ được công bố.

**Luồng chính:**
1. Xem ca, task, chấm công từ nguồn được chọn; thiếu/sai thì gửi yêu cầu điều chỉnh có lý do.
2. Gửi nghỉ/đổi ca; admin kiểm tra người thay, lịch và task trước duyệt.
3. Xem KPI cá nhân có định nghĩa, mục tiêu, cỡ mẫu, nguồn và breakdown theo kỳ.
4. Gửi giải trình trước hạn; admin xử lý, chốt snapshot và thông báo kết quả.

**Kết quả:** Leave/shift-change/correction request và scorecard cá nhân; không tự tính payroll pháp định.

**Ngoại lệ:** Nghỉ gấp, thiếu người, lỗi chấm công, attribution sai, kỳ đã chốt; sửa qua version/approval, không sửa số gốc tùy ý.

**Nghiệm thu:** Nhân viên không sửa KPI/ca/chấm công gốc để tự tăng điểm; không xem lương/KPI người khác mặc định; nghỉ duyệt có kế hoạch bàn giao.

### UC-NV-12. Hỏi đáp tri thức, hỗ trợ tư vấn và tạo nội dung/SOP

**Mức/Chủ thể:** AI hỏi đáp/nháp nội bộ P0 có gate nguồn; workflow đầy đủ P1; Nhân viên được cấp quyền tri thức, tư vấn hoặc content/SOP theo nhiệm vụ.

**Điều kiện:** Use case/quyền nguồn phù hợp; tài liệu y khoa do bác sĩ duyệt, còn hiệu lực và lập chỉ mục thành công; brief/tài sản truyền thông có quyền khi làm nội dung.

**Luồng chính:**
1. Mở Hỏi đáp & tư vấn, chuyển giữa tab Hỏi đáp/Kho tri thức/Cập nhật hoặc chờ duyệt/Lịch sử theo quyền; tài liệu y khoa/SOP ban đầu được rà và công bố. Không lấy bệnh án/ảnh khách làm bộ nguồn chung.
2. Khi bổ sung nguồn, tải PDF/DOCX hoặc bản cập nhật có nguồn/quyền/version/phạm vi; rà trích xuất/OCR rồi gửi bác sĩ duyệt y khoa. Nhân viên không tự đưa bản mới vào hỏi đáp.
3. Hỏi chatbot hoặc nhờ soạn nháp từ câu hỏi đã bỏ định danh; RAG chỉ truy xuất nguồn hiệu lực trong quyền, qua OpenRouter, trả citation tài liệu/version/trang hoặc mục.
4. Mở đoạn nguồn, rà/chỉnh nháp; câu hỏi cần đánh giá y khoa cá nhân hoặc thiếu/mâu thuẫn nguồn chuyển bác sĩ. Người phụ trách gửi trên Facebook/TikTok, không auto-send.
5. Khi làm nội dung, chọn kênh/mục tiêu/chủ đề từ insight tổng hợp được phép; soạn hoặc gọi AI tạo nháp có version/nguồn/người sửa.
6. Gửi review vận hành; tuyên bố chuyên môn gửi bác sĩ duyệt. Sửa trọng yếu phải duyệt lại.
7. Chỉ phát hành khi đủ review, quyền ảnh/consent và người có quyền publish; ghi URL/campaign/task và lịch sử, không coi API đăng mọi kênh luôn sẵn có.

**Kết quả:** Phiên hỏi đáp/citation/nháp có quyền; đề xuất tài liệu/version/review; brief/draft/published record. Nguồn đang dùng tách bản cập nhật chưa duyệt.

**Ngoại lệ:** Nguồn thiếu/mâu thuẫn/hết hiệu lực, lỗi tệp/OCR/index, PII trong tài liệu, nguồn không có quyền, consent ảnh rút, AI bịa/cam kết; dừng dùng nguồn và chuyển người phụ trách, không suy đoán.

**Nghiệm thu:** Citation đúng đoạn/version và ACL; bản chưa duyệt/lỗi index/thu hồi không được dùng; cập nhật không cần huấn luyện lại model. Không đọc bệnh án gốc ngoài phân công để lấy insight; Admin vận hành không thay duyệt y khoa; không chatbot tự gửi tin hoặc chẩn đoán/kê đơn/chốt thủ thuật.

### UC-NV-13. Đối chiếu chuẩn bị trước khám và theo dõi phần thiếu

**Mức/Chủ thể:** P0 checklist hành chính/reference; y khoa có gate riêng; Nhân viên tiếp nhận hoặc hỗ trợ được phân quyền.

**Điều kiện:** Lịch/contact thuộc phạm vi, template/checklist hiệu lực, submission hoặc khách tới quầy; đã có người nhận phần chuyên môn.

**Luồng chính:**
1. Xem lịch sắp tới và trạng thái chuẩn bị; chỉ mở trường hành chính hoặc dữ liệu hỗ trợ đúng quyền.
2. Đối chiếu tên/liên hệ/đại diện và thông tin đã có, đánh dấu từng mục verified/needs_information trong phạm vi; không ghi đè bản tự khai gốc.
3. Tạo task phần thiếu có owner/deadline và liên hệ qua kênh hợp lệ; số không rõ hoặc hồ sơ dùng chung chuyển xác minh.
4. Mục y khoa gửi bác sĩ, nhân viên không tự đánh dấu đủ điều kiện; nhân viên chỉ thấy trạng thái cần rà, không xem nội dung y khoa ngoài quyền.
5. Khi khách đến, chuyển checklist và việc tồn cho bác sĩ/hàng đợi; khách không dùng form vẫn có quy trình tại quầy.

**Kết quả:** Checklist review/history, task/assignment; readiness hành chính độc lập readiness chuyên môn và booking/payment.

**Ngoại lệ:** Mẫu/lịch thay, form bỏ dở, thông tin mâu thuẫn, bác sĩ vắng, quyền bị thu hồi; giữ việc chưa xong và bàn giao, không đánh dấu ready tất cả để đóng task.

**Nghiệm thu:** Submitted không tự ready; nhân viên không ký/chốt y khoa; trường đã có không buộc nhập lại; đổi template/lịch chỉ yêu cầu rà lại mục bị ảnh hưởng theo policy có version.

### UC-NV-14. Quản lý danh sách chờ tư vấn và đề nghị slot

**Mức/Chủ thể:** P1 staff-assisted; Nhân viên.

**Điều kiện:** Khách đồng ý vào waitlist tư vấn, có nhu cầu loại hẹn/bác sĩ/cơ sở/khoảng thời gian và kênh liên hệ hợp lệ; policy ưu tiên/offer expiry được admin duyệt.

**Luồng chính:**
1. Tạo entry theo contact/nhu cầu, ghi thời điểm, điều kiện phù hợp và owner; khách có thể rút yêu cầu.
2. Khi có chỗ trống, nhân viên xem danh sách phù hợp theo rule minh bạch, không tự ưu tiên vì giá trị thương mại trái policy.
3. Gửi một offer hoặc số offer giới hạn theo policy với hạn phản hồi; offer không giữ slot và không ghi confirmed.
4. Khách đồng ý qua link đúng quyền hoặc nhân viên ghi bằng chứng cuộc gọi; backend kiểm tra lại ca/nguồn lực và confirm bằng transaction.
5. Slot hết/offer expired/khách từ chối được ghi kết quả và next action; tắt offer liên quan sau confirm và cập nhật entry.

**Kết quả:** Waitlist entry/offer/history, booking mới khi confirm thành công; không tự gửi toàn danh sách.

**Ngoại lệ:** Hai khách cùng đồng ý, slot đã nhận, ngoài cửa sổ Meta, bác sĩ nghỉ, offer hết hạn/rút, duplicate reply; không overbook, không gửi trái policy.

**Nghiệm thu:** Một slot chỉ một confirm; accepted offer không bypass database/gate; lịch mổ không được offer công khai; hạn/ưu tiên ghi audit và không reset vị trí vô lý khi liên hệ lại.

### UC-NV-15. Liên kết vật tư thực dùng theo ca

**Mức/Chủ thể:** P1 có điều kiện nếu xây module; P0 dùng nguồn vật tư hiện hành và reference cần thiết; Nhân viên được giao hỗ trợ/vật tư.

**Điều kiện:** Phòng khám chốt loại vật tư cần truy vết, nguồn sổ chính, quyền, đơn vị tính, policy lô/hạn/serial và phạm vi cơ sở; ca đã có kế hoạch được duyệt.

**Luồng chính:**
1. Kiểm tra thông tin vật tư tại nguồn chính, ghi reference liên kết đúng ca; không nhận ca cần truy vết khi chưa có quy trình/nguồn đáp ứng.
2. Nếu module bật, nhập/đối chiếu sản phẩm, lô/hạn/serial khi áp dụng, chứng từ và đơn vị; không suy từ tên dịch vụ hoặc dữ liệu AI.
3. Ghi số thực dùng sau xác nhận đúng người/quy trình; reserve khác consume, đã cọc không tự trừ kho.
4. Hoãn/hủy/điều chỉnh dùng workflow release/return/adjustment giữ history; đối soát với nguồn chính, không trừ hai lần do replay.
5. Khi có thông báo thu hồi/vấn đề vật tư, người có quyền tìm ca liên quan, giao bác sĩ xử lý và lưu kết quả; không tự chẩn đoán hoặc gửi cảnh báo y khoa bằng bot.

**Kết quả:** Reference/use record/movement hoặc báo cáo đối chiếu theo phạm vi được duyệt; không thay toàn bộ kho thuốc/ERP.

**Ngoại lệ:** Thiếu/không rõ lô, hết hạn/thu hồi theo nguồn, lệch tồn/đơn vị, ca chuyển cơ sở hoặc nguồn chính không truy cập được; chặn bước cần điều kiện và chuyển người phụ trách theo policy, không invent dữ liệu.

**Nghiệm thu:** Record đúng ca và nguồn; duplicate event không tiêu hao hai lần; phần bắt buộc truy vết không bị bỏ vì module custom còn P1; nhân viên content/sale không tự xem hoặc sửa dữ liệu ngoài quyền.

## 6. Nghiệp vụ chuyên môn của Bác sĩ (role Admin)

### 6.1. Không gian sử dụng và trách nhiệm

Phần này mô tả công việc chuyên môn của Admin bác sĩ: lịch và hàng đợi, hồ sơ, yêu cầu chuyên môn, kế hoạch dịch vụ, chăm sóc/tái khám, duyệt tài liệu. Cùng một tài khoản đó có toàn bộ quyền Admin ở mục 7, gồm tài chính, nhân sự và xem mọi khách hàng. Màn hình đăng nhập mặc định mở lịch và hàng đợi của bác sĩ.

P0 có thể ghi nhận kết quả vận hành/tham chiếu hồ sơ chính đang dùng. Nhập/chốt hồ sơ chuyên môn số chỉ bật sau gate pháp lý, bảo mật, phạm vi hành nghề và quy trình ký/duyệt; không coi thao tác nút ký là chữ ký pháp định mặc nhiên.

### UC-BS-01. Quản lý lịch cá nhân và nhận hàng đợi

**Mức/Chủ thể:** P0; Bác sĩ.

**Điều kiện:** Hồ sơ bác sĩ/ca/phạm vi dịch vụ được admin thiết lập, appointment/queue thuộc phân công.

**Luồng chính:**
1. Xem lịch tư vấn/tái khám/dịch vụ, địa điểm, mục đích và khách đã check-in trong quyền.
2. Nhận lần khám/hàng đợi; lưu bác sĩ chịu trách nhiệm và thời điểm bắt đầu.
3. Đề nghị nghỉ/đổi thời gian; admin/nhân viên điều phối lịch bị ảnh hưởng với khách.
4. Việc ngoài phân công cần chuyển hoặc cấp quyền đúng quy trình.

**Kết quả:** Queue/appointment acceptance và yêu cầu điều phối; không tự hủy hàng loạt lịch đã xác nhận.

**Ngoại lệ:** Ca trùng, bác sĩ vắng, khách nhầm hồ sơ, cấp phân công khẩn; không khám/chốt vào sai hồ sơ.

**Nghiệm thu:** Nhận hàng đợi có audit; sửa availability không làm biến mất confirmed booking; không truy cập khách ngoài quyền bằng ID.

### UC-BS-02. Khám và lập hồ sơ chuyên môn

**Mức/Chủ thể:** P1 có điều kiện; Bác sĩ phụ trách.

**Điều kiện:** Định danh đúng, module đủ gate, có lần khám/phạm vi chuyên môn phù hợp và quyền dữ liệu.

**Luồng chính:**
1. Đối chiếu khách, nhu cầu, thông tin hỗ trợ/tiền sử đã được thu đúng quy trình; kiểm tra nguồn/độ xác minh.
2. Lập nội dung chuyên môn và kế hoạch trong phạm vi; dữ liệu nhân viên nhập được đánh dấu và bác sĩ kiểm tra.
3. Lưu nháp, kiểm tra trường bắt buộc theo mẫu được duyệt và tài liệu liên quan.
4. Chốt bằng phương thức ký/duyệt phù hợp; phát hành phần được phép cho khách, giữ ghi chú nội bộ theo quy tắc.

**Kết quả:** Clinical record draft/final/version, actor/time; kế hoạch/task phù hợp, không AI quyết định.

**Ngoại lệ:** Thiếu thông tin/consent, sai định danh, cần đánh giá thêm, lỗi ký, đồng thời sửa; để pending/draft và xử lý, không final giả.

**Nghiệm thu:** Nhân viên không final; thao tác dự phòng của Admin vận hành ghi đúng người và không thành chữ ký bác sĩ; hồ sơ chốt không ghi đè; dữ liệu hỗ trợ không tự là kết luận.

### UC-BS-03. Duyệt chuyên môn cho kế hoạch dịch vụ

**Mức/Chủ thể:** P1 có điều kiện, P0 chỉ tham chiếu quyết định trong hệ thống hồ sơ chính; Bác sĩ.

**Điều kiện:** Lần khám phù hợp, phạm vi dịch vụ/cơ sở được phép, thông tin cần thiết theo quy trình chuyên môn đã duyệt.

**Luồng chính:**
1. Bác sĩ lập kế hoạch hoặc ghi lý do chưa phù hợp/cần bổ sung; không dựa vào điểm lead/tiền cọc.
2. Xác định điều kiện cần hoàn tất, người thực hiện có thẩm quyền, địa điểm và các bước cần review.
3. Gửi quyết định duyệt/tạm hoãn/không duyệt theo version, nội dung phù hợp chuyển điều phối.
4. Nhân viên/admin kiểm tra nguồn lực và consent vận hành; thay đổi ảnh hưởng chuyên môn phải bác sĩ duyệt lại.

**Kết quả:** Plan clinical approval và task điều phối; không tự sinh confirmed surgery booking chỉ bởi clinical approval.

**Ngoại lệ:** Chưa đủ điều kiện, đổi bác sĩ/cơ sở/dịch vụ, decision hết hiệu lực theo quy tắc, khách không đồng ý; quay lại review hoặc hoãn.

**Nghiệm thu:** Thu tiền không vượt gate; người không phải bác sĩ không duyệt chuyên môn; kế hoạch changed không dùng approval cũ cho phần bị ảnh hưởng.

### UC-BS-04. Kiểm tra trước ca và xác nhận thực hiện

**Mức/Chủ thể:** P1 có điều kiện; Bác sĩ chịu trách nhiệm; nhân viên chỉ hỗ trợ bước được giao.

**Điều kiện:** Có kế hoạch/lịch hợp lệ, cơ sở/phạm vi phù hợp, checklist/consent và người thực hiện theo quy trình.

**Luồng chính:**
1. Đối chiếu khách/ca/địa điểm, trạng thái điều kiện; các mục chuyên môn do người có thẩm quyền xác nhận.
2. Quyết định proceed/hoãn/hủy theo chuyên môn, lưu lý do và cập nhật cho điều phối.
3. Ghi nhận thực hiện thực tế và kết quả trong hồ sơ chính/ module đã đủ gate.
4. Xác nhận service_completed khi đúng điều kiện; phát hành kế hoạch hậu dịch vụ đã duyệt, sinh task một lần theo event/version.

**Kết quả:** Service event/clinical record/reference, kế hoạch chăm sóc; tác động tài chính theo quy tắc riêng.

**Ngoại lệ:** Checklist thiếu, thay người/cơ sở, ca không thực hiện/hủy giữa quy trình, nhập muộn; không đánh dấu completed chỉ vì tới phòng khám.

**Nghiệm thu:** Check-in/paid không tự completed; chỉ actor có quyền xác nhận; event retry không sinh task hậu phẫu trùng.

### UC-BS-05. Lập và duyệt kế hoạch chăm sóc/tái khám

**Mức/Chủ thể:** P0 dùng mẫu đã duyệt/nguồn hồ sơ chính; P1 kế hoạch cá nhân số; Bác sĩ.

**Điều kiện:** Có đợt dịch vụ/lần khám phù hợp; nguồn hướng dẫn và người chịu trách nhiệm.

**Luồng chính:**
1. Chọn mẫu đã duyệt cho loại dịch vụ, điều chỉnh theo ca trong phạm vi chuyên môn.
2. Chốt thời điểm follow-up, nội dung được gửi, câu hỏi thu nhận và rule chuyển bác sĩ.
3. Giao người/nhóm theo dõi; xác định kênh liên hệ và thời gian bác sĩ nhận case, không tự mặc định 24/7.
4. Công bố bản khách được xem; thay kế hoạch tạo version và vô hiệu job cũ phù hợp.

**Kết quả:** Care plan/version, task schedule/owner, hướng dẫn khách và escalation rule.

**Ngoại lệ:** Không có kênh hợp lệ, khách không đồng ý liên hệ, bác sĩ nghỉ; bàn giao và task thay thế, không mất theo dõi.

**Nghiệm thu:** Không áp lịch 1-7-30 chung mọi ca; AI/nhân viên không sửa chỉ dẫn đã chốt; worker dùng version còn hiệu lực.

### UC-BS-06. Tiếp nhận case chuyên môn và tái khám

**Mức/Chủ thể:** P0 quản lý case/tham chiếu; hồ sơ nội dung số P1 có điều kiện; Bác sĩ.

**Điều kiện:** Case được giao, thông tin gốc/khách/đợt dịch vụ và liên hệ đủ mức; quy trình ngoài giờ đã chốt.

**Luồng chính:**
1. Bác sĩ nhận case, acknowledgement và thời điểm; xem nguồn phản hồi trong quyền.
2. Xử lý theo chuyên môn thực tế, đề nghị thông tin/tiếp xúc/tái khám phù hợp; không dùng AI kết luận thay.
3. Ghi quyết định trong nguồn hồ sơ được phép, chuyển hướng dẫn/đề nghị lịch cho nhân viên/khách.
4. Theo dõi đến điều kiện resolved hoặc chuyển bác sĩ/cơ sở phù hợp; đóng case có lý do/kết quả.

**Kết quả:** Professional response/reference, task/lịch và resolution hoặc referral có người nhận.

**Ngoại lệ:** Thiếu thông tin, không liên hệ được, ngoài phạm vi, bác sĩ bận; escalation theo lịch trực và hướng dẫn liên hệ đã duyệt; không hệ thống tự bảo đảm an toàn.

**Nghiệm thu:** Gửi thông báo không là acknowledgement; case được chuyển có người nhận; không đóng bằng bot reply hoặc nhận xét không có căn cứ.

### UC-BS-07. Sửa bổ sung hồ sơ và chuyển bác sĩ

**Mức/Chủ thể:** P1 có điều kiện; Bác sĩ trong phạm vi được phép.

**Điều kiện:** Có hồ sơ chốt hoặc nhu cầu bàn giao; quy tắc amendment và người nhận hợp lệ.

**Luồng chính:**
1. Bác sĩ chọn hồ sơ, tạo bổ sung với lý do/reference bản trước, không ghi đè/xóa bản cũ.
2. Kiểm tra và chốt bổ sung theo quy trình, đánh dấu nội dung khách cần được thông báo.
3. Khi chuyển ca, gửi tóm tắt có nguồn, kế hoạch/task/case tồn; bác sĩ nhận xác nhận tiếp quản.
4. Quyền truy cập cập nhật theo phân công, lịch sử tác giả/trách nhiệm không bị đổi thành người mới.

**Kết quả:** Amendment/version và transfer history/acknowledgement.

**Ngoại lệ:** Tác giả cũ nghỉ, tranh chấp, đồng thời sửa, cần legal hold; người được phép bổ sung theo chính sách, không sửa tên người ký cũ.

**Nghiệm thu:** Mọi amendment có lý do/actor/time; transfer không bỏ case; thu hồi quyền không làm mất audit tài liệu.

### UC-BS-08. Duyệt SOP/nội dung và sử dụng AI

**Mức/Chủ thể:** AI nội bộ P0; workflow/SOP đầy đủ P1; Bác sĩ.

**Điều kiện:** Tài liệu/brief được giao review, quyền nguồn; AI chỉ tài liệu được phép, không ảnh/hồ sơ cá nhân chưa qua gate.

**Luồng chính:**
1. Mở bản nháp và nguồn, xem phần tuyên bố chuyên môn/ảnh/điều kiện sử dụng.
2. Trong Hỏi đáp & tư vấn, tab Kho tri thức/Cập nhật hoặc chờ duyệt cho phép tải/bổ sung tài liệu y khoa/SOP có quyền hoặc rà bản nhân viên đề xuất; đối chiếu nguồn, trích xuất/OCR, tính phù hợp, phạm vi và hạn rà lại.
3. Bác sĩ duyệt/từ chối/yêu cầu sửa phần chuyên môn, lưu reviewer/version và phạm vi duyệt.
4. SOP chuyên môn có hiệu lực sau đầy đủ bước; nội dung còn phải qua admin/vận hành và quyền consent ảnh trước publish.
5. Với tri thức, bản duyệt phải lập chỉ mục/kiểm tra nguồn thành công trước dùng; thu hồi/hết hiệu lực ngừng retrieval và xử lý cache theo policy.
6. Hỏi chatbot theo tài liệu hiệu lực trong quyền, mở citation theo đoạn/version, rà trước tư vấn; AI chỉ nháp, không là nguồn thẩm quyền độc lập, không tự gửi khách.

**Kết quả:** Clinical review/feedback, tài liệu/version/phạm vi hiệu lực, câu trả lời có citation được người phụ trách rà.

**Ngoại lệ:** Nguồn mâu thuẫn/hết hiệu lực, AI bịa/cam kết, thay nội dung sau duyệt, dữ liệu nhạy cảm trong brief; chặn/gỡ dữ liệu và review lại.

**Nghiệm thu:** Admin vận hành không thay clinical review; sửa phần chuyên môn vô hiệu duyệt cũ; thiếu/mâu thuẫn nguồn báo chưa đủ dữ liệu; chỉ nguồn đã duyệt/index thành công/đúng ACL được dùng.

### UC-BS-09. Lịch làm việc, báo cáo và KPI phù hợp

**Mức/Chủ thể:** P0 báo cáo/lịch; P1 chốt KPI; Bác sĩ.

**Điều kiện:** Chính sách vai trò/kỳ và nguồn dữ liệu rõ; quyền báo cáo đúng phạm vi.

**Luồng chính:**
1. Xem ca/lần khám/dịch vụ/case/task theo phân công và kỳ.
2. Gửi nghỉ/đổi ca và đề nghị bàn giao, không tự làm mất lịch xác nhận.
3. Xem chỉ số vận hành như hồ sơ hoàn thiện đúng quy trình hoặc acknowledgement case; kiểm tra breakdown/cỡ mẫu.
4. Gửi giải trình, admin xử lý chính sách vận hành; chỉ số chất lượng chuyên môn cần quy trình chuyên biệt không do AI tự chấm.

**Kết quả:** Báo cáo phạm vi cá nhân, change request, scorecard/giải trình nếu được áp dụng.

**Ngoại lệ:** Attribution ca nhiều người, hồ sơ nhập muộn, chuyển bác sĩ, metric dễ thúc chỉ định không phù hợp; review/chỉnh rule, không thưởng theo số ca bất chấp chất lượng.

**Nghiệm thu:** Không AI đánh giá chất lượng điều trị hay tự chấm bác sĩ; báo cáo không lộ bệnh nhân ngoài phạm vi; kỳ chốt sửa có version.

### UC-BS-10. Rà hồ sơ còn thiếu và nhu cầu tái khám chưa hoàn tất

**Mức/Chủ thể:** P0 task/reference nguồn chính; P1 hồ sơ số trong ứng dụng sau gate; Bác sĩ phụ trách.

**Điều kiện:** Có encounter/episode được giao, nguồn hồ sơ chính được duyệt, task thiếu hồ sơ/checklist/recall và rule hạn theo loại việc.

**Luồng chính:**
1. Xem việc chưa hoàn thiện theo khách/lần khám, hạn và lý do; không mở hồ sơ ngoài phân công.
2. Rà thông tin khách tự khai và phần chuyên môn tại nguồn phù hợp; xác nhận phần đã kiểm chứng, yêu cầu bổ sung hoặc quyết định hoãn theo thẩm quyền.
3. Hoàn thiện/chốt ở nguồn bệnh án chính; ứng dụng vận hành nhận reference/version và trạng thái bàn giao tối thiểu, không chứa bản sao bệnh án trong ghi chú sale.
4. Rà recall chưa đặt/hủy/no-show và case chưa giải quyết; chỉ định next action, người nhận và hạn theo chuyên môn.
5. Hoàn tất task khi có kết quả/reference thực tế; sửa hồ sơ đã chốt dùng amendment, chuyển người phụ trách có acknowledgement và giữ deadline.

**Kết quả:** Review/reference/task outcome và kế hoạch tiếp theo; công việc hồ sơ, clinical clearance và kết thúc theo dõi là các quyết định khác nhau.

**Ngoại lệ:** Nguồn ngoài lỗi, tài liệu thiếu/khác version, khách không liên hệ được, bác sĩ nghỉ; task waiting/escalation vẫn có owner, không tạo completed/final giả.

**Nghiệm thu:** Danh sách việc tồn có giá trị ở pilot P0 dù chưa có EMR custom; thông tin khách khai không tự thành medical verified; notification đã gửi không đóng task hồ sơ/case/recall.

## 7. Nghiệp vụ role Admin

### 7.1. Không gian sử dụng và trách nhiệm

Dashboard toàn phòng khám, CRM/phân khách, điều phối lịch, nhân sự/quyền, tài chính/approval, KPI, nội dung/SOP, tích hợp/AI, audit và sự cố. Hai Admin có quyền cao nhất như nhau; cách phân vai giữa Admin bác sĩ và Admin vận hành ở mục 1.3.

Admin xem, thêm, sửa, xóa mọi đối tượng theo mục 2.4. Không ai, kể cả Admin, được sửa tác giả, làm mất audit, vượt policy Meta/OpenRouter, đánh dấu hoàn tiền thực tế chỉ bằng phê duyệt hoặc biến nháp thành bệnh án đã ký ngoài quy trình của bác sĩ.

### UC-AD-01. Thiết lập phòng khám, dịch vụ và chính sách

**Mức/Chủ thể:** P0; Admin.

**Điều kiện:** Quyền cấu hình, thông tin cơ sở/phạm vi và người duyệt chuyên môn đã xác nhận.

**Luồng chính:**
1. Thiết lập cơ sở/giờ làm, loại lịch, bác sĩ/nguồn lực, thời lượng/buffer, dịch vụ tư vấn và danh mục được phép.
2. Lập bảng giá/version/ngày hiệu lực, chính sách cọc/hoàn, quy tắc đặt/đổi/hủy và giờ yên lặng.
3. Cấu hình SLA/assignment/template hành chính; nội dung chuyên môn chuyển bác sĩ duyệt.
4. Preview tác động, kiểm tra dữ liệu còn dùng, công bố chính sách có hiệu lực; không áp hồi tố tùy ý.

**Kết quả:** Config/version/effective date và audit; lịch/báo giá đã chốt giữ chính sách tham chiếu phù hợp.

**Ngoại lệ:** Dịch vụ không phù hợp cơ sở, giá chồng hiệu lực, nguồn lực bị khóa nhưng có booking; chặn hoặc tạo kế hoạch xử lý trước áp dụng.

**Nghiệm thu:** Thay bảng giá không tự đổi báo giá cũ; cấu hình dịch vụ không thay quyền chuyên môn; không xóa nguồn lực đang có lịch mà mất lịch sử.

### UC-AD-02. Tài khoản và ba role

**Mức/Chủ thể:** P0; Admin.

**Điều kiện:** Xác minh nhân sự.

**Luồng chính:**
1. Tạo/mời tài khoản nội bộ với role Nhân viên hoặc Admin, không cần chọn nhóm. Khách hàng tự đăng ký theo UC-KH-01, không qua màn hình này.
2. Đánh dấu tài khoản bác sĩ và liên kết nguồn lực bác sĩ trên lịch.
3. Kiểm tra tác động quyền, lưu người cấp và lý do.
4. Khi đổi việc/nghỉ, khóa/revoke session/token, bàn giao task/case/lịch và giữ audit.

**Kết quả:** Role assignment và lifecycle account; vẫn đúng ba role.

**Ngoại lệ:** Admin cuối cùng bị khóa, mời sai người, nghỉ đột xuất; dùng Admin còn lại hoặc recovery đặc quyền có kiểm soát, không mở tài khoản chung.

**Nghiệm thu:** Không tự nâng quyền từ browser; không khóa được Admin cuối cùng; revoke chặn session cũ; đăng ký khách công khai không tạo được tài khoản nội bộ.

### UC-AD-03. Quản trị CRM, phân khách, import và gộp

**Mức/Chủ thể:** P0; Admin.

**Điều kiện:** Nguồn dữ liệu được phép xử lý, quyền import/export/gộp và chính sách owner/attribution.

**Luồng chính:**
1. Xem hàng đợi chưa phân/quá hạn, cấu hình chia theo ca/năng lực/tải/campaign đã chốt.
2. Chuyển owner khi cần, chuyển task tồn và lưu lý do; không reset SLA/nguồn đầu.
3. Import preview/mapping, lỗi từng dòng/trùng; duyệt chạy và đối chiếu kết quả.
4. Gộp contact chỉ sau đối chiếu; giữ lineage/các liên kết, phương án sửa gộp sai; export theo mục đích/quyền và thời hạn tải.

**Kết quả:** Assignment/import report/merge history/audit và dữ liệu không mất nguồn.

**Ngoại lệ:** Số dùng chung, ID page khác, file lỗi, hồ sơ nhạy cảm trùng, gộp ảnh hưởng tài chính; review sâu và chặn gộp tự động khi không đủ bằng chứng.

**Nghiệm thu:** Import không tự công khai hồ sơ; gộp sai truy được/sửa được theo quy trình; export không bypass lớp bảo vệ trường nhạy cảm.

### UC-AD-04. Điều phối lịch và xử lý vắng nguồn lực

**Mức/Chủ thể:** P0 tư vấn; P1 ca nhiều nguồn lực; Admin.

**Điều kiện:** Quyền điều phối, availability/confirmed booking và clinical approval cho loại cần chuyên môn.

**Luồng chính:**
1. Xem tải bác sĩ/phòng, requested/confirmed và lịch có nguy cơ thiếu nguồn lực.
2. Khi bác sĩ nghỉ/nguồn lực hỏng, khóa slot mới, liệt kê lịch bị ảnh hưởng; không âm thầm hủy.
3. Giao nhân viên liên hệ đổi lịch hoặc bác sĩ tiếp quản; thay đổi chuyên môn cần duyệt lại.
4. Confirm lịch mới khi đủ điều kiện, ghi version, vô hiệu job nhắc cũ và theo dõi thông báo.

**Kết quả:** Availability/change requests/booking history và task thông báo.

**Ngoại lệ:** Không có nguồn thay, khách không đồng ý, lịch mổ/cọc liên quan, đổi nhiều lịch đồng thời; tạo case/approval phù hợp, không ép trùng nguồn lực.

**Nghiệm thu:** Admin không bỏ qua kiểm tra overlap; đổi cơ sở/bác sĩ ảnh hưởng approval; mọi lịch bị tác động có người xử lý.

### UC-AD-05. Phê duyệt tài chính và đối soát

> Chưa triển khai trong hệ thống: hoàn tiền và giảm giá trên 10% phòng khám xử lý bên ngoài; đối soát lệch chỉ lưu số lệch kèm lý do.

**Mức/Chủ thể:** P0; Admin.

**Điều kiện:** Request/chứng từ/reference đầy đủ, người duyệt độc lập với người yêu cầu; quyền/hạn mức.

**Luồng chính:**
1. Xem yêu cầu giảm giá/hoàn/điều chỉnh, lý do và số tiền khả dụng kể cả khoản pending đã giữ.
2. Duyệt/từ chối/yêu cầu bổ sung, lưu decision/version; không sửa số tiền đề nghị âm thầm.
3. Giao người thực hiện; provider/kế toán xác minh trạng thái thực thu/hoàn, đối soát và phân bổ.
4. Review ca lệch, xử lý bằng điều chỉnh có chứng từ; chốt ca/báo cáo theo rule dòng tiền và doanh thu.

**Kết quả:** Approval, payment/refund state, adjustment/reconciliation và audit.

**Ngoại lệ:** Người duyệt là người yêu cầu, provider unknown, hoàn vượt số dư, thay amount sau duyệt, chốt kỳ có tranh chấp; chặn/duyệt lại/để pending.

**Nghiệm thu:** Approved không là refunded; request sửa trọng yếu mất approval cũ; không xóa transaction chốt hoặc đếm một khoản hai lần.

### UC-AD-06. Nhân sự, ca, nghỉ và bàn giao

**Mức/Chủ thể:** P0 cơ bản; chấm công P1; Admin.

**Điều kiện:** Hồ sơ nhân sự, phạm vi quyền, ca tối thiểu và người thay phù hợp.

**Luồng chính:**
1. Quản lý hồ sơ công việc, bố trí ca/page/bác sĩ và nguồn chấm công được chọn.
2. Review nghỉ/đổi ca/điều chỉnh chấm công với lý do và bằng chứng.
3. Kiểm tra lịch/task/case bị ảnh hưởng, phân người thay và acknowledgement trước hoặc cùng quy trình duyệt.
4. Công bố ca/quyết định; theo dõi thiếu người và task chưa bàn giao.

**Kết quả:** Shift/leave/correction approval, assignment/history, không là payroll hoàn chỉnh.

**Ngoại lệ:** Nghỉ khẩn, không người thay, chồng ca, dữ liệu công thiếu; escalation/chính sách ngoại lệ có audit, không tự sửa số liệu để khớp KPI.

**Nghiệm thu:** Nghỉ được duyệt không bỏ lịch khách; correction giữ dữ liệu gốc/nguồn; không lộ lương cho nhân viên khác.

### UC-AD-07. Cấu hình, review và chốt KPI

**Mức/Chủ thể:** P0 đo; P1 chốt điểm/thưởng; Admin.

**Điều kiện:** Định nghĩa metric/nguồn, mục tiêu/trọng số/cỡ mẫu/attribution và kỳ hiệu lực đã chốt.

**Luồng chính:**
1. Cấu hình metric theo vị trí công việc: chiều tốt/xấu, loại cohort/event, exclusions, thời gian theo dõi và công thức mục tiêu 0.
2. Công bố trước kỳ; chạy đo thử, cho nhân viên/bác sĩ xem breakdown và gửi giải trình.
3. Review lỗi dữ liệu/attribution, duyệt điều chỉnh bằng workflow, lưu căn cứ.
4. Chốt snapshot/version; nếu mở lại kỳ phải có quyền/lý do và phiên bản mới, thông báo người bị ảnh hưởng.

**Kết quả:** Policy/metric snapshot/scorecard/appeal decision; payroll chỉ export/integration sau.

**Ngoại lệ:** Cỡ mẫu ít, dữ liệu chưa tới, lead đổi owner, metric kích thích spam/chỉ định sai, target 0; không tự chấm bằng một công thức v/t chung.

**Nghiệm thu:** Bot reply không tính human SLA; snapshot không đổi theo policy mới; AI chỉ diễn giải số đã tính, không tự chấm thưởng/chất lượng điều trị.

### UC-AD-08. Kết nối fanpage và kênh nhắc lịch

**Mức/Chủ thể:** P0 có điều kiện; Admin.

**Điều kiện:** Quyền Page/Business/provider và ownership rõ; quyền/API/policy đủ cho người dùng thực tế.

**Luồng chính:**
1. Kết nối qua flow chính thức, chọn page/kênh, xác minh webhook/signature và callback.
2. PoC người ngoài role tester; kiểm tra nhận/gửi, loại tin, cửa sổ policy, token revoke và trạng thái delivery.
3. Gán nhân viên/giờ trực, policy handover, template/mục đích/consent và fallback gọi.
4. Bật theo page/kênh; theo dõi health/token/rate limit, reconnect có audit, có thể ngắt mà CRM vẫn chạy.

**Kết quả:** Integration/channel configuration và permission evidence; secrets được bảo vệ, không hiện key/token thô cho danh sách người dùng.

**Ngoại lệ:** App Review/access chưa đủ, token mất, cửa sổ đóng, callback lỗi, lịch sử không lấy được; Business Suite/nhập tay/connector phù hợp, không scraping cookie.

**Nghiệm thu:** Ngắt kênh không mất contact; ngoài cửa sổ chỉ gửi cơ chế đủ điều kiện; dedup/echo xử lý; không cam kết kéo toàn bộ inbox cũ.

### UC-AD-09. Quản trị AI/OpenRouter và tài liệu nguồn

**Mức/Chủ thể:** P0; auto-FAQ P1 có điều kiện; Admin.

**Điều kiện:** Gate dữ liệu/provider, ngân sách, tài liệu có owner/reviewer và policy use case được duyệt.

**Luồng chính:**
1. Cấu hình use case, model/provider allowlist, policy dữ liệu/ZDR phù hợp, timeout/fallback và cap.
2. Tổ chức bộ tài liệu y khoa/SOP ban đầu cùng bác sĩ; gán quyền tải/cập nhật/truy xuất, nguồn/quyền sử dụng/owner/reviewer/version/phạm vi/hạn rà lại. Bác sĩ hoặc nhân viên được phân quyền bổ sung; chuyên môn do bác sĩ duyệt.
3. Chạy bộ test, kiểm tra đúng khách/nguồn/privacy/prompt injection/outage/cost, duyệt bật từng tác vụ.
4. Theo dõi usage/chi phí/feedback; đổi prompt/model cần regression; kill switch tác vụ/page khi rủi ro.
5. Theo dõi tệp/trích xuất/OCR/review/index/công bố riêng; tài liệu sửa/thu hồi cập nhật index/embedding/cache, draft cần review lại khi nguồn mất hiệu lực. Duyệt xong nhưng lỗi index chưa được chatbot dùng.

**Kết quả:** AI policy/version, approved corpus/ACL, evaluation và budget/usage audit.

**Ngoại lệ:** Không provider đáp ứng policy, Safety Retention chưa phù hợp, hết cap, nguồn thiếu, prompt chứa dữ liệu bị cấm; fail closed cho AI, chuyển thủ công; không hạ privacy để chạy.

**Nghiệm thu:** Key chỉ server, ZDR không là chứng nhận pháp lý; auto-FAQ không tự bật; lựa chọn hiện tại là chatbot nội bộ để bác sĩ/nhân viên rà rồi tư vấn tại Facebook/TikTok. CRM/lịch vẫn dùng khi AI tắt; retrieval/citation không vượt ACL; nguồn chưa duyệt/lỗi index/thu hồi không được dùng.

### UC-AD-10. Duyệt nội dung, tài sản ảnh và SOP

**Mức/Chủ thể:** P0 cơ bản; P1 đầy đủ; Admin.

**Điều kiện:** Draft/version/brief và reviewer, quyền ảnh/consent, phạm vi xuất bản.

**Luồng chính:**
1. Giao content/SOP, deadline/kênh, xem tiến độ và tài sản được phép dùng.
2. Duyệt vận hành/ngôn ngữ/thương hiệu; phần y khoa cần clinical review của Bác sĩ.
3. Kiểm tra consent ảnh/phạm vi/kênh/hiệu lực và nguồn, giao người publish khi đủ review.
4. Ghi version/URL/time; nguồn hoặc consent đổi tạo task thu hồi/sửa, lưu bằng chứng thực hiện.

**Kết quả:** Approved/published/withdrawn records, tài liệu hiệu lực và review history.

**Ngoại lệ:** Thiếu duyệt bác sĩ, ảnh chưa được phép, thay bản sau duyệt, kênh ngoài chưa có API; chặn hoặc publish thủ công có ghi nhận, không tự bypass.

**Nghiệm thu:** Admin vận hành không duyệt chuyên môn thay bác sĩ; withdrawn không còn trong corpus/publish mới; không tự dùng ảnh gốc bệnh nhân cho marketing.

### UC-AD-11. Dashboard, báo cáo và quyết định vận hành

**Mức/Chủ thể:** P0; Admin.

**Điều kiện:** Metric definitions/nguồn/kỳ và quyền nhạy cảm theo mục đích; báo cáo ghi độ đầy đủ dữ liệu.

**Luồng chính:**
1. Chọn kỳ/cơ sở/page/nhân viên/dịch vụ, xem pipeline, conversion cohort, lịch/no-show, SLA, task/case, thu/cọc/hoàn/công nợ.
2. Drill down tới dữ liệu gốc trong quyền, thấy denominator/exclusions/version; dữ liệu trễ ghi pending.
3. Dùng AI diễn giải metric tổng hợp nếu bật; kiểm tra căn cứ trước quyết định.
4. Export báo cáo theo mục đích/phạm vi/retention với audit; giao task cải thiện vận hành.

**Kết quả:** Report snapshot/export/task; không là cam kết tăng doanh thu hoặc số kế toán thuế đầy đủ.

**Ngoại lệ:** Dữ liệu import thiếu nguồn, kỳ chưa đủ maturity, payment unknown, cỡ mẫu thấp; báo chưa đủ dữ liệu, không bịa tỷ lệ.

**Nghiệm thu:** Pipeline không gọi chênh lệch snapshot là khách rơi; dòng tiền và doanh thu tách; drilldown/export không bỏ qua quyền ảnh/bệnh án.

### UC-AD-12. Yêu cầu khách, consent và dữ liệu nhạy cảm

> Chưa triển khai: hệ thống chưa có kênh gửi và xử lý yêu cầu khách; khách liên hệ phòng khám qua điện thoại. Khách muốn huỷ lịch thì gọi hoặc nhắn phòng khám qua Facebook, Zalo; nhân viên huỷ trong hệ thống.

**Mức/Chủ thể:** P0 quy trình hỗ trợ; automation P1; Admin.

**Điều kiện:** Ticket chủ thể/đại diện được xác minh theo mức; retention/legal hold/chính sách ảnh được rà phù hợp.

**Luồng chính:**
1. Phân loại phản ánh/hoàn/dữ liệu/ảnh, xác minh đúng người và phạm vi.
2. Chuyên môn giao bác sĩ; hoàn đi approval; dữ liệu/ảnh rà căn cứ, nghĩa vụ lưu và nơi đã phát hành.
3. Duyệt truy cập/xuất/chỉnh/hạn chế/xóa phần được phép, ghi lý do phần phải giữ.
4. Cập nhật consent, index/cache/asset publication/job gửi và vòng đời backup theo chính sách; giao task thu hồi bên ngoài khi có thể.
5. Thông báo kết quả/lý do, lưu case/decision và bằng chứng; không đóng khi task phụ thuộc chưa xong.

**Kết quả:** Subject request/consent history/retention actions và case resolution.

**Ngoại lệ:** Không xác minh được, nghĩa vụ lưu, tranh chấp/hold, nội dung đã sao chép ngoài hệ thống; xử lý phạm vi khả thi, không hứa xóa toàn bộ Internet hoặc backup tức thì.

**Nghiệm thu:** Xóa không làm mất chứng từ phải giữ; restore không làm sống lại dữ liệu cần hạn chế trái policy; admin access nhạy cảm có mục đích/audit.

### UC-AD-13. Nhật ký hệ thống

**Mức/Chủ thể:** P0; Admin xem, hệ thống tự ghi.

**Điều kiện:** Người dùng đã đăng nhập.

**Luồng chính:**
1. Hệ thống tự ghi mọi thao tác thành công làm thay đổi dữ liệu (thêm, sửa, xóa, duyệt, hủy...) của nhân viên, bác sĩ, Admin và khách có tài khoản.
2. Mỗi dòng gồm thời gian, người thực hiện, vai trò, thao tác, mã hồ sơ và lý do nếu có.
3. Admin lọc theo vai trò, người thực hiện, khoảng ngày và tìm theo tên thao tác hoặc mã hồ sơ.

**Kết quả:** Truy được ai đã làm gì, khi nào, trên hồ sơ nào.

**Ngoại lệ:** Xem, mở hồ sơ, đăng nhập, đăng xuất, hỏi đáp và thao tác bị từ chối không ghi; không lưu nội dung bệnh án, mật khẩu hay nội dung biểu mẫu trong nhật ký.

**Nghiệm thu:** Không ai, kể cả Admin, sửa hay xóa được nhật ký (BR-035); route ghi mới không cần tự khai báo vẫn được ghi.

### UC-AD-14. Cấu hình biểu mẫu, readiness và policy waitlist/recall

**Mức/Chủ thể:** P0 mẫu/checklist vận hành gọn; P1 y khoa/waitlist sau gate; Admin, Bác sĩ duyệt nội dung chuyên môn.

**Điều kiện:** Nguồn hồ sơ chính, scope dịch vụ/cơ sở và người nhận task đã chốt; mẫu y khoa chỉ sau gate tương ứng.

**Luồng chính:**
1. Chọn mẫu tối thiểu theo loại hẹn, trường cần thiết, quyền đọc và version/ngày hiệu lực; P0 dùng mẫu cố định hoặc cấu hình đơn giản, không xây form builder tổng quát.
2. Định nghĩa mục hành chính và phần cần bác sĩ, người rà/deadline, điều kiện readiness; clinical approval độc lập thu/cọc.
3. Gửi bác sĩ duyệt phần chuyên môn, privacy review khi cần; công bố version và xử lý bản cũ theo policy, không xóa câu trả lời gốc.
4. Cấu hình recall owner/hạn/ngoài giờ; P1 waitlist có loại tư vấn hợp lệ, rule ưu tiên, offer expiry, giới hạn gửi và quyền rút.
5. Chạy walkthrough đổi lịch/mẫu, thiếu thông tin, slot cạnh tranh, recall không liên hệ được; bật từng module và theo dõi việc tồn.

**Kết quả:** Template/policy version, approvals, permissions, task rules và gate activation có audit.

**Ngoại lệ:** Mẫu chưa duyệt, không người nhận, thay phần quan trọng, không kênh hợp lệ; giữ module tắt hoặc chuyển thủ công, không bỏ gate để đạt deadline.

**Nghiệm thu:** Admin vận hành không tự duyệt nội dung y khoa; không một tick sẵn sàng thay mọi gate; thay template không áp hồi tố im lặng; waitlist không auto-confirm lịch mổ.

## 8. Trạng thái nghiệp vụ và quyền chuyển trạng thái

Mọi chuyển trạng thái lưu actor, role/quyền, thời điểm, lý do khi cần, version và reference sự kiện. Backend kiểm tra trạng thái nguồn và điều kiện, chống cập nhật đồng thời. Không một nút sửa status tùy ý cho tất cả role.

### 8.1. Cơ hội CRM

| Trạng thái | Ý nghĩa | Người/sự kiện được chuyển |
| --- | --- | --- |
| new | Nhu cầu mới chưa xử lý | Nhân viên/hệ thống tiếp nhận |
| contacting | Đang liên hệ, kết quả từng lần rõ | Nhân viên owner |
| consulting | Đã có trao đổi tư vấn hành chính | Nhân viên với activity hợp lệ |
| appointment_scheduled | Có lịch đã confirmed liên kết | Sự kiện booking, không chỉ sale tự chọn |
| attended | Có attendance hợp lệ | Sự kiện check-in/lần khám |
| won | Khách đồng ý đề nghị dịch vụ theo định nghĩa chốt đã công bố | Nhân viên có bằng chứng; không là đủ điều kiện mổ |
| lost | Không tiếp tục nhu cầu hiện tại | Nhân viên/admin với lý do |
| on_hold | Chờ khách/điều kiện chưa đủ | Nhân viên/admin, ngày review tiếp |

Service_completed/follow-up thuộc đợt dịch vụ, không buộc ghi đè mọi cơ hội của khách. Mở lại lost/won hoặc sửa nhầm cần lý do/version; nhu cầu mới tạo cơ hội mới. Cohort dựa event history, không dựa chỉ status hiện tại.

### 8.2. Lịch và yêu cầu thay đổi

| Chuyển | Người thực hiện | Điều kiện |
| --- | --- | --- |
| new -> requested | Khách/nhân viên | Dữ liệu tối thiểu, slot request hợp lệ; chưa hứa giữ chắc |
| requested -> confirmed | Nhân viên/admin có quyền | Nguồn lực transaction thành công, đủ xác nhận/gate loại hẹn |
| requested -> declined/expired | Nhân viên/admin/hệ thống theo rule | Lý do hoặc hết thời hạn đã công bố; thông báo/task phù hợp |
| confirmed -> checked_in | Nhân viên có quyền | Khách tới, định danh và giờ đến |
| checked_in -> in_progress | Bác sĩ/người thực hiện được phép | Nhận lần khám/dịch vụ đúng assignment |
| in_progress -> completed | Người có thẩm quyền của loại hẹn | Đã thực hiện thực tế, dữ liệu/record/reference theo quy trình |
| requested/confirmed -> cancelled | Khách trong policy hoặc nhân viên/admin | Quyền chủ thể, lý do/quy tắc và gate ca nhạy cảm |
| confirmed -> no_show | Nhân viên/admin/hệ thống theo rule | Qua ngưỡng giờ, chưa check-in, đã xác minh; rule cấu hình |

Đổi lịch là change request `pending -> accepted/rejected/withdrawn`, không trạng thái chính phá lịch cũ. Thay thời gian/nguồn lực tạo version; cancelled/no_show muốn đặt lại tạo booking mới liên kết, không xóa lịch sử rồi reset. Lịch đang thực hiện không tự hủy qua cổng khách.

### 8.3. Kế hoạch dịch vụ và hồ sơ

| Đối tượng | Trạng thái | Gate/actor |
| --- | --- | --- |
| Clinical plan | draft -> pending_clinical_review -> approved/needs_information/not_approved | Bác sĩ có thẩm quyền; thay trọng yếu duyệt lại |
| Service episode | proposed -> awaiting_requirements -> ready_for_scheduling -> scheduled -> in_progress -> completed; postponed/cancelled riêng | Clinical approval + consent/cơ sở/nguồn lực; không paid tự ready |
| Clinical record | draft -> pending_authorized_review -> final -> amended | Bác sĩ; phương thức ký/duyệt đáp ứng quy trình; amendment giữ bản gốc |
| Customer document | draft -> approved -> released -> withdrawn/superseded | Người duyệt phù hợp; chỉ released khách xem |

Tình trạng kết thúc điều trị/theo dõi do bác sĩ xác nhận theo quy trình, không tự từ completed một lịch hoặc nhân viên đóng task.

### 8.4. Task và case

| Đối tượng | Trạng thái | Ý nghĩa/điều kiện |
| --- | --- | --- |
| Task | open -> assigned -> in_progress -> completed | Hoàn thành có outcome/evidence; failed_contact không giả contacted |
| Task | waiting/reassigned/cancelled | Lý do, lịch tiếp/người nhận nếu cần; không xóa dấu vết quá hạn |
| Case chuyên môn | new -> awaiting_ack -> acknowledged -> under_review -> waiting_customer -> resolved | Acknowledgement người thật; resolved có kết quả người có thẩm quyền |
| Ticket phản ánh | received -> verifying -> assigned -> processing -> resolved/rejected -> closed | Có decision/reason; reopen giữ history, case nhạy cảm kiểm tra quyền |

Escalated là sự kiện/phân công với mức ưu tiên; overdue là thuộc tính tính từ deadline, không status được sửa để né KPI. Khách không liên hệ được có thể đóng task nỗ lực theo rule nhưng case chưa được coi xử lý chuyên môn xong.

### 8.5. Tài chính

| Đối tượng | Trạng thái | Điều kiện |
| --- | --- | --- |
| Quote | draft -> pending_approval nếu cần -> issued -> accepted/expired/withdrawn | Giá/version hiệu lực, giảm giá có duyệt; không tự thay báo giá cũ |
| Payment | created -> pending -> received/failed/unknown | Bằng chứng thực thu/provider xác minh; đối soát riêng |
| Refund request | requested -> reviewing -> approved/rejected -> processing -> refunded/failed/unknown | Độc lập người yêu cầu/duyệt, giữ số tiền pending, xác minh thực hoàn |
| Reconciliation | open -> submitted -> matched/discrepancy -> closed | Chênh lệch có quyết định/điều chỉnh, không sửa transaction chốt |

Số có thể hoàn = số đã thực nhận hợp lệ - số đã hoàn thành công - số đang giữ cho refund pending, xét đúng phân bổ và chính sách. Payment/refund reference idempotent; số tiền và currency chính xác, không float. Doanh thu ghi nhận theo quy tắc riêng đã chốt, không theo cờ paid đơn giản.

### 8.6. Content, consent và AI

| Đối tượng | Trạng thái | Điều kiện |
| --- | --- | --- |
| Content/SOP | draft -> pending_review -> changes_requested/approved -> published/effective -> withdrawn/superseded | Clinical review nếu có chuyên môn, operational review, quyền tài sản; sửa trọng yếu review lại |
| Consent | pending -> granted/declined -> withdrawn/expired khi phù hợp | Mục đích/version/phạm vi; căn cứ xử lý không suy ra chỉ từ trạng thái này |
| AI run | queued -> running -> draft_ready/failed/blocked_by_policy -> approved/rejected | Nháp không tự gửi; người duyệt/version/nguồn |
| Notification | scheduled -> queued -> provider_accepted -> delivered nếu có callback; failed/unknown/cancelled riêng | Consent/policy/version kiểm tra lúc gửi, accepted không là read |
| Thông báo trong cổng khách | unread -> read -> archived | Riêng với trạng thái gửi; chỉ chủ tài khoản đổi được |
| Chiến dịch khuyến mại | draft -> pending_review -> approved -> scheduled -> sent; cancelled/expired riêng | Sửa trọng yếu quay lại pending_review; kiểm tra đồng ý marketing lúc gửi |
| Liên kết tài khoản khách | unlinked -> pending -> verified; rejected/revoked riêng | Có bằng chứng và người xác minh; số điện thoại một mình không đủ |

### 8.7. Chuẩn bị, waitlist và vật tư

| Đối tượng | Trạng thái/giá trị | Điều kiện |
| --- | --- | --- |
| Template | draft -> pending_review -> effective -> superseded/withdrawn | Version/ngày hiệu lực; bác sĩ duyệt nội dung chuyên môn nếu có |
| Form submission | draft -> submitted -> needs_information/reviewed; bản mới có history | Submitted là khách tự khai, không clinical verified; quyền/trường theo template |
| Checklist item | pending -> verified/needs_information/not_applicable | Actor đúng quyền; not_applicable cần lý do và policy; mục trọng yếu đổi phải review lại |
| Readiness | administrative_pending/reviewed và clinical_pending/approved/needs_review riêng | Tính từ từng gate/version; không ghi đè trạng thái lịch/thu bằng một cờ ready |
| Waitlist entry | active -> fulfilled/withdrawn/expired | Nhu cầu tư vấn và policy; fulfilled chỉ khi có booking liên kết đã confirm |
| Waitlist offer | offered -> accepted/declined/expired/revoked | Accepted ghi phản hồi, không chắc có slot; chỉ confirm transaction mới thành booking |
| Material usage | planned/reserved -> consumed; released/returned/adjusted có record riêng | Nguồn chính và policy; actual usage/reference idempotent, không từ paid/check-in |

Recall dùng task/trạng thái lịch hiện có, không tạo pipeline sale mới. Task liên hệ có thể hoàn tất nỗ lực nhưng recall/case còn next action theo outcome; không tự coi mất nhu cầu tái khám chỉ vì lịch cancelled/no_show.

## 9. Quy tắc nghiệp vụ bắt buộc

| Mã | Quy tắc |
| --- | --- |
| BR-001 | Chính xác ba role: Admin, Nhân viên, Khách hàng; Nhân viên không chia nhóm quyền; AI/worker không là người phê duyệt |
| BR-002 | Backend kiểm tra quyền chức năng, assignment, trường dữ liệu, purpose và trạng thái ở mỗi thao tác |
| BR-003 | Khách chỉ truy cập hồ sơ đã xác minh thuộc mình/đại diện đúng phạm vi; số điện thoại một mình không luôn đủ |
| BR-004 | Hai Admin cùng quyền cao nhất; kết luận/ký chuyên môn thuộc bác sĩ. Admin vận hành thao tác chuyên môn khi dự phòng phải có lý do, ghi đúng người, không thành chữ ký bác sĩ |
| BR-005 | Contact khác account/cơ hội/lịch/đợt dịch vụ; không gộp chỉ bằng tên hoặc ID khác page |
| BR-006 | Một cơ hội có một owner chịu trách nhiệm tại thời điểm; bàn giao lưu history/ack và không reset SLA |
| BR-007 | Đặt công khai là yêu cầu tư vấn, không tự chốt mổ; confirmed cần nguồn lực và gate loại hẹn |
| BR-008 | Chống booking overlap bằng database transaction/constraint/khóa; admin cũng không bypass bằng UI |
| BR-009 | Đổi lịch là request riêng, version hợp lệ; không mất lịch cũ khi mới xin đổi; hủy vô hiệu reminder cũ |
| BR-010 | Check-in, completed lịch, service_completed, kết thúc theo dõi, won và payment là các sự kiện khác nhau |
| BR-011 | Hồ sơ chuyên môn final không ghi đè; bổ sung có lý do/tác giả/phiên bản, không đổi người ký lịch sử |
| BR-012 | Consent điều trị/dữ liệu/marketing/ảnh tách mục đích; version và scope, không một tick đồng ý mọi thứ |
| BR-013 | Ảnh/file nhạy cảm private, signed URL có hạn, audit truy cập; bản marketing có duyệt/consent riêng |
| BR-014 | Task hậu dịch vụ sinh theo event/plan version idempotent; lịch theo bác sĩ, không mốc chung mọi ca |
| BR-015 | Chuyên môn chuyển bác sĩ, phải ack và escalation; bot/nhân viên không quyết định an toàn hoặc xử trí |
| BR-016 | Notification policy/consent/version kiểm tra lúc gửi; retry timeout không mù quáng; accepted không delivered/read |
| BR-017 | Ngoài giờ cần lịch người nhận/kênh đã công bố; không hứa hỗ trợ cấp cứu qua chatbot hay bác sĩ 24/7 |
| BR-018 | Bảng giá/policy có version/ngày hiệu lực; thay mới không tự áp hồi tố vào chứng từ/báo giá chốt |
| BR-019 | Cọc/dòng tiền/doanh thu tách; giao dịch chốt sửa bằng điều chỉnh, không xóa; tiền dùng kiểu chính xác |
| BR-020 | Người yêu cầu không tự duyệt tài chính theo cá nhân; thay request trọng yếu phải duyệt lại |
| BR-021 | Refund không vượt số khả dụng, khoản pending phải giữ, approved khác thực hoàn; webhook idempotent |
| BR-022 | KPI có nguồn/chiều/cohort/cỡ mẫu/exclusions/trọng số; mục tiêu 0 có rule; công bố trước kỳ |
| BR-023 | Bot acknowledgement không tính human response; no-show/declined khách không tự là lỗi nhân viên |
| BR-024 | Kỳ KPI chốt có snapshot/version/giải trình, sửa bằng approval; AI không tự chấm lương/chất lượng điều trị |
| BR-025 | AI chỉ server-side OpenRouter, dữ liệu tối thiểu/provider policy/budget; không gửi bệnh án/ảnh chưa đủ gate |
| BR-026 | Nháp AI gắn đúng subject/version/evidence, thiếu để null; không ghi đè trường đã xác minh hoặc tự gửi |
| BR-027 | Retrieval lọc quyền và hiệu lực, input không tin cậy không thành instruction; nguồn đổi cập nhật index/draft |
| BR-028 | Không provider đạt policy hoặc cap hết thì AI ngừng/chuyển tay; không hạ privacy; lõi vẫn chạy |
| BR-029 | Meta dùng API/webhook chính thức, scoped identity và cửa sổ hiện hành; không cookie scrape hoặc tag bot trái policy |
| BR-030 | Handover người thật tắt bot, message echo/dedup/out-of-order; quyền mất có cảnh báo và fallback |
| BR-031 | Content có clinical/operational review khi cần, consent tài sản; sửa trọng yếu vô hiệu duyệt tương ứng |
| BR-032 | Nhân sự khóa/revoke phải bàn giao lịch/task/case; không tài khoản chung, không xóa audit người nghỉ |
| BR-033 | Quyền dữ liệu/xóa/retention xét nghĩa vụ lưu và legal hold; không hứa xóa mọi bản sao/backup tức thì |
| BR-034 | Backup ngoài VPS, thử restore cả DB/file/key/config; replay sau outage phải đối soát gửi/tiền/consent |
| BR-035 | Audit actor/role/time/action/reference/version/lý do, không secret/PII thô ở log; không admin sửa audit qua nghiệp vụ |
| BR-036 | Thời gian lưu chuẩn UTC/hiển thị Asia/Ho_Chi_Minh; deadline theo ca/giờ trực và lịch nghỉ được cấu hình |
| BR-037 | Concurrent edit dùng version/check trạng thái; lỗi partial không hiển thị thành công giả; job/event bền vững |
| BR-038 | Chỉ module đủ gate mới dữ liệu thật; môi trường test/prompt dev/screenshot không chứa hồ sơ thật |
| BR-039 | Form tự khai giữ source/template/version; submitted không verified; nhân viên và Admin vận hành không chốt phần chuyên môn thay bác sĩ |
| BR-040 | Readiness hành chính/chuyên môn độc lập; mỗi mục có owner/quyền/evidence; thay trọng yếu cần review lại, không một tick thay mọi gate |
| BR-041 | Waitlist chỉ tư vấn theo policy; offer có hạn/giới hạn gửi, không giữ slot mặc nhiên, accepted phải recheck và confirm transaction |
| BR-042 | Recall có owner/deadline/next action và outcome thực; cancelled/no_show/no_response không tự kết thúc theo dõi hoặc thành marketing |
| BR-043 | Mỗi loại dữ liệu có nguồn chính và mapping/reference; P0 không sao bệnh án vào CRM; export/migration giữ quan hệ/consent/version/file theo phạm vi hợp pháp |
| BR-044 | Truy vết vật tư bắt buộc phải có nguồn/quy trình đáp ứng trước ca; không suy lô/hạn từ AI, không consume hai lần hoặc từ paid/check-in; module P1 không là lý do bỏ truy vết |
| BR-045 | Xóa theo mục 2.4: giao dịch chốt, hồ sơ chuyên môn chốt và audit không xóa được, kể cả Admin; dữ liệu đang tham chiếu ngừng dùng hoặc ẩn thay vì xóa hẳn |
| BR-046 | Nhắc lịch là thông báo dịch vụ, khuyến mại là marketing; tách kênh hiển thị và căn cứ gửi, tắt khuyến mại không ảnh hưởng nhắc lịch |
| BR-047 | Tài khoản khách mới không tự thấy hồ sơ có sẵn; chỉ mở sau khi liên kết verified (cùng BR-003); đăng ký công khai không tạo được tài khoản nội bộ |

## 10. SLA, nhắc việc và thông báo

### 10.1. SLA đề xuất cần phòng khám duyệt

Không có con số trong bảng nào là cam kết hỗ trợ đã được phòng khám xác nhận. Ngoại lệ chuyên môn do bác sĩ/quy trình phù hợp quyết định; không dùng bảng này thay đánh giá y khoa.

| Sự kiện | Đề xuất pilot | Escalation |
| --- | --- | --- |
| Lead mới trong ca | Phân owner trong 5 phút, phản hồi người trong 15 phút | Đến hạn báo owner; quá hạn báo admin/ca trực |
| Lead ngoài giờ | Acknowledgement nếu kênh/policy cho phép; xử lý trong 30 phút đầu ca kế tiếp | Không tự coi bot là đáp ứng human SLA |
| Request tư vấn trong ca | Người phụ trách xử lý trong 2 giờ làm việc | Request sát giờ không đủ xác nhận đề nghị slot khác |
| Lịch chưa xác nhận | Theo policy, ví dụ trước 18:00 ngày trước nếu lịch được tạo đủ sớm | Tạo task gọi, không auto-hủy nếu chưa có policy |
| Reminder | 24 giờ/2 giờ trước nếu phù hợp loại hẹn và cửa sổ thời gian | Kênh lỗi -> task gọi; tránh dồn hai tin khi hẹn sát giờ |
| Chuẩn bị trước khám | Gửi yêu cầu sau confirm hoặc thời điểm được policy cho phép; rà trước hẹn theo lead time từng loại | Lịch sát giờ/khách không dùng form -> đối chiếu tại quầy; thiếu y khoa chuyển bác sĩ, không auto-hủy mọi lịch |
| Hồ sơ còn thiếu/recall quá hạn | Hạn từng loại việc theo bác sĩ/nguồn hồ sơ chính, không một mốc cho mọi ca | Giữ owner và next action; báo bác sĩ/admin theo ca, không tự đóng vì gửi tin thành công |
| Case cần bác sĩ | Bác sĩ duyệt mức/giờ trực/ngưỡng ack và escalation trước khi bật | Không người nhận -> người trực/admin và hướng dẫn liên hệ đã duyệt |
| Complaint/refund | Đề xuất xác nhận tiếp nhận trong 1 ngày làm việc | Hạn giải quyết theo loại/hợp đồng/policy được duyệt |
| Subject data request | Theo quy định hiệu lực và quy trình đã rà, không tự đặt hạn luật trong phần mềm | Người chịu trách nhiệm dữ liệu; lưu hạn và lý do |
| KPI appeal | Đề xuất 3 ngày làm việc sau công bố bản dự thảo | Admin xử lý trước chốt thưởng; kỳ đã chốt amendment |

Đồng hồ SLA theo timestamp gốc, ca và ngày nghỉ đã cấu hình. Pause chỉ theo lý do được policy cho phép, có audit; chuyển owner không reset. Thay policy giữa kỳ không sửa lịch sử điểm tự động.

### 10.2. Thông báo theo sự kiện

| Sự kiện | Người nhận | Nội dung tối thiểu | Điều kiện/hành động |
| --- | --- | --- | --- |
| Lead/task được giao | Nhân viên | Mã/nhiệm vụ/deadline, link trong quyền | Thông báo nội bộ; assignment bền vững trước gửi |
| Lịch confirmed/changed/cancelled | Khách, bác sĩ, nhân viên liên quan | Thời gian/cơ sở/trạng thái, không chi tiết y khoa nhạy cảm | Đúng version, kênh được phép, link có hạn |
| Reminder đến hạn | Khách hoặc nhân viên fallback | Nhắc hẹn tối thiểu, liên hệ/đổi lịch | Policy/consent/kênh/version kiểm tra lúc gửi |
| Khuyến mại được duyệt | Khách đã đồng ý marketing | Nội dung, thời hạn, cách tắt nhận | Kiểm tra đồng ý, giờ yên lặng, giới hạn tần suất lúc gửi; không có fallback gọi |
| Yêu cầu liên kết tài khoản | Nhân viên | Mã yêu cầu, cách xác minh | Không hiển thị hồ sơ cho khách trước khi verified |
| Check-in | Bác sĩ nhận hàng đợi | Mã khách/queue trong quyền | Không public tên trên màn hình không phù hợp |
| Follow-up sinh | Nhân viên | Task/plan version/deadline | Idempotency theo event/plan |
| Case chuyên môn chờ ack | Bác sĩ, người trực; admin khi escalation | Mã case/mức cần xử lý/link nội bộ | Không prompt AI hoặc push lộ triệu chứng/ảnh |
| Refund/leave/content chờ duyệt | Người duyệt có thẩm quyền | Loại request/mã/đến hạn | Người duyệt độc lập khi tài chính |
| KPI draft/final | Nhân viên/bác sĩ liên quan | Kỳ/trạng thái/hạn giải trình | Chỉ điểm của mình |
| Token/API/backup/worker lỗi | Admin/người vận hành có quyền | Thành phần/thời điểm/error reference | Không secret/PII thô; dedup alert tránh spam |
| Consent ảnh rút/nguồn thu hồi | Admin/nhân viên liên quan | Tài sản/reference và việc cần dừng | Chặn publish mới, cập nhật corpus và task xử lý |

## 11. Dữ liệu đầu vào, đầu ra và validation

Trường dưới đây là yêu cầu nghiệp vụ tối thiểu, không thay thiết kế schema hoặc yêu cầu hồ sơ pháp định. Dữ liệu nhạy cảm chỉ thu khi cần, hợp pháp và module đủ gate.

| Nhóm | Trường cần quản lý | Validation/quyền |
| --- | --- | --- |
| Account | ID, role, status, verified channels, sessions, person/staff link | Một cá nhân có định danh tránh tự duyệt bằng nhiều account; role nội bộ do admin |
| Contact | ID, display name, phone/email nếu có, channel identities, verification state, đại diện nếu có | Không bắt phone cho page lead; chuẩn hóa không tự gộp số dùng chung |
| Opportunity | ID, contact, nhu cầu, source/campaign, owner/history, status, next action, reason | Source đầu giữ; chuyển trạng thái có event/reason; một active owner |
| Conversation/message | Page/platform scoped identity, contact link, owner, timestamps, external ID, direction, status, handover | Dedup theo page/message; quyền nội dung, attachment lifecycle và retention |
| Appointment | Contact, type, site, start/end/timezone, practitioner/resources, status/version, linked plan | Không trùng interval, time hợp lệ, gate tư vấn/dịch vụ, không tự schedule mổ |
| Intake/checklist | Template/version/ACL, subject/appointment, người khai, submission/review history, item owner/deadline/evidence | P0 hành chính; nguyên bản không ghi đè, phần y khoa có gate/bác sĩ; readiness tính theo version |
| Waitlist/offer | Contact/opportunity, loại tư vấn/site/practitioner/time range, opt-in, priority rule, owner, offer expiry/reply, booking link | Không auto-hold/confirm; policy gửi và quyền subject, chống confirm cạnh tranh |
| Material reference/usage | Episode/site, nguồn chính/external reference, sản phẩm/đơn vị, lô/hạn/serial khi áp dụng, số thực dùng/movement/audit | Điều kiện nguồn/quy trình, actor đúng quyền; không suy đoán; duplicate không trừ tồn hai lần |
| Encounter/service | Contact, appointment/plan, người phụ trách, site, thời gian thực, status, record reference | Không check-in tự completed; actor đúng phạm vi |
| Clinical record/media | Encounter, author, draft/final/version, amendment, file metadata/ACL, release scope | Bác sĩ chốt, private/signed URL, consent/retention và gate |
| Consent | Subject/purpose/version/text hoặc reference, scope, granted/withdrawn time, collector/evidence | Mục đích riêng; người đại diện xác minh; hiệu lực theo loại |
| Care plan/task/case | Contact/episode, plan version, instructions reference, owner, due, outcome, ack/escalation | Hướng dẫn bác sĩ duyệt; outcome/evidence; không đóng case bằng delivery |
| Quote/payment/refund | Contact/episode, item/price version, exact amount/currency, method/ref, approval/adjustment | Tiền chính xác, idempotency, độc lập phê duyệt, giữ refund pending |
| Staff/shift/leave | Person, ca, status, work source, request/approval/transfer | Chỉ quyền của mình trừ admin, không sửa attendance source trực tiếp |
| KPI | Definition/version, cohort, target/direction/weight, exclusions, score snapshot, appeal | Trọng số 100%, target 0 rule, mẫu/nguồn, hiệu lực trước kỳ |
| AI/content/document | Use case/subject IDs, source versions/ACL, provider/model/prompt, usage/cost, reviewers, publish | Không raw secret, minimal data, đúng khách/version, clinical review |
| Audit/job/incident | Actor/person/role, action/reference/version/time/reason, job idempotency, error/correlation | Bền vững, hạn chế sửa, không PII/secret thô, replay có đối soát |

Các trường mandatory lâm sàng cần bác sĩ/tư vấn pháp lý chốt theo loại dịch vụ, không suy từ demo. Thay đổi schema không được làm mất audit, consent version, source lineage hoặc payment reference.

## 12. AI, tích hợp và ràng buộc bên ngoài

### 12.1. Quy tắc OpenRouter

- Gọi từ backend gateway; xác thực role, ACL, mục đích, input tối thiểu, schema/evidence và budget trước/sau request.
- Tài liệu công khai và dữ liệu tổng hợp là đầu vào ưu tiên P0; nháp cá nhân/chuyển dữ liệu khách ra provider chỉ sau gate.
- Không gửi bệnh án/ảnh/số điện thoại nguyên bản trong MVP; redaction không bảo đảm ẩn danh tuyệt đối. Embedding bên ngoài cũng phải qua gate.
- Rà nhà cung cấp model phía sau OpenRouter, nơi xử lý, DPA/retention/data collection; provider allowlist, fallback trong policy, không provider thì fail closed.
- `data_collection: deny`/`zdr: true` phải đối chiếu settings/provider; theo tài liệu đã khảo sát Safety Retention có thể còn được chọn nếu cho phép. Kiểm tra ZDR only khi yêu cầu phù hợp; không coi một cờ là tuân thủ pháp luật.
- Không tools URL/SQL tùy ý, không tự gửi/ghi hồ sơ/thu tiền. AI output là draft có provenance; missing fields null và người kiểm tra.
- Bộ test tối thiểu 100 tình huống gồm cross-customer, ACL, outdated source, hallucination, prompt injection, medical escalation, outage và cap; bật auto-FAQ theo quyết định nghiệm thu riêng.

### 12.2. Quy tắc Meta và tin giao dịch

- Page/app/provider thuộc sở hữu hoặc có quyền bàn giao; dùng flow/API/webhook chính thức, test với khách ngoài role tester.
- App Review/access/business verification tùy flow/use case, không mặc định miễn hoặc bắt buộc cho mọi app own-page.
- Cửa sổ gửi standard thường 24 giờ; trường hợp đặc biệt như Click-to-Messenger có điều kiện riêng theo policy hiện hành, không áp 7 ngày cho mọi khách; Human Agent không dùng cho bot.
- Policy gate tại lúc gửi, page-scoped identity, dedup/echo/out-of-order, revoke token/rate limit và reconnect; không hứa lịch sử inbox đầy đủ.
- Nhắc lịch nhiều ngày ưu tiên SMS/Zalo đủ điều kiện; không tự chuyển sang kênh chưa được phép. Delivery/read theo callback thực tế.
- Instagram/Lead Ads/comments là P1 PoC riêng. TikTok inbox không mặc định khả thi; không dùng scraping cookie để vượt API.

### 12.3. Hệ thống ngoài và dự phòng

Payment/hóa đơn/chấm công/storage chỉ khi có provider đã chọn, contract và API/validation rõ. Cổng customer/hồ sơ chuyên môn có gate riêng. Khi AI/Meta lỗi, CRM/lịch/task không ngừng; Business Suite, gọi điện và quy trình phiếu tiếp nhận dự phòng có kiểm soát, nhập đối soát sau.

## 13. Kiểm soát bảo mật và vận hành

- Auth/session bằng mật khẩu và mã captcha, không dùng MFA (đã chốt 07/11/2026); kiểm tra quyền backend, chống IDOR, signed URL private, rate limit/OTP recovery, không tài khoản chung.
- Audit cả truy cập ảnh nhạy cảm/export, mục đích admin và quyền khẩn; giám sát không chứa nội dung bệnh án/secret.
- Kiểm tra upload, malware theo loại tài liệu, kích thước/metadata; không public storage hoặc upload tới model tự tải.
- Dữ liệu production không lên staging/prompt dev/chat cá nhân/screenshot bug; provider log/monitor cũng phải tối thiểu dữ liệu.
- Backup mã hóa ngoài VPS, key/config recovery, base backup/PITR phù hợp RPO; RPO/RTO chỉ cam kết sau drill. Retention và restore xử lý lại restrictions/consent hiện hành.
- Một server là điểm lỗi đơn; có runbook và người nhận cảnh báo, không coi thuê VPS là đã có HA/vận hành 24/7.
- Gate pháp lý dữ liệu sức khỏe/ảnh/người đại diện/ngoài nước, chữ ký/bệnh án, advertising/chứng từ và retention theo văn bản hiệu lực; cần người chịu trách nhiệm rà, không consent chung thay toàn bộ.
- Không đưa dữ liệu sức khỏe/bệnh nhân vào tracking pixel/CAPI/marketing automation chưa được kiểm tra điều kiện; không pixel marketing ở hồ sơ/form nhạy cảm MVP.

## 14. Bộ nghiệm thu nghiệp vụ theo role

Given = điều kiện ban đầu; When = thao tác/sự kiện; Then = kết quả kiểm chứng. Đây là kịch bản UAT/acceptance để triển khai sau, **chưa phải các test đã được chạy**.

| Mã | Role/Phạm vi | Given / When / Then |
| --- | --- | --- |
| UAT-KH-01 | Khách/xác minh | Số dùng chung nhiều người / login OTP / chỉ hồ sơ đủ bằng chứng liên kết được mở, còn lại yêu cầu xác minh |
| UAT-KH-02 | Khách/lịch | Slot còn trên UI nhưng người khác confirmed / gửi request / không tạo booking confirmed trùng, nhận trạng thái/đề nghị phù hợp |
| UAT-KH-03 | Khách/đổi lịch | Lịch confirmed / xin đổi chưa duyệt / lịch cũ vẫn tồn tại theo policy, có change request pending |
| UAT-KH-04 | Khách/quyền | Đăng nhập A hoặc có link A / sửa ID sang B / backend từ chối, không lộ B |
| UAT-KH-05 | Khách/consent | Marketing granted / rút consent / job marketing sau đó chặn, lịch dịch vụ không tự hủy |
| UAT-KH-06 | Khách/payment | Provider redirect thành công chưa webhook / mở portal / pending/unknown phù hợp, không paid giả |
| UAT-KH-07 | Khách/tài liệu | Có draft clinical record / xem cổng / chỉ released của mình, không draft/ghi chú nội bộ |
| UAT-KH-08 | Khách/chuyên môn | Gửi phản hồi cần bác sĩ / hệ thống tiếp nhận / có case/owner/ack/escalation, không AI xử trí |
| UAT-KH-09 | Khách/hoàn-xóa | Hủy lịch có cọc/bệnh án phải giữ / yêu cầu hoàn/xóa / ticket/approval/retention riêng, không tự hoàn/xóa hết |
| UAT-NV-01 | Nhân viên/quyền | Tài khoản Nhân viên / gọi API duyệt chuyên môn, duyệt tài chính, audit hoặc ảnh ngoài phân công / bị từ chối cả field/file |
| UAT-NV-02 | Nhân viên/claim | Hai người claim một hội thoại / đồng thời gửi / chỉ owner hợp lệ, handover/bot không xung đột |
| UAT-NV-03 | Nhân viên/AI | Mở lịch khách A / soạn nhắc / output/evidence đúng A/version, không dữ liệu khách đầu danh sách B |
| UAT-NV-04 | Nhân viên/check-in | Khách đã tới chưa làm dịch vụ / check-in / không service_completed, không task hậu phẫu tự sinh |
| UAT-NV-05 | Nhân viên/chăm sóc | Gọi không nghe / đóng nỗ lực liên hệ / outcome no_response và retry/case đúng rule, không giả contacted |
| UAT-NV-06 | Nhân viên/kênh | Meta ngoài cửa sổ hợp lệ / gửi nháp / policy gate chặn hoặc cơ chế đủ điều kiện, task fallback có quyền |
| UAT-NV-07 | Nhân viên/finance | Nhân viên lập refund / cố duyệt qua API / từ chối, admin độc lập mới duyệt |
| UAT-NV-08 | Nhân viên/bàn giao | Cuối ca có task quá hạn / chuyển owner / history/ack và deadline cũ được giữ |
| UAT-NV-09 | Nhân viên/KPI | Policy kỳ công bố / nhân viên tự sửa điểm / bị chặn, chỉ gửi giải trình có nguồn |
| UAT-NV-10 | Nhân viên/content | Nháp có tuyên bố chuyên môn chưa review / publish / bị chặn tới đủ bác sĩ/admin/consent |
| UAT-BS-01 | Bác sĩ/truy cập | Admin bác sĩ / mở hồ sơ bất kỳ / xem được, ghi audit đúng người |
| UAT-BS-02 | Bác sĩ/hồ sơ | Record final / sửa nội dung / amendment có lý do/actor/version, bản gốc còn |
| UAT-BS-03 | Bác sĩ/gate | Kế hoạch chưa clinical approved nhưng đã paid / xác nhận ca dịch vụ / bị chặn gate phù hợp |
| UAT-BS-04 | Bác sĩ/plan change | Plan đã duyệt / đổi phần trọng yếu / approval tương ứng cần review lại |
| UAT-BS-05 | Bác sĩ/service event | Dịch vụ hoàn tất / worker nhận event hai lần / chỉ một bộ task cho event/plan version |
| UAT-BS-06 | Bác sĩ/case | Case chờ ack / notification được gửi / chưa coi acknowledged tới người nhận xác nhận |
| UAT-BS-07 | Bác sĩ/tài liệu | Content đã review / content sửa phần y khoa / duyệt cũ không dùng publish bản mới |
| UAT-BS-08 | Bác sĩ/nghỉ | Có booking confirmed / bác sĩ xin nghỉ / tạo điều phối và bàn giao, không làm biến mất lịch |
| UAT-AD-01 | Admin/ba role | Tạo tài khoản Nhân viên / lưu / có đủ bộ quyền chung, không có bước chọn nhóm |
| UAT-AD-02 | Admin/chuyên môn | Admin vận hành / duyệt chuyên môn khi dự phòng / bắt buộc lý do, ghi đúng người, không hiển thị là chữ ký bác sĩ |
| UAT-AD-03 | Admin/tài chính | Admin tự lập request / cùng cá nhân dùng account khác duyệt / chặn self-approval theo person |
| UAT-AD-04 | Admin/refund | Có refund pending giữ tiền / tạo refund thêm vượt khả dụng / chặn, không vượt số thực nhận |
| UAT-AD-05 | Admin/price | Quote issued version 1 / công bố price version 2 / quote cũ không tự đổi |
| UAT-AD-06 | Admin/KPI | Kỳ đã snapshot / thay policy/mở lại / không đổi ngầm điểm cũ, amendment có lý do/version |
| UAT-AD-07 | Admin/account | Nhân viên nghỉ có task/session / khóa / session revoked, task/case bàn giao, audit giữ |
| UAT-AD-08 | Admin/AI | Hết cap hoặc không provider đạt policy / gọi AI / AI blocked/fail closed, CRM/lịch vẫn thao tác được |
| UAT-AD-09 | Admin/source | Tài liệu nguồn thu hồi / retrieval/publish draft cũ / không dùng nguồn vô hiệu, draft cần review lại |
| UAT-AD-10 | Admin/integration | Token Meta revoke/webhook duplicate / sự kiện tới / cảnh báo/reconnect và dedup, không mất CRM |
| UAT-AD-11 | Admin/privacy | Consent ảnh rút/subject request có hold / xử lý / chặn publish mới, giữ phần bắt buộc có lý do, task thu hồi theo phạm vi |
| UAT-AD-12 | Admin/restore | Mất VPS / restore drill / phục hồi DB/file/key/config, đo RPO/RTO và không replay tiền/tin mù quáng |
| UAT-SYS-01 | Toàn hệ thống/lịch | Hai confirm cùng tài nguyên/interval / đồng thời / database giữ invariant không overlap |
| UAT-SYS-02 | Toàn hệ thống/version | Hai người sửa cùng record / người thứ hai lưu version cũ / báo conflict, không ghi đè mất dữ liệu |
| UAT-SYS-03 | Toàn hệ thống/reminder | Job cũ queued / lịch hủy hoặc consent/kênh không còn hợp lệ / worker chặn gửi, audit reason |
| UAT-SYS-04 | Toàn hệ thống/file | Link ảnh hết hạn/ngoài quyền / tải / bị chặn, không URL public |
| UAT-SYS-05 | Toàn hệ thống/partial failure | DB lưu booking nhưng notification lỗi / thao tác hoàn tất / booking vẫn tồn tại, status notification/task lỗi riêng |
| UAT-SYS-06 | Toàn hệ thống/KPI | Bot reply và chuyển owner/outside hours / tính SLA / human timestamp/ca/nguồn và history đúng rule |
| UAT-KH-10 | Khách/intake | Có link form và marketing chưa đồng ý / gửi hoặc sửa ID sang khách khác / gửi hợp lệ không tự verified, marketing không bắt buộc; ID ngoài quyền bị chặn |
| UAT-KH-11 | Khách/đăng ký | Số điện thoại trùng hồ sơ có sẵn / đăng ký tài khoản mới / tài khoản chưa thấy hồ sơ cũ, chỉ mở sau khi liên kết verified |
| UAT-KH-12 | Khách/nhắc lịch | Lịch confirmed có nhắc đang chờ / đổi hoặc hủy lịch / nhắc cũ bị chặn, nhắc mới theo version đúng; khách chưa nhận được thì có task gọi |
| UAT-KH-13 | Khách/khuyến mại | Khách chưa đồng ý hoặc vừa rút đồng ý / chiến dịch gửi / khách đó bị bỏ qua có lý do, nhắc lịch vẫn nhận bình thường |
| UAT-KH-14 | Khách/quyền nội bộ | Tài khoản Khách hàng / gọi API nội bộ / bị từ chối, không lộ khách khác hoặc dữ liệu vận hành |
| UAT-NV-11 | Nhân viên/readiness | Form submitted có mục bác sĩ chưa rà / nhân viên rà hành chính / chỉ mục trong quyền được verified, phần y khoa còn pending và task/owner rõ |
| UAT-NV-12 | Nhân viên/waitlist | Hai khách đồng ý slot vừa hủy hoặc offer hết hạn / nhân viên confirm / chỉ booking hợp lệ duy nhất, expired không giữ chỗ và không bypass policy |
| UAT-NV-13 | Nhân viên/vật tư | Ca cần truy vết nhưng thiếu nguồn/lô bắt buộc hoặc event consume lặp / ghi thực dùng / chặn phần không đủ điều kiện, không invent hoặc trừ hai lần; quy trình ngoài dùng reference |
| UAT-BS-09 | Bác sĩ/việc tồn | P0 chưa có EMR custom, có hồ sơ/reference thiếu và recall no-show / bác sĩ rà / có next action/owner/evidence, không copy bệnh án vào CRM hoặc đóng theo sent |
| UAT-AD-13 | Admin/mẫu | Template hiệu lực có submission / đổi mục trọng yếu / tạo version và review ảnh hưởng, không ghi đè câu trả lời cũ hoặc tự duyệt nội dung y khoa |
| UAT-AD-14 | Admin/xóa | Giao dịch đã chốt, hồ sơ đã chốt hoặc audit / Admin gọi API xóa / bị chặn và hướng dẫn điều chỉnh; danh mục không còn tham chiếu xóa được |
| UAT-SYS-07 | Toàn hệ thống/form version | Lịch/mẫu đã thay hoặc link bị thu hồi / gửi form cũ / kiểm tra quyền/version và policy; báo rõ phần cần rà lại, không áp dữ liệu cũ im lặng |
| UAT-SYS-08 | Toàn hệ thống/export | Migration được cấp quyền có contact/cơ hội/reference/consent/version/file / export-import dry-run / đối chiếu quan hệ/tổng/mẫu và không lộ file ngoài scope |

## 15. Danh mục màn hình theo role

Danh mục màn hình phục vụ UX/backlog, không dùng menu để thay quyền backend. P1 có điều kiện không hiển thị như tính năng đã bật khi chưa đủ gate.

| Role | Màn hình |
| --- | --- |
| Khách hàng, không đăng nhập | Thông tin dịch vụ/đặt tư vấn, request result, link lịch xác nhận/đổi, form chuẩn bị hành chính, kênh hỗ trợ, notice/consent |
| Khách hàng, cổng khách | Đăng ký/đăng nhập/liên kết hồ sơ, lịch của tôi, đăng ký lịch, thông báo và nhắc lịch, khuyến mại, thông tin cá nhân/riêng tư, ticket, session. P1: báo giá/thanh toán, tài liệu released, chăm sóc |
| Nhân viên | Việc hôm nay/bàn giao, inbox, CRM/contact/cơ hội, lịch/check-in/chuẩn bị trước khám, task/case/recall, thu ngân, hỗ trợ chuyên môn theo phân công ca, ca/nghỉ/KPI cá nhân, content/SOP; waitlist/vật tư khi P1 đủ gate |
| Admin, khu vực bác sĩ | Lịch/hàng đợi, hồ sơ/reference, việc hồ sơ/recall còn thiếu, khám/record theo gate, kế hoạch dịch vụ, checklist/hoàn tất, chăm sóc/case, review SOP/content, lịch/nghỉ/báo cáo cá nhân |
| Admin, khu vực quản trị | Dashboard, CRM/phân khách/import/gộp, lịch/nguồn lực, mẫu/checklist/policy readiness/recall/waitlist, dịch vụ/giá/policy, approval/thu/hoàn/đối soát, nhân sự/quyền/ca, KPI/kỳ/appeal, content/SOP, chiến dịch khuyến mại, mẫu và lịch nhắc, integration, AI/nguồn/budget, privacy tickets/audit, incident/backup |

## 16. Quyết định còn cần phòng khám phê duyệt

Các use case/quy tắc ở trên là đề xuất đầy đủ để thảo luận; không biến mục chưa chốt thành yêu cầu y khoa hoặc pháp lý đã xác nhận.

| Mã | Quyết định | Người chốt | Ảnh hưởng |
| --- | --- | --- | --- |
| DEC-01 | Cơ sở/phạm vi dịch vụ, lịch tư vấn và ca thực hiện ở đâu | Bác sĩ + Admin, rà phù hợp pháp lý | Scheduling, clinical gate, bàn giao cơ sở liên kết |
| DEC-02 | **Đã chốt 06/11/2026:** ba role, một nhóm Nhân viên, hai Admin cùng quyền cao nhất. Còn lại: rà pháp lý việc Admin vận hành truy cập dữ liệu sức khỏe thật; cách xử lý nếu có bác sĩ thứ hai | Admin bác sĩ, người rà pháp lý | RBAC/audit/recovery |
| DEC-03 | **Đã chốt 06/11/2026:** có cổng khách đăng nhập được, thiết kế trước, domain bổ sung sau. Còn lại: domain/HTTPS, nhà cung cấp OTP/SMS/Zalo, thời điểm bật khuyến mại, xử lý người đại diện và số dùng chung | Admin, người phụ trách dữ liệu | Portal/linking/thông báo/lịch triển khai |
| DEC-04 | Người xác nhận service_completed, nguồn bệnh án chính và giá trị ký/duyệt | Bác sĩ + người rà pháp lý | Record/version/task event |
| DEC-05 | Chính sách đổi/hủy/no-show/giữ chỗ/slot sát giờ và ảnh hưởng cọc | Admin + Bác sĩ theo loại ca | Booking/refund/SLA |
| DEC-06 | Giá/giảm giá/cọc/hoàn, người yêu cầu/duyệt độc lập, ghi nhận doanh thu | Admin + phụ trách tài chính | Quote/payment/approval/KPI |
| DEC-07 | Ca trực, SLA, lịch bác sĩ nhận case và hướng dẫn ngoài giờ/khẩn | Admin + Bác sĩ | Task/escalation/disclosure, không mặc định 24/7 |
| DEC-08 | Consent, hồ sơ/ảnh/retention/hold, provider nước ngoài và xử lý dữ liệu người đại diện | Người chịu trách nhiệm dữ liệu + tư vấn phù hợp | Gate hồ sơ/AI/portal/storage/privacy |
| DEC-09 | KPI theo vị trí, lead hợp lệ/cohort/attribution/cỡ mẫu/formula/appeal/thưởng | Admin + các bên được áp dụng | Scorecard không sai/hồi tố |
| DEC-10 | Page ownership/access/provider tin, payment/chấm công/hóa đơn, fallback | Admin + người triển khai | PoC/integration/chi phí |
| DEC-11 | AI use case/data/model/provider/budget, reviewer và bộ test/kill switch | Admin + Bác sĩ với nội dung chuyên môn | OpenRouter/privacy/automation |
| DEC-12 | Người product owner/QA/DevOps/support, ngân sách, RPO/RTO/retention và milestone | Admin + người triển khai | Delivery, nghiệm thu và vận hành |
| DEC-13 | Bộ form/checklist hành chính tối thiểu, y khoa có gate, người rà và policy thay version | Admin + Bác sĩ + người phụ trách dữ liệu | Intake/readiness/việc tồn, không form builder phức tạp P0 |
| DEC-14 | Có cần waitlist; ưu tiên, offer expiry, giới hạn gửi và quyền rút | Admin + Bác sĩ theo loại tư vấn | Phạm vi P1/booking/race/policy |
| DEC-15 | Loại vật tư/implant cần truy vết, nguồn chính, cơ sở và reference/quy trình trước ca | Bác sĩ + Admin + người phụ trách vật tư | Không đợi custom kho mới đáp ứng yêu cầu bắt buộc |
| DEC-16 | Tự xây lõi hay tích hợp nguồn y khoa/vendor/OpenEMR, hosting/data/export/TCO và PoC | Admin + Bác sĩ + người triển khai | Giữ server riêng; nếu thay EMR ngay cần đổi phạm vi/ước lượng |

## 17. Cách chuyển tài liệu thành backlog

Mỗi use case thành một epic hoặc nhóm story theo role. Story cần: mã UC/BR/UAT liên quan, P0/P1/gate, actor/scope, dữ liệu/trạng thái, API validation, audit/event/notification, UX success/error/empty/pending, acceptance và owner nghiệm thu.

Ví dụ story từ UC-NV-05: "Là Nhân viên, tôi xác nhận yêu cầu tư vấn còn khả dụng để Khách và Bác sĩ có lịch chính thức". Done khi đạt BR-007/BR-008/BR-009/BR-037 và UAT-SYS-01/UAT-SYS-03/UAT-SYS-05, không chỉ khi có nút xác nhận trên UI.

Thứ tự triển khai: identity/quyền -> CRM/nhiều cơ hội/assignment và reference -> lịch/chuẩn bị/check-in + thu/approval/đối soát tối thiểu -> task/nhắc/recall và việc hồ sơ còn thiếu -> inbox/AI đủ gate, hardening -> pilot -> tối đa 1-2 module P1 theo ưu tiên/gate. CRM/lịch/thu/task phải chạy đầu cuối, không đợi chatbot/KPI thưởng mới cho bác sĩ tham gia. Không triển khai toàn bộ P1 cùng MVP chỉ vì đã mô tả đầy đủ.

## 18. Quan hệ với các tài liệu khác

- [Kế hoạch triển khai](luu_tru/KE_HOACH_HE_THONG_PHONG_KHAM.md): kiến trúc, roadmap, dự toán và điều kiện triển khai; dùng tài liệu này làm nguồn chính cho ba role và use case.
- [Khảo sát và tối ưu](luu_tru/KHAO_SAT_VA_TOI_UU_HE_THONG.md): tám sản phẩm, mức bằng chứng, ranh giới build/mua/tích hợp và walkthrough chung; không thay chính sách phòng khám đã phê duyệt.
- [Prototype HTML](luu_tru/index.html): tham khảo UI, không là nguồn xác nhận số liệu, chính sách, quyền hoặc nghiệp vụ chuyên môn.
- Nội dung pháp lý, provider/policy và chữ ký/hồ sơ cần xác minh tại thời điểm triển khai; tài liệu này chỉ xác định gate và trách nhiệm, không chứng nhận đã đáp ứng.