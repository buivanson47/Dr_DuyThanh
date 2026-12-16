'use client';
import { Eye, KeyRound, LockOpen, Pencil, Search, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { api, fmtDay, useFetch } from '@/lib/api';
import { Avatar, Badge, Empty, Head, Loader, RowMenu, useUi } from '@/components/ui';
import { useMe } from '@/components/shell';

const accessLabel = (u: any) => (u.role === 'ADMIN' ? (u.isDoctor ? 'Admin bác sĩ' : 'Admin') : 'Nhân viên');

export default function Staff() {
  const me = useMe(); const { ask, run } = useUi(); const q = useFetch('/admin/staff'); const [s, setS] = useState('');
  const fields = (u?: any) => [
    { key: 'fullName', label: 'Họ tên', required: true, initial: u?.name },
    { key: 'username', label: 'Tên đăng nhập', required: true, initial: u?.username },
    { key: 'scopeNote', label: 'Vị trí công việc', full: true, initial: u?.scopeNote ?? '' },
    { key: 'role', label: 'Quyền', type: 'select' as const, required: true, full: true, initial: u?.role ?? 'STAFF', options: [{ value: 'STAFF', label: 'Nhân viên' }, { value: 'ADMIN', label: 'Admin' }] },
    { key: 'isDoctor', label: 'Là bác sĩ (chỉ áp dụng cho Admin)', type: 'checkbox' as const, initial: u?.isDoctor ?? false },
  ];
  const showPw = (pw: string) => ask({ title: 'Mật khẩu tạm', desc: <>Chuyển trực tiếp cho người dùng. Không hiện lại sau khi đóng.<div className="mt8 strong wrap-any" style={{ color: 'var(--text)', fontSize: 16 }}>{pw}</div></>, fields: [], submit: 'Đã lưu', onSubmit: async () => {} });
  const add = () => ask({ title: 'Thêm nhân sự', desc: 'Mật khẩu tạm chỉ hiện một lần, đổi khi đăng nhập lần đầu.', fields: fields(), submit: 'Thêm', onSubmit: async (v) => { const r = await api.post('/admin/staff', v); q.reload(); setTimeout(() => showPw(r.temporaryPassword), 0); } });
  const edit = (u: any) => ask({ title: `Sửa ${u.name}`, desc: 'Đổi quyền sẽ đăng xuất các phiên đang mở của người này.', fields: [...fields(u), { key: 'reason', label: 'Lý do đổi quyền', type: 'textarea', hint: 'Chỉ cần nhập khi đổi quyền.' }], onSubmit: async (v) => { await api.post(`/admin/staff/${u.id}`, v); q.reload(); }, success: 'Đã lưu' });
  const view = (u: any) => ask({
    title: u.name,
    desc: <div style={{ color: 'var(--text)' }}>
      <div className="kv"><span>Mã</span><b>{u.code}</b></div>
      <div className="kv"><span>Tên đăng nhập</span><b>{u.username}</b></div>
      <div className="kv"><span>Quyền</span><b>{accessLabel(u)}</b></div>
      <div className="kv"><span>Vị trí công việc</span><b>{u.scopeNote || '—'}</b></div>
      <div className="kv"><span>Việc đang mở</span><b>{u.openTasks}</b></div>
      <div className="kv"><span>Trạng thái</span><b>{u.active ? 'Hoạt động' : 'Đã khoá'}</b></div>
      <div className="kv"><span>Ngày tạo</span><b>{fmtDay(u.createdAt)}</b></div>
    </div>,
    fields: [], cancel: 'Đóng', submit: 'Sửa', onSubmit: async () => { setTimeout(() => edit(u), 0); },
  });
  const remove = (u: any, others: any[]) => ask({
    title: `Xóa ${u.name}`, danger: true, submit: 'Xóa',
    desc: `Tài khoản biến mất khỏi danh sách và không đăng nhập được nữa. Nhật ký và lịch sử công việc vẫn giữ tên người này để truy vết.${u.openWork ? ` Còn ${u.openWork} việc chưa xong, cần người nhận.` : ''}`,
    fields: [...(u.openWork ? [{ key: 'transferToId', label: 'Người nhận bàn giao', type: 'select' as const, required: true, full: true, options: others.map((o) => ({ value: o.id, label: o.name })) }] : []), { key: 'reason', label: 'Lý do', type: 'textarea' as const, required: true }],
    onSubmit: async (v) => { await api.post(`/admin/staff/${u.id}/delete`, { reason: v.reason, transferToId: v.transferToId || undefined }); q.reload(); }, success: 'Đã xóa',
  });
  return <>
    <Head title="Nhân sự"><button className="btn primary" onClick={add}><UserPlus size={16} /> Thêm nhân sự</button></Head>
    <Loader q={q}>{(d) => { const rows = d.users.filter((u: any) => !s || u.name.toLowerCase().includes(s.toLowerCase()) || u.username.includes(s.toLowerCase())); return <>
      <div className="toolbar"><div className="grow"><Search size={16} /><input className="input" placeholder="Tìm theo tên hoặc tên đăng nhập" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm" /></div></div>
      {rows.length === 0 ? <Empty>Không có nhân sự phù hợp.</Empty> : <div className="tablewrap"><table className="t"><thead><tr><th>Cá nhân</th><th>Quyền</th><th>Vị trí công việc</th><th className="right">Việc mở</th><th>Trạng thái</th><th /></tr></thead><tbody>
        {rows.map((u: any) => <tr key={u.id}>
          <td><div className="person"><Avatar text={u.initials} /><div><b>{u.name}</b><small>{u.code} · {u.username}</small></div></div></td>
          <td><Badge tone={u.isDoctor ? 'ok' : u.role === 'STAFF' ? 'info' : ''}>{accessLabel(u)}</Badge></td>
          <td className="small">{u.scopeNote || '—'}</td>
          <td className="tnum right">{u.openTasks}</td>
          <td><Badge tone={u.active ? 'ok' : 'bad'}>{u.active ? 'Hoạt động' : 'Đã khoá'}</Badge></td>
          <td className="right nowrap"><RowMenu items={[
            { label: 'Xem', icon: <Eye size={14} />, onClick: () => view(u) },
            { label: 'Sửa', icon: <Pencil size={14} />, onClick: () => edit(u) },
            { label: 'Đặt lại mật khẩu', icon: <KeyRound size={14} />, onClick: () => ask({ title: `Đặt lại mật khẩu ${u.name}`, desc: 'Phiên hiện tại của người này sẽ bị thu hồi.', fields: [], submit: 'Đặt lại', onSubmit: async () => { const r = await api.post(`/admin/staff/${u.id}/reset-password`); setTimeout(() => showPw(r.temporaryPassword), 0); } }) },
            ...(u.active ? [] : [{ label: 'Mở khoá', icon: <LockOpen size={14} />, onClick: () => { run(() => api.post(`/admin/staff/${u.id}/unlock`), 'Đã mở khoá').then(q.reload); } }]),
            ...(u.id === me.id ? [] : [{ label: 'Xóa', icon: <Trash2 size={14} />, danger: true, onClick: () => remove(u, d.users.filter((x: any) => x.id !== u.id && x.active)) }]),
          ]} /></td>
        </tr>)}
      </tbody></table></div>}
    </>; }}</Loader>
  </>;
}
