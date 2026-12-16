'use client';
import { Check, CheckCircle2, Circle, Pencil, UserCheck } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { api, fmtDt, useFetch } from '@/lib/api';
import { Avatar, Badge, Empty, Head, KV, Loader, Sec, useUi } from '@/components/ui';
import { recordDialog, saveRecordRef } from '../../record';

const isDone = (i: any) => i.status === 'verified' || i.status === 'not_applicable';

export default function Encounter() {
  const { id } = useParams<{ id: string }>(); const { ask, run } = useUi(); const router = useRouter(); const q = useFetch(`/doctor/encounters/${id}`);
  const review = (i: any, status: string) => (status === 'verified' ? run(() => api.post(`/doctor/checklist/${i.id}`, { status }), 'Đã rà').then(q.reload) : ask({ title: 'Cần bổ sung', fields: [{ key: 'evidence', label: 'Phần còn thiếu', type: 'textarea', required: true }], onSubmit: async (v) => { await api.post(`/doctor/checklist/${i.id}`, { status, evidence: v.evidence }); q.reload(); }, success: 'Đã ghi nhận' }));
  // Nhập mã ngay khi hoàn tất để khỏi quay lại làm việc tồn; xong thì về Hôm nay nhận khách kế.
  const complete = (e: any) => ask({ title: 'Hoàn tất lần khám', fields: e.recordRef ? [] : [{ key: 'recordRef', label: 'Mã hồ sơ', full: true, hint: 'Chưa có mã hồ sơ thì để trống, hệ thống sẽ nhắc ở trang Hôm nay.' }], submit: 'Hoàn tất', onSubmit: async (v) => { if (v.recordRef?.trim()) await saveRecordRef(id, v.recordRef.trim(), e.sourceSystem); await api.post(`/doctor/encounters/${id}/complete`); router.push('/bac-si'); }, success: 'Đã hoàn tất lần khám' });
  return <Loader q={q}>{(e) => {
    const clinical = e.checklist.filter((i: any) => i.scope === 'CLINICAL'); const admin = e.checklist.filter((i: any) => i.scope !== 'CLINICAL');
    return <>
      <Head title={e.contact.name} sub={<>{e.contact.code} · {e.contact.verification === 'verified' ? 'Định danh đã đối chiếu' : 'Định danh chưa xác minh'}</>}>
        {e.status === 'waiting' && <button className="btn primary" onClick={() => run(() => api.post(`/doctor/encounters/${id}/accept`), 'Đã nhận khám').then(q.reload)}><UserCheck size={16} /> Nhận khám</button>}
        {e.status === 'in_progress' && <button className="btn primary" onClick={() => complete(e)}><Check size={16} /> Hoàn tất lần khám</button>}
      </Head>
      <div className="grid">
        <div>
          {e.checklist.length > 0 && <Sec title="Cần rà trước khám"><div className="card">
            {clinical.map((i: any) => <div className="check" key={i.id}>{i.status === 'verified' ? <CheckCircle2 size={18} color="var(--brand)" /> : <Circle size={18} color="var(--muted)" />}<div className="grow"><b className="strong">{i.label}</b><small>{i.actorName ? `${i.actorName} · ${fmtDt(i.actedAt)}` : i.hint}{i.evidence ? ` · ${i.evidence}` : ''}</small>{i.status !== 'verified' && <div className="row mt4"><button className="btn sm" onClick={() => review(i, 'verified')}>Đã rà</button><button className="btn sm" onClick={() => review(i, 'needs_information')}>Cần bổ sung</button></div>}</div>{i.status === 'needs_information' && <Badge s={i.status} />}</div>)}
            {admin.length > 0 && <div className="muted small mt12">Hành chính: {admin.filter(isDone).length}/{admin.length} mục đã đối chiếu</div>}
          </div></Sec>}
          <Sec title="Khách tự khai">{e.submission ? <div className="card"><Badge tone="warn">Chưa xác minh</Badge><div className="mt12">{Object.entries(e.submission.answers).map(([k, v]) => <KV k={k} key={k}>{String(v)}</KV>)}</div></div> : <Empty>Khách chưa gửi bản khai.</Empty>}</Sec>
        </div>
        <div>
          <Sec title="Lần khám"><div className="card">
            <div className="row mb12"><Avatar text={e.contact.initials} /><b className="strong">{e.appointment.code}</b></div>
            <KV k="Check-in">{fmtDt(e.checkedInAt)}</KV>
            <KV k="Trạng thái"><Badge tone={e.status === 'completed' ? 'ok' : e.status === 'in_progress' ? 'info' : 'warn'}>{e.status === 'completed' ? 'Hoàn tất' : e.status === 'in_progress' ? 'Đang khám' : 'Chờ khám'}</Badge></KV>
            <KV k="Mã hồ sơ">{e.recordRef ?? <Badge s="missing" />}</KV>
            <button className="btn sm mt12" onClick={() => recordDialog(ask, id, q.reload, e)}><Pencil size={14} /> {e.recordRef ? 'Sửa mã hồ sơ' : 'Nhập mã hồ sơ'}</button>
          </div></Sec>
          {e.history.length > 0 && <Sec title="Lần khám trước"><div className="card"><div className="tl">{e.history.map((h: any) => <div key={h.id}><small className="tnum">{fmtDt(h.checkedInAt)}</small><b className="strong">{h.recordRef ?? 'Chưa có mã hồ sơ'}</b></div>)}</div></div></Sec>}
        </div>
      </div>
    </>;
  }}</Loader>;
}
