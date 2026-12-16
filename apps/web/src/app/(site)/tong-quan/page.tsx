import type { Metadata } from 'next';
import Link from 'next/link';
import { Hotline } from '@/components/site';
import { PageHead } from '@/components/site-head';
import { DOCTOR, FACEBOOK, JOURNEY, NOT_DOING, SERVICES } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Tổng quan' };

const ROLES = [
  { name: 'Bác sĩ', text: 'Thăm khám, đánh giá, phê duyệt kế hoạch dịch vụ và nhận mọi phản hồi về chuyên môn.' },
  { name: 'Nhân viên', text: 'Tiếp nhận, xác nhận lịch, nhắc lịch, thu tiền và lập chứng từ rõ phần đã thu và còn lại, theo dõi chăm sóc và chuyển cho bác sĩ khi cần.' },
];

export default function Overview() {
  return <main>
    <PageHead title="Tổng quan phòng khám" lede="Ai khám cho bạn, bạn đặt được những gì, và mỗi bước từ lần liên hệ đầu đến buổi tái khám diễn ra thế nào." />

    <section className="s-glance">
      <h2 className="s-h2" data-rv="0">Thông tin chính</h2>
      <dl data-rv="1">
        <div><dt>Bác sĩ phụ trách</dt><dd><Link href="/gioi-thieu">{DOCTOR.name}</Link></dd></div>
        <div><dt>Lĩnh vực</dt><dd>Thẩm mỹ khuôn mặt, tạo hình cơ thể</dd></div>
        <div><dt>Đặt được trên web</dt><dd>{SERVICES.map((s) => s.name).join(', ')}</dd></div>
        <div><dt>Thủ thuật, phẫu thuật</dt><dd>Chỉ lên lịch sau khi bác sĩ đã gặp bạn và phê duyệt</dd></div>
        <div><dt>Địa điểm</dt><dd>Thông báo khi phòng khám gọi xác nhận lịch</dd></div>
        <div><dt>Liên hệ</dt><dd><a href={FACEBOOK.href} target="_blank" rel="noreferrer">Facebook</a> · <Hotline /></dd></div>
      </dl>
    </section>

    <section className="s-journey">
      <h2 className="s-h2" data-rv="0">Bảy bước, mỗi bước có người phụ trách</h2>
      <div className="s-tablewrap" data-rv="1" tabIndex={0} role="region" aria-label="Bảng các bước"><table>
        <thead><tr><th scope="col">Bước</th><th scope="col">Bạn</th><th scope="col">Phòng khám</th><th scope="col">Phụ trách</th></tr></thead>
        <tbody>{JOURNEY.map((j) => <tr key={j.s}><th scope="row">{j.s}</th><td>{j.you}</td><td>{j.clinic}</td><td>{j.who}</td></tr>)}</tbody>
      </table></div>
    </section>

    <section className="s-rules">
      <h2 className="s-h2" data-rv="0">Ai làm việc gì</h2>
      <ul>{ROLES.map((r, i) => <li key={r.name} data-rv={i}><h3>{r.name}</h3><p>{r.text}</p></li>)}</ul>
    </section>

    <section className="s-not">
      <h2 className="s-h2" data-rv="0">Năm việc phòng khám không làm</h2>
      <ul>{NOT_DOING.map((n, i) => <li key={n} data-rv={i}>{n}</li>)}</ul>
      <Link className="s-btn gold" href="/dat-lich" data-rv="0">Đặt lịch tư vấn</Link>
    </section>
  </main>;
}
