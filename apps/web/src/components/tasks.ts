import { api, fromLocalInput, toLocalInput } from '@/lib/api';
import { Me } from './shell';

const CONTACT_KINDS = ['FIRST_CONTACT', 'CALL_FALLBACK', 'CARE_FOLLOWUP', 'RECALL_CONTACT', 'CONFIRM_APPOINTMENT'];

export function taskHref(t: any): string | null {
  if (t.kind === 'ACCOUNT_LINK_REVIEW') return '/nhan-vien/khach-hang?tab=tai-khoan';
  if (t.appointmentId) return `/nhan-vien/lich?appt=${t.appointmentId}`;
  if (t.contact) return `/khach/${t.contact.id}`;
  return null;
}

export function completeTaskDialog(ask: any, t: any, reload: () => void) {
  const contact = CONTACT_KINDS.includes(t.kind);
  ask({
    title: `Ghi kết quả: ${t.title}`, desc: contact ? 'Ghi đúng kết quả thực tế. "Không liên hệ được" sẽ tạo lượt thử tiếp, không tính là đã liên hệ.' : undefined,
    fields: [
      ...(contact ? [{ key: 'outcome', label: 'Kết quả', type: 'select', required: true, options: [{ value: 'contacted', label: 'Đã liên hệ được' }, { value: 'no_response', label: 'Không liên hệ được' }, { value: 'declined', label: 'Khách từ chối' }, { value: 'escalated', label: 'Chuyển bác sĩ' }] }] : []),
      { key: 'nextAction', label: 'Bước tiếp theo', hint: 'Bắt buộc nếu không liên hệ được' },
      { key: 'nextActionAt', label: 'Thời điểm bước tiếp', type: 'datetime', initial: toLocalInput(new Date(Date.now() + 86400e3)) },
      { key: 'note', label: 'Ghi chú (không ghi bệnh án)', type: 'textarea' },
    ],
    submit: 'Lưu kết quả',
    onSubmit: async (v: any) => { await api.post(`/tasks/${t.id}/complete`, { outcome: contact ? v.outcome : 'done', note: v.note || undefined, nextAction: v.nextAction || undefined, nextActionAt: v.nextAction && v.nextActionAt ? fromLocalInput(v.nextActionAt) : undefined, version: t.version }); reload(); },
    success: 'Đã lưu kết quả',
  });
}

export function addTaskDialog(ask: any, me: Me, reload: () => void, contactId?: string) {
  ask({
    title: 'Thêm việc', fields: [{ key: 'title', label: 'Việc cần làm', required: true, full: true }, { key: 'dueAt', label: 'Hạn', type: 'datetime', initial: toLocalInput(new Date(Date.now() + 3600e3)), full: true }],
    onSubmit: async (v: any) => { await api.post('/tasks', { title: v.title, kind: 'GENERAL', contactId, dueAt: v.dueAt ? fromLocalInput(v.dueAt) : undefined }); reload(); }, success: 'Đã thêm việc',
  });
}
