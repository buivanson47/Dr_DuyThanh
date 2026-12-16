import type { Metadata } from 'next';
import { PageHead } from '@/components/site-head';
import Link from 'next/link';
import { SERVICES } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Dịch vụ' };

const BRING = ['Giấy tờ tuỳ thân khi nhân viên đề nghị đối chiếu', 'Danh sách thuốc đang dùng và tiền sử bạn muốn trao đổi', 'Câu hỏi của bạn, viết sẵn cũng được', 'Không cần ảnh hay hồ sơ ở bước đặt lịch'];

export default function Services() {
  return <main>
    <PageHead title="Dịch vụ tư vấn" lede="Mọi dịch vụ bắt đầu từ buổi tư vấn. Trên web bạn đặt được ba loại hẹn. Thủ thuật và phẫu thuật chỉ được lên lịch sau khi bác sĩ đã gặp bạn và phê duyệt kế hoạch." />
    <section className="s-svc">
      {SERVICES.map((s) => <article id={s.id} key={s.id}>
        <div><h2 className="s-q" data-rv="0">{s.name}</h2><p className="s-note" data-rv="1">{s.kind} · {s.min} phút</p><Link className="s-btn dark mt24" href="/dat-lich" data-rv="2">Đặt lịch</Link></div>
        <div><p className="s-state" data-rv="1">{s.lead}</p><ul className="s-plain" data-rv="2">{s.points.map((p) => <li key={p}>{p}</li>)}</ul></div>
      </article>)}
    </section>
    <section className="s-bring">
      <h2 className="s-h2" data-rv="0">Nên mang gì đến buổi tư vấn</h2>
      <div><ul className="s-plain" data-rv="1">{BRING.map((b) => <li key={b}>{b}</li>)}</ul>
        <p className="s-note" data-rv="2">Địa điểm được thông báo khi phòng khám gọi xác nhận lịch, trước khi bạn đồng ý.</p></div>
    </section>
  </main>;
}
