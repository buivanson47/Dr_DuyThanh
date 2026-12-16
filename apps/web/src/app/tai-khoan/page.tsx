'use client';
import { Archive, LogOut, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { api, fmtDay, fmtDt, useFetch } from '@/lib/api';
import { Alert, Badge, Empty, Loader, Sec, UiProvider, useUi } from '@/components/ui';
import { CustFoot, CustTop } from '@/components/cust';
import { Lich } from '@/components/cust-lich';

const LINK_STATE: Record<string, [string, string]> = { verified: ['Đã liên kết hồ sơ', 'ok'], pending: ['Đang chờ phòng khám đối chiếu', 'warn'], unlinked: ['Chưa liên kết hồ sơ', 'warn'] };

function Notifications({ reload }: { reload: () => void }) {
  const q = useFetch('/customer/notifications'); const { run } = useUi();
  const open = async (n: any) => { if (n.status === 'unread') { await run(() => api.post(`/customer/notifications/${n.id}/read`)); q.reload(); reload(); } };
  const archive = async (n: any) => { await run(() => api.post(`/customer/notifications/${n.id}/archive`)); q.reload(); reload(); };
  return <div style={{ maxWidth: 720 }}><Loader q={q}>{(d) => d.length === 0 ? <div className="cust-card"><Empty>Chưa có thông báo. Khi lịch được xác nhận, đổi hoặc sắp đến giờ, thông báo sẽ hiện ở đây.</Empty></div> : <div className="cust-card">
    {d.map((n: any) => <div className="notif-row" key={n.id}>
      <button className={`notif ${n.status}`} onClick={() => open(n)}><b className="strong">{n.title}</b> {n.status === 'unread' && <Badge s="unread" />}<div className="small mt4 wrap-any">{n.body}</div><div className="muted xs mt4 tnum">{fmtDt(n.createdAt)}</div></button>
      <button className="icon-btn" aria-label="Lưu trữ" title="Lưu trữ" onClick={() => archive(n)}><Archive size={16} /></button>
    </div>)}
  </div>}</Loader>
  <div className="mt12"><Alert>Nếu bạn chưa đọc nhắc lịch trước giờ hẹn, phòng khám sẽ gọi điện để nhắc.</Alert></div></div>;
}

function Account({ d, reload, linkToken }: { d: any; reload: () => void; linkToken: string }) {
  const { ask, run, toast } = useUi(); const sessions = useFetch('/auth/sessions');
  const [token, setToken] = useState(linkToken); const [busy, setBusy] = useState(false);
  const state = LINK_STATE[d.linkState];
  // Chấp nhận dán cả đường dẫn /k/<mã>.
  const linkByToken = async () => { setBusy(true); try { const r = await api.post('/customer/link', { token: token.trim().split('/').pop()?.split('?')[0] }); toast(r.status === 'verified' ? 'Đã liên kết hồ sơ.' : 'Đã gửi. Phòng khám sẽ đối chiếu trước khi mở hồ sơ.'); setToken(''); reload(); } catch (x: any) { toast(x.message, true); } finally { setBusy(false); } };
  const askStaff = () => ask({ title: 'Nhờ phòng khám đối chiếu hồ sơ', desc: 'Nhân viên sẽ đối chiếu tại quầy hoặc qua điện thoại trước khi mở hồ sơ. Số điện thoại một mình chưa đủ để xác minh.', fields: [{ key: 'note', label: 'Ghi chú (không bắt buộc)', type: 'textarea' }], submit: 'Gửi yêu cầu', onSubmit: async (v) => { await api.post('/customer/link', { note: v.note || undefined }); reload(); }, success: 'Đã gửi yêu cầu đối chiếu' });
  const profile = () => ask({ title: 'Sửa họ tên', fields: [{ key: 'fullName', label: 'Họ và tên', required: true, full: true, initial: d.account.name }], onSubmit: async (v) => { await api.post('/customer/profile', v); reload(); }, success: 'Đã lưu' });
  const password = () => ask({ title: 'Đổi mật khẩu', fields: [{ key: 'current', label: 'Mật khẩu hiện tại', required: true, full: true }, { key: 'next', label: 'Mật khẩu mới (tối thiểu 10 ký tự)', required: true, full: true }], onSubmit: (v) => api.post('/auth/change-password', v), success: 'Đã đổi mật khẩu. Các phiên khác đã được đăng xuất.' });
  const logout = async () => { await run(() => api.post('/auth/logout')); location.href = '/'; };
  return <div className="grid even">
    <div>
      <Sec title="Thông tin tài khoản"><div className="cust-card">
        <b className="strong">{d.account.name}</b><div className="muted small tnum">{d.account.phone}</div>
        <div className="row wrap mt12"><button className="btn sm" onClick={profile}>Sửa họ tên</button><button className="btn sm" onClick={password}>Đổi mật khẩu</button></div>
        <p className="muted xs mt8">Muốn đổi số điện thoại, vui lòng gọi phòng khám để xác minh lại.</p>
      </div></Sec>
      <Sec title="Liên kết hồ sơ"><div className="cust-card stack">
        <div><Badge tone={state[1]}>{state[0]}</Badge></div>
        {d.links.filter((l: any) => l.status === 'verified').map((l: any) => <div key={l.code} className="small">Hồ sơ của <b className="strong">{l.contactName}</b></div>)}
        <p className="muted small" style={{ margin: 0 }}>Vì lý do bảo mật, trùng số điện thoại không tự mở hồ sơ có sẵn. Bạn có thể dùng liên kết phòng khám đã gửi, hoặc nhờ nhân viên đối chiếu.</p>
        <label className="field"><span>Liên kết bảo mật phòng khám đã gửi</span><input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Dán liên kết vào đây" /></label>
        <div className="row wrap"><button className="btn primary" disabled={busy || !token.trim()} onClick={linkByToken}>Liên kết</button><button className="btn" disabled={d.linkState === 'pending'} onClick={askStaff}>Nhờ phòng khám đối chiếu</button></div>
      </div></Sec>
    </div>
    <div>
      {d.linkState === 'verified' && <Sec title="Lựa chọn theo mục đích"><div className="cust-card">{d.consents.filter((k: any) => k.purpose !== 'data_processing').map((k: any) => { const dflt = k.purpose === 'transactional_notice' && k.status === 'pending'; const on = k.status === 'granted' || dflt; return <div className="check" key={k.purpose}><div className="grow"><b className="strong">{k.label}</b><small>{k.purpose === 'transactional_notice' ? 'Nhắc lịch; tắt thì phòng khám sẽ gọi điện thay' : k.purpose === 'media_use' ? 'Chỉ áp dụng khi bạn đồng ý theo phạm vi' : 'Tự nguyện, tắt được bất cứ lúc nào'}</small></div><label className="row small nowrap"><input type="checkbox" checked={on} onChange={(e) => run(() => api.post('/customer/consents', { purpose: k.purpose, granted: e.target.checked }), 'Đã lưu lựa chọn').then(reload)} style={{ width: 16, height: 16 }} /> {on ? 'Đang áp dụng' : 'Chưa đồng ý'}</label></div>; })}</div></Sec>}
      <Sec title="Thiết bị đang đăng nhập"><Loader q={sessions}>{(rows) => <div className="list">{rows.map((s: any) => <div key={s.id}><div className="grow"><b className="strong wrap-any small">{s.current ? 'Thiết bị này' : (s.userAgent || 'Thiết bị khác').slice(0, 70)}</b><small className="tnum">Từ {fmtDt(s.createdAt)}</small></div>{!s.current && <button className="btn sm" onClick={() => run(() => api.del(`/auth/sessions/${s.id}`), 'Đã đăng xuất thiết bị').then(sessions.reload)}>Đăng xuất</button>}</div>)}</div>}</Loader>
        <button className="btn mt12" onClick={logout}><LogOut size={15} /> Đăng xuất</button></Sec>
    </div>
  </div>;
}

function Inner() {
  const sp = useSearchParams(); const router = useRouter(); const tab = sp.get('tab') ?? 'lich'; const q = useFetch('/customer/overview'); const me = useFetch('/auth/me');
  useEffect(() => { if (me.data && (me.data as any).role !== 'CUSTOMER') router.replace('/dang-nhap'); }, [me.data, router]);
  if (q.error?.status === 401 || me.error?.status === 401) return <div className="loading">Đang chuyển tới trang đăng nhập…</div>;
  if (q.error) return <><CustTop active="" tabs={[['book', 'Đặt tư vấn']]} /><main className="cust-page"><Alert kind="bad">{q.error.status === 403 ? 'Trang này dành cho tài khoản khách hàng.' : q.error.message}</Alert></main><CustFoot /></>;
  if (!q.data) return <div className="loading">Đang tải…</div>;
  const d: any = q.data;
  const tabs = [['book', 'Đặt tư vấn'], ['lich', 'Lịch của tôi'], ['thong-bao', `Thông báo${d.unread ? ` (${d.unread})` : ''}`], ['tai-khoan', 'Tài khoản']];
  const titles: Record<string, string> = { lich: 'Lịch của tôi', 'thong-bao': 'Thông báo', 'tai-khoan': 'Tài khoản & quyền riêng tư' };
  return <><CustTop active={tab} base="/tai-khoan" name={d.account.name} tabs={tabs} />
    <main className="cust-page">
      <div className="row between wrap mb16"><h1 className="serif mt4" style={{ fontSize: 'clamp(24px,3.4vw,32px)' }}>{titles[tab] ?? titles.lich}</h1>{tab === 'lich' && <Link className="btn primary" href="/dat-lich"><Plus size={16} /> Đăng ký lịch</Link>}</div>
      {tab === 'lich' && d.linkState !== 'verified' && <div className="mb16"><Alert>Bạn đang thấy các yêu cầu do tài khoản này tạo. <Link href="/tai-khoan?tab=tai-khoan" style={{ textDecoration: 'underline' }}>Liên kết hồ sơ</Link> để xem lịch cũ và nhận nhắc lịch đầy đủ.</Alert></div>}
      {tab === 'lich' && <Lich d={{ ...d, contact: { name: d.account.name } }} path="/customer" reload={q.reload} />}
      {tab === 'thong-bao' && <Notifications reload={q.reload} />}
      {tab === 'tai-khoan' && <Account d={d} reload={q.reload} linkToken={sp.get('link') ?? ''} />}
    </main><CustFoot /></>;
}
export default function Page() { return <Suspense fallback={<div className="loading">Đang tải…</div>}><UiProvider><Inner /></UiProvider></Suspense>; }
