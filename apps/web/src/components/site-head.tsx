import Link from 'next/link';
import type { ReactNode } from 'react';
import { PROFILE_FACTS, WORKPLACES } from '@/lib/site-content';

/** Khối mở đầu: ảnh bác sĩ đã tách nền, ghép trên nền xanh thương hiệu có đường vân. */
export function DoctorHero({ alt, children }: { alt: string; children: ReactNode }) {
  return <section className="s-hero">
    <img className="s-mesh" src="/site/van-nen.svg" alt="" aria-hidden />
    <div className="s-hero-copy">{children}</div>
    <figure className="s-hero-photo"><img src="/site/bs-hoang-duy-thanh-tach.webp" width={810} height={1110} alt={alt} fetchPriority="high" /></figure>
  </section>;
}

/** Phần mở đầu chung của trang con: tiêu đề, một câu nói rõ trang này là gì, hành động chính. */
export function PageHead({ title, lede }: { title: ReactNode; lede: ReactNode }) {
  return <section className="s-pagehead">
    <img className="s-mesh" src="/site/van-nen.svg" alt="" aria-hidden />
    <h1 className="s-pagetitle">{title}</h1>
    <p className="s-lede">{lede}</p>
    <div className="s-pagehead-act"><Link className="s-btn gold" href="/dat-lich">Đặt lịch tư vấn</Link></div>
  </section>;
}

export function Stats({ stats }: { stats: { n: string; l: string }[] }) {
  return <section className="s-stats" aria-label="Thông tin chuyên môn">
    <dl>{stats.map((s, i) => <div key={s.l} data-rv={i}><dd>{s.n}</dd><dt>{s.l}</dt></div>)}</dl>
  </section>;
}

/** Nơi bác sĩ từng làm việc và hai con số từ hồ sơ phòng khám. */
export function WorkHistory() {
  return <section className="s-work">
    <div>
      <h2 className="s-h2" data-rv="0">Nơi bác sĩ từng làm việc</h2>
      <p className="s-lede" data-rv="1">Bằng Bác sĩ Chuyên khoa I Phẫu thuật thẩm mỹ, từng là bác sĩ phẫu thuật thẩm mỹ tại các bệnh viện và thẩm mỹ viện:</p>
      <dl>{PROFILE_FACTS.map((f, i) => <div key={f.l} data-rv={i}><dd>{f.n}</dd><dt>{f.l}</dt></div>)}</dl>
    </div>
    <ul>{WORKPLACES.map((w, i) => <li key={w} data-rv={i % 3}>{w}</li>)}</ul>
  </section>;
}
