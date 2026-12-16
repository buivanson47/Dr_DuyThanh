'use client';
import { Banknote, Bot, Calendar, ChevronDown, ChevronRight, ClipboardList, HeartPulse, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Radio, ScrollText, Search, ShieldCheck, Sliders, Sparkles, Stethoscope, UserRound, Users, UserCog } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, PointerEvent as ReactPointerEvent, ReactNode, useContext, useEffect, useState } from 'react';
import { api, ROLE_LABEL, useFetch } from '@/lib/api';
import { Avatar, UiProvider, useUi } from './ui';

export type Me = { id: string; name: string; title?: string; username: string; role: string; isDoctor: boolean; perms: string[]; mustChangePw: boolean; reload?: () => void };
const MeCtx = createContext<Me>(null as any);
export const useMe = () => useContext(MeCtx);
export const canDo = (me: Me, p: string) => me.perms.includes(p);

type Item = { href: string; label: string; icon: any };
type Group = { title?: string; items: Item[] };
const WORK: Item[] = [
  { href: '/nhan-vien', label: 'Việc hôm nay', icon: LayoutDashboard },
  { href: '/nhan-vien/khach-hang', label: 'Khách hàng', icon: Users },
  { href: '/nhan-vien/lich', label: 'Lịch & tiếp nhận', icon: Calendar },
  { href: '/hoi-dap', label: 'Hỏi đáp & tư vấn', icon: Bot },
  { href: '/nhan-vien/thu-ngan', label: 'Thu ngân', icon: Banknote },
  { href: '/nhan-vien/noi-dung', label: 'Kịch bản truyền thông', icon: Sparkles },
];
const DOCTOR: Item[] = [
  { href: '/bac-si', label: 'Hôm nay', icon: Stethoscope },
  { href: '/bac-si/ke-hoach', label: 'Kế hoạch dịch vụ', icon: ClipboardList },
  { href: '/bac-si/case', label: 'Case & tái khám', icon: HeartPulse },
];
/** Mục riêng ở đáy sidebar, tách khỏi menu nghiệp vụ. */
const PROFILE: Item = { href: '/ca-nhan', label: 'Tài khoản và mật khẩu', icon: UserRound };
const ADMIN: Item[] = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/admin/nhan-su', label: 'Nhân sự', icon: UserCog },
  { href: '/admin/dich-vu', label: 'Dịch vụ', icon: Sliders },
  { href: '/admin/kenh', label: 'Kênh mạng xã hội', icon: Radio },
  { href: '/admin/nhat-ky', label: 'Nhật ký hệ thống', icon: ScrollText },
];
/** Nhân viên một menu chung. Hai Admin cùng quyền; chỉ khác thứ tự: bác sĩ mở khu chuyên môn trước (mục 6.1). */
const navOf = (me: Me): Group[] => {
  if (me.role !== 'ADMIN') return [{ items: WORK }];
  const doctor = { title: 'Khu vực bác sĩ', items: DOCTOR }; const admin = { title: 'Quản trị', items: ADMIN }; const work = { title: 'Vận hành', items: WORK };
  return me.isDoctor ? [doctor, admin, work] : [admin, doctor, work];
};
export const homeOf = (role: string, isDoctor = false) => (role === 'CUSTOMER' ? '/tai-khoan' : role !== 'ADMIN' ? '/nhan-vien' : isDoctor ? '/bac-si' : '/admin');
// Độ rộng sidebar: kéo trong khoảng này; kéo hẹp hơn SNAP thì thu về dạng chỉ có icon.
const SIDE = { min: 200, max: 380, base: 256, rail: 64, snap: 140 };
const clampW = (w: number) => Math.min(SIDE.max, Math.max(SIDE.min, w));
const stored = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* chế độ riêng tư: chỉ không nhớ */ } };

/** Inner chỉ render sau khi có phiên, tức đã ở trình duyệt, nên đọc localStorage ngay lúc khởi tạo không gây lệch hydrate. */
function useSidebar() {
  const [width, setWidth] = useState(() => { const v = Number(stored('dt.side.width')); return v ? clampW(v) : SIDE.base; });
  const [collapsed, setCollapsed] = useState(() => stored('dt.side.collapsed') === '1');
  const [dragging, setDragging] = useState(false);
  useEffect(() => { store('dt.side.width', String(width)); }, [width]);
  useEffect(() => { store('dt.side.collapsed', collapsed ? '1' : '0'); }, [collapsed]);
  const startDrag = (e: ReactPointerEvent) => {
    e.preventDefault();
    const x0 = e.clientX; const w0 = collapsed ? SIDE.rail : width; let moved = false;
    const move = (ev: PointerEvent) => {
      const next = w0 + ev.clientX - x0;
      if (Math.abs(ev.clientX - x0) > 2) { moved = true; setDragging(true); }
      if (!moved) return;
      if (next < SIDE.snap) setCollapsed(true); else { setCollapsed(false); setWidth(clampW(next)); }
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); setDragging(false); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const d = e.key === 'ArrowRight' ? 16 : -16; if (collapsed) { if (d > 0) setCollapsed(false); return; } if (width + d < SIDE.min) setCollapsed(true); else setWidth(clampW(width + d)); }
    if (e.key === 'Enter') { e.preventDefault(); setCollapsed(!collapsed); }
  };
  return { width, collapsed, setCollapsed, dragging, startDrag, onKey, reset: () => { setWidth(SIDE.base); setCollapsed(false); } };
}

export const initials = (n: string) => { const p = n.trim().split(/\s+/); return (p.length > 1 ? p[p.length - 2][0] + p[p.length - 1][0] : n.slice(0, 2)).toUpperCase(); };

function SearchBox() {
  const [q, setQ] = useState(''); const [r, setR] = useState<any>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setR(null); return; }
    const h = setTimeout(() => api.get(`/me/search?q=${encodeURIComponent(q)}`).then(setR).catch(() => setR(null)), 220);
    return () => clearTimeout(h);
  }, [q]);
  return <div className="search"><Search size={16} /><input aria-label="Tìm khách" placeholder="Tìm khách hàng, mã, SĐT" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setTimeout(() => setR(null), 180)} />
    {r && <div className="search-pop">{r.contacts.length === 0 ? <div className="empty" style={{ padding: 10 }}>Không có kết quả</div> : r.contacts.map((c: any) => <Link key={c.id} href={`/khach/${c.id}`}><b className="strong">{c.name}</b> <span className="muted small">{c.code}</span></Link>)}</div>}
  </div>;
}

function Inner({ children }: { children: ReactNode }) {
  const me = useMe(); const path = usePathname(); const { run } = useUi(); const side = useSidebar();
  const [open, setOpen] = useState(false);
  const groups = navOf(me); const items = groups.flatMap((g) => g.items);
  // Hồ sơ khách là trang con của Khách hàng dù đường dẫn nằm ngoài /nhan-vien.
  const navPath = path.startsWith('/khach/') ? '/nhan-vien/khach-hang' : path;
  const active = [...items].sort((a, b) => b.href.length - a.href.length).find((i) => navPath === i.href || navPath.startsWith(i.href + '/'));
  const activeGroup = groups.find((g) => active && g.items.includes(active));
  // Nhóm cuối của Admin (Vận hành) gấp sẵn để menu gọn; nhóm đang mở trang luôn hiện.
  const [folded, setFolded] = useState<Record<string, boolean>>(() => { try { const v = stored('dt.side.folded'); if (v) return JSON.parse(v); } catch { /* bỏ qua giá trị hỏng */ } return { 'Vận hành': true }; });
  const toggleGroup = (t: string) => { const n = { ...folded, [t]: !folded[t] }; setFolded(n); store('dt.side.folded', JSON.stringify(n)); };
  useEffect(() => setOpen(false), [path]);
  const roleName = me.role === 'ADMIN' ? (me.isDoctor ? 'Admin bác sĩ' : 'Admin vận hành') : ROLE_LABEL[me.role];
  const logout = async () => { await run(() => api.post('/auth/logout')); location.href = '/dang-nhap?loai=noi-bo'; };
  const onProfile = path === PROFILE.href || path.startsWith(PROFILE.href + '/');
  // Mật khẩu tạm: đưa tới trang Tài khoản và mật khẩu để đổi (ô nhập ẩn ký tự, có nhập lại).
  const router = useRouter();
  useEffect(() => { if (me.mustChangePw && !onProfile) router.replace(PROFILE.href); /* eslint-disable-next-line */ }, []);
  // Trên điện thoại sidebar là ngăn kéo: nút này đóng ngăn kéo thay vì thu gọn.
  const toggleSide = () => { if (window.matchMedia('(max-width:900px)').matches) setOpen(false); else side.setCollapsed(!side.collapsed); };
  const cls = `shell ${side.collapsed ? 'rail' : ''} ${side.dragging ? 'dragging' : ''}`;
  return <div className={cls} style={{ '--side-w': `${side.collapsed ? SIDE.rail : side.width}px` } as React.CSSProperties}>
    {open && <div className="scrim" onClick={() => setOpen(false)} />}
    <aside className={`side ${open ? 'open' : ''}`} aria-label="Thanh điều hướng">
      <div className="side-head">
        <Link href={homeOf(me.role, me.isDoctor)} className="brand" title="DR. DUY THANH"><img src="/brand/mark.png" alt="" width={32} height={30} /><span className="lbl"><b>DR. DUY THANH</b><small>Hệ thống phòng khám</small></span></Link>
        <button className="icon-btn side-toggle" aria-label="Thu gọn thanh điều hướng" title="Thu gọn" onClick={toggleSide}><PanelLeftClose size={18} strokeWidth={1.6} /></button>
      </div>
      <nav className="nav" aria-label="Điều hướng chính">{groups.map((g) => {
        // Dạng chỉ icon không có nút mở nhóm nên luôn hiện đủ mục.
        const hidden = !side.collapsed && !!g.title && !!folded[g.title] && activeGroup !== g;
        return <div className="nav-group" key={g.title ?? 'all'}>
          {g.title && <h2><button tabIndex={side.collapsed ? -1 : undefined} aria-expanded={!hidden} onClick={() => toggleGroup(g.title!)}><span className="lbl">{g.title}</span><ChevronDown size={14} className={hidden ? 'shut' : ''} /></button></h2>}
          {!hidden && g.items.map((i) => <Link key={i.href} href={i.href} title={side.collapsed ? i.label : undefined} aria-label={side.collapsed ? i.label : undefined} className={active?.href === i.href ? 'on' : ''} aria-current={active?.href === i.href ? 'page' : undefined}><i.icon size={17} strokeWidth={1.6} /><span className="lbl">{i.label}</span></Link>)}
        </div>;
      })}</nav>
      <nav className="side-foot" aria-label="Tài khoản"><Link href={PROFILE.href} title={side.collapsed ? PROFILE.label : undefined} aria-label={side.collapsed ? PROFILE.label : undefined} className={onProfile ? 'on' : ''} aria-current={onProfile ? 'page' : undefined}><PROFILE.icon size={17} strokeWidth={1.6} /><span className="lbl">{PROFILE.label}</span></Link></nav>
      <div className="side-resize" role="separator" tabIndex={0} aria-orientation="vertical" aria-label="Kéo để đổi độ rộng thanh điều hướng" aria-valuemin={SIDE.rail} aria-valuemax={SIDE.max} aria-valuenow={side.collapsed ? SIDE.rail : side.width} title="Kéo để đổi độ rộng. Nhấp đúp để về mặc định." onPointerDown={side.startDrag} onDoubleClick={side.reset} onKeyDown={side.onKey} />
    </aside>
    <div className="main">
      <header className="top">
        <button className="menu-btn" aria-label="Mở menu" onClick={() => setOpen(true)}><Menu size={18} /></button>
        {side.collapsed && <button className="icon-btn side-open" aria-label="Mở rộng thanh điều hướng" title="Mở rộng" onClick={() => side.setCollapsed(false)}><PanelLeftOpen size={18} strokeWidth={1.6} /></button>}
        <div className="crumb">{onProfile ? <b>{PROFILE.label}</b> : <>{activeGroup?.title ?? ROLE_LABEL[me.role]}{active && <> <ChevronRight size={14} /> <b>{active.label}</b></>}</>}</div>
        <SearchBox />
        <div className="top-me">
          <Link href={PROFILE.href} className={`me ${onProfile ? 'on' : ''}`} title="Tài khoản và mật khẩu" aria-label={`Tài khoản và mật khẩu của ${me.name}`}><Avatar text={initials(me.name)} /><span className="me-name"><b className="strong small">{me.isDoctor ? 'BS. ' : ''}{me.name}</b><small className="xs muted">{roleName}</small></span></Link>
          <button className="icon-btn top-logout" aria-label="Đăng xuất" title="Đăng xuất" onClick={logout}><LogOut size={17} strokeWidth={1.6} /></button>
        </div>
      </header>
      <main className="page">{children}</main>
    </div>
  </div>;
}

/** Bọc khu vực nội bộ: phải có session; sai khu vực được đưa về trang của mình. Quyền thật kiểm tra ở backend. */
export function StaffShell({ children, roles = ['STAFF', 'ADMIN'] }: { children: ReactNode; roles?: string[] }) {
  const q = useFetch<Me>('/auth/me'); const router = useRouter();
  const allowed = !!q.data && roles.includes(q.data.role);
  useEffect(() => { if (q.data && !allowed) router.replace(homeOf(q.data.role, q.data.isDoctor)); }, [q.data, allowed, router]);
  if (q.error) { return <div className="loading">{q.error.status === 401 ? 'Đang chuyển tới trang đăng nhập…' : q.error.message}</div>; }
  if (!q.data || !allowed) return <div className="loading">Đang tải…</div>;
  return <MeCtx.Provider value={{ ...q.data, reload: q.reload }}><UiProvider><Inner>{children}</Inner></UiProvider></MeCtx.Provider>;
}
