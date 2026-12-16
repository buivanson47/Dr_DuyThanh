import type { Metadata } from 'next';
import { PageHead } from '@/components/site-head';
import { FAQ } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Câu hỏi thường gặp' };

export default function Questions() {
  return <main>
    <PageHead title="Câu hỏi thường gặp" lede="Những điều khách hay hỏi trước buổi hẹn đầu tiên." />
    <section className="s-faq solo">{FAQ.map((f) => <div className="s-faq-row" key={f.q} data-rv="0"><h2 className="s-q">{f.q}</h2><p>{f.a}</p></div>)}</section>
  </main>;
}
