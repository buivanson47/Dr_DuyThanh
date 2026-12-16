'use client';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fmtDt, ROLE_LABEL, useFetch } from '@/lib/api';
import { Empty, Head, Loader } from '@/components/ui';

const GROUPS = [{ value: 'doctor', label: 'Bác sĩ' }, { value: 'staff', label: 'Nhân viên' }, { value: 'admin', label: 'Quản trị' }, { value: 'customer', label: 'Khách hàng' }, { value: 'system', label: 'Hệ thống' }];
const roleOf = (a: any) => (a.isDoctor ? 'Bác sĩ' : a.role === 'SYSTEM' ? 'Hệ thống' : ROLE_LABEL[a.role] ?? a.role);

export default function SystemLog() {
  const [s, setS] = useState(''); const [q, setQ] = useState(''); const [group, setGroup] = useState(''); const [userId, setUserId] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [page, setPage] = useState(1);
  useEffect(() => { const h = setTimeout(() => { setQ(s); setPage(1); }, 250); return () => clearTimeout(h); }, [s]);
  const data = useFetch(`/admin/audit?page=${page}&q=${encodeURIComponent(q)}&group=${group}&userId=${userId}&from=${from}&to=${to}`);
  const [people, setPeople] = useState<any[]>([]);
  useEffect(() => { const d: any = data.data; if (d?.people) setPeople(d.people); }, [data.data]);
  const pick = (set: (v: string) => void) => (e: any) => { set(e.target.value); setPage(1); };
  return <>
    <Head title="Nhật ký hệ thống" sub="Chỉ xem, không ai sửa hay xoá được. Không lưu nội dung bệnh án và mật khẩu." />
    <div className="toolbar">
      <div className="grow"><Search size={16} /><input className="input" placeholder="Tìm thao tác, người thực hiện, mã hồ sơ" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm trong nhật ký" /></div>
      <select className="input" value={group} onChange={pick(setGroup)} aria-label="Vai trò"><option value="">Vai trò: Tất cả</option>{GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select>
      <select className="input" value={userId} onChange={pick(setUserId)} aria-label="Người thực hiện"><option value="">Người thực hiện: Tất cả</option>{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <input className="input" type="date" style={{ width: 150 }} title="Từ ngày" value={from} onChange={pick(setFrom)} aria-label="Từ ngày" />
      <input className="input" type="date" style={{ width: 150 }} title="Đến ngày" value={to} onChange={pick(setTo)} aria-label="Đến ngày" />
    </div>
    <Loader q={data}>{(d) => <>
      <div className="tablewrap"><table className="t"><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Thao tác</th><th>Mã hồ sơ</th><th>Lý do</th></tr></thead><tbody>
        {d.rows.length === 0 && <tr><td colSpan={5}><Empty>Không có bản ghi.</Empty></td></tr>}
        {d.rows.map((a: any) => <tr key={a.id}><td className="tnum nowrap">{fmtDt(a.at)}</td><td>{a.actorName}<div className="muted xs">{roleOf(a)}</div></td><td className="small">{a.label}</td><td className="small">{a.reference ?? '—'}{a.version ? ` / v${a.version}` : ''}</td><td className="small wrap-any">{a.reason ?? ''}</td></tr>)}
      </tbody></table></div>
      <div className="row between mt12 small muted"><span>Hiển thị {d.rows.length} / {d.total} bản ghi</span>
        <div className="row"><button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button><span className="tnum">{page}</span><button className="btn sm" disabled={page * d.pageSize >= d.total} onClick={() => setPage(page + 1)}>Sau</button></div></div>
    </>}</Loader>
  </>;
}
