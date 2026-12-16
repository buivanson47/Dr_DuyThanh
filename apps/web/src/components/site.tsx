'use client';
import { ArrowRight, LogIn, Menu, Phone, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { FACEBOOK, NAV, TIKTOK } from '@/lib/site-content';

export const fmtPhone = (p: string) => p.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');

export function Wordmark({ light }: { light?: boolean }) {
  return <Link href="/" className="s-mark" aria-label="Dr. Duy Thanh, trang chủ"><img src={light ? '/brand/mark-light.png' : '/brand/mark.png'} alt="" width={36} height={34} /><span>DR. DUY THANH</span></Link>;
}

export function SiteNav() {
  const path = usePathname(); const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return <header className="s-nav">
    <Wordmark />
    <nav className={`s-links ${open ? 'open' : ''}`} aria-label="Điều hướng chính">
      {NAV.map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? 'page' : undefined}>{l}</Link>)}
      <Link className="s-login" href="/dang-nhap"><LogIn size={17} /> Đăng nhập</Link>
      {path !== '/dat-lich' && <Link className="s-btn dark" href="/dat-lich">Đặt lịch tư vấn</Link>}
    </nav>
    <button className="s-menu" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
  </header>;
}

const FbIcon = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.8V22h3.2z" /></svg>;
const TtIcon = ({ size = 20 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3a7 7 0 0 1-3.9-1.2v6.3a6 6 0 1 1-5.2-5.9v3.1a2.9 2.9 0 1 0 2 2.8V3h3.2z" /></svg>;

/** Các kênh nhắn tin chính thức. Kênh chưa có link trong site-content thì không hiện. */
const CHANNELS = [
  { id: 'facebook', name: 'Facebook', href: FACEBOOK.href, label: FACEBOOK.label, Icon: FbIcon },
  { id: 'tiktok', name: 'TikTok', href: TIKTOK.href, label: TIKTOK.label, Icon: TtIcon },
].filter((c) => c.href);

export function ChannelButtons({ className = '' }: { className?: string }) {
  return <>{CHANNELS.map(({ id, name, href, Icon }) => <a key={id} className={`s-btn ${id} ${className}`} href={href} target="_blank" rel="noreferrer"><Icon size={19} /> Nhắn tin qua {name}</a>)}</>;
}

export function ChannelCards() {
  return <>{CHANNELS.map(({ id, name, href, label, Icon }) => <a key={id} className={id} href={href} target="_blank" rel="noreferrer" data-rv="0"><Icon size={34} /><span><b>Nhắn tin qua {name}</b><small>{label}</small></span></a>)}</>;
}

export function FloatContact() {
  return <div className="s-float" role="group" aria-label="Liên hệ phòng khám">{CHANNELS.map(({ id, name, href, Icon }) => <a key={id} className={id} href={href} target="_blank" rel="noreferrer" aria-label={`Nhắn tin qua ${name}`} title={`Nhắn tin qua ${name}`}><Icon size={26} /></a>)}</div>;
}

/** Số hotline do API cấp (CLINIC_HOTLINE). Chưa cấu hình thì không hiện gì. */
export function Hotline({ className, icon }: { className?: string; icon?: boolean }) {
  const q = useFetch('/public/booking-options'); const h = q.data?.hotline;
  if (!h) return null;
  return <a className={className} href={`tel:${h}`}>{icon && <Phone size={17} />}{fmtPhone(h)}</a>;
}

const WD = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];
const vn = (d: Date) => new Date(d.getTime() + 7 * 3600e3);
const SHORT: Record<string, string> = { 'Tư vấn thẩm mỹ khuôn mặt': 'Khuôn mặt', 'Tư vấn tạo hình cơ thể': 'Cơ thể', 'Tái khám theo kế hoạch': 'Tái khám' };

/** Giờ trống thật của bác sĩ. Không có script hoặc API lỗi: vẫn còn nút tới trang đặt lịch ở bên cạnh. */
export function SlotPeek() {
  const opts = useFetch('/public/booking-options');
  const days = useRef(Array.from({ length: 6 }, (_, i) => vn(new Date(Date.now() + (i + 1) * 86400e3)))).current;
  const [service, setService] = useState(''); const [date, setDate] = useState(days[0].toISOString().slice(0, 10));
  const [slots, setSlots] = useState<string[] | null>(null); const [time, setTime] = useState('');
  const services: any[] = opts.data?.services ?? []; const doctor = opts.data?.doctors?.[0];
  useEffect(() => { if (!service && services.length) setService(services.find((s) => s.name.includes('khuôn mặt'))?.id ?? services[0].id); }, [services, service]);
  useEffect(() => {
    if (!service) return; let live = true; setSlots(null); setTime('');
    api.get(`/public/slots?date=${date}&serviceId=${service}${doctor ? `&doctorId=${doctor.id}` : ''}`).then((r) => { if (live) setSlots(r); }).catch(() => { if (live) setSlots([]); });
    return () => { live = false; };
  }, [service, date, doctor]);
  if (opts.error) return <div className="s-peek"><h2 className="s-peek-t">Giờ tư vấn còn trống</h2><p>Chưa tải được lịch lúc này. Bạn vẫn có thể gửi yêu cầu ở trang đặt lịch.</p><Link className="s-btn gold mt16" href="/dat-lich">Đặt lịch tư vấn <ArrowRight size={17} /></Link></div>;
  const d = days.find((x) => x.toISOString().slice(0, 10) === date)!;
  const label = `${WD[d.getUTCDay()]}, ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
  return <div className="s-peek">
    <div className="s-peek-h"><h2 className="s-peek-t">Giờ còn trống với bác sĩ</h2>
      <div className="s-seg" role="group" aria-label="Loại hẹn">{services.map((s) => <button key={s.id} aria-pressed={service === s.id} onClick={() => setService(s.id)}>{SHORT[s.name] ?? s.name}</button>)}</div></div>
    <div className="s-days" role="group" aria-label="Chọn ngày">{days.map((x) => { const v = x.toISOString().slice(0, 10); return <button key={v} aria-pressed={date === v} onClick={() => setDate(v)}><small>{WD[x.getUTCDay()]}</small><b>{x.getUTCDate()}/{x.getUTCMonth() + 1}</b></button>; })}</div>
    <div className="s-times" aria-live="polite">{slots === null ? Array.from({ length: 8 }, (_, i) => <i key={i} />) : slots.length === 0 ? <p>Ngày này đã kín lịch. Hãy chọn ngày khác.</p> : slots.slice(0, 12).map((t) => <button key={t} aria-pressed={time === t} onClick={() => setTime(t)}>{t}</button>)}</div>
    <Link className="s-btn gold wide" href={`/dat-lich${time ? `?service=${service}&date=${date}&time=${time}` : service ? `?service=${service}&date=${date}` : ''}`}>{time ? `Tiếp tục với ${time}, ${label}` : 'Chọn giờ rồi tiếp tục'} <ArrowRight size={17} /></Link>
  </div>;
}

// Từ ghép không tách khi xuống dòng ("thẩm / mỹ", "bác / sĩ").
const KEEP = /(?<![\p{L}])(bác sĩ|thẩm mỹ|phẫu thuật|tiểu phẫu|đại phẫu|tạo hình|khuôn mặt|cơ thể|phòng khám|tư vấn|tái khám|đặt lịch|liên hệ|xác nhận|dịch vụ|hồ sơ|bệnh án|kế hoạch|địa điểm|tai biến|biến chứng|chuyên khoa|chuyên môn|chuyên ngành|đại học|ngoại khoa|đa khoa|nhân viên|thu ngân|khách hàng|quyết định|làm đẹp|an toàn|sức khoẻ|điện thoại|thông tin|đánh giá|tiêu chí|theo dõi|thanh toán|đề nghị|cấp cứu|y tế|chăm sóc|kiểm tra|phản hồi|nhắn tin|hướng dẫn|tiền cọc|giải phẫu|tổn thương|quảng cáo|chức năng|kinh nghiệm|thăm khám|phê duyệt|tự tin|chứng từ|trực tiếp|gần nhất|riêng tư)(?![\p{L}])/giu;
export function keepWords(root: Element) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const v = n.nodeValue ?? ''; if (v.includes(' ')) { const t = v.replace(KEEP, (m) => m.replace(/ /g, '\u00A0')); if (t !== v) n.nodeValue = t; } }
}

/** Hiện dần từng phần khi cuộn tới. Không có script, hoặc người dùng giảm chuyển động: nội dung hiện sẵn. */
export function Reveal() {
  const path = usePathname();
  useEffect(() => {
    document.querySelectorAll('.s main, .s footer').forEach(keepWords);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = [...document.querySelectorAll<HTMLElement>('[data-rv]')];
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { const el = e.target as HTMLElement; el.classList.add('rv-in'); io.unobserve(el); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach((el) => { el.classList.add('rv'); el.style.transitionDelay = `${Number(el.dataset.rv || 0) * 80}ms`; io.observe(el); });
    return () => io.disconnect();
  }, [path]);
  return null;
}
