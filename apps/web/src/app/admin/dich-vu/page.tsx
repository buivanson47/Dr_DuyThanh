'use client';
import { Ban, Eye, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { api, APPT_TYPE, useFetch } from '@/lib/api';
import { Badge, Empty, Head, Loader, RowMenu, Tabs, useUi } from '@/components/ui';
import { WorkHours } from '@/components/work-hours';

const ALL = '__all';
const NO_GROUP = 'Chưa phân nhóm';
const groupName = (s: any) => s.category || NO_GROUP;

const usageText = (u: any) => [u.appointments && `${u.appointments} lịch hẹn`, u.opportunities && `${u.opportunities} cơ hội`, u.episodes && `${u.episodes} kế hoạch`, u.quotes && `${u.quotes} dòng báo giá`].filter(Boolean).join(', ');

export default function Services() {
  const { ask, run } = useUi(); const q = useFetch('/admin/catalog');
  const [group, setGroup] = useState(ALL); const [s, setS] = useState(''); const [type, setType] = useState(''); const [state, setState] = useState('');

  const baseFields = (list: any[], x?: any) => [
    { key: 'name', label: 'Tên dịch vụ', required: true, full: true, initial: x?.name },
    { key: 'category', label: 'Nghiệp vụ y khoa', required: true, full: true, initial: x ? x.category : group === ALL || group === NO_GROUP ? '' : group, suggestions: [...new Set(list.map((y) => y.category).filter(Boolean))] as string[], hint: 'Chọn nhóm có sẵn hoặc gõ tên mới để tạo nhóm.' },
  ];
  const timeFields = (x?: any) => [
    { key: 'durationMin', label: 'Thời lượng (phút)', type: 'number' as const, required: true, initial: x?.durationMin ?? '30' },
    { key: 'bufferMin', label: 'Thời gian đệm (phút)', type: 'number' as const, initial: x?.bufferMin ?? '0' },
  ];

  const add = (list: any[]) => ask({
    title: 'Thêm dịch vụ', desc: 'Dịch vụ thuộc loại "Dịch vụ" (thủ thuật, phẫu thuật) không được mở đặt công khai.', submit: 'Thêm',
    fields: [...baseFields(list), { key: 'apptType', label: 'Loại dịch vụ', type: 'select', required: true, full: true, initial: 'CONSULT', options: Object.entries(APPT_TYPE).map(([value, label]) => ({ value, label })) }, ...timeFields(), { key: 'publicBooking', label: 'Mở đặt lịch công khai', type: 'checkbox' }],
    onSubmit: async (v) => { await api.post('/admin/services', { name: v.name, category: v.category, apptType: v.apptType, durationMin: Number(v.durationMin), bufferMin: Number(v.bufferMin || 0), publicBooking: v.publicBooking }); q.reload(); }, success: 'Đã thêm dịch vụ',
  });
  const edit = (x: any, list: any[]) => ask({
    title: `Sửa ${x.name}`, desc: `Loại dịch vụ (${APPT_TYPE[x.apptType]}) không đổi được sau khi tạo.`,
    fields: [...baseFields(list, x), ...timeFields(x), ...(x.apptType === 'SERVICE' ? [] : [{ key: 'publicBooking', label: 'Mở đặt lịch công khai', type: 'checkbox' as const, initial: x.publicBooking }])],
    onSubmit: async (v) => { await api.post(`/admin/services/${x.id}`, { name: v.name, category: v.category, durationMin: Number(v.durationMin), bufferMin: Number(v.bufferMin || 0), ...(x.apptType === 'SERVICE' ? {} : { publicBooking: v.publicBooking }) }); q.reload(); }, success: 'Đã lưu',
  });
  const setActive = (x: any, active: boolean) => run(() => api.post(`/admin/services/${x.id}`, { active }), active ? 'Đã dùng lại dịch vụ' : 'Đã ngừng dùng dịch vụ').then(q.reload);
  const view = (x: any, list: any[]) => {
    const used = usageText(x.usage);
    ask({
      title: x.name, cancel: 'Đóng', submit: 'Sửa', onSubmit: async () => { setTimeout(() => edit(x, list), 0); }, fields: [],
      desc: <div style={{ color: 'var(--text)' }}>
        <div className="kv"><span>Mã</span><b>{x.code}</b></div>
        <div className="kv"><span>Nghiệp vụ y khoa</span><b>{groupName(x)}</b></div>
        <div className="kv"><span>Loại dịch vụ</span><b>{APPT_TYPE[x.apptType]}</b></div>
        <div className="kv"><span>Thời lượng</span><b>{x.durationMin} phút{x.bufferMin ? `, đệm ${x.bufferMin} phút` : ''}</b></div>
        <div className="kv"><span>Đặt lịch công khai</span><b>{x.publicBooking ? 'Mở' : 'Không'}</b></div>
        <div className="kv"><span>Trạng thái</span><b>{x.active ? 'Đang dùng' : 'Ngừng dùng'}</b></div>
        <div className="kv"><span>Đã phát sinh</span><b>{used || 'Chưa có'}</b></div>
      </div>,
    });
  };
  const remove = (x: any) => {
    const used = usageText(x.usage);
    // Dịch vụ đã phát sinh phải giữ để truy vết; server cũng chặn xóa trong trường hợp này.
    if (used) return ask({ title: `Không xóa được ${x.name}`, desc: `Dịch vụ đã có ${used} nên phải giữ lại để truy vết. Ngừng dùng sẽ ẩn dịch vụ khỏi đặt lịch và báo giá mới.`, fields: [], submit: 'Ngừng dùng', onSubmit: async () => { await api.post(`/admin/services/${x.id}`, { active: false }); q.reload(); }, success: 'Đã ngừng dùng dịch vụ' });
    ask({ title: `Xóa ${x.name}`, desc: 'Dịch vụ chưa phát sinh giao dịch nào.', danger: true, submit: 'Xóa', fields: [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }], onSubmit: async (v) => { await api.post(`/admin/records/service/${x.id}/delete`, v); q.reload(); }, success: 'Đã xóa' });
  };
  const rename = (name: string, list: any[]) => ask({
    title: `Đổi tên nghiệp vụ: ${name}`, desc: 'Áp dụng cho mọi dịch vụ trong nhóm. Nếu trùng tên nhóm có sẵn, hai nhóm sẽ gộp làm một.',
    fields: [{ key: 'to', label: 'Tên mới', required: true, full: true, initial: name === NO_GROUP ? '' : name, suggestions: [...new Set(list.map((y) => y.category).filter((c) => c && c !== name))] as string[] }],
    onSubmit: async (v) => { await api.post('/admin/service-categories/rename', { from: name === NO_GROUP ? '' : name, to: v.to }); setGroup(v.to.trim()); q.reload(); }, success: 'Đã đổi tên nghiệp vụ',
  });

  return <>
    <Loader q={q}>{(d) => {
      const list: any[] = d.services;
      const counts = new Map<string, number>(); for (const x of list) counts.set(groupName(x), (counts.get(groupName(x)) ?? 0) + 1);
      // Nhóm vừa hết dịch vụ thì quay về "Tất cả" thay vì để bảng trống.
      const current = group !== ALL && !counts.has(group) ? ALL : group;
      const key = s.trim().toLowerCase();
      const rows = list.filter((x) => (current === ALL || groupName(x) === current) && (!type || x.apptType === type) && (!state || x.active === (state === 'on')) && (!key || x.name.toLowerCase().includes(key) || x.code.toLowerCase().includes(key)));
      return <>
        <Head title="Dịch vụ"><button className="btn primary" onClick={() => add(list)}><Plus size={16} /> Thêm dịch vụ</button></Head>
        <Tabs value={current} onChange={setGroup} tabs={[{ key: ALL, label: `Tất cả (${list.length})` }, ...[...counts].sort(([a], [b]) => a.localeCompare(b, 'vi')).map(([name, n]) => ({ key: name, label: `${name} (${n})` }))]} />
        <div className="toolbar">
          <div className="grow"><Search size={16} /><input className="input" placeholder="Tìm theo tên hoặc mã dịch vụ" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm dịch vụ" /></div>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)} aria-label="Lọc theo loại dịch vụ"><option value="">Mọi loại</option>{Object.entries(APPT_TYPE).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <select className="input" value={state} onChange={(e) => setState(e.target.value)} aria-label="Lọc theo trạng thái"><option value="">Mọi trạng thái</option><option value="on">Đang dùng</option><option value="off">Ngừng dùng</option></select>
          {current !== ALL && <button className="btn" onClick={() => rename(current, list)}><Pencil size={14} /> Đổi tên nghiệp vụ</button>}
        </div>
        {rows.length === 0 ? <Empty>{list.length === 0 ? 'Chưa có dịch vụ nào.' : 'Không có dịch vụ phù hợp.'}</Empty> : <div className="tablewrap"><table className="t"><thead><tr><th>Dịch vụ</th><th>Nghiệp vụ y khoa</th><th>Loại</th><th>Thời lượng</th><th>Đặt công khai</th><th>Trạng thái</th><th /></tr></thead><tbody>
          {rows.map((x) => <tr key={x.id}>
            <td style={{ minWidth: 200 }}><b className="strong">{x.name}</b><div className="muted xs">{x.code}</div></td>
            <td className="small">{groupName(x)}</td>
            <td className="nowrap">{APPT_TYPE[x.apptType]}</td>
            <td className="tnum nowrap">{x.durationMin}′{x.bufferMin ? ` + ${x.bufferMin}′` : ''}</td>
            <td>{x.publicBooking ? <Badge tone="ok">Mở</Badge> : <Badge>Không</Badge>}</td>
            <td><Badge tone={x.active ? 'ok' : ''}>{x.active ? 'Đang dùng' : 'Ngừng dùng'}</Badge></td>
            <td className="right nowrap"><RowMenu items={[
              { label: 'Xem', icon: <Eye size={14} />, onClick: () => view(x, list) },
              { label: 'Sửa', icon: <Pencil size={14} />, onClick: () => edit(x, list) },
              x.active ? { label: 'Ngừng dùng', icon: <Ban size={14} />, onClick: () => { setActive(x, false); } } : { label: 'Dùng lại', icon: <RotateCcw size={14} />, onClick: () => { setActive(x, true); } },
              // Đã ngừng dùng và đã phát sinh thì không còn gì để xóa.
              ...(usageText(x.usage) && !x.active ? [] : [{ label: 'Xóa', icon: <Trash2 size={14} />, danger: true, onClick: () => remove(x) }]),
            ]} /></td>
          </tr>)}
        </tbody></table></div>}
      </>;
    }}</Loader>
    <WorkHours />
  </>;
}
