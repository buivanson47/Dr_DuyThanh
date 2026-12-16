import type { Metadata } from 'next';
import { PageHead } from '@/components/site-head';

export const metadata: Metadata = { title: 'Thông báo riêng tư' };

const P = [
  ['Thông tin phòng khám thu khi bạn đặt lịch', 'Họ tên, số điện thoại, kênh bạn muốn được xác nhận, nhu cầu và thời gian bạn chọn. Bạn không cần gửi ảnh, giấy tờ hay hồ sơ bệnh án ở bước này.'],
  ['Phòng khám dùng thông tin để làm gì', 'Để liên hệ xác nhận lịch tư vấn, nhắc lịch và tiếp nhận bạn. Thông tin chương trình chỉ gửi khi bạn chọn đồng ý riêng, và việc từ chối không ảnh hưởng đến lịch hẹn.'],
  ['Ai được xem', 'Chỉ người được giao trong phòng khám, đúng phần việc của họ. Mọi thay đổi dữ liệu trong hệ thống được ghi nhật ký. Hồ sơ y khoa được giữ ở nguồn riêng, không đưa vào ghi chú chăm sóc khách hàng.'],
  ['Công cụ AI nội bộ', 'Nhân viên và bác sĩ dùng công cụ AI để tra cứu tài liệu chuyên môn và soạn nháp trả lời. Nội dung đưa vào công cụ được gửi tới nhà cung cấp AI ở nước ngoài theo chế độ không lưu dữ liệu, sau khi hệ thống tự che số điện thoại và email. Phòng khám không đưa họ tên, hồ sơ bệnh án hay ảnh của bạn vào công cụ này. AI không trả lời trực tiếp cho bạn và không thay bác sĩ đánh giá.'],
  ['Lưu trữ', 'Thông tin đặt lịch được giữ trong thời gian cần để phục vụ lịch hẹn và chăm sóc, cùng thời hạn lưu hồ sơ, chứng từ theo quy định. Bản sao lưu được mã hoá.'],
  ['Liên kết theo dõi lịch', 'Liên kết gửi cho bạn là riêng tư và có thời hạn. Đừng chia sẻ liên kết này, vì người có liên kết sẽ xem được lịch của bạn.'],
  ['Quyền của bạn', 'Bạn có thể đề nghị tra cứu, chỉnh sửa, xoá, hạn chế xử lý dữ liệu qua số điện thoại phòng khám, và rút lại đồng ý nhận thông tin trong tài khoản hoặc liên kết của bạn. Một số dữ liệu vẫn phải lưu theo nghĩa vụ về hồ sơ và chứng từ.'],
];

export default function Privacy() {
  return <main>
    <PageHead title="Thông báo riêng tư" lede="Về thông tin bạn cung cấp khi đặt lịch tư vấn. Phiên bản privacy-2026-11, đang chờ phòng khám rà soát pháp lý." />
    <section className="s-faq solo">{P.map(([q, a]) => <div className="s-faq-row" key={q} data-rv="0"><h2 className="s-q">{q}</h2><p>{a}</p></div>)}</section>
  </main>;
}
