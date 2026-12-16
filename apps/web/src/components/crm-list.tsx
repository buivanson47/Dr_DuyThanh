'use client';
import { Search, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, fmtDt, useFetch } from '@/lib/api';
import { Alert, Badge, Empty, Loader, Person, Sec, Tabs, useUi } from './ui';
import { canDo, useMe } from './shell';

const SOURCES = ['Facebook', 'TikTok', 'Website', 'Hotline', 'Giới thiệu', 'Trực tiếp'];
const STATUS = ['new', 'consulting', 'won', 'lost'];
const srcTone = (s: string) => (s === 'Facebook' || s === 'TikTok' ? 'info' : '');

export function IntakeDialogButton({ reload }: { reload: () => void }) {
  const { toast } = useUi();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<any>({ displayName: '', phone: '', source: 'Facebook', need: '' });
  const [dupes, setDupes] = useState<any[]>([]); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open || v.phone.length < 9) { setDupes([]); return; }
    const h = setTimeout(() => api.get(`/crm/duplicates?phone=${encodeURIComponent(v.phone)}`).then((r: any[]) => setDupes(r.filter((d) => d.samePhone))).catch(() => {}), 300);
    return () => clearTimeout(h);
  }, [v.phone, open]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await api.post('/crm/contacts', { displayName: v.displayName, phone: v.phone || null, source: v.source, need: v.need });
      setOpen(false); setV({ displayName: '', phone: '', source: 'Facebook', need: '' }); toast(r.merged ? 'Trùng số điện thoại: đã gộp vào hồ sơ có sẵn.' : 'Đã tiếp nhận. Việc liên hệ đầu tiên được tạo.'); reload();
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return <>
    <button className="btn primary" onClick={() => setOpen(true)}><UserPlus size={16} /> Tiếp nhận khách</button>
    {open && <div className="modal-bg" role="dialog" aria-modal="true"><form className="modal" onSubmit={submit}>
      <h3>Tiếp nhận khách</h3><p className="muted small mt4">Khách chưa cho số điện thoại vẫn tiếp nhận được. Không thu CCCD/ảnh ở bước này.</p>
      <div className="fgrid mt16">
        <label className="field full"><span>Tên hiển thị *</span><input required value={v.displayName} onChange={(e) => setV({ ...v, displayName: e.target.value })} /></label>
        <label className="field"><span>Số điện thoại</span><input value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></label>
        <label className="field"><span>Nguồn *</span><select value={v.source} onChange={(e) => setV({ ...v, source: e.target.value })}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field full"><span>Nhu cầu *</span><input required value={v.need} onChange={(e) => setV({ ...v, need: e.target.value })} placeholder="Khách tự nêu, không suy đoán bệnh lý" /></label>
      </div>
      {dupes.length > 0 && <div className="mt12"><Alert kind="warn">Số này đã có hồ sơ {dupes[0].displayName} ({dupes[0].code}). Khi lưu, nhu cầu sẽ tự gộp vào hồ sơ đó.</Alert></div>}
      {err && <div className="mt12"><Alert kind="bad">{err}</Alert></div>}
      <div className="row mt16" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={() => setOpen(false)}>Huỷ</button><button className="btn primary" disabled={busy}>Lưu</button></div>
    </form></div>}
  </>;
}

export function CrmTable({ q: extra = '' }: { q?: string }) {
  const [s, setS] = useState(''); const [source, setSource] = useState(''); const [status, setStatus] = useState(''); const [mine, setMine] = useState(false); const [page, setPage] = useState(1);
  const [debounced, setDeb] = useState('');
  useEffect(() => { const h = setTimeout(() => { setDeb(s); setPage(1); }, 250); return () => clearTimeout(h); }, [s]);
  const url = `/crm/contacts?page=${page}&q=${encodeURIComponent(debounced)}&source=${encodeURIComponent(source)}&status=${status}${mine ? '&mine=1' : ''}${extra}`;
  const q = useFetch(url);
  return { reload: q.reload, node: <>
    <div className="toolbar">
      <div className="grow"><Search size={16} /><input className="input" placeholder="Tìm tên, mã khách, số điện thoại" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm khách" /></div>
      <select className="input" value={mine ? '1' : ''} onChange={(e) => { setMine(!!e.target.value); setPage(1); }} aria-label="Người phụ trách"><option value="">Phụ trách: Tất cả</option><option value="1">Phụ trách: Của tôi</option></select>
      <select className="input" value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} aria-label="Nguồn"><option value="">Nguồn: Tất cả</option>{SOURCES.map((x) => <option key={x}>{x}</option>)}</select>
      <select className="input" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Trạng thái"><option value="">Trạng thái: Tất cả</option>{STATUS.map((x) => <option key={x} value={x}><StatusName s={x} /></option>)}</select>
    </div>
    <Loader q={q}>{(d) => <>
      <div className="tablewrap"><table className="t m-cards"><thead><tr><th>Khách hàng</th><th>Nguồn đầu</th><th>Nhu cầu / cơ hội</th><th>Trạng thái</th><th>Phụ trách</th><th>Việc tiếp theo</th></tr></thead><tbody>
        {d.rows.length === 0 && <tr><td colSpan={6}><Empty>Không có khách phù hợp.</Empty></td></tr>}
        {d.rows.map((c: any) => <tr key={c.id} className="click"><td><Link href={`/khach/${c.id}`}><Person c={{ name: c.displayName, initials: initialsOf(c.displayName) }} sub={<>{c.code} · {c.phoneMasked ?? 'Chưa có SĐT'}</>} /></Link></td>
          <td className="m-inline"><Badge tone={srcTone(c.firstSource)}>{c.firstSource}</Badge></td>
          <td>{c.opportunity ? <>{c.opportunity.need}<div className="muted xs">{c.opportunity.code}{c.opportunityCount > 1 ? ` · ${c.opportunityCount} cơ hội` : ''}</div></> : <span className="muted">—</span>}</td>
          <td className="m-inline">{c.opportunity && <Badge s={c.opportunity.status} />}</td>
          <td className="nowrap m-inline">{c.opportunity?.owner ?? <Badge tone="warn">Chưa phân</Badge>}</td>
          <td className="nowrap tnum m-inline">{c.opportunity?.nextActionAt ? fmtDt(c.opportunity.nextActionAt) : '—'}</td></tr>)}
      </tbody></table></div>
      <div className="row between mt12 small muted"><span>Hiển thị {d.rows.length} / {d.total} hồ sơ</span>
        <div className="row"><button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Trước</button><span className="tnum">{page}</span><button className="btn sm" disabled={page * d.pageSize >= d.total} onClick={() => setPage(page + 1)}>Sau</button></div></div>
    </>}</Loader>
  </> };
}
const initialsOf = (n: string) => { const p = n.trim().split(/\s+/); return (p.length > 1 ? p[p.length - 2][0] + p[p.length - 1][0] : n.slice(0, 2)).toUpperCase(); };
function StatusName({ s }: { s: string }) { return <>{({ new: 'Mới', contacting: 'Đang liên hệ', consulting: 'Đang tư vấn', appointment_scheduled: 'Đã hẹn', attended: 'Đã đến', won: 'Đã chốt', lost: 'Mất cơ hội', on_hold: 'Tạm giữ' } as any)[s]}</>; }
