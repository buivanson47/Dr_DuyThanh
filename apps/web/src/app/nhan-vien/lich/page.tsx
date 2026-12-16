'use client';
import { ArrowRight, CalendarPlus, Check, CheckCircle2, ChevronLeft, ChevronRight, Circle, Link2, Search, UserX, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { api, APPT_TYPE, copyText, fmtDay, fmtDt, fmtHm, fromLocalInput, statusLabel, todayVN, useFetch } from '@/lib/api';
import { Avatar, Badge, Empty, Head, Loader, Sec, useUi } from '@/components/ui';
import { canDo, useMe } from '@/components/shell';

const HOURS = [8, 9, 10, 11, 13, 14, 15, 16, 17];
const shift = (day: string, n: number) => new Date(new Date(`${day}T12:00:00+07:00`).getTime() + n * 86400e3 + 7 * 3600e3).toISOString().slice(0, 10);

function Panel({ id, reload, onClose }: { id: string; reload: () => void; onClose: () => void }) {
  const me = useMe(); const { ask, run, toast } = useUi();
  const q = useFetch(`/schedule/appointments/${id}`);
  const writable = canDo(me, 'schedule.write');
  const both = () => { q.reload(); reload(); };
  const act = (fn: () => Promise<any>, ok: string) => run(fn, ok).then(both);

  const confirm = async (a: any) => {
    const res = await api.get('/schedule/resources'); const doctors = res.filter((r: any) => r.kind === 'DOCTOR'); const rooms = res.filter((r: any) => r.kind === 'ROOM');
    ask({ title: `Xác nhận ${a.code}`, desc: `${a.contact.name} · ${fmtDt(a.startsAt)}. Hệ thống kiểm tra lại ca và chỗ trống khi lưu.`, fields: [
      { key: 'doctorId', label: 'Bác sĩ', type: 'select', required: true, initial: a.doctorId ?? doctors[0]?.id, options: doctors.map((d: any) => ({ value: d.id, label: d.name })) },
      { key: 'roomId', label: 'Phòng', type: 'select', options: rooms.map((d: any) => ({ value: d.id, label: d.name })) },
      { key: 'site', label: 'Địa điểm báo cho khách', full: true, initial: 'Cơ sở được phòng khám xác nhận' },
    ], submit: 'Xác nhận lịch', onSubmit: async (v) => { await api.post(`/schedule/appointments/${a.id}/confirm`, { version: a.version, doctorId: v.doctorId, roomId: v.roomId || null, site: v.site || null }); both(); }, success: 'Đã xác nhận lịch' });
  };
  const reason = (title: string, path: string, a: any, ok: string, danger = true) => ask({ title, fields: [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }], danger, submit: 'Xác nhận', onSubmit: async (v) => { await api.post(path, { version: a.version, reason: v.reason }); both(); }, success: ok });
  const review = (i: any, status: string) => {
    if (status === 'verified') return act(() => api.post(`/schedule/checklist/${i.id}`, { status }), 'Đã rà mục này');
    ask({ title: status === 'needs_information' ? 'Cần bổ sung' : 'Không áp dụng', fields: [{ key: 'evidence', label: status === 'needs_information' ? 'Phần còn thiếu' : 'Lý do', type: 'textarea', required: true }], onSubmit: async (v) => { await api.post(`/schedule/checklist/${i.id}`, { status, evidence: v.evidence }); both(); }, success: 'Đã ghi nhận' });
  };
  const link = async (a: any) => {
    const r = await run(() => api.post(`/schedule/appointments/${a.id}/link`));
    if (r) ask({ title: 'Liên kết bảo mật cho khách', desc: <>Gửi liên kết này cho đúng khách qua kênh đã xác minh. Liên kết cũ của lịch này đã bị thu hồi.<div className="mt8 wrap-any strong small">{location.origin}{r.path}</div></>, fields: [], submit: 'Sao chép', onSubmit: async () => { if (!(await copyText(location.origin + r.path))) throw new Error('Trình duyệt không cho sao chép. Hãy bôi đen liên kết rồi nhấn Ctrl+C.'); }, success: 'Đã sao chép' });
  };

  return <Loader q={q}>{(a) => {
    const stages = [['confirmed', 'Xác nhận'], ['checked_in', 'Đã đến'], ['in_progress', 'Bác sĩ nhận']] as const;
    const order = ['requested', 'confirmed', 'checked_in', 'in_progress', 'completed']; const cur = order.indexOf(a.status);
    return <div className="card">
      <div className="row between"><div className="row"><Avatar text={a.contact.initials} /><div><b className="strong"><a href={`/khach/${a.contact.id}`}>{a.contact.name}</a></b><div className="muted small tnum">{a.code} · {a.hm} · {fmtDay(a.startsAt)}</div></div></div><button className="icon-btn" aria-label="Đóng" onClick={onClose}><X size={16} /></button></div>
      <div className="steps mt12">{stages.map(([s, l]) => <span key={s} className={`step ${cur >= order.indexOf(s) ? 'done' : ''}`}>{cur >= order.indexOf(s) ? <CheckCircle2 size={13} /> : <Circle size={13} />}{l}</span>)}</div>
      {a.note && <div className="muted small mt8">{a.note}</div>}
      <div className="mt12">
        {a.checklist.length === 0 && <div className="muted small">Checklist tạo sau khi lịch được xác nhận.</div>}
        {a.checklist.map((i: any) => <div className="check" key={i.id}>
          {i.status === 'verified' ? <CheckCircle2 size={18} color="var(--brand)" /> : <Circle size={18} color="var(--muted)" />}
          <div className="grow"><b className="strong">{i.label}</b><small>{i.scope === 'CLINICAL' ? (i.status === 'verified' ? `Bác sĩ đã rà · ${i.actorName}` : 'Chờ bác sĩ rà · Nhân viên chỉ thấy trạng thái') : i.actorName ? `${i.actorName} · ${fmtDt(i.actedAt)}${i.evidence ? ` · ${i.evidence}` : ''}` : i.hint}</small>
            {i.scope === 'ADMINISTRATIVE' && canDo(me, 'prep.review') && i.status !== 'verified' && !['cancelled', 'completed'].includes(a.status) && <div className="row wrap mt4"><button className="btn sm" onClick={() => review(i, 'verified')}><Check size={13} /> Đã đối chiếu</button><button className="btn sm" onClick={() => review(i, 'needs_information')}>Cần bổ sung</button><button className="btn sm" onClick={() => review(i, 'not_applicable')}>Không áp dụng</button></div>}
          </div>
          {i.scope === 'CLINICAL' && i.status !== 'verified' ? <Badge tone="warn">Chờ bác sĩ</Badge> : <Badge s={i.status === 'pending' ? 'pending' : i.status} />}
        </div>)}
      </div>
      {a.submissions[0] && <div className="mt12 small"><b className="strong">Bản khách tự khai v{a.submissions[0].revision}</b> <Badge tone="warn">Chưa xác minh</Badge><div className="mt4">{Object.entries(a.submissions[0].answers).map(([k, v]) => <div key={k} className="muted wrap-any">{k}: {String(v)}</div>)}</div></div>}
      {writable && <div className="row wrap mt16">
        {a.status === 'requested' && <><button className="btn primary" onClick={() => confirm(a)}><Check size={16} /> Xác nhận</button><button className="btn" onClick={() => reason(`Từ chối ${a.code}`, `/schedule/appointments/${a.id}/decline`, a, 'Đã từ chối')}>Từ chối</button></>}
        {a.status === 'confirmed' && <><button className="btn primary" onClick={() => act(() => api.post(`/schedule/appointments/${a.id}/check-in`, { version: a.version }), 'Đã đưa vào hàng đợi bác sĩ')}><ArrowRight size={16} /> Chuyển hàng đợi</button>
          {!a.pendingChange && <button className="btn" onClick={() => ask({ title: 'Xin đổi lịch', desc: 'Lịch cũ giữ nguyên tới khi có quyết định.', fields: [{ key: 'at', label: 'Giờ mới', type: 'datetime', required: true, full: true }, { key: 'note', label: 'Ghi chú', type: 'textarea' }], onSubmit: async (v) => { await api.post(`/schedule/appointments/${a.id}/change-request`, { proposedStart: fromLocalInput(v.at), note: v.note || undefined }); both(); }, success: 'Đã tạo yêu cầu đổi' })}>Đổi lịch</button>}
          {new Date(a.startsAt) < new Date() && <button className="btn" onClick={() => reason('Ghi không đến', `/schedule/appointments/${a.id}/no-show`, a, 'Đã ghi không đến', false)}><UserX size={15} /> Không đến</button>}</>}
        {['requested', 'confirmed'].includes(a.status) && <button className="btn danger" onClick={() => reason(`Huỷ ${a.code}`, `/schedule/appointments/${a.id}/cancel`, a, 'Đã huỷ lịch')}>Huỷ</button>}
        <button className="btn" onClick={() => link(a)}><Link2 size={15} /> Link cho khách</button>
      </div>}
      {a.notifications.length > 0 && <div className="mt16"><div className="muted xs mb8">Thông báo đã gửi</div>{a.notifications.slice(-4).map((n: any) => <div key={n.id} className="row between small" style={{ padding: '3px 0' }}><span>{({ confirmation: 'Xác nhận', reminder_24h: 'Nhắc 24 giờ', reminder_2h: 'Nhắc 2 giờ' } as any)[n.kind] ?? n.kind} · v{n.apptVersion} · {fmtDt(n.scheduledFor)}</span><Badge s={n.status === 'scheduled' ? 'scheduled' : n.status} /></div>)}</div>}
    </div>;
  }}</Loader>;
}

function Inner() {
  const me = useMe(); const { ask, run } = useUi(); const sp = useSearchParams();
  const [day, setDay] = useState(todayVN()); const [sel, setSel] = useState<string | null>(sp.get('appt')); const [s, setS] = useState('');
  const q = useFetch(`/schedule/day?date=${day}`);
  const changes = useFetch('/schedule/changes');
  useEffect(() => { const id = setInterval(() => { q.reload(); changes.reload(); }, 60000); return () => clearInterval(id); /* eslint-disable-next-line */ }, [day]);
  return <>
    <Head title="Lịch & tiếp nhận">{canDo(me, 'schedule.write') && <button className="btn primary" onClick={async () => {
      const res = await api.get('/schedule/resources');
      ask({ title: 'Tạo lịch tư vấn / khách đến trực tiếp', desc: 'Khách mới hãy tiếp nhận ở mục Khách hàng trước.', fields: [
        { key: 'contactId', label: 'Khách', type: 'contact', required: true },
        { key: 'type', label: 'Loại', type: 'select', required: true, initial: 'CONSULT', options: [{ value: 'CONSULT', label: 'Tư vấn' }, { value: 'FOLLOWUP', label: 'Tái khám' }] },
        { key: 'startsAt', label: 'Thời gian', type: 'datetime', required: true },
        { key: 'doctorId', label: 'Bác sĩ', type: 'select', required: true, initial: res.find((r: any) => r.kind === 'DOCTOR')?.id, options: res.filter((r: any) => r.kind === 'DOCTOR').map((d: any) => ({ value: d.id, label: d.name })) },
        { key: 'roomId', label: 'Phòng', type: 'select', options: res.filter((r: any) => r.kind === 'ROOM').map((d: any) => ({ value: d.id, label: d.name })) },
        { key: 'walkIn', label: 'Khách đang có mặt (check-in luôn)', type: 'checkbox' },
      ], submit: 'Tạo lịch', onSubmit: async (v) => { const r = await api.post('/schedule/appointments', { contactId: v.contactId, type: v.type, startsAt: fromLocalInput(v.startsAt), doctorId: v.doctorId, roomId: v.roomId || null, walkIn: !!v.walkIn }); q.reload(); setSel(r.id); }, success: 'Đã tạo lịch' });
    }}><CalendarPlus size={16} /> Tạo lịch tư vấn</button>}</Head>
    <div className="toolbar">
      <div className="grow"><Search size={16} /><input className="input" placeholder="Tìm khách hoặc lịch hẹn trong ngày" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm trong ngày" /></div>
      <button className="btn" aria-label="Ngày trước" onClick={() => setDay(shift(day, -1))}><ChevronLeft size={15} /></button>
      <input className="input" type="date" style={{ width: 150 }} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Ngày" />
      <button className="btn" aria-label="Ngày sau" onClick={() => setDay(shift(day, 1))}><ChevronRight size={15} /></button>
      <button className="btn" onClick={() => setDay(todayVN())}>Hôm nay</button>
    </div>
    <Loader q={q}>{(d) => {
      const list = d.appointments.filter((a: any) => !s || a.contact.name.toLowerCase().includes(s.toLowerCase()) || a.code.toLowerCase().includes(s.toLowerCase()));
      const hourOf = (a: any) => Number(a.hm.slice(0, 2));
      const hours = [...new Set([...HOURS, ...list.map(hourOf)])].sort((x, y) => x - y);
      const cols = d.resources;
      const card = (a: any) => <button key={a.id + a.status} className={`ev ${a.status === 'requested' ? 'req' : a.type === 'FOLLOWUP' ? 'followup' : ''} ${sel === a.id ? 'sel' : ''} ${['completed', 'no_show'].includes(a.status) ? 'muted-ev' : ''}`} onClick={() => setSel(a.id)}>{a.hm}<b>{a.contact.name}</b><span>{APPT_TYPE[a.type]} · {statusLabel(a.status)}</span></button>;
      return <div className="grid cal-layout">
        <div>
          <Sec title="Lịch trong ngày" action={<div className="row wrap"><Badge tone="ok">Tư vấn</Badge><Badge tone="info">Tái khám</Badge><Badge tone="warn">Chờ xác nhận</Badge>{d.timeOff.length > 0 && <Badge tone="bad">Có nguồn lực nghỉ trong ngày</Badge>}</div>}>
          <div className="cal" style={{ gridTemplateColumns: `56px repeat(${cols.length + 1}, minmax(130px,1fr))` }}>
            <div className="cal-h" />{cols.map((c: any) => <div className="cal-h" key={c.id}>{c.name}</div>)}<div className="cal-h">Chờ xác nhận</div>
            {hours.map((h) => <div key={h} style={{ display: 'contents' }}>
              <div className="cal-t tnum">{h}:00</div>
              {cols.map((c: any) => <div className="cal-c" key={c.id}>{list.filter((a: any) => hourOf(a) === h && a.status !== 'requested' && (a.doctorId === c.id || a.roomId === c.id)).map(card)}</div>)}
              <div className="cal-c">{list.filter((a: any) => hourOf(a) === h && a.status === 'requested').map(card)}</div>
            </div>)}
          </div>
          </Sec>
          {d.pendingRequests.filter((a: any) => !d.appointments.some((x: any) => x.id === a.id)).length > 0 && <div><Sec title="Yêu cầu chờ xác nhận ở ngày khác"><div className="list">{d.pendingRequests.filter((a: any) => !d.appointments.some((x: any) => x.id === a.id)).map((a: any) => <button key={a.id} onClick={() => { setDay(new Date(new Date(a.startsAt).getTime() + 7 * 3600e3).toISOString().slice(0, 10)); setSel(a.id); }}><Avatar text={a.contact.initials} /><span className="grow"><b className="strong">{a.contact.name}</b><small style={{ display: 'block' }} className="muted tnum">{a.code} · {fmtDt(a.startsAt)} · {a.source}</small></span><Badge s="requested" /></button>)}</div></Sec></div>}
        </div>
        <div>
          <Sec title="Khách đang tiếp nhận">{sel ? <Panel key={sel} id={sel} reload={q.reload} onClose={() => setSel(null)} /> : <div className="card"><Empty>Chọn một lịch để xem chuẩn bị và thao tác.</Empty></div>}</Sec>
          <Sec title="Yêu cầu thay đổi"><Loader q={changes}>{(cs) => cs.length === 0 ? <Empty>Không có yêu cầu đổi lịch.</Empty> : <div className="list">{cs.map((c: any) => <div key={c.id}><CalendarPlus size={17} /><div className="grow"><b className="strong">{c.appointment.code} · {c.appointment.contactName}</b><small>Đề nghị {c.proposedStart ? fmtDt(c.proposedStart) : 'chưa có giờ'} · Lịch cũ {fmtDt(c.appointment.startsAt)} vẫn giữ{c.note ? ` · ${c.note}` : ''}</small>
            {canDo(me, 'schedule.write') && <div className="row mt4"><button className="btn sm" onClick={() => ask({ title: `Chấp nhận đổi ${c.code}`, desc: 'Hệ thống kiểm tra chỗ trống; nhắc cũ bị huỷ và tạo nhắc theo version mới.', fields: [{ key: 'at', label: 'Giờ mới', type: 'datetime', required: true, full: true, initial: c.proposedStart ? new Date(new Date(c.proposedStart).getTime() + 7 * 3600e3).toISOString().slice(0, 16) : '' }], onSubmit: async (v) => { await api.post(`/schedule/changes/${c.id}/decide`, { accept: true, startsAt: fromLocalInput(v.at) }); changes.reload(); q.reload(); }, success: 'Đã đổi lịch' })}>Chấp nhận</button><button className="btn sm" onClick={() => ask({ title: `Từ chối đổi ${c.code}`, fields: [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }], onSubmit: async (v) => { await api.post(`/schedule/changes/${c.id}/decide`, { accept: false, reason: v.reason }); changes.reload(); }, success: 'Đã từ chối, lịch cũ giữ nguyên' })}>Từ chối</button></div>}
          </div><Badge tone="warn">Chờ duyệt</Badge></div>)}</div>}</Loader></Sec>
        </div>
      </div>;
    }}</Loader>
  </>;
}
export default function Page() { return <Suspense fallback={<div className="loading">Đang tải…</div>}><Inner /></Suspense>; }
