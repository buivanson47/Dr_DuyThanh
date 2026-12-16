'use client';
import { CalendarClock, CheckCircle2, Circle, MessagesSquare, Pencil, Phone, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { api, APPT_TYPE, fmtDay, fmtDt, fmtHm, fmtLong, fromLocalInput } from '@/lib/api';
import { Alert, Badge, Empty, KV, Sec, useUi } from '@/components/ui';

/** Lịch của khách, dùng chung cho liên kết bảo mật và tài khoản: path là /portal/<token> hoặc /customer. */
export function Lich({ d, path, reload }: any) {
  const { ask, run } = useUi(); const [picked, setPicked] = useState<string | null>(null);
  const now = Date.now();
  const upcoming = d.appointments.filter((a: any) => ['requested', 'confirmed', 'checked_in', 'in_progress'].includes(a.status) && new Date(a.endsAt).getTime() > now - 86400e3);
  const past = d.appointments.filter((a: any) => !upcoming.includes(a));
  const a = upcoming.find((x: any) => x.id === picked) ?? upcoming.find((x: any) => x.id === d.focusAppointmentId) ?? upcoming[0];
  const others = upcoming.filter((x: any) => x.id !== a?.id);
  const change = () => ask({ title: 'Xin đổi lịch', desc: 'Lịch hiện tại được giữ cho tới khi yêu cầu đổi được duyệt.', fields: [{ key: 'at', label: 'Thời gian mong muốn', type: 'datetime', required: true, full: true }, { key: 'note', label: 'Ghi chú', type: 'textarea' }], onSubmit: async (v) => { await api.post(`${path}/appointments/${a.id}/change`, { proposedStart: fromLocalInput(v.at), note: v.note || undefined }); reload(); }, success: 'Đã gửi yêu cầu đổi lịch' });
  const form = () => { const prev = a.submission?.answers ?? {}; ask({ title: 'Bổ sung thông tin', desc: 'Thông tin hành chính bạn tự khai; phòng khám đối chiếu trước buổi khám. Không nhập bệnh sử hay ảnh ở đây.', fields: d.form.fields.map((f: any) => ({ key: f.key, label: f.label, required: f.required, full: true, type: f.type === 'select' ? 'select' : 'text', options: f.options?.map((x: string) => ({ value: x, label: x })), initial: prev[f.key] ?? (f.key === 'fullName' ? d.contact.name : '') })), submit: 'Gửi thông tin', onSubmit: async (v) => { await api.post(`${path}/appointments/${a.id}/form`, { templateVersion: d.form.version, answers: v }); reload(); }, success: 'Đã gửi. Phòng khám sẽ đối chiếu.' }); };
  return <div className="grid">
    <div>{!a ? <div className="cust-card"><Empty>Bạn chưa có lịch sắp tới.</Empty><div style={{ textAlign: 'center' }}><Link className="btn primary" href="/dat-lich"><Plus size={16} /> Đặt tư vấn</Link></div></div> : <div className="cust-card">
      <div className="row between"><span className="muted small">{a.code} · {APPT_TYPE[a.type]}</span><Badge s={a.status} /></div>
      <div className="mt12 strong" style={{ textTransform: 'capitalize' }}>{fmtLong(a.startsAt)}</div>
      <div className="tnum" style={{ fontSize: 32, fontWeight: 500 }}>{fmtHm(a.startsAt)} – {fmtHm(a.endsAt)}</div>
      {a.doctor && <div className="row mt12"><img src="/site/bs-chan-dung-nho.webp" alt="" style={{ width: 44, height: 52, objectFit: 'cover', borderRadius: 4 }} /><div><b className="strong">{a.doctor}</b><div className="muted small">{a.service ?? 'Hẹn tư vấn trực tiếp'}</div></div></div>}
      <div className="sep" /><KV k="Địa điểm">{a.site ?? 'Thông báo khi xác nhận'}</KV>
      {a.status === 'requested' && <div className="mt8"><Alert>Yêu cầu đang chờ phòng khám xác nhận. Đây chưa phải lịch chắc chắn.</Alert></div>}
      {['requested', 'confirmed'].includes(a.status) && <div className="row wrap mt12">
        {a.status === 'confirmed' && !a.customerConfirmedAt && <button className="btn primary" onClick={() => run(() => api.post(`${path}/appointments/${a.id}/confirm`), 'Đã xác nhận tham dự').then(reload)}><CheckCircle2 size={16} /> Xác nhận tham dự</button>}
        {a.customerConfirmedAt && <Badge tone="ok">Bạn đã xác nhận tham dự</Badge>}
        {a.change?.status !== 'pending' && <button className="btn" onClick={change}><CalendarClock size={16} /> Xin đổi lịch</button>}
      </div>}
      {['requested', 'confirmed'].includes(a.status) && <p className="muted xs mt8">Muốn huỷ lịch, vui lòng gọi hoặc nhắn phòng khám qua Facebook, Zalo.</p>}
      {['requested', 'confirmed'].includes(a.status) && d.form && <>
        <h3 className="mt24" style={{ fontSize: 16, fontWeight: 600 }}>Chuẩn bị thông tin trước khám</h3>
        <div className="mt8">{a.checklist.length ? a.checklist.map((i: any) => <div className="check" key={i.key}>{i.status === 'verified' ? <CheckCircle2 size={18} color="var(--brand)" /> : <Circle size={18} color="var(--muted)" />}<div className="grow"><b className="strong">{i.label}</b><small>{i.status === 'verified' && i.actedAt ? `Đã đối chiếu · ${fmtDay(i.actedAt)}` : i.hint}</small></div><Badge tone={i.status === 'verified' ? 'ok' : 'warn'}>{i.status === 'verified' ? 'Đã rà' : 'Cần bổ sung'}</Badge></div>) : <p className="muted small">Danh mục chuẩn bị xuất hiện sau khi lịch được xác nhận.</p>}</div>
        {a.submission && <div className="mt8"><Badge tone="info">Đã gửi bản khai {a.submission.revision}</Badge></div>}
        <button className="btn mt12" onClick={form}><Pencil size={15} /> Bổ sung thông tin</button>
      </>}
    </div>}</div>
    <div>
      {others.length > 0 && <Sec title="Lịch sắp tới khác"><div className="list">{others.map((x: any) => <button className="notif" key={x.id} onClick={() => setPicked(x.id)}><b className="strong tnum">{fmtDt(x.startsAt)}</b> <Badge s={x.status} /><div className="muted small">{x.code} · {APPT_TYPE[x.type]}</div></button>)}</div></Sec>}
      {a?.change && <Sec title="Yêu cầu đổi lịch"><div className="card row between"><div className="small"><b className="strong">{a.change.code}</b><div className="muted">{a.change.proposedStart ? fmtDt(a.change.proposedStart) : 'Chưa có giờ'}</div></div><Badge s={a.change.status} /></div></Sec>}
      <Sec title="Lịch đã qua"><div className="list">{past.length === 0 ? <Empty>Chưa có.</Empty> : past.slice(0, 5).map((x: any) => <div key={x.id}><div className="grow"><b className="strong">{APPT_TYPE[x.type]}</b><small className="tnum">{fmtDay(x.startsAt)}</small></div><Badge s={x.status} /></div>)}</div></Sec>
      <Sec title="Kênh liên hệ"><div className="list">{d.hotline && <a href={`tel:${d.hotline}`}><Phone size={17} /><div className="grow"><b className="strong">Hotline</b><small>{d.hotline}</small></div></a>}<div><MessagesSquare size={17} /><div className="grow"><b className="strong">Facebook</b><small>Trao đổi tại tài khoản của bác sĩ</small></div></div></div></Sec>
    </div>
  </div>;
}
