'use client';
import { Activity, CalendarPlus, ExternalLink, FilePlus2, Merge, MessageSquarePlus, Pencil, Stethoscope, UserRoundCog } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { api, APPT_TYPE, fmtDt, fromLocalInput, OUTCOME_LABEL, statusLabel, useFetch } from '@/lib/api';
import { Alert, Avatar, Badge, Empty, Head, KV, Loader, Sec, Tabs, useUi } from '@/components/ui';
import { canDo, useMe } from '@/components/shell';

const NEXT: Record<string, string[]> = { new: ['consulting', 'lost'], consulting: ['won', 'lost'] };

export default function ContactPage() {
  const { id } = useParams<{ id: string }>(); const me = useMe(); const { ask, toast } = useUi();
  const q = useFetch(`/crm/contacts/${id}`); const [tab, setTab] = useState('overview');
  const write = canDo(me, 'crm.write');

  const addActivity = (c: any) => ask({ title: 'Ghi nhận trao đổi', desc: 'Ghi nội dung hành chính thực tế. Không ghi bệnh án, chẩn đoán vào đây.', fields: [
    { key: 'kind', label: 'Loại', type: 'select', required: true, options: [{ value: 'call', label: 'Cuộc gọi' }, { value: 'message', label: 'Tin nhắn trên nền tảng' }, { value: 'meeting', label: 'Gặp trực tiếp' }, { value: 'note', label: 'Ghi chú' }] },
    { key: 'channel', label: 'Kênh', type: 'select', options: ['Facebook', 'TikTok', 'Điện thoại', 'Zalo', 'Tại quầy'].map((x) => ({ value: x, label: x })) },
    { key: 'opportunityId', label: 'Cơ hội', type: 'select', full: true, options: c.opportunities.map((o: any) => ({ value: o.id, label: `${o.code} · ${o.need}` })) },
    { key: 'outcome', label: 'Kết quả liên hệ', type: 'select', full: true, options: ['contacted', 'no_response', 'declined', 'callback'].map((x) => ({ value: x, label: OUTCOME_LABEL[x] })) },
    { key: 'summary', label: 'Nội dung', type: 'textarea', required: true },
  ], onSubmit: async (v) => { await api.post(`/crm/contacts/${id}/activities`, { kind: v.kind, channel: v.channel || null, opportunityId: v.opportunityId || null, outcome: v.outcome || null, summary: v.summary }); q.reload(); }, success: 'Đã ghi nhận' });

  const transition = (o: any, to: string) => ask({ title: `Chuyển sang: ${statusLabel(to)}`, fields: to === 'lost' ? [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }] : [], submit: 'Xác nhận', onSubmit: async (v) => { await api.post(`/crm/opportunities/${o.id}/transition`, { to, version: o.version, reason: v.reason || undefined }); q.reload(); }, success: 'Đã cập nhật trạng thái' });

  const assign = async (o: any) => {
    const owners = await api.get('/crm/owners');
    ask({ title: `Chuyển người phụ trách ${o.code}`, desc: 'Việc đang mở chuyển theo, deadline và nguồn giữ nguyên.', fields: [{ key: 'ownerId', label: 'Người nhận', type: 'select', required: true, full: true, options: owners.map((x: any) => ({ value: x.id, label: x.name })) }, { key: 'reason', label: 'Lý do', type: 'textarea', required: true }], onSubmit: async (v) => { await api.post(`/crm/opportunities/${o.id}/assign`, { ...v, version: o.version }); q.reload(); }, success: 'Đã chuyển' });
  };

  const addOpp = (c: any) => ask({ title: 'Nhu cầu mới', desc: 'Nhu cầu mới là cơ hội mới, không ghi đè lịch sử cũ.', fields: [{ key: 'need', label: 'Nhu cầu', required: true, full: true }, { key: 'source', label: 'Nguồn lần này', type: 'select', required: true, full: true, options: ['Facebook', 'TikTok', 'Website', 'Hotline', 'Giới thiệu', 'Trực tiếp'].map((x) => ({ value: x, label: x })) }], onSubmit: async (v) => { await api.post('/crm/contacts', { displayName: c.displayName, source: v.source, need: v.need, existingContactId: c.id }); q.reload(); }, success: 'Đã tạo cơ hội mới' });

  const newAppt = async (c: any) => {
    const res = await api.get('/schedule/resources'); const doctors = res.filter((r: any) => r.kind === 'DOCTOR'); const rooms = res.filter((r: any) => r.kind === 'ROOM');
    ask({ title: 'Tạo lịch tư vấn', desc: 'Lịch dịch vụ/mổ không tạo ở đây; đi qua kế hoạch được bác sĩ duyệt.', fields: [
      { key: 'type', label: 'Loại hẹn', type: 'select', required: true, initial: 'CONSULT', options: [{ value: 'CONSULT', label: 'Tư vấn' }, { value: 'FOLLOWUP', label: 'Tái khám' }] },
      { key: 'startsAt', label: 'Thời gian', type: 'datetime', required: true },
      { key: 'doctorId', label: 'Bác sĩ', type: 'select', required: true, initial: doctors[0]?.id, options: doctors.map((d: any) => ({ value: d.id, label: d.name })) },
      { key: 'roomId', label: 'Phòng', type: 'select', options: rooms.map((d: any) => ({ value: d.id, label: d.name })) },
      { key: 'opportunityId', label: 'Cơ hội liên quan', type: 'select', full: true, options: c.opportunities.map((o: any) => ({ value: o.id, label: `${o.code} · ${o.need}` })) },
    ], submit: 'Xác nhận lịch', onSubmit: async (v) => { await api.post('/schedule/appointments', { contactId: id, type: v.type, startsAt: fromLocalInput(v.startsAt), doctorId: v.doctorId, roomId: v.roomId || null, opportunityId: v.opportunityId || null }); q.reload(); }, success: 'Đã tạo lịch' });
  };

  const edit = (c: any) => ask({ title: 'Sửa thông tin khách', desc: 'Nếu số điện thoại mới trùng hồ sơ khác, hệ thống tự gộp hồ sơ đó vào hồ sơ này.', fields: [
    { key: 'displayName', label: 'Họ tên', required: true, full: true, initial: c.displayName },
    { key: 'phone', label: 'Số điện thoại', initial: c.phone ?? '' },
    { key: 'email', label: 'Email', initial: c.email ?? '' },
    { key: 'note', label: 'Ghi chú', type: 'textarea', full: true, initial: c.note ?? '' },
  ], submit: 'Lưu', onSubmit: async (v) => { await api.patch(`/crm/contacts/${id}`, { version: c.version, displayName: v.displayName, phone: v.phone || null, email: v.email || null, note: v.note || null }); q.reload(); }, success: 'Đã lưu thông tin' });

  const merge = (c: any) => ask({ title: 'Gộp hồ sơ', desc: `Chuyển toàn bộ dữ liệu của hồ sơ kia vào ${c.displayName} (${c.code}). Không tách lại được sau khi gộp.`, danger: true, fields: [{ key: 'target', label: 'Mã KH hoặc số điện thoại của hồ sơ cần gộp vào đây', required: true, full: true }], submit: 'Gộp', onSubmit: async (v) => {
    const t = v.target.trim(); const r = await api.get(`/crm/contacts?q=${encodeURIComponent(t)}`);
    const o = r.rows.find((x: any) => x.id !== id && (x.code.toLowerCase() === t.toLowerCase() || x.phone === t.replace(/\D/g, '')));
    if (!o) throw new Error('Không tìm thấy hồ sơ khác khớp đúng mã hoặc số điện thoại này.');
    if (!window.confirm(`Gộp ${o.displayName} (${o.code}${o.phone ? `, ${o.phone}` : ''}) vào ${c.displayName}?`)) throw new Error('Đã huỷ gộp.');
    await api.post(`/crm/contacts/${id}/merge`, { mergeId: o.id }); q.reload();
  }, success: 'Đã gộp hồ sơ' });

  const escalate = () => ask({ title: 'Chuyển bác sĩ', desc: 'Bác sĩ phải xác nhận tiếp nhận thì case mới được coi là đã nhận. Mô tả tối thiểu, không gửi qua kênh công khai.', fields: [{ key: 'summary', label: 'Nội dung cần bác sĩ xem', type: 'textarea', required: true }, { key: 'sourceRef', label: 'Nguồn (cuộc gọi, tin nhắn…)', full: true }], onSubmit: async (v) => { await api.post('/cases', { contactId: id, summary: v.summary, sourceRef: v.sourceRef || undefined }); q.reload(); }, success: 'Đã chuyển, chờ bác sĩ xác nhận' });

  return <Loader q={q}>{(c) => <>
    <Head title={c.displayName}>
      {write && <button className="btn" onClick={() => addActivity(c)}><MessageSquarePlus size={16} /> Ghi trao đổi</button>}
      {canDo(me, 'care.work') && <button className="btn" onClick={escalate}><Stethoscope size={16} /> Chuyển bác sĩ</button>}
      {write && <button className="btn" onClick={() => edit(c)}><Pencil size={16} /> Sửa thông tin</button>}
      {write && <button className="btn" onClick={() => merge(c)}><Merge size={16} /> Gộp hồ sơ</button>}
      {canDo(me, 'schedule.write') && <button className="btn primary" onClick={() => newAppt(c)}><CalendarPlus size={16} /> Tạo lịch</button>}
    </Head>
    <Tabs value={tab} onChange={setTab} tabs={[{ key: 'overview', label: 'Tổng quan' }, { key: 'appts', label: 'Lịch' }, { key: 'consent', label: 'Đồng thuận' }, { key: 'tasks', label: 'Việc' }]} />
    <div className="grid">
      <div>
        {tab === 'overview' && <Sec title="Lịch sử trao đổi">
          <div className="card"><div className="tl">{c.activities.length === 0 ? <Empty>Chưa có trao đổi được ghi nhận.</Empty> : c.activities.map((a: any) => <div key={a.id}><small className="tnum">{fmtDt(a.at)}{a.channel ? ` · ${a.channel}` : ''} · {a.actorName ?? 'Hệ thống'}</small><div className="wrap-any">{a.summary}</div>{a.outcome && <div className="mt4"><Badge tone={a.outcome === 'contacted' ? 'ok' : 'warn'}>{OUTCOME_LABEL[a.outcome] ?? a.outcome}</Badge></div>}</div>)}</div></div>
        </Sec>}
        {tab === 'appts' && <Sec title="Lịch hẹn"><div className="tablewrap"><table className="t"><thead><tr><th>Mã</th><th>Thời gian</th><th>Loại</th><th>Dịch vụ</th><th>Trạng thái</th></tr></thead><tbody>
          {c.appointments.map((a: any) => <tr key={a.id}><td>{a.code}</td><td className="tnum nowrap">{fmtDt(a.startsAt)}</td><td>{APPT_TYPE[a.type]}</td><td>{a.service ?? '—'}</td><td><Badge s={a.status} /></td></tr>)}
          {!c.appointments.length && <tr><td colSpan={5}><Empty>Chưa có lịch.</Empty></td></tr>}
        </tbody></table></div></Sec>}
        {tab === 'consent' && <Sec title="Đồng thuận theo mục đích"><div className="tablewrap"><table className="t"><thead><tr><th>Mục đích</th><th>Trạng thái</th><th>Phiên bản</th><th>Thời điểm</th></tr></thead><tbody>
          {c.consents.map((k: any) => <tr key={k.purpose}><td>{({ data_processing: 'Xử lý thông tin đặt lịch', marketing: 'Thông tin chương trình', media_use: 'Sử dụng ảnh truyền thông', transactional_notice: 'Thông báo lịch', treatment: 'Điều trị' } as any)[k.purpose]}</td><td><Badge s={k.status} /></td><td>{k.textVersion}</td><td className="tnum">{fmtDt(k.at)}</td></tr>)}
          {!c.consents.length && <tr><td colSpan={4}><Empty>Chưa ghi nhận đồng thuận.</Empty></td></tr>}
        </tbody></table></div></Sec>}
        {tab === 'tasks' && <Sec title="Việc đang mở"><div className="list">{c.tasks.length === 0 ? <Empty>Không có việc mở.</Empty> : c.tasks.map((t: any) => <div key={t.id}><Activity size={16} /><div className="grow"><b className="strong">{t.title}</b><small>{t.code} · {t.owner ?? 'Chưa có người nhận'} · Hạn {fmtDt(t.dueAt)}</small></div><Badge s={t.status} /></div>)}</div></Sec>}
      </div>
      <div>
        <Sec title="Thông tin liên hệ"><div className="card">
          <div className="row mb12"><Avatar text={c.displayName.split(' ').slice(-2).map((x: string) => x[0]).join('').toUpperCase()} /><div><b className="strong">{c.displayName}</b><div className="muted small">{c.phone ?? 'Chưa có số điện thoại'}</div></div></div>
          {c.email && <KV k="Email">{c.email}</KV>}{c.note && <KV k="Ghi chú">{c.note}</KV>}
          <KV k="Nguồn đầu">{c.firstSource}</KV><KV k="Nguồn gần nhất">{c.lastSource}</KV>
          <KV k="Xác minh"><Badge s={c.verification === 'verified' ? 'verified' : 'unverified'} /></KV>
          <KV k="Danh tính kênh">{c.identities.length ? <div className="stack" style={{ gap: 8 }}>{c.identities.map((i: any) => <Identity key={`${i.platform}:${i.pageId}`} i={i} />)}</div> : 'Chưa có'}</KV>
          {write && c.verification !== 'verified' && <button className="btn sm mt8" onClick={() => ask({ title: 'Xác minh liên hệ', desc: 'Chỉ xác nhận sau khi đã đối chiếu. Số điện thoại xác minh không tự mở hồ sơ dùng chung.', fields: [{ key: 'phone', label: 'Số điện thoại', initial: c.phone ?? '', full: true }], submit: 'Đã đối chiếu', onSubmit: async (v) => { await api.patch(`/crm/contacts/${id}`, { version: c.version, phone: v.phone || null, verification: 'verified' }); q.reload(); }, success: 'Đã cập nhật' })}>Xác minh</button>}
        </div></Sec>
        <Sec title="Cơ hội đang theo dõi" action={write && <button className="btn sm" onClick={() => addOpp(c)}><FilePlus2 size={14} /> Nhu cầu mới</button>}>
          <div className="stack">{c.opportunities.map((o: any) => <div className="card" key={o.id} style={{ padding: 14 }}>
            <div className="row between"><b className="strong">{o.code} · {o.need}</b><Badge s={o.status} /></div>
            <div className="muted small mt4">{o.owner ?? 'Chưa phân'} · {o.nextAction ?? '—'}{o.nextActionAt ? ` · ${fmtDt(o.nextActionAt)}` : ''}</div>
            {o.lostReason && <div className="small mt4">Lý do: {o.lostReason}</div>}
            {write && (NEXT[o.status]?.length ?? 0) > 0 && <div className="row wrap mt8">{NEXT[o.status].map((to) => <button key={to} className="btn sm" onClick={() => transition(o, to)}>{statusLabel(to)}</button>)}<button className="btn sm" onClick={() => assign(o)}><UserRoundCog size={14} /> Đổi người phụ trách</button></div>}
          </div>)}</div>
        </Sec>
      </div>
    </div>
  </>}</Loader>;
}

const PLATFORM_LABEL: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' };
/** Danh tính kênh: tên, ảnh đại diện do nền tảng cấp (URL tạm, hỏng thì ẩn), link mở hội thoại gốc để trả lời. */
function Identity({ i }: { i: any }) {
  const [img, setImg] = useState(!!i.avatarUrl);
  return <div className="row" style={{ gap: 8, alignItems: 'center' }}>
    {img && <img src={i.avatarUrl} alt="" width={28} height={28} referrerPolicy="no-referrer" style={{ borderRadius: '50%', objectFit: 'cover', flex: 'none' }} onError={() => setImg(false)} />}
    <div className="grow" style={{ minWidth: 0 }}>
      <div className="wrap-any">{PLATFORM_LABEL[i.platform] ?? i.platform}{i.displayName ? ` · ${i.displayName}` : ''}</div>
      <div className="muted xs">{i.lastMessageAt ? `Tin gần nhất ${fmtDt(i.lastMessageAt)}` : `Trang ${i.pageId}`}{i.threadUrl && <> · <a href={i.threadUrl} target="_blank" rel="noopener noreferrer">Mở hội thoại <ExternalLink size={11} /></a></>}</div>
    </div>
  </div>;
}
