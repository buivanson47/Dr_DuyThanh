'use client';
import { History, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, APPT_TYPE, fmtDt, useFetch } from '@/lib/api';
import { Badge, Empty, Head, Loader, Sec, useUi } from '@/components/ui';
import { recordDialog } from './record';

export default function Today() {
  const { ask, run } = useUi(); const router = useRouter(); const q = useFetch('/doctor/today');
  const next = async () => { const r = await run(() => api.post('/doctor/encounters/next'), 'Đã nhận khách tiếp theo'); if (r?.id) router.push(`/bac-si/lan-kham/${r.id}`); };
  const waiting = q.data?.queue.filter((e: any) => e.status === 'waiting').length ?? 0;
  return <>
    <Head title="Hôm nay" sub={q.data ? (waiting ? `${waiting} khách đang chờ khám` : 'Chưa có khách chờ khám') : undefined}>
      <Link className="btn" href="/bac-si/lan-kham"><History size={16} /> Lịch sử khám</Link>
      <button className="btn primary" disabled={!waiting} onClick={next}><UserPlus size={16} /> Nhận khách tiếp theo</button>
    </Head>
    <Loader q={q}>{(d) => {
      const upcoming = d.schedule.filter((a: any) => a.status === 'confirmed');
      return <div className="grid">
        <div>
          <Sec title="Hàng đợi"><div className="list">{d.queue.length === 0 ? <Empty>Hàng đợi đang trống.</Empty> : d.queue.map((e: any) => <Link key={e.id} href={`/bac-si/lan-kham/${e.id}`}><div className="grow"><b className="strong">{e.contact.name}</b><small>{e.hm} · {APPT_TYPE[e.type]}{e.pendingClinical ? ` · ${e.pendingClinical} mục cần rà` : ''}</small></div><Badge tone={e.status === 'in_progress' ? 'info' : 'warn'}>{e.status === 'in_progress' ? 'Đang khám' : 'Chờ khám'}</Badge></Link>)}</div></Sec>
          {upcoming.length > 0 && <Sec title="Sắp đến"><div className="list">{upcoming.map((a: any) => <div key={a.id}><div className="grow"><b className="strong tnum">{a.hm} · {a.contact.name}</b><small>{APPT_TYPE[a.type]}</small></div></div>)}</div></Sec>}
        </div>
        <Sec title="Việc cần xử lý"><div className="list">{d.cases.length + d.plans.length + d.missing.length === 0 ? <Empty>Không có việc tồn.</Empty> : <>
          {d.cases.map((c: any) => <Link key={c.id} href="/bac-si/case"><div className="grow"><b className="strong">{c.contact.name}</b><small>Case {c.code} chờ nhận</small></div></Link>)}
          {d.plans.map((p: any) => <Link key={p.id} href={`/bac-si/ke-hoach?id=${p.id}`}><div className="grow"><b className="strong">{p.contact.name}</b><small>Kế hoạch {p.code} chờ duyệt</small></div></Link>)}
          {d.missing.map((t: any) => <div key={t.id}><div className="grow"><b className="strong">{t.contact?.name}</b><small>Thiếu mã hồ sơ · Hạn {fmtDt(t.dueAt)}{t.overdue ? ' · Quá hạn' : ''}</small></div><button className="btn sm" onClick={() => recordDialog(ask, t.refId, q.reload)}>Nhập mã</button></div>)}
        </>}</div></Sec>
      </div>;
    }}</Loader>
  </>;
}
