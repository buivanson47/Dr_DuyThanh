'use client';
import Link from 'next/link';
import { APPT_TYPE, fmtDt, useFetch } from '@/lib/api';
import { Badge, Empty, Head, Loader, Person } from '@/components/ui';

export default function List() {
  const q = useFetch('/doctor/encounters');
  return <>
    <Head title="Lịch sử khám" />
    <Loader q={q}>{(d) => <div className="tablewrap"><table className="t m-cards"><thead><tr><th>Khách</th><th>Mã</th><th>Loại</th><th>Check-in</th><th>Trạng thái</th><th>Mã hồ sơ</th></tr></thead><tbody>
      {d.length === 0 && <tr><td colSpan={6}><Empty>Chưa có lần khám được giao.</Empty></td></tr>}
      {d.map((e: any) => <tr key={e.id} className="click"><td><Link href={`/bac-si/lan-kham/${e.id}`}><Person c={e.contact} /></Link></td><td><Link href={`/bac-si/lan-kham/${e.id}`}>{e.code}</Link></td><td>{APPT_TYPE[e.type]}</td><td className="tnum">{fmtDt(e.checkedInAt)}</td><td><Badge tone={e.status === 'completed' ? 'ok' : e.status === 'in_progress' ? 'info' : 'warn'}>{e.status === 'completed' ? 'Hoàn tất' : e.status === 'in_progress' ? 'Đang khám' : 'Chờ khám'}</Badge></td><td>{e.recordRef ?? <Badge s="missing" />}</td></tr>)}
    </tbody></table></div>}</Loader>
  </>;
}
