'use client';
import { FileText, Plus, Scale, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, fmtHm, fmtMoney, newIdemKey, signedMoney, todayVN, useFetch } from '@/lib/api';
import { Alert, Badge, Empty, Head, Loader, Person, Stats, Tabs, useUi } from '@/components/ui';

const METHODS = ['Tiền mặt', 'Chuyển khoản', 'Thẻ'];
const TABS = [{ key: 'payments', label: 'Phiếu thu' }, { key: 'quotes', label: 'Báo giá' }];

const reconResult = (r: any) => {
  if (r.status === 'matched') return 'Đã khớp.';
  const diffs = r.diffs.map((x: any) => `${x.method} ${signedMoney(x.diff)}`).join(', ');
  return r.status === 'closed' ? `Lệch ${diffs}, Admin đã xử lý.` : `Lệch ${diffs}, đang chờ Admin xử lý.`;
};

export default function Cashier() {
  const { ask, run } = useUi();
  const [tab, setTab] = useState('payments');
  const [day, setDay] = useState(todayVN());
  const [s, setS] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => { const h = setTimeout(() => setTerm(s), 250); return () => clearTimeout(h); }, [s]);

  const q = encodeURIComponent(term);
  const cashier = useFetch(`/finance/cashier?date=${day}&q=${q}`);
  const quotes = useFetch(`/finance/quotes?q=${q}`);
  const reload = () => { cashier.reload(); quotes.reload(); };

  /** Thu theo báo giá thì khách và báo giá đã biết, số tiền gợi ý là phần còn lại. */
  const newPayment = (quote?: any) => {
    const idem = newIdemKey(); // Giữ nguyên khi người dùng thử lại để không ghi trùng.
    let warnedAt = -1; // Số tiền vượt báo giá đã được nhắc; bấm lại với đúng số đó là xác nhận.
    ask({
      title: quote ? `Thu theo báo giá ${quote.code}` : 'Lập phiếu thu',
      desc: <>{quote && <div><b className="strong">{quote.contact.name}</b> · Tổng {fmtMoney(quote.total)} · Đã thu {fmtMoney(quote.paid)}</div>}Chỉ ghi khi đã thực nhận. Phiếu đã ghi không sửa, không xoá được.</>,
      fields: [
        ...(quote ? [] : [{ key: 'contactId', label: 'Khách', type: 'contact' as const, required: true }]),
        { key: 'kind', label: 'Loại', type: 'select', required: true, initial: quote ? 'payment' : 'deposit', options: [{ value: 'deposit', label: 'Cọc' }, { value: 'payment', label: 'Thu' }] },
        { key: 'amount', label: 'Số tiền (đồng)', type: 'number', required: true, initial: quote ? String(Math.max(Number(quote.total) - Number(quote.paid), 0)) : '' },
        { key: 'method', label: 'Phương thức', type: 'select', required: true, initial: 'Chuyển khoản', options: METHODS.map((m) => ({ value: m, label: m })) },
        { key: 'reference', label: 'Mã tham chiếu', hint: 'Bắt buộc với chuyển khoản/thẻ' },
      ],
      submit: 'Ghi nhận đã thu',
      onSubmit: async (v) => {
        const left = quote ? Number(quote.total) - Number(quote.paid) : Infinity; const amount = Number(v.amount);
        if (amount > left && warnedAt !== amount) { warnedAt = amount; throw new Error(`Số tiền vượt phần còn lại của báo giá (${fmtMoney(Math.max(left, 0))}). Kiểm tra lại, đúng thì bấm "Ghi nhận đã thu" lần nữa.`); }
        await api.post('/finance/payments', { contactId: quote?.contact.id ?? v.contactId, quoteId: quote?.id ?? null, kind: v.kind, amount: Number(v.amount), method: v.method, reference: v.reference || null, idempotencyKey: idem });
        reload();
      },
      success: 'Đã ghi phiếu thu',
    });
  };

  const newQuote = async () => {
    const services = await run(() => api.get('/finance/services'));
    if (!services) return;
    ask({
      title: 'Lập báo giá',
      desc: 'Số tiền do người lập nhập và giữ nguyên sau khi phát hành. Hệ thống chỉ lập giảm tối đa 10%; giảm hơn phòng khám xử lý riêng.',
      fields: [
        { key: 'contactId', label: 'Khách', type: 'contact', required: true },
        { key: 'serviceId', label: 'Dịch vụ', type: 'select', required: true, full: true, options: services.map((x: any) => ({ value: x.id, label: x.name })) },
        { key: 'unitAmount', label: 'Giá báo (đồng)', type: 'number', required: true, full: true },
        { key: 'discount', label: 'Giảm giá (đồng)', type: 'number', initial: '0' },
        { key: 'discountReason', label: 'Lý do giảm' },
      ],
      onSubmit: async (v) => {
        const r = await api.post('/finance/quotes', { contactId: v.contactId, items: [{ serviceId: v.serviceId, qty: 1, unitAmount: Number(v.unitAmount) }], discount: Number(v.discount || 0), discountReason: v.discountReason || undefined });
        quotes.reload();
        return r;
      },
      success: (r: any) => `${r.code}: đã phát hành`,
    });
  };

  const reconcile = (pending: any[]) => {
    const expected = (m: string) => Number(pending.find((x) => x.method === m)?.amount ?? 0);
    ask({
      title: 'Đối soát',
      desc: 'Nhập số thực đếm hoặc đối chiếu được, không chép theo số hệ thống. Chênh lệch được lưu lại kèm lý do.',
      fields: [
        ...METHODS.map((m) => ({ key: m, label: `${m} (hệ thống: ${fmtMoney(expected(m))})`, type: 'number' as const, required: true, full: true, initial: expected(m) ? '' : '0' })),
        { key: 'note', label: 'Lý do chênh lệch', type: 'textarea' as const },
      ],
      submit: 'Gửi đối soát',
      onSubmit: async (v) => {
        const r = await api.post('/finance/reconciliations', { day, counted: Object.fromEntries(METHODS.map((m) => [m, Number(v[m])])), note: v.note || undefined });
        cashier.reload();
        return r;
      },
      success: (r: any) => (r.status === 'matched' ? 'Đã khớp' : 'Có chênh lệch, đã chuyển Admin xử lý.'),
    });
  };

  const searchBox = (placeholder: string) => <div className="grow"><Search size={16} /><input className="input" placeholder={placeholder} value={s} onChange={(e) => setS(e.target.value)} aria-label={placeholder} /></div>;

  return <>
    <Head title="Thu ngân">
      <button className="btn" onClick={newQuote}><FileText size={16} /> Lập báo giá</button>
      <button className="btn primary" onClick={() => newPayment()}><Plus size={16} /> Lập phiếu</button>
    </Head>
    <Tabs tabs={TABS} value={tab} onChange={setTab} />

    {tab === 'payments' && <Loader q={cashier}>{(d) => {
      const pendingTotal = d.pending.reduce((sum: number, x: any) => sum + Number(x.amount), 0);
      const pendingCount = d.pending.reduce((sum: number, x: any) => sum + x.count, 0);
      return <>
        <Stats items={[
          { label: 'Thực thu trong ngày', value: fmtMoney(d.totals.received), note: 'Không phải doanh thu ghi nhận' },
          { label: 'Trong đó tiền cọc', value: fmtMoney(d.totals.deposits), note: 'Chưa phải doanh thu' },
          { label: 'Bạn chờ đối soát', value: fmtMoney(pendingTotal), note: `${pendingCount} phiếu` },
        ]} />
        {d.reconciliations.map((r: any) => <div className="mb12" key={r.id}><Alert kind={r.status === 'discrepancy' ? 'warn' : 'info'}>{r.code}: {reconResult(r)}</Alert></div>)}
        {pendingCount > 0 && <div className="card row between wrap mb12">
          <span>{d.pending.map((x: any) => `${x.method}: ${fmtMoney(x.amount)} (${x.count} phiếu)`).join(' · ')}</span>
          <button className="btn primary" onClick={() => reconcile(d.pending)}><Scale size={16} /> Đối soát</button>
        </div>}
        <div className="toolbar">
          {searchBox('Tìm khách, phiếu, mã tham chiếu')}
          <input className="input" type="date" style={{ width: 150 }} max={todayVN()} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Ngày" />
        </div>
        <div className="tablewrap"><table className="t">
          <thead><tr><th>Phiếu</th><th>Khách</th><th>Loại</th><th className="right">Số tiền</th><th>Phương thức</th><th>Giờ</th><th>Đối soát</th></tr></thead>
          <tbody>
            {d.payments.length === 0 && <tr><td colSpan={7}><Empty>Không có phiếu nào trong ngày.</Empty></td></tr>}
            {d.payments.map((p: any) => <tr key={p.id}>
              <td>{p.code}{p.quoteCode && <div className="muted xs">{p.quoteCode}</div>}</td>
              <td><Person c={p.contact} /></td>
              <td>{p.kind === 'deposit' ? 'Cọc' : 'Thu'}</td>
              <td className="right tnum">{fmtMoney(p.amount)}</td>
              <td>{p.method}{p.reference && <div className="muted xs">{p.reference}</div>}</td>
              <td className="tnum">{fmtHm(p.receivedAt)}</td>
              <td>{p.reconciled ? <Badge tone="ok">Đã đối soát</Badge> : <Badge tone="warn">Chờ đối soát</Badge>}</td>
            </tr>)}
          </tbody>
        </table></div>
      </>;
    }}</Loader>}

    {tab === 'quotes' && <Loader q={quotes}>{(rows) => <>
      <div className="toolbar">{searchBox('Tìm khách, mã báo giá')}</div>
      <div className="tablewrap"><table className="t">
        <thead><tr><th>Mã</th><th>Khách</th><th className="right">Tổng</th><th className="right">Đã thu</th><th>Trạng thái</th><th /></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={6}><Empty>Không có báo giá nào.</Empty></td></tr>}
          {rows.map((x: any) => {
            const fullyPaid = Number(x.paid) >= Number(x.total);
            return <tr key={x.id}>
              <td>{x.code}<div className="muted xs">{x.service}</div></td>
              <td><Person c={x.contact} /></td>
              <td className="right tnum">{fmtMoney(x.total)}</td>
              <td className="right tnum">{fmtMoney(x.paid)}</td>
              <td>{fullyPaid ? <Badge tone="ok">Đã thu đủ</Badge> : <Badge s={x.status} />}</td>
              <td className="right">{x.status === 'issued' && !fullyPaid && <button className="btn sm" onClick={() => newPayment(x)}>Thu tiền</button>}</td>
            </tr>;
          })}
        </tbody>
      </table></div>
    </>}</Loader>}
  </>;
}
