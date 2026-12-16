'use client';
import { Check, CheckCircle2 } from 'lucide-react';
import { api, fmtDt, useFetch } from '@/lib/api';
import { Badge, Empty, Head, Loader, Person, Sec, useUi } from '@/components/ui';

export default function Cases() {
  const { ask, run } = useUi(); const cases = useFetch('/cases?state=open'); const recalls = useFetch('/recalls');
  const resolve = (c: any) => ask({ title: `Đóng ${c.code}`, fields: [{ key: 'resolution', label: 'Kết quả xử lý', type: 'textarea', required: true }], onSubmit: async (v) => { await api.post(`/cases/${c.id}/resolve`, v); cases.reload(); }, success: 'Đã đóng case' });
  const closeRecall = (r: any) => ask({ title: `Kết thúc theo dõi ${r.code}`, danger: true, fields: [{ key: 'reason', label: 'Căn cứ', type: 'textarea', required: true }], submit: 'Kết thúc', onSubmit: async (v) => { await api.post(`/recalls/${r.id}/close`, v); recalls.reload(); }, success: 'Đã kết thúc theo dõi' });
  return <>
    <Head title="Case & tái khám" />
    <Sec title="Case cần xử lý"><Loader q={cases}>{(d) => <div className="list">{d.length === 0 ? <Empty>Không có case đang mở.</Empty> : d.map((c: any) => <div key={c.id}>
      <div className="grow"><b className="strong">{c.contact.name}</b><div className="mt4">{c.summary}</div><small className="mt4">{c.code} · {fmtDt(c.createdAt)}{c.sourceRef ? ` · ${c.sourceRef}` : ''}</small></div>
      {!c.ackAt ? <button className="btn sm primary" onClick={() => run(() => api.post(`/cases/${c.id}/ack`), 'Đã nhận case').then(cases.reload)}><Check size={14} /> Nhận case</button> : <button className="btn sm" onClick={() => resolve(c)}><CheckCircle2 size={14} /> Đóng case</button>}
    </div>)}</div>}</Loader></Sec>
    <Sec title="Tái khám cần theo dõi"><Loader q={recalls}>{(d) => <div className="tablewrap"><table className="t m-cards"><thead><tr><th>Khách</th><th>Hạn</th><th>Bước tiếp theo</th><th /></tr></thead><tbody>
      {d.length === 0 && <tr><td colSpan={4}><Empty>Không có lịch tái khám cần theo dõi.</Empty></td></tr>}
      {d.map((r: any) => <tr key={r.id}><td><Person c={r.contact} /></td><td className="tnum">{fmtDt(r.dueAt)} {r.overdue && <Badge tone="bad">Quá hạn</Badge>}</td><td className="small">{r.nextAction ?? '—'}</td><td className="right"><button className="btn sm" onClick={() => closeRecall(r)}>Kết thúc</button></td></tr>)}
    </tbody></table></div>}</Loader></Sec>
  </>;
}
