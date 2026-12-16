'use client';
import { Check, CheckCircle2, Circle, ClipboardPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, toLocalInput, fromLocalInput, useFetch } from '@/lib/api';
import { Alert, Avatar, Badge, Empty, Head, KV, Loader, RowMenu, Sec, useUi } from '@/components/ui';

const closed = (e: any) => ['completed', 'cancelled'].includes(e.status);
const statusBadge = (e: any) => (e.status === 'completed' ? <Badge s="completed" /> : e.approvedAsBackup ? <Badge tone="warn">Dự phòng, chờ bác sĩ</Badge> : <Badge s={e.approvalValid ? 'approved' : e.clinicalStatus} />);

export default function Plans() {
  const { ask, run } = useUi(); const q = useFetch('/episodes'); const [sel, setSel] = useState<string | null>(null);
  useEffect(() => setSel(new URLSearchParams(location.search).get('id')), []);
  const propose = () => ask({ title: 'Kế hoạch mới', fields: [{ key: 'contactId', label: 'Khách', type: 'contact', required: true }, { key: 'planRef', label: 'Mã hồ sơ nguồn', full: true }, { key: 'site', label: 'Cơ sở thực hiện', full: true }], onSubmit: async (v) => { await api.post('/episodes', v); q.reload(); }, success: 'Đã tạo kế hoạch chờ duyệt' });
  return <>
    <Head title="Kế hoạch dịch vụ"><button className="btn primary" onClick={propose}><ClipboardPlus size={16} /> Kế hoạch mới</button></Head>
    <Loader q={q}>{(rows) => {
      const list = [...rows.filter((x: any) => !closed(x)), ...rows.filter(closed)];
      const e = list.find((x: any) => x.id === sel) ?? list[0];
      if (!e) return <Empty>Chưa có kế hoạch dịch vụ.</Empty>;
      const decide = (decision: string, title: string, need: boolean) => ask({ title, fields: [{ key: 'note', label: need ? 'Lý do' : 'Ghi chú', type: 'textarea', required: need }], danger: decision === 'not_approved', submit: 'Xác nhận', onSubmit: async (v) => { await api.post(`/episodes/${e.id}/decision`, { decision, note: v.note || undefined }); q.reload(); }, success: 'Đã lưu quyết định' });
      const change = () => ask({ title: 'Đổi cơ sở / kế hoạch', desc: 'Kế hoạch sẽ cần duyệt lại.', fields: [{ key: 'site', label: 'Cơ sở thực hiện', initial: e.site ?? '', full: true }, { key: 'planRef', label: 'Mã kế hoạch', initial: e.planRef ?? '', full: true }, { key: 'reason', label: 'Lý do', type: 'textarea', required: true }], onSubmit: async (v) => { await api.post(`/episodes/${e.id}/change-plan`, v); q.reload(); }, success: 'Đã đổi, cần duyệt lại' });
      const complete = () => ask({ title: 'Xác nhận đã thực hiện', fields: [{ key: 'at', label: 'Thời điểm thực hiện', type: 'datetime', required: true, full: true, initial: toLocalInput(new Date()) }, { key: 'note', label: 'Ghi chú', type: 'textarea' }], onSubmit: async (v) => { const r = await api.post(`/episodes/${e.id}/complete`, { performedAt: fromLocalInput(v.at), note: v.note || undefined }); q.reload(); return r; }, success: (r: any) => (r.tasksGenerated ? 'Đã xác nhận, việc chăm sóc đã được tạo.' : 'Đã xác nhận. Kế hoạch này chưa có lịch theo dõi.') });
      const follow = async () => {
        const owners = await api.get('/crm/owners');
        ask({ title: e.carePlan ? 'Cập nhật lịch theo dõi' : 'Lập lịch theo dõi', desc: e.carePlan ? 'Các việc chưa làm của lịch cũ sẽ bị huỷ.' : undefined, fields: [
          { key: 'title1', label: 'Việc theo dõi', required: true, full: true, initial: 'Gọi theo dõi' }, { key: 'days1', label: 'Sau (ngày) kể từ thực hiện', type: 'number', required: true },
          { key: 'followerId', label: 'Người theo dõi', type: 'select', required: true, options: owners.map((x: any) => ({ value: x.id, label: x.name })) }, { key: 'recallDays', label: 'Tái khám sau (ngày)', type: 'number' },
          { key: 'instruction', label: 'Hướng dẫn cho khách', type: 'textarea' }, { key: 'released', label: 'Công bố hướng dẫn cho khách', type: 'checkbox' },
        ], submit: 'Lưu', onSubmit: async (v) => { await api.post(`/episodes/${e.id}/care-plan`, { instruction: v.instruction || undefined, followerId: v.followerId, released: v.released, steps: [{ key: 's1', title: v.title1, offsetDays: Number(v.days1) }], recallDays: v.recallDays ? Number(v.recallDays) : undefined }); q.reload(); }, success: 'Đã lưu lịch theo dõi' });
      };
      const reqsDone = e.requirements.every((r: any) => r.status === 'verified');
      const open = !closed(e);
      return <div className="grid side-l">
        <div className="list">{list.map((x: any) => <button key={x.id} aria-current={x.id === e.id ? 'true' : undefined} style={x.id === e.id ? { background: 'var(--mint-2)' } : undefined} onClick={() => { setSel(x.id); document.getElementById('plan-detail')?.scrollIntoView({ block: 'start' }); }}><div className="grow"><b className="strong">{x.contact.name}</b><small>{x.code}{x.service ? ` · ${x.service}` : ''}</small></div>{statusBadge(x)}</button>)}</div>
        <div id="plan-detail"><Sec title={e.code}><div className="card">
          <div className="row between mb12"><div className="row"><Avatar text={e.contact.initials} /><div><b className="strong">{e.contact.name}</b><div className="muted small">{e.service ?? 'Dịch vụ theo kế hoạch'}</div></div></div>{statusBadge(e)}</div>
          <KV k="Mã hồ sơ nguồn">{e.planRef ?? '—'}</KV><KV k="Cơ sở thực hiện">{e.site ?? '—'}</KV><KV k="Lịch theo dõi">{e.carePlan ? `Đã lập${e.carePlan.released ? ', đã công bố' : ''}` : 'Chưa có'}</KV>
          <div className="mt12">{e.requirements.map((r: any) => <div className="check" key={r.key}>{r.status === 'verified' ? <CheckCircle2 size={18} color="var(--brand)" /> : <Circle size={18} color="var(--muted)" />}<div className="grow"><b className="strong">{r.label}</b><small>{r.actor ? `${r.actor}${r.evidence ? ` · ${r.evidence}` : ''}` : r.hint}</small></div>
            {r.status !== 'verified' && r.key !== 'decision' && open && <button className="btn sm" onClick={() => run(() => api.post(`/episodes/${e.id}/requirement`, { key: r.key, status: 'verified' }), 'Đã xác nhận').then(q.reload)}>Xác nhận</button>}</div>)}</div>
          {e.approvedAsBackup && <div className="mt12"><Alert kind="warn">Duyệt dự phòng bởi {e.approvedByName ?? 'Admin vận hành'}, cần bác sĩ xác nhận.</Alert></div>}
          {e.decisionNote && <div className="mt12 small muted">Ghi chú: {e.decisionNote}</div>}
          <div className="row wrap mt16">
            {open && !e.approvalValid && <button className="btn primary" onClick={() => decide('approved', 'Duyệt trong phạm vi', false)}><Check size={16} /> Duyệt trong phạm vi</button>}
            {open && e.approvalValid && <button className="btn primary" disabled={!reqsDone} title={reqsDone ? undefined : 'Còn điều kiện chưa xác nhận'} onClick={complete}><Check size={16} /> Xác nhận đã thực hiện</button>}
            <button className="btn" onClick={follow}>{e.carePlan ? 'Cập nhật lịch theo dõi' : 'Lập lịch theo dõi'}</button>
            {open && <RowMenu label="Khác" items={[{ label: 'Cần thêm thông tin', onClick: () => decide('needs_information', 'Cần thêm thông tin', true) }, { label: 'Đổi cơ sở / kế hoạch', onClick: change }, { label: 'Chưa phê duyệt', danger: true, onClick: () => decide('not_approved', 'Chưa phê duyệt', true) }]} />}
          </div>
        </div></Sec></div>
      </div>;
    }}</Loader>
  </>;
}
