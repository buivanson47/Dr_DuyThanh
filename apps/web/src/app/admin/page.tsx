'use client';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { ReactNode, useState } from 'react';
import { api, fmtMoney, signedMoney, todayVN, useFetch } from '@/lib/api';
import { Badge, Empty, Head, KV, Loader, Sec, Stats, useUi } from '@/components/ui';

/** Dưới cỡ mẫu này chỉ hiện số đếm: tỷ lệ trên vài khách dễ đọc sai (UC-AD-11). */
const MIN_SAMPLE = 10;
const pct = (a: number, b: number) => (b >= MIN_SAMPLE ? `${Math.round((a / b) * 100)}%` : '—');
const periodLabel = (p: string) => { const [y, m] = p.split('-'); return `${Number(m)}/${y}`; };

/** Mười hai tháng gần nhất, mới nhất trước; tính theo giờ Việt Nam. */
const recentMonths = () => {
  const [y, m] = todayVN().split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(y, m - 1 - i, 1)); return d.toISOString().slice(0, 7); });
};

/** Cùng một nhóm khách đi qua từng bước; độ dài thanh so với số khách mới của kỳ. */
function Flow({ data }: { data: any[] }) {
  const base = data[0]?.value ?? 0;
  if (!base) return <Empty>Chưa có khách mới trong tháng này.</Empty>;
  return <div className="flow" role="list">
    {data.map((d) => <div className="flow-row" role="listitem" key={d.key}><span>{d.label}</span><div className="flow-track"><i style={{ width: `${(d.value / base) * 100}%` }} /></div><b>{d.value}</b><span>{pct(d.value, base)}</span></div>)}
    <p className="xs muted mt8">Tính theo khách mới của tháng, không phải số đang ở từng trạng thái.{base < MIN_SAMPLE ? ` Chưa đủ ${MIN_SAMPLE} khách nên chưa tính tỷ lệ.` : ''}</p>
  </div>;
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => <div className="part"><h3 className="strong small mb8">{title}</h3>{children}</div>;

export default function Dashboard() {
  const { ask } = useUi();
  const months = recentMonths();
  const [period, setPeriod] = useState(months[0]);
  const q = useFetch(`/admin/dashboard?period=${period}`);
  const d: any = q.data;
  const pending = d ? d.attention.length + d.reconciliations.length : 0;
  const closeDiff = (r: any) => ask({
    title: `Xử lý đối soát ${r.code}`, desc: 'Ghi lại cách đã xử lý khoản lệch. Giao dịch và số đã đếm giữ nguyên.',
    fields: [{ key: 'note', label: 'Cách xử lý', type: 'textarea', required: true, full: true }], submit: 'Ghi nhận đã xử lý',
    onSubmit: async (v) => { await api.post(`/admin/reconciliations/${r.id}/close`, v); q.reload(); }, success: 'Đã ghi nhận.',
  });
  return <>
    <Head title="Tổng quan" sub={d ? (pending ? `${pending} mục cần xử lý` : 'Không có việc tồn đọng') : undefined} />
    <Loader q={q}>{(d) => { const a = d.month.appointments; return <>
      <Stats items={[
        { label: 'Lịch hôm nay', value: d.today.attended + d.today.noShow + d.today.pending, note: `${d.today.pending} lịch chưa có kết quả` },
        { label: 'Khách đã đến', value: d.today.attended, note: 'Hôm nay' },
        { label: 'Khách không đến', value: d.today.noShow, note: 'Hôm nay' },
        { label: 'Thực thu hôm nay', value: fmtMoney(d.today.cash), note: 'Đã trừ tiền hoàn' },
      ]} />
      <Sec title="Cần xử lý"><div className="list">
        {pending === 0 && <Empty>Không có việc tồn đọng.</Empty>}
        {d.attention.map((x: any) => <Link key={x.key} href={x.href}><div className="grow"><b className="strong">{x.label}</b><small>{x.detail}</small></div><Badge tone={x.tone}>{x.count}</Badge><ChevronRight size={15} /></Link>)}
        {d.reconciliations.map((r: any) => <div key={r.id}><div className="grow"><b className="strong">Đối soát lệch {r.code}</b><small>{r.cashier} · ngày {r.day.split('-').reverse().join('/')} · {r.diffs.map((x: any) => `${x.method} ${signedMoney(x.diff)}`).join(', ')}{r.note ? ` · ${r.note}` : ''}</small></div><button className="btn sm" onClick={() => closeDiff(r)}>Xử lý</button></div>)}
      </div></Sec>
      <Sec title="Kết quả theo tháng" action={<select className="input" style={{ width: 'auto' }} aria-label="Chọn tháng" value={period} onChange={(e) => setPeriod(e.target.value)}>{months.map((m) => <option key={m} value={m}>Tháng {periodLabel(m)}</option>)}</select>}>
        <div className="grid even stretch">
            <Part title="Luồng khách mới"><Flow data={d.funnel} /></Part>
            <Part title="Dòng tiền"><div className="card kvs">
              <KV k="Đã nhận">{fmtMoney(d.month.cash.received)}</KV>
              <KV k="Trong đó tiền cọc">{fmtMoney(d.month.cash.deposits)}</KV>
              <KV k="Đã hoàn">{fmtMoney(d.month.cash.refunded)}</KV>
              <KV k="Thực thu">{fmtMoney(d.month.cash.net)}</KV>
              <p className="xs muted" style={{ margin: '8px 0' }}>Số quản trị từ giao dịch, không thay sổ kế toán.</p>
            </div></Part>
            <Part title="Lịch hẹn"><div className="card kvs">
              <KV k="Khách đã đến">{a.attended}</KV>
              <KV k="Khách không đến">{a.noShow} {a.attended + a.noShow >= MIN_SAMPLE && <span className="muted">({pct(a.noShow, a.attended + a.noShow)})</span>}</KV>
              <KV k="Chưa có kết quả">{a.pending}</KV>
              <KV k="Hủy, từ chối, hết hạn">{a.cancelled}</KV>
            </div></Part>
            <Part title="Nguồn khách mới">{d.month.sources.length === 0 ? <Empty>Chưa có khách mới trong tháng này.</Empty> : <div className="card kvs">{d.month.sources.map((s: any) => <KV key={s.source} k={s.source}>{s.count}</KV>)}</div>}</Part>
        </div>
      </Sec>
    </>; }}</Loader>
  </>;
}
