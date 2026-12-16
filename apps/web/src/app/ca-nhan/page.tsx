'use client';
import { LogOut, Monitor, Pencil, Smartphone } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { api, fmtDay, fmtDt, ROLE_LABEL, useFetch } from '@/lib/api';
import { Alert, Badge, Head, KV, Loader, Sec, useUi } from '@/components/ui';
import { initials, useMe } from '@/components/shell';

const roleName = (p: any) => (p.role === 'ADMIN' ? (p.isDoctor ? 'Admin bác sĩ' : 'Admin vận hành') : ROLE_LABEL[p.role]);

/** Rút chuỗi User-Agent thành "Chrome trên Windows" để người dùng nhận ra thiết bị. */
function device(ua?: string) {
  if (!ua) return { name: 'Thiết bị không rõ', mobile: false };
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /CocCoc/.test(ua) ? 'Cốc Cốc' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Trình duyệt';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return { name: os ? `${browser} trên ${os}` : browser, mobile: /Mobi|Android|iPhone|iPad/.test(ua) };
}

function Password({ onDone }: { onDone: () => void }) {
  const { toast } = useUi(); const empty = { current: '', next: '', again: '' };
  const [v, setV] = useState(empty); const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => { setV({ ...v, [k]: e.target.value }); setErr(''); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (v.next.length < 10) return setErr('Mật khẩu mới cần tối thiểu 10 ký tự.');
    if (v.next !== v.again) return setErr('Hai lần nhập mật khẩu mới chưa khớp.');
    if (v.next === v.current) return setErr('Mật khẩu mới phải khác mật khẩu hiện tại.');
    setBusy(true);
    try { await api.post('/auth/change-password', { current: v.current, next: v.next }); setV(empty); setShow(false); toast('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.'); onDone(); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  const type = show ? 'text' : 'password';
  return <form className="card stack" onSubmit={submit} noValidate>
    <label className="field"><span>Mật khẩu hiện tại</span><input type={type} autoComplete="current-password" value={v.current} onChange={set('current')} /></label>
    <label className="field"><span>Mật khẩu mới</span><input type={type} autoComplete="new-password" value={v.next} onChange={set('next')} aria-describedby="pw-hint" /><small id="pw-hint" className="muted xs">Tối thiểu 10 ký tự, khác mật khẩu hiện tại.</small></label>
    <label className="field"><span>Nhập lại mật khẩu mới</span><input type={type} autoComplete="new-password" value={v.again} onChange={set('again')} /></label>
    <label className="row small" style={{ gap: 8, cursor: 'pointer', color: 'var(--muted)' }}><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} style={{ width: 16, height: 16 }} /> Hiện mật khẩu</label>
    {err && <Alert kind="bad">{err}</Alert>}
    <div className="row between wrap pw-foot">
      <span className="muted xs">Các thiết bị khác sẽ bị đăng xuất sau khi đổi.</span>
      <button className="btn primary" disabled={busy || !v.current || !v.next || !v.again}>{busy ? 'Đang lưu…' : 'Đổi mật khẩu'}</button>
    </div>
  </form>;
}

function Sessions() {
  const { ask, run } = useUi(); const q = useFetch('/auth/sessions');
  const logout = async () => { await run(() => api.post('/auth/logout')); location.href = '/dang-nhap?loai=noi-bo'; };
  const outOthers = (others: any[]) => ask({ title: 'Đăng xuất các thiết bị khác', desc: `${others.length} thiết bị khác sẽ phải đăng nhập lại. Thiết bị này vẫn giữ phiên.`, fields: [], submit: 'Đăng xuất', danger: true, onSubmit: async () => { for (const s of others) await api.del(`/auth/sessions/${s.id}`); q.reload(); }, success: 'Đã đăng xuất các thiết bị khác' });
  return <Loader q={q}>{(rows) => { const others = rows.filter((s: any) => !s.current); return <Sec title="Thiết bị đang đăng nhập" action={others.length > 0 && <button className="btn sm danger" onClick={() => outOthers(others)}>Đăng xuất thiết bị khác</button>}>
    <div className="list">{rows.map((s: any) => { const d = device(s.userAgent); const Icon = d.mobile ? Smartphone : Monitor; return <div key={s.id}>
      <Icon size={18} strokeWidth={1.6} />
      <div className="grow"><b className="strong small">{d.name}</b> {s.current && <Badge tone="ok">Thiết bị này</Badge>}<small className="tnum">Đăng nhập lúc {fmtDt(s.createdAt)}</small></div>
      {s.current ? <button className="btn sm" onClick={logout}><LogOut size={14} /> Đăng xuất</button> : <button className="btn sm" onClick={() => run(() => api.del(`/auth/sessions/${s.id}`), 'Đã đăng xuất thiết bị').then(q.reload)}>Đăng xuất</button>}
    </div>; })}</div>
  </Sec>; }}</Loader>;
}

export default function Account() {
  const me = useMe(); const { ask } = useUi(); const q = useFetch('/auth/profile');
  const [key, setKey] = useState(0); // Đổi mật khẩu làm các phiên khác hết hạn: tải lại danh sách thiết bị.
  const edit = (p: any) => ask({ title: 'Sửa họ tên', fields: [{ key: 'fullName', label: 'Họ và tên', required: true, full: true, initial: p.fullName }], onSubmit: async (v) => { await api.post('/auth/profile', v); q.reload(); me.reload?.(); }, success: 'Đã lưu họ tên' });
  return <>
    <Head title="Tài khoản và mật khẩu" sub="Thông tin đăng nhập, đổi mật khẩu và quản lý thiết bị" />
    {me.mustChangePw && <div className="mb16"><Alert kind="warn">Bạn đang dùng mật khẩu tạm. Vui lòng đổi mật khẩu mới trước khi làm việc.</Alert></div>}
    <Loader q={q}>{(p) => <div className="stack" style={{ gap: 0 }}>
      <div className="grid even">
        <Sec title="Thông tin tài khoản"><div className="card">
          <div className="acct-head">
            <span className="av lg" aria-hidden>{initials(p.fullName)}</span>
            <div className="grow"><b className="strong">{p.isDoctor ? 'BS. ' : ''}{p.fullName}</b><div className="muted small">{roleName(p)}</div></div>
            <button className="btn sm" onClick={() => edit(p)}><Pencil size={14} /> Sửa họ tên</button>
          </div>
          <KV k="Tên đăng nhập">{p.username}</KV>
          <KV k="Mã nhân sự">{p.code}</KV>
          <KV k="Vị trí công việc">{p.scopeNote || '—'}</KV>
          <KV k="Ngày tạo tài khoản">{fmtDay(p.createdAt)}</KV>
          <p className="muted xs mt8" style={{ marginBottom: 0 }}>Tên đăng nhập, quyền và vị trí công việc do Admin thay đổi ở trang Nhân sự.</p>
        </div></Sec>
        <Sec title="Đổi mật khẩu"><Password onDone={() => { setKey(key + 1); me.reload?.(); }} /></Sec>
      </div>
      <Sessions key={key} />
    </div>}</Loader>
  </>;
}
