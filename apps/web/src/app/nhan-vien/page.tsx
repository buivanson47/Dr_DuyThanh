'use client';
import { ArrowUpRight, ArrowLeftRight, Check, ExternalLink, Plus, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { api, fmtDayShort, fmtHm, useFetch, APPT_TYPE } from '@/lib/api';
import { Badge, Empty, Head, Loader, Sec, Stats, useUi } from '@/components/ui';
import { canDo, useMe } from '@/components/shell';
import { taskHref, completeTaskDialog, addTaskDialog } from '@/components/tasks';

const urgentLine = (d: any) => (!d ? undefined : d.stats.urgent ? `${d.stats.urgent} việc cần xử lý ngay, trên tổng ${d.stats.tasks} việc đang mở` : d.stats.tasks ? `${d.stats.tasks} việc đang mở, chưa có việc sát hạn` : 'Không có việc đang mở');

export default function Today() {
  const me = useMe(); const { ask, run } = useUi();
  const q = useFetch('/tasks/today');
  const day = useFetch(canDo(me, 'schedule.read') ? '/schedule/day' : null);
  return <>
    <Head title="Việc hôm nay" sub={urgentLine(q.data)}><button className="btn primary" onClick={() => addTaskDialog(ask, me, q.reload)}><Plus size={16} /> Thêm việc</button></Head>
    <Loader q={q}>{(d) => <>
      <Stats items={[
        { label: 'Việc đang mở', value: d.stats.tasks },
        { label: 'Cần xử lý ngay', value: d.stats.urgent, alarm: d.stats.urgent > 0, note: 'Đến hạn trong 2 giờ hoặc quá hạn' },
        { label: 'Lịch hôm nay', value: d.stats.appointments, note: `${d.stats.arrived} khách đã đến` },
        { label: 'Bàn giao chưa nhận', value: d.stats.pendingHandovers, note: 'Hạn xử lý giữ nguyên' },
      ]} />
      <div className="grid">
        <div>
          <Sec title="Ưu tiên trong ca">
            <div className="tablewrap"><table className="t m-cards"><thead><tr><th>Hạn</th><th>Công việc</th><th>Trạng thái</th><th /></tr></thead><tbody>
              {d.tasks.length === 0 && <tr><td colSpan={4}><Empty>Không có việc đang mở. Việc mới sẽ hiện ở đây.</Empty></td></tr>}
              {d.tasks.map((t: any) => <tr key={t.id}>
                <td className="due tnum nowrap">{t.dueAt ? fmtHm(t.dueAt) : '—'}<br /><small className="muted">{t.dueAt ? fmtDayShort(t.dueAt) : ''}</small></td>
                <td className="wrap-any"><b className="strong">{t.title}</b>{t.contact && <div className="muted xs mt4">{t.contact.name} · {t.contact.code}</div>}</td>
                <td className="state">{t.overdue ? <Badge tone="bad">Quá hạn</Badge> : <Badge s={t.status} />}<div className="xs muted mt4 nowrap">{t.owner ?? 'Chưa có người nhận'}</div></td>
                <td className="acts nowrap right"><div className="row" style={{ justifyContent: 'flex-end' }}>
                  {!t.ownerId && <button className="btn sm" onClick={() => run(() => api.post(`/tasks/${t.id}/claim`), 'Đã nhận việc').then(q.reload)}><UserCheck size={14} /> Nhận</button>}
                  {t.ownerId === me.id && <button className="btn sm" onClick={() => completeTaskDialog(ask, t, q.reload)}><Check size={14} /> Xong</button>}
                  {taskHref(t) && <Link className="btn sm" href={taskHref(t)!} aria-label={`Mở ${t.title}`}><ArrowUpRight size={14} /> Mở</Link>}
                </div></td>
              </tr>)}
            </tbody></table></div>
          </Sec>
          <Sec title="Bàn giao" action={<button className="btn sm" onClick={async () => {
              const owners = await api.get('/crm/owners').catch(() => []);
              ask({ title: 'Bàn giao cuối ca', desc: 'Toàn bộ việc đang mở của bạn sẽ chuyển sang người nhận khi họ xác nhận. Deadline giữ nguyên.', fields: [{ key: 'toId', label: 'Người nhận', type: 'select', required: true, full: true, options: owners.filter((o: any) => o.id !== me.id).map((o: any) => ({ value: o.id, label: o.name })) }, { key: 'note', label: 'Ghi chú', type: 'textarea' }], onSubmit: (v) => api.post('/handovers', v), success: 'Đã gửi bàn giao, chờ người nhận xác nhận.' });
            }}><ArrowLeftRight size={14} /> Tạo bàn giao cuối ca</button>}>
            {d.handovers.length === 0 ? <Empty>Không có bàn giao đang chờ.</Empty> : <div className="list">{d.handovers.map((h: any) => <div key={h.id}>
              <div className="grow"><b className="strong">Từ {h.from} · {h.taskCount} việc</b><small>{h.code}{h.note ? ` · ${h.note}` : ''}</small></div>
              <button className="btn sm primary" onClick={() => run(() => api.post(`/handovers/${h.id}/ack`), 'Đã nhận bàn giao').then(q.reload)}><Check size={14} /> Nhận việc</button>
            </div>)}</div>}
          </Sec>
        </div>
        <div>
          {canDo(me, 'schedule.read') && <Sec title="Lịch sắp tới"><div className="list">
            {(day.data?.appointments ?? []).filter((a: any) => !['completed', 'no_show'].includes(a.status)).slice(0, 5).map((a: any) => <Link key={a.id} href={`/nhan-vien/lich?appt=${a.id}`}>
              <div className="grow"><b className="strong">{a.contact.name}</b><small>{a.hm} · {APPT_TYPE[a.type]} · Hành chính: {a.readiness.administrative === 'reviewed' ? 'đã rà' : 'chưa đủ'}</small></div><Badge s={a.status} />
            </Link>)}
            {!(day.data?.appointments ?? []).length && <Empty>Hôm nay chưa có lịch.</Empty>}
          </div></Sec>}
          <Sec title="Kênh tư vấn">
            <div className="list"><a href="https://business.facebook.com/latest/inbox" target="_blank" rel="noreferrer"><div className="grow"><b className="strong">Facebook / TikTok</b><small>Tư vấn tại nền tảng gốc, rồi ghi kết quả vào hồ sơ khách</small></div><ExternalLink size={15} /></a></div>
          </Sec>
        </div>
      </div>
    </>}</Loader>
  </>;
}
