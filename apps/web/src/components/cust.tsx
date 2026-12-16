import Link from 'next/link';
import { CircleUser } from 'lucide-react';
export function CustTop({ active, base, name, tabs }: { active: string; base?: string; name?: string; tabs?: string[][] }) {
  const items = tabs ?? [['book', 'Đặt tư vấn'], ['lich', 'Lịch của tôi'], ['cham-soc', 'Chăm sóc'], ['thanh-toan', 'Thanh toán'], ['tai-khoan', 'Tài khoản']];
  return <header className="cust-top">
    <Link href="/" className="brand"><img src="/brand/mark.png" alt="" width={32} height={30} /><span><b>DR. DUY THANH</b><small>Nâng tầm nhan sắc</small></span></Link>
    <nav className="cust-nav" aria-label="Điều hướng khách hàng">{items.map(([k, l]) => { if (k === 'book') return <Link key={k} href="/dat-lich" className={active === k ? 'on' : ''}>{l}</Link>; return base ? <Link key={k} href={`${base}?tab=${k}`} className={active === k ? 'on' : ''}>{l}</Link> : null; })}</nav>
    {name && <span className="row small"><CircleUser size={18} /> {name}</span>}
  </header>;
}
export const CustFoot = () => <footer className="foot"><Link href="/rieng-tu">Thông báo riêng tư</Link></footer>;
