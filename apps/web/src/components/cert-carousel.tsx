'use client';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';

type Cert = { src: string; w: number; h: number; name: string; meta: string; alt: string };

/** Mỗi lần một chứng chỉ, tự chuyển sau 3 giây; dừng khi rê chuột hoặc focus vào khung. */
export function CertCarousel({ certs, interval = 3000 }: { certs: Cert[]; interval?: number }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = certs.length;
  const go = (d: number) => setI((v) => (v + d + n) % n);

  useEffect(() => {
    if (paused || n < 2) return;
    const t = setTimeout(() => setI((v) => (v + 1) % n), interval);
    return () => clearTimeout(t);
  }, [i, paused, n, interval]);

  return <div className="s-carousel" role="region" aria-roledescription="carousel" aria-label="Chứng chỉ và giấy phép"
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
    onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
    <div className="s-carousel-stage">
      <button type="button" className="s-carousel-nav prev" onClick={() => go(-1)} aria-label="Chứng chỉ trước"><ChevronLeft size={22} /></button>
      <ul>{certs.map((c, k) => <li key={c.src} className={k === i ? 'on' : undefined} aria-hidden={k !== i} aria-roledescription="slide" aria-label={`${k + 1} / ${n}`}>
        <figure><div><img src={c.src} width={c.w} height={c.h} alt={c.alt} loading={k === 0 ? 'eager' : 'lazy'} /></div>
          <figcaption><h3>{c.name}</h3><p>{c.meta}</p></figcaption></figure>
      </li>)}</ul>
      <button type="button" className="s-carousel-nav next" onClick={() => go(1)} aria-label="Chứng chỉ sau"><ChevronRight size={22} /></button>
    </div>
    <div className="s-carousel-dots">{certs.map((c, k) => <button key={c.src} type="button" aria-label={`Xem chứng chỉ ${k + 1}: ${c.name}`} aria-current={k === i || undefined} onClick={() => setI(k)} />)}</div>
  </div>;
}
