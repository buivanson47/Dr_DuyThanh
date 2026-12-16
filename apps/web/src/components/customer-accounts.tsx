'use client';
import { KeyRound, Link2, Search } from 'lucide-react';
import { useState } from 'react';
import { api, fmtDt, useFetch } from '@/lib/api';
import { Badge, Empty, Loader, useUi } from './ui';
import { canDo, useMe } from './shell';

const METHOD: Record<string, string> = { secure_link: 'Liên kết bảo mật', staff_check: 'Đối chiếu tại quầy/điện thoại' };

/** Thẻ "Tài khoản khách" trong trang Khách hàng: đối chiếu liên kết hồ sơ, đặt lại mật khẩu, khóa tài khoản. */
export function CustomerAccounts() {
  const { ask } = useUi(); const me = useMe(); const [state, setState] = useState('pending'); const [s, setS] = useState('');
  const q = useFetch(`/customer-accounts?state=${state}&q=${encodeURIComponent(s)}`);
  const verify = (acc: any, link?: any) => ask({ title: `Liên kết hồ sơ cho ${acc.name}`, desc: 'Chỉ xác nhận sau khi đã đối chiếu đúng người. Số điện thoại một mình chưa đủ; số dùng chung hoặc người đại diện cần kiểm tra thêm.', fields: [
    { key: 'contactId', label: 'Hồ sơ khách', type: 'contact', required: true }, { key: 'evidence', label: 'Bằng chứng đối chiếu', type: 'textarea', required: true, hint: 'Ví dụ: đối chiếu giấy tờ tại quầy' },
  ], submit: 'Xác nhận liên kết', onSubmit: async (v) => { await api.post(`/customer-accounts/${acc.id}/link`, { contactId: v.contactId, evidence: v.evidence, linkId: link?.id }); q.reload(); }, success: 'Đã liên kết hồ sơ' });
  const decide = (l: any, action: 'reject' | 'revoke') => ask({ title: action === 'reject' ? `Từ chối ${l.code}` : `Thu hồi ${l.code}`, danger: true, fields: [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }], submit: action === 'reject' ? 'Từ chối' : 'Thu hồi', onSubmit: async (v) => { await api.post(`/customer-accounts/links/${l.id}/decide`, { action, reason: v.reason }); q.reload(); }, success: 'Đã ghi nhận' });
  const reset = (acc: any) => ask({ title: `Đặt lại mật khẩu cho ${acc.name}`, desc: 'Xác minh đúng người trước khi cấp. Liên kết có hạn 24 giờ, dùng một lần.', fields: [{ key: 'evidence', label: 'Cách đã xác minh', type: 'textarea', required: true }], submit: 'Cấp liên kết', onSubmit: async (v) => { const r = await api.post(`/customer-accounts/${acc.id}/reset-link`, v); setTimeout(() => ask({ title: 'Liên kết đặt lại mật khẩu', desc: <>Gửi trực tiếp cho khách. Không hiện lại sau khi đóng.<div className="mt8 strong wrap-any" style={{ color: 'var(--text)' }}>{location.origin}{r.path}</div></>, fields: [], submit: 'Đã gửi', onSubmit: async () => {} }), 0); } });
  const lock = (acc: any) => ask({ title: `${acc.active ? 'Khóa' : 'Mở khóa'} tài khoản ${acc.name}`, danger: acc.active, fields: acc.active ? [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }] : [], submit: acc.active ? 'Khóa' : 'Mở khóa', onSubmit: async (v) => { await api.post(`/admin/staff/${acc.userId}/${acc.active ? 'lock' : 'unlock'}`, acc.active ? { reason: v.reason } : {}); q.reload(); }, success: 'Đã cập nhật' });
  return <>
    <div className="toolbar">
      <div className="grow"><Search size={16} /><input className="input" placeholder="Tìm theo số điện thoại" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm tài khoản theo số điện thoại" /></div>
      <select className="input" value={state} onChange={(e) => setState(e.target.value)} aria-label="Trạng thái tài khoản"><option value="pending">Chờ đối chiếu</option><option value="all">Tất cả tài khoản</option></select>
    </div>
    <Loader q={q}>{(rows) => rows.length === 0 ? <Empty>{state === 'pending' ? 'Không có yêu cầu chờ đối chiếu.' : 'Không có tài khoản phù hợp.'}</Empty> : <div className="stack">{rows.map((a: any) => <div className="card" key={a.id}>
      <div className="row between wrap"><div><b className="strong">{a.name}</b><div className="muted small tnum">{a.phone} · Đăng ký {fmtDt(a.createdAt)}</div></div>
        <div className="row wrap">{!a.active && <Badge tone="bad">Đã khóa</Badge>}<button className="btn sm primary" onClick={() => verify(a)}><Link2 size={14} /> Liên kết hồ sơ</button><button className="btn sm" onClick={() => reset(a)}><KeyRound size={14} /> Đặt lại mật khẩu</button>{canDo(me, 'admin.staff') && <button className="btn sm" onClick={() => lock(a)}>{a.active ? 'Khóa' : 'Mở khóa'}</button>}</div></div>
      {a.links.length === 0 ? <p className="muted small mt8">Chưa liên kết hồ sơ.</p> : <div className="list mt8">{a.links.map((l: any) => <div key={l.id}><div className="grow"><b className="strong">{l.code}</b><small>{METHOD[l.method] ?? l.method}{l.contact ? ` · ${l.contact.name} (${l.contact.code}${l.contact.phone ? `, ${l.contact.phone}` : ''})` : ''}{l.note ? ` · ${l.note}` : ''}</small></div><Badge s={l.status}>{l.status === 'verified' ? 'Đã xác minh' : undefined}</Badge>
        {l.status === 'pending' && <><button className="btn sm primary" onClick={() => verify(a, l)}>Xác nhận</button><button className="btn sm" onClick={() => decide(l, 'reject')}>Từ chối</button></>}
        {l.status === 'verified' && <button className="btn sm" onClick={() => decide(l, 'revoke')}>Thu hồi</button>}</div>)}</div>}
    </div>)}</div>}</Loader>
  </>;
}
