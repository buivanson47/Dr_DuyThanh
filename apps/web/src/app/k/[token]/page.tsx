'use client';
import { AlertTriangle, FileText, Link2, Plus, Send } from 'lucide-react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { api, fmtDay, fmtMoney, useFetch } from '@/lib/api';
import { Alert, Badge, Empty, KV, Sec, Stats, UiProvider, useUi } from '@/components/ui';
import { CustFoot, CustTop } from '@/components/cust';
import { Lich } from '@/components/cust-lich';


function Care({ d, path, reload }: any) {
  const { toast } = useUi(); const [topic, setTopic] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { const r = await api.post(`${path}/feedback`, { topic: topic || 'Trao đổi', message: msg }); toast(`Đã gửi (${r.code}). Chờ bác sĩ xác nhận tiếp nhận.`); setMsg(''); reload(); } catch (x: any) { toast(x.message, true); } finally { setBusy(false); } };
  return <div className="grid">
    <div className="stack">
      <Sec title="Tài liệu đã được công bố">{d.carePlans.length === 0 ? <div className="card"><Empty>Chưa có hướng dẫn được bác sĩ công bố cho bạn.</Empty></div> : d.carePlans.map((p: any) => <div className="card" key={p.episodeCode + p.version}><div className="row between"><span className="row small"><FileText size={15} /> Hướng dẫn {p.episodeCode}</span><Badge tone="ok">Bản đã duyệt</Badge></div><p className="mt12 wrap-any" style={{ whiteSpace: 'pre-wrap' }}>{p.instruction ?? 'Phòng khám sẽ liên hệ theo kế hoạch của bác sĩ.'}</p><div className="muted xs mt8">Phiên bản {p.version} · {fmtDay(p.approvedAt)}</div></div>)}</Sec>
      <Sec title="Phản hồi của bạn"><form className="card stack" onSubmit={send}>
        <label className="field"><span>Nội dung muốn trao đổi</span><select value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">Chọn vấn đề cần phòng khám hỗ trợ</option>{['Câu hỏi sau dịch vụ', 'Đề nghị tái khám', 'Khác'].map((x) => <option key={x}>{x}</option>)}</select></label>
        <textarea className="input" required minLength={5} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Nhập phản hồi để gửi tới người phụ trách…" aria-label="Phản hồi" />
        <div><button className="btn primary" disabled={busy}><Send size={15} /> Gửi phản hồi</button></div>
      </form></Sec>
    </div>
    <div>
      <Sec title="Buổi tái khám tiếp theo">{d.recalls.length === 0 ? <div className="card"><Empty>Chưa có kế hoạch tái khám.</Empty></div> : d.recalls.map((r: any) => <div className="card" key={r.code}><div className="eyebrow">Theo kế hoạch bác sĩ</div><div className="mt8 strong" style={{ fontSize: 18 }}>{fmtDay(r.dueAt)}</div><p className="muted small mt4">Thời gian sẽ được xác nhận với bạn.</p><Badge tone="warn">Chờ xác nhận</Badge></div>)}</Sec>
      <Alert kind="warn">Kênh nhắn tin không thay thế hỗ trợ cấp cứu. Khi cần khẩn cấp, hãy liên hệ cơ sở y tế gần nhất{d.hotline ? ` hoặc gọi ${d.hotline}` : ''}.</Alert>
    </div>
  </div>;
}

function Pay({ d }: any) {
  const q = d.quotes[0]; const paid = d.payments.filter((p: any) => p.status === 'received').reduce((s: number, p: any) => s + Number(p.amount), 0);
  return <>
    <Stats items={[{ label: 'Báo giá được gửi', value: q ? fmtMoney(q.total) : '—', note: q ? `${q.code} · Phiên bản ${q.version}` : 'Chưa có' }, { label: 'Đã thực nhận', value: fmtMoney(paid), note: 'Có chứng từ đối chiếu' }, { label: 'Còn lại theo báo giá', value: q ? fmtMoney(Number(q.total) - Number(q.received)) : '—', note: 'Chưa ghi nhận thanh toán' }]} />
    <div>
      <Sec title="Báo giá của bạn">{q ? <div className="tablewrap"><table className="t"><thead><tr><th>Nội dung</th><th>Số lượng</th><th className="right">Số tiền</th></tr></thead><tbody>{q.items.map((i: any, n: number) => <tr key={n}><td>{i.description}<div className="muted xs">{q.code} · Hiệu lực đến {fmtDay(q.validUntil)}</div></td><td>{i.qty}</td><td className="right tnum">{fmtMoney(Number(i.unitAmount) * i.qty)}</td></tr>)}{Number(q.discount) > 0 && <tr><td colSpan={2}>Giảm giá đã duyệt</td><td className="right tnum">-{fmtMoney(q.discount)}</td></tr>}<tr><td colSpan={2}>Đã nhận cho báo giá này</td><td className="right tnum">{fmtMoney(q.received)}</td></tr></tbody></table></div> : <Empty>Chưa có báo giá.</Empty>}</Sec>
      <Sec title="Lịch sử giao dịch"><div className="tablewrap"><table className="t"><thead><tr><th>Ngày</th><th>Mã</th><th>Loại</th><th>Phương thức</th><th className="right">Số tiền</th><th>Trạng thái</th></tr></thead><tbody>{d.payments.length === 0 && <tr><td colSpan={6}><Empty>Chưa có giao dịch.</Empty></td></tr>}{d.payments.map((p: any) => <tr key={p.code}><td className="tnum">{fmtDay(p.receivedAt)}</td><td>{p.code}</td><td>{p.kind === 'deposit' ? 'Cọc' : 'Thanh toán'}</td><td>{p.method}</td><td className="right tnum">{fmtMoney(p.amount)}</td><td><Badge s={p.status} /></td></tr>)}</tbody></table></div></Sec>
      <Alert>Giao dịch chỉ được ghi nhận sau khi đối chiếu, không dựa vào ảnh chuyển tiền hoặc trạng thái chuyển hướng.</Alert>
    </div>
  </>;
}

function Account({ d, path, reload }: any) {
  const { run } = useUi();
  return <div className="grid even">
    <Sec title="Thông tin đã xác minh"><div className="card">
      <b className="strong">{d.contact.name}</b><div className="muted small">{d.contact.code}</div><div className="mt12"><KV k="Liên hệ">{d.contact.phone ?? 'Chưa có'}</KV><KV k="Trạng thái">{d.contact.verification === 'verified' ? 'Đã đối chiếu hồ sơ' : 'Chưa xác minh'}</KV><KV k="Liên kết này hết hạn">{fmtDay(d.expiresAt)}</KV></div>
      <div className="mt12"><Alert>Số điện thoại xác thực không tự mở mọi hồ sơ sử dụng chung số. Cần đổi thông tin hãy liên hệ phòng khám.</Alert></div>
    </div></Sec>
    <div>
      <Sec title="Lựa chọn theo mục đích"><div className="card">{d.consents.filter((k: any) => k.purpose !== 'data_processing').map((k: any) => { const on = k.status === 'granted'; const dflt = k.purpose === 'transactional_notice' && k.status === 'pending'; return <div className="check" key={k.purpose}><div className="grow"><b className="strong">{k.label}</b><small>{k.purpose === 'transactional_notice' ? 'Nhắc lịch; tắt thì phòng khám sẽ gọi điện thay' : k.purpose === 'media_use' ? 'Chỉ áp dụng khi bạn đồng ý theo phạm vi' : 'Tự nguyện · Có thể rút lựa chọn'}</small></div><label className="row small nowrap"><input type="checkbox" checked={on || dflt} onChange={(e) => run(() => api.post(`${path}/consents`, { purpose: k.purpose, granted: e.target.checked }), 'Đã lưu lựa chọn').then(reload)} style={{ width: 16, height: 16 }} /> {on || dflt ? 'Đang áp dụng' : 'Chưa đồng ý'}</label></div>; })}</div></Sec>
    </div>
  </div>;
}

function Inner() {
  const { token } = useParams<{ token: string }>(); const sp = useSearchParams(); const tab = sp.get('tab') ?? 'lich';
  const path = `/portal/${token}`; const q = useFetch(path); const base = `/k/${token}`;
  const titles: any = { lich: 'Lịch của tôi', 'cham-soc': 'Chăm sóc & tái khám', 'thanh-toan': 'Thanh toán', 'tai-khoan': 'Tài khoản & quyền riêng tư' };
  if (q.error) return <><CustTop active="" /><main className="cust-page"><div className="cust-card" style={{ maxWidth: 560, margin: '30px auto' }}><AlertTriangle size={26} color="var(--warn)" /><h1 className="mt12" style={{ fontSize: 20, fontWeight: 600 }}>Không mở được liên kết</h1><p className="muted mt8">{q.error.message}</p><Link className="btn mt16" href="/dat-lich">Đặt yêu cầu tư vấn mới</Link></div></main></>;
  if (!q.data) return <div className="loading">Đang tải…</div>;
  const d: any = q.data; const props = { d, path, reload: q.reload };
  // Liên kết giới hạn chỉ mở đúng lịch vừa gửi, không có giao dịch hay chăm sóc của hồ sơ.
  const limitedTabs = [['book', 'Đặt tư vấn'], ['lich', 'Lịch của tôi']];
  return <><CustTop active={d.limited ? 'lich' : tab} base={base} name={d.contact.name} tabs={d.limited ? limitedTabs : undefined} />
    <main className="cust-page">
      <div className="row between wrap mb16"><div><h1 className="serif mt4" style={{ fontSize: 'clamp(24px,3.4vw,32px)' }}>{titles[tab]}</h1></div>{tab === 'lich' && <Link className="btn primary" href="/dat-lich"><Plus size={16} /> Đặt tư vấn</Link>}</div>
      {d.limited && <div className="mb16"><Alert>Liên kết này chỉ mở lịch bạn vừa gửi. Phòng khám sẽ đối chiếu trước khi mở các thông tin khác của hồ sơ.</Alert></div>}
      {(d.limited || tab === 'lich') && <Lich {...props} />}{!d.limited && tab === 'cham-soc' && <Care {...props} />}{!d.limited && tab === 'thanh-toan' && <Pay {...props} />}{!d.limited && tab === 'tai-khoan' && <Account {...props} />}
      {!d.limited && <div className="mt24"><Alert><Link2 size={15} style={{ verticalAlign: '-3px' }} /> Có tài khoản khách? <Link href={`/tai-khoan/dang-nhap?next=${encodeURIComponent(`/tai-khoan?tab=tai-khoan&link=${token}`)}`} style={{ textDecoration: 'underline' }}>Liên kết hồ sơ này với tài khoản</Link> để theo dõi lịch và nhận nhắc lịch trong web.</Alert></div>}
    </main><CustFoot /></>;
}
export default function Page() { return <Suspense fallback={<div className="loading">Đang tải…</div>}><UiProvider><Inner /></UiProvider></Suspense>; }
