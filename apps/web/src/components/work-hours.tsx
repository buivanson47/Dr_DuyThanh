'use client';
import { CalendarOff, Clock, Trash2 } from 'lucide-react';
import { api, fmtDt, fromLocalInput, useFetch } from '@/lib/api';
import { Empty, Loader, Sec, useUi } from '@/components/ui';

// Thứ tự hiển thị Thứ 2 → Chủ nhật; weekday theo getUTCDay (0 = Chủ nhật).
const DAYS: [number, string][] = [[1, 'Thứ 2'], [2, 'Thứ 3'], [3, 'Thứ 4'], [4, 'Thứ 5'], [5, 'Thứ 6'], [6, 'Thứ 7'], [0, 'Chủ nhật']];
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };
const dayText = (list: any[], wd: number) => list.filter((x) => x.weekday === wd).map((x) => `${hm(x.startMin)}-${hm(x.endMin)}`).join(', ');

/** "08:00-12:00, 13:30-17:30" → các khoảng giờ; ô trống là ngày nghỉ. */
function parseDay(text: string, wd: number, label: string) {
  if (!text.trim()) return [];
  return text.split(',').map((part) => {
    const m = part.trim().match(/^(\d{1,2}(?::\d{2})?)\s*-\s*(\d{1,2}(?::\d{2})?)$/);
    if (!m) throw new Error(`${label}: "${part.trim()}" chưa đúng dạng 08:00-12:00.`);
    const startMin = toMin(m[1]); const endMin = toMin(m[2]);
    if (endMin <= startMin || endMin > 1440) throw new Error(`${label}: giờ kết thúc phải sau giờ bắt đầu.`);
    return { weekday: wd, startMin, endMin };
  });
}

/** Giờ làm theo tuần và ngày nghỉ của bác sĩ: quyết định giờ trống khi khách đặt lịch trên web. */
export function WorkHours() {
  const { ask, run } = useUi(); const q = useFetch('/admin/resources');

  const editHours = (r: any) => ask({
    title: `Giờ làm: ${r.name}`, submit: 'Lưu',
    desc: 'Mỗi ngày ghi các khoảng giờ, cách nhau dấu phẩy, ví dụ 08:00-12:00, 13:30-17:30. Để trống là ngày nghỉ. Lịch đã xác nhận không tự đổi.',
    fields: DAYS.map(([wd, label]) => ({ key: `d${wd}`, label, initial: dayText(r.availability, wd) })),
    onSubmit: async (v) => {
      const slots = DAYS.flatMap(([wd, label]) => parseDay(v[`d${wd}`] ?? '', wd, label));
      const res = await api.post(`/admin/resources/${r.id}/availability`, { slots }); q.reload();
      return res;
    },
    success: (res) => (res.confirmedUpcoming ? `Đã lưu. Còn ${res.confirmedUpcoming} lịch đã xác nhận sắp tới, hãy kiểm tra lịch nào nằm ngoài giờ mới.` : 'Đã lưu giờ làm'),
  });

  const addOff = (r: any) => ask({
    title: `Ngày nghỉ: ${r.name}`, submit: 'Thêm',
    desc: 'Khách không đặt được giờ trong khoảng này. Lịch đã xác nhận trùng khoảng nghỉ sẽ sinh việc gọi khách đổi lịch.',
    fields: [{ key: 'startsAt', label: 'Từ', type: 'datetime', required: true }, { key: 'endsAt', label: 'Đến', type: 'datetime', required: true }, { key: 'reason', label: 'Lý do', full: true }],
    onSubmit: async (v) => { const res = await api.post(`/admin/resources/${r.id}/time-off`, { startsAt: fromLocalInput(v.startsAt), endsAt: fromLocalInput(v.endsAt), reason: v.reason ?? '' }); q.reload(); return res; },
    success: (res) => (res.affected ? `Đã thêm. Đã tạo ${res.affected} việc gọi khách đổi lịch.` : 'Đã thêm ngày nghỉ'),
  });

  const removeOff = (o: any) => run(() => api.post(`/admin/time-off/${o.id}/delete`), 'Đã bỏ ngày nghỉ').then(q.reload);

  return <Sec title="Giờ làm của bác sĩ"><Loader q={q}>{(rows: any[]) => {
    const doctors = rows.filter((r) => r.kind === 'DOCTOR');
    if (!doctors.length) return <Empty>Chưa có bác sĩ nào trên lịch.</Empty>;
    return <div className="tablewrap"><table className="t m-cards"><thead><tr><th>Bác sĩ</th>{DAYS.map(([wd, label]) => <th key={wd}>{label}</th>)}<th>Ngày nghỉ sắp tới</th><th /></tr></thead><tbody>
      {doctors.map((r) => <tr key={r.id}>
        <td style={{ minWidth: 160 }}><b className="strong">{r.name}</b></td>
        {DAYS.map(([wd, label]) => <td key={wd} data-label={label} className="small tnum" style={{ whiteSpace: 'pre-line' }}>{dayText(r.availability, wd).replace(/, /g, '\n') || <span className="muted">Nghỉ</span>}</td>)}
        <td data-label="Ngày nghỉ sắp tới" className="small">{r.timeOff.length === 0 ? <span className="muted">Không có</span> : r.timeOff.map((o: any) => <div key={o.id} className="row" style={{ gap: 6 }}>
          <span className="tnum">{fmtDt(o.startsAt)} → {fmtDt(o.endsAt)}{o.reason ? ` · ${o.reason}` : ''}</span>
          <button className="icon-btn" aria-label="Bỏ ngày nghỉ này" title="Bỏ ngày nghỉ này" onClick={() => removeOff(o)}><Trash2 size={14} /></button>
        </div>)}</td>
        <td className="right nowrap"><button className="btn sm" onClick={() => editHours(r)}><Clock size={14} /> Giờ làm</button> <button className="btn sm" onClick={() => addOff(r)}><CalendarOff size={14} /> Ngày nghỉ</button></td>
      </tr>)}
    </tbody></table></div>;
  }}</Loader></Sec>;
}
