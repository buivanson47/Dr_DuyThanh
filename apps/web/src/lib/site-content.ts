// Nội dung site công khai. Mục ghi "cần xác nhận" là dữ liệu mẫu/tham chiếu, phòng khám phải duyệt trước khi công bố.
export const NAV = [['/gioi-thieu', 'Giới thiệu'], ['/tong-quan', 'Tổng quan'], ['/dich-vu', 'Dịch vụ'], ['/cau-hoi', 'Câu hỏi'], ['/lien-he', 'Liên hệ']] as const;

// Tiểu sử tổng hợp từ bài trên Tạp chí Sức Khỏe Cộng Đồng, 12/08/2026 (không hiện trên trang), bác sĩ cần duyệt trước khi công bố rộng:
// https://suckhoecongdongonline.vn/bscki-hoang-duy-thanh-an-toan-phai-la-tieu-chi-dau-tien-khi-quyet-dinh-lam-dep
/** Điền địa chỉ đã xác nhận; khi còn rỗng, trang đặt lịch ghi "Thông báo khi xác nhận". */
export const CLINIC_INFO = { address: '' };

// Câu "Tư vấn trung thực, thực hiện chính xác" lấy từ ảnh bài trên Sức Khỏe & Đời Sống 28/05/2024; câu sứ mệnh lấy từ ảnh bìa phòng khám (profile/).
export const DOCTOR = { name: 'BS.CKI Hoàng Duy Thanh', role: 'Bác sĩ chuyên khoa I, phẫu thuật tạo hình thẩm mỹ', motto: 'An toàn phải là tiêu chí đầu tiên khi quyết định làm đẹp.', creed: 'Tư vấn trung thực, thực hiện chính xác.', mission: 'Sứ mệnh của tôi là kiến tạo vẻ đẹp riêng biệt, tận lực và tận tâm đưa khách hàng chạm tới đỉnh cao của vẻ đẹp hoàn mỹ.' };

/** Hai số cuối là ước tính cá nhân của bác sĩ, chưa đối chiếu độc lập. */
export const STATS = [
  { n: '1997', l: 'Tốt nghiệp đại học y' },
  { n: 'Gần 20 năm', l: 'Theo nghề phẫu thuật tạo hình thẩm mỹ' },
  { n: 'Hơn 3.800', l: 'Ca đại phẫu, tiểu phẫu trực tiếp thực hiện' },
  { n: 'Hơn 600', l: 'Trường hợp tai biến, biến chứng sau thẩm mỹ đã xử lý' },
];

export const CAREER = [
  { t: 'Năm 1997', h: 'Tốt nghiệp đại học y', d: 'Bắt đầu công việc với vai trò bác sĩ đa khoa.' },
  { t: 'Chuyên khoa ngoại', h: 'Xây nền tảng ngoại khoa', d: 'Tích luỹ kiến thức về giải phẫu, xử lý tổn thương, kiểm soát biến chứng và các nguyên tắc an toàn trong phẫu thuật.' },
  { t: 'Chuyên ngành', h: 'Chọn phẫu thuật tạo hình thẩm mỹ', d: 'Gần hai thập kỷ theo nghề, đồng thời xử lý các trường hợp tai biến, biến chứng sau thẩm mỹ.' },
  { t: 'Hàn Quốc', h: 'Gần 5 năm tu nghiệp', d: 'Học tập và làm việc tại Hàn Quốc, cập nhật kỹ thuật phẫu thuật thẩm mỹ.' },
  { t: 'Bệnh viện, thẩm mỹ viện', h: 'Bác sĩ phẫu thuật thẩm mỹ tại nhiều cơ sở', d: 'TMV Kangnam, Bệnh viện Hà Thành, Bệnh viện Hà Nội, Bệnh viện Giao thông Vận tải, Bệnh viện Thẩm mỹ Sài Gòn, Bệnh viện Đa khoa Bảo Sơn.' },
  { t: 'Năm 2012', h: 'Hội viên Korean Academy of Cosmetic Surgery', d: 'Được công nhận là hội viên của KACS, Hàn Quốc.' },
  { t: 'Năm 2018', h: 'Chứng chỉ hành nghề khám bệnh, chữa bệnh', d: 'Sở Y tế Thanh Hóa cấp lại. Phạm vi hoạt động: chuyên khoa phẫu thuật tạo hình - thẩm mỹ.' },
  { t: 'Tháng 11/2018', h: 'Phụ trách chuyên môn phòng khám chuyên khoa phẫu thuật thẩm mỹ', d: 'Sở Y tế Hà Nội cấp giấy phép hoạt động khám bệnh, chữa bệnh, bác sĩ là người chịu trách nhiệm chuyên môn kỹ thuật.' },
  { t: 'Tháng 4/2021', h: 'Phụ trách chuyên môn phòng khám chuyên khoa thẩm mỹ', d: 'Sở Y tế Hà Nội cấp giấy phép hoạt động khám bệnh, chữa bệnh, bác sĩ tiếp tục là người chịu trách nhiệm chuyên môn kỹ thuật.' },
  { t: 'Hiện nay', h: 'Tiếp tục cập nhật chuyên môn', d: 'Cập nhật kỹ thuật chuyên môn trong và ngoài nước.' },
];

// Lấy từ các ảnh hồ sơ phòng khám đã đăng (profile/). Số khách hàng là số phòng khám tự công bố (hơn 20.000 khách trong nước, 5.000 khách quốc tế), chưa đối chiếu độc lập.
export const WORKPLACES = ['TMV Kangnam', 'Bệnh viện Hà Thành', 'Bệnh viện Hà Nội', 'Bệnh viện Giao thông Vận tải', 'Bệnh viện Thẩm mỹ Sài Gòn', 'Bệnh viện Đa khoa Bảo Sơn'];
export const PROFILE_FACTS = [
  { n: 'Gần 5 năm', l: 'Tu nghiệp tại Hàn Quốc' },
  { n: '25.000', l: 'Khách hàng qua 20 năm kinh nghiệm, trong đó 5.000 khách quốc tế' },
];

// Ảnh cắt từ bản phòng khám đã đăng (profile/), giữ nguyên phần che thông tin cá nhân. Hai giấy phép hoạt động để lộ số chứng chỉ hành nghề như bản gốc phòng khám đã đăng.
export const CERTS = [
  { src: '/site/chung-chi-kacs.webp', w: 864, h: 581, name: 'Hội viên Korean Academy of Cosmetic Surgery', meta: 'Hàn Quốc, 05/07/2012', alt: 'Giấy chứng nhận hội viên Korean Academy of Cosmetic Surgery của bác sĩ Hoàng Duy Thanh, ngày 5 tháng 7 năm 2012' },
  { src: '/site/chung-chi-hanh-nghe.webp', w: 526, h: 788, name: 'Chứng chỉ hành nghề khám bệnh, chữa bệnh', meta: 'Sở Y tế Thanh Hóa, cấp lại ngày 21/05/2018', alt: 'Chứng chỉ hành nghề khám bệnh, chữa bệnh của bác sĩ Hoàng Duy Thanh, chuyên khoa phẫu thuật tạo hình - thẩm mỹ, đã che thông tin cá nhân' },
  { src: '/site/giay-phep-hoat-dong-2018.webp', w: 868, h: 582, name: 'Giấy phép hoạt động khám bệnh, chữa bệnh', meta: 'Sở Y tế Hà Nội, tháng 11/2018 · Phòng khám chuyên khoa phẫu thuật thẩm mỹ', alt: 'Giấy phép hoạt động khám bệnh, chữa bệnh của phòng khám chuyên khoa phẫu thuật thẩm mỹ do Sở Y tế Hà Nội cấp năm 2018, người chịu trách nhiệm chuyên môn kỹ thuật là bác sĩ Hoàng Duy Thanh' },
  { src: '/site/giay-phep-hoat-dong-2021.webp', w: 868, h: 582, name: 'Giấy phép hoạt động khám bệnh, chữa bệnh', meta: 'Sở Y tế Hà Nội, ngày 22/04/2021 · Phòng khám chuyên khoa thẩm mỹ', alt: 'Giấy phép hoạt động khám bệnh, chữa bệnh của phòng khám chuyên khoa thẩm mỹ do Sở Y tế Hà Nội cấp ngày 22 tháng 4 năm 2021, người chịu trách nhiệm chuyên môn kỹ thuật là bác sĩ Hoàng Duy Thanh' },
];

// Tiêu đề bài báo chép từ ảnh chụp màn hình (profile/), chưa có link gốc nên không gắn liên kết.
// Đã bỏ bài Alobacsi ngày 14/11/2026 vì tiêu đề dùng cụm tuyệt đối "không đau, không sẹo".
export const PRESS = [
  { outlet: 'Sức Khỏe & Đời Sống', date: '28/05/2024', title: 'Hành trình đem lại sự tự tin cho các chị em phụ nữ' },
  { outlet: 'Đời Sống & Pháp Luật', date: '', title: 'Đốt cháy bãi biển hè này cùng Dr Duy Thanh và phương pháp hút mỡ' },
];

export const VIEWS = [
  { h: 'Thành công là đẹp hơn mà vẫn khoẻ.', d: 'Một ca thẩm mỹ chỉ thực sự thành công khi giúp người bệnh đẹp hơn, tự tin hơn nhưng không ảnh hưởng đến chức năng và sức khoẻ lâu dài.' },
  { h: 'Không can thiệp cũng là một quyết định.', d: 'Kinh nghiệm không chỉ được đo bằng số ca phẫu thuật. Một quyết định không can thiệp đôi khi cũng quan trọng như một ca mổ thành công.' },
  { h: 'Giới hạn phải được tôn trọng.', d: 'Giới hạn phải được tôn trọng trong mỗi quyết định can thiệp. Khách hàng trước hết không nên trao sức khoẻ cho một lời quảng cáo.' },
];

/** Cần xác nhận: tên trang lấy từ dữ liệu mẫu của hệ thống. */
export const FACEBOOK = { label: 'facebook.com/drduythanhhn', href: 'https://www.facebook.com/drduythanhhn' };
/** Điền link TikTok chính thức của phòng khám; khi còn rỗng, mọi nút TikTok tự ẩn. */
export const TIKTOK = { label: '', href: '' };

// Khớp danh mục đặt lịch công khai (dữ liệu mẫu, cần xác nhận thời lượng và mô tả).
export const SERVICES = [
  { id: 'khuon-mat', kind: 'Tư vấn', name: 'Tư vấn thẩm mỹ khuôn mặt', min: 30, lead: 'Dành cho bạn đang cân nhắc thay đổi trên khuôn mặt và muốn nghe ý kiến của bác sĩ trước khi quyết định.', points: ['Trao đổi về điều bạn muốn thay đổi và lý do', 'Bác sĩ thăm khám, nói rõ điều gì phù hợp và điều gì chưa phù hợp', 'Nếu có hướng đi, bác sĩ giải thích kế hoạch và các điều kiện đi kèm'] },
  { id: 'co-the', kind: 'Tư vấn', name: 'Tư vấn tạo hình cơ thể', min: 30, lead: 'Dành cho bạn đang tìm hiểu về tạo hình cơ thể và cần đánh giá thực tế từ bác sĩ.', points: ['Trao đổi về mong muốn và tình trạng sức khoẻ bạn tự khai', 'Bác sĩ thăm khám và đánh giá theo từng trường hợp', 'Bạn nhận thông tin để cân nhắc; không có cam kết nào được chốt trong buổi này'] },
  { id: 'tai-kham', kind: 'Tái khám', name: 'Tái khám theo kế hoạch', min: 30, lead: 'Dành cho khách đã có kế hoạch theo dõi với phòng khám và đến lịch gặp lại bác sĩ.', points: ['Bác sĩ kiểm tra theo kế hoạch đã có', 'Cập nhật hướng dẫn chăm sóc nếu cần', 'Hẹn mốc theo dõi tiếp theo khi cần thiết'] },
];

export const FAQ = [
  { q: 'Đặt lịch trên web đã là lịch chính thức chưa?', a: 'Chưa. Đó là yêu cầu của bạn. Phòng khám kiểm tra lịch của bác sĩ và liên hệ xác nhận, sau đó lịch mới được giữ cho bạn.' },
  { q: 'Tôi có đặt lịch phẫu thuật ngay trên web được không?', a: 'Không. Mọi kế hoạch dịch vụ chỉ được lập sau khi bác sĩ gặp và đánh giá trực tiếp. Trên web bạn chỉ đặt buổi tư vấn hoặc tái khám.' },
  { q: 'Tôi có cần gửi ảnh hay hồ sơ bệnh án trước không?', a: 'Không cần ở bước đặt lịch. Bạn chỉ để lại họ tên, số điện thoại và kênh muốn được xác nhận.' },
  { q: 'Tôi đổi hoặc huỷ lịch bằng cách nào?', a: 'Sau khi gửi yêu cầu, bạn nhận một liên kết bảo mật để theo dõi và xin đổi lịch. Lịch cũ vẫn được giữ cho đến khi yêu cầu đổi được duyệt. Muốn huỷ lịch, bạn gọi hoặc nhắn cho phòng khám.' },
  { q: 'Phòng khám ở đâu?', a: 'Địa điểm được thông báo cùng lúc xác nhận lịch, để bạn đến đúng nơi bác sĩ làm việc vào buổi đó.' },
  { q: 'Tôi trao đổi với ai trên Facebook hoặc TikTok?', a: 'Với nhân viên tư vấn của phòng khám. Không có chatbot tự trả lời khách, và nhân viên không thay bác sĩ đưa ra đánh giá y khoa.' },
  { q: 'Sau dịch vụ thấy bất thường thì làm gì?', a: 'Gọi ngay số của phòng khám để được chuyển cho bác sĩ. Tin nhắn không thay thế hỗ trợ cấp cứu: khi khẩn cấp, hãy gọi 115 hoặc đến cơ sở y tế gần nhất.' },
  { q: 'Thông tin của tôi có bị dùng để quảng cáo không?', a: 'Chỉ khi bạn đồng ý riêng và bạn có thể rút lại. Phòng khám không dùng ảnh khách hàng trên trang này.' },
];

export const STEPS = [
  { t: 'Chọn giờ tư vấn', d: 'Chọn loại hẹn, ngày và giờ còn trống, để lại số điện thoại.' },
  { t: 'Phòng khám xác nhận', d: 'Nhân viên kiểm tra lịch của bác sĩ và báo địa điểm.' },
  { t: 'Gặp bác sĩ trực tiếp', d: 'Bác sĩ đánh giá, giải thích và trả lời câu hỏi của bạn.' },
  { t: 'Chăm sóc và tái khám', d: 'Hướng dẫn đã duyệt, mốc tái khám và bác sĩ nhận phản hồi.' },
];

export const JOURNEY = [
  { s: 'Tiếp nhận', you: 'Liên hệ qua web, hotline, Facebook hoặc TikTok', clinic: 'Ghi nhận nhu cầu, giao một người phụ trách', who: 'Nhân viên' },
  { s: 'Xác nhận lịch', you: 'Chọn giờ mong muốn, nhận liên kết theo dõi', clinic: 'Kiểm tra lịch bác sĩ, phòng và gọi xác nhận', who: 'Nhân viên' },
  { s: 'Chuẩn bị', you: 'Bổ sung thông tin hành chính khi được đề nghị', clinic: 'Đối chiếu thông tin, nhắc lịch trước buổi hẹn', who: 'Nhân viên' },
  { s: 'Gặp bác sĩ', you: 'Trình bày mong muốn, đặt câu hỏi', clinic: 'Thăm khám, đánh giá, ghi nhận ở hồ sơ nguồn', who: 'Bác sĩ' },
  { s: 'Kế hoạch dịch vụ', you: 'Cân nhắc, đồng ý hoặc từ chối', clinic: 'Chỉ lập sau khi bác sĩ phê duyệt, có điều kiện và địa điểm rõ', who: 'Bác sĩ' },
  { s: 'Thanh toán', you: 'Nhận phiếu, xem rõ phần đã thu và còn lại', clinic: 'Thu ngân lập chứng từ rõ ràng', who: 'Nhân viên' },
  { s: 'Chăm sóc và tái khám', you: 'Làm theo hướng dẫn, phản hồi khi có gì khác thường', clinic: 'Theo dõi theo mốc, chuyển bác sĩ khi cần', who: 'Nhân viên, Bác sĩ' },
];

export const NOT_DOING = ['Chốt lịch phẫu thuật qua biểu mẫu trên web', 'Dùng chatbot trả lời tin nhắn thay nhân viên', 'Chẩn đoán, kê đơn hay kết luận an toàn bằng AI', 'Dùng hồ sơ bệnh án vào mục đích bán hàng', 'Dùng ảnh khách hàng để quảng cáo'];
