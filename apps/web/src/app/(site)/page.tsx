import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { ChannelButtons, SlotPeek } from '@/components/site';
import { DoctorHero, Stats, WorkHistory } from '@/components/site-head';
import { DOCTOR, FAQ, SERVICES, STATS, STEPS } from '@/lib/site-content';

const WHY = [
  ['An toàn được đặt trước hết.', 'Bác sĩ cho rằng an toàn phải là tiêu chí đầu tiên khi quyết định làm đẹp, và phòng khám làm việc theo đúng thứ tự đó.'],
  ['Chuyên môn có giấy tờ rõ ràng.', 'Bác sĩ đi từ đa khoa, chuyên khoa ngoại đến phẫu thuật tạo hình thẩm mỹ. Bác sĩ có chứng chỉ hành nghề đúng chuyên khoa và là hội viên Korean Academy of Cosmetic Surgery từ năm 2012.'],
  ['Bạn gặp chính bác sĩ.', 'Bác sĩ trực tiếp thăm khám, nói rõ điều gì phù hợp, điều gì chưa, và tự phê duyệt từng kế hoạch dịch vụ.'],
  ['Không có quyết định vội.', 'Một biểu mẫu trên web không chốt được ca phẫu thuật. Bạn được về nhà suy nghĩ, không phải quyết định ngay.'],
];

export default function Home() {
  return <main>
    <DoctorHero alt={`${DOCTOR.name} mặc áo blouse trắng, khoanh tay`}>
      <h1>An toàn là tiêu chí đầu tiên khi làm đẹp</h1>
      <p className="s-role-line">{DOCTOR.name}, phẫu thuật tạo hình thẩm mỹ</p>
      <p className="s-lede">Bác sĩ trực tiếp thăm khám và tư vấn về thẩm mỹ khuôn mặt, tạo hình cơ thể trước khi bạn quyết định.</p>
      <p className="s-creed">“{DOCTOR.creed}”</p>
      <div className="s-actions"><Link className="s-btn gold" href="/dat-lich">Đặt lịch tư vấn</Link><ChannelButtons /></div>
    </DoctorHero>

    <div className="s-sheet">
    <Stats stats={STATS} />

    <WorkHistory />

    <section className="s-tiles">
      <h2 className="s-h2" data-rv="0">Dịch vụ tư vấn</h2>
      <ul>{SERVICES.map((s, i) => <li key={s.id} data-rv={i}><Link href={`/dich-vu#${s.id}`}><span className="k">{s.kind} · {s.min} phút</span><h3>{s.name}</h3><p>{s.lead}</p><span className="more">Tìm hiểu <ArrowRight size={16} /></span></Link></li>)}</ul>
    </section>

    <section className="s-why">
      <div>
        <h2 className="s-h2" data-rv="0">Vì sao chọn Dr. Duy Thanh</h2>
        <Link className="s-link dark" href="/gioi-thieu" data-rv="1">Xem hồ sơ bác sĩ <ArrowRight size={17} /></Link>
      </div>
      <div>
        <ul>{WHY.map(([t, d], i) => <li key={t} data-rv={i}><h3>{t}</h3><p>{d}</p></li>)}</ul>
      </div>
    </section>

    <section className="s-book">
      <div>
        <h2 className="s-h2" data-rv="0">Xem giờ tư vấn còn trống</h2>
        <p className="s-lede" data-rv="1">Chọn giờ bạn muốn gặp bác sĩ. Đây là yêu cầu đặt lịch, phòng khám sẽ gọi lại xác nhận.</p>
      </div>
      <SlotPeek />
    </section>

    <section className="s-steps">
      <h2 className="s-h2" data-rv="0">Quy trình tư vấn</h2>
      <ol>{STEPS.map((s, i) => <li key={s.t} data-rv={i}><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol>
    </section>

    <section className="s-faq">
      <h2 className="s-h2" data-rv="0">Câu hỏi thường gặp</h2>
      <div className="s-faq-list">
        {FAQ.slice(0, 4).map((f) => <details key={f.q} data-rv="0"><summary>{f.q}</summary><p>{f.a}</p></details>)}
        <Link className="s-link dark" href="/cau-hoi" data-rv="0">Xem tất cả câu hỏi <ArrowRight size={17} /></Link>
      </div>
    </section>
    </div>
  </main>;
}
