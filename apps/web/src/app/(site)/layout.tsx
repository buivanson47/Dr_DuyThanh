import type { Metadata } from 'next';
import Link from 'next/link';
import { ChannelButtons, FloatContact, Hotline, Reveal, SiteNav, Wordmark } from '@/components/site';
import { DOCTOR, NAV } from '@/lib/site-content';

export const metadata: Metadata = { title: { default: 'Dr. Duy Thanh · Tư vấn thẩm mỹ với bác sĩ', template: '%s · Dr. Duy Thanh' }, description: 'Đặt lịch tư vấn trực tiếp với BS.CKI Hoàng Duy Thanh về thẩm mỹ khuôn mặt và tạo hình cơ thể.' };

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <div className="s">
    <SiteNav />
    {children}
    <footer className="s-foot">
      <div className="s-foot-top">
        <div className="s-foot-brand"><Wordmark light /><p>{DOCTOR.name}</p><p>Nâng tầm nhan sắc, khẳng định bản thân</p></div>
        <nav aria-label="Liên kết cuối trang" className="s-foot-links"><h2>Phòng khám</h2>{NAV.map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}<Link href="/rieng-tu">Thông báo riêng tư</Link><Link href="/dang-nhap">Đăng nhập</Link></nav>
        <div className="s-foot-contact"><h2>Liên hệ</h2><div className="s-foot-btns"><ChannelButtons /></div><p>Điện thoại: <Hotline /></p><p>Địa điểm được thông báo khi xác nhận lịch.</p></div>
      </div>
    </footer>
    <FloatContact />
    <Reveal />
  </div>;
}
