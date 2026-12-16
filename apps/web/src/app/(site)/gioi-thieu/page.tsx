import type { Metadata } from 'next';
import Link from 'next/link';
import { CertCarousel } from '@/components/cert-carousel';
import { ChannelButtons } from '@/components/site';
import { DoctorHero, Stats, WorkHistory } from '@/components/site-head';
import { CAREER, CERTS, DOCTOR, PRESS, STATS, VIEWS } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Giới thiệu bác sĩ' };

const RULES = [
  ['Bác sĩ quyết định, biểu mẫu thì không.', 'Đặt lịch trên web chỉ là một yêu cầu tư vấn. Kế hoạch dịch vụ chỉ có khi bác sĩ đã gặp bạn và phê duyệt, có điều kiện và địa điểm rõ ràng.'],
  ['Một người phụ trách, một đầu mối.', 'Từ lúc bạn liên hệ, luôn có một nhân viên được giao theo dõi. Khi đổi người, lịch sử đi theo, bạn không phải kể lại từ đầu.'],
  ['Nói rõ trạng thái thật.', 'Chờ xác nhận là chờ xác nhận. Đã đến chưa có nghĩa là đã khám. Tiền cọc, tiền thu và tiền hoàn được tách riêng.'],
  ['Người thật trả lời bạn.', 'Nhân viên tư vấn trả lời tin nhắn của bạn, không có chatbot. Nhân viên không thay bác sĩ đưa ra đánh giá y khoa.'],
  ['Không dùng ảnh khách để quảng cáo.', 'Thông tin của bạn chỉ dùng cho mục đích bạn đã đồng ý, và bạn có thể rút lại.'],
];

export default function About() {
  return <main>
    <DoctorHero alt={`Chân dung ${DOCTOR.name}`}>
      <h1>{DOCTOR.name}</h1>
      <p className="s-role-line">{DOCTOR.role}</p>
      <p className="s-lede">Tốt nghiệp đại học y năm 1997, đi từ bác sĩ đa khoa, chuyên khoa ngoại đến phẫu thuật tạo hình thẩm mỹ. Bác sĩ trực tiếp tư vấn, phê duyệt từng kế hoạch dịch vụ và nhận phản hồi chuyên môn sau đó.</p>
      <div className="s-actions"><Link className="s-btn gold" href="/dat-lich">Đặt lịch tư vấn</Link><ChannelButtons /></div>
    </DoctorHero>

    <div className="s-sheet">
    <Stats stats={STATS} />

    <WorkHistory />

    <section className="s-career">
      <h2 className="s-h2" data-rv="0">Quá trình chuyên môn</h2>
      <ol>{CAREER.map((c, i) => <li key={c.h} data-rv={i}><span>{c.t}</span><div><h3>{c.h}</h3><p>{c.d}</p></div></li>)}</ol>
    </section>

    <section className="s-certs">
      <h2 className="s-h2" data-rv="0">Chứng chỉ và giấy phép</h2>
      <div data-rv="1"><CertCarousel certs={CERTS} /></div>
    </section>

    <section className="s-press">
      <h2 className="s-h2" data-rv="0">Báo chí viết về bác sĩ</h2>
      <ul>{PRESS.map((a, i) => <li key={a.title} data-rv={i}><span>{a.outlet}{a.date && ` · ${a.date}`}</span><h3>{a.title}</h3></li>)}</ul>
    </section>

    <section className="s-views">
      <blockquote data-rv="0">{DOCTOR.motto}</blockquote>
      <blockquote data-rv="0">{DOCTOR.creed}</blockquote>
      <h2 className="s-h2" data-rv="0">Quan điểm nghề nghiệp</h2>
      <p className="s-lede s-mission" data-rv="1">{DOCTOR.mission}</p>
      <ul>{VIEWS.map((v, i) => <li key={v.h} data-rv={i}><h3>{v.h}</h3><p>{v.d}</p></li>)}</ul>
    </section>

    <section className="s-rules">
      <h2 className="s-h2" data-rv="0">Cách phòng khám làm việc</h2>
      <ul>{RULES.map(([t, d], i) => <li key={t} data-rv={i % 3}><h3>{t}</h3><p>{d}</p></li>)}</ul>
    </section>
    </div>
  </main>;
}
