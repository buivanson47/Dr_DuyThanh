import { HttpException } from '@nestjs/common';
import { Role } from '@prisma/client';

export interface Actor {
  userId: string; personId: string; name: string; role: Role; isDoctor: boolean;
  sessionId: string; username: string; title?: string | null;
  /** Lý do thao tác chuyên môn dự phòng của Admin vận hành, đọc từ header X-Backup-Reason. */
  backupReason?: string; backupUsed?: boolean;
  /** Request này đã có dòng nhật ký nghiệp vụ, ActivityLogInterceptor không ghi thêm. */
  audited?: boolean;
}

/** doctorOnly: chỉ Admin bác sĩ, dùng cho việc Admin vận hành không được duyệt thay (UC-AD-10, UC-AD-14). */
type Rule = { ADMIN?: boolean; STAFF?: boolean; CUSTOMER?: boolean; doctorOnly?: boolean };
const ALL: Rule = { ADMIN: true, STAFF: true };
const ADMIN: Rule = { ADMIN: true };
const DOCTOR: Rule = { ADMIN: true, doctorOnly: true };

/** Ma trận quyền (mục 2.1, 2.2): ba role, Nhân viên một bộ quyền chung, không chia nhóm (BR-001). */
export const PERMS: Record<string, Rule> = {
  'crm.read': ALL, 'crm.write': ALL,
  'task.read': ALL, 'task.write': ALL,
  'schedule.read': ALL, 'schedule.write': ALL, 'prep.review': ALL,
  'clinical.act': ADMIN,       // Admin vận hành phải có lý do dự phòng, xem requireClinical
  'clinical.read': ADMIN,
  'care.work': ALL,
  'finance.read': ALL, 'finance.write': ALL,
  'knowledge.ask': ALL, 'knowledge.read': ALL, 'knowledge.upload': ALL,
  'content.write': ALL, 'content.clinical': DOCTOR, 'content.ops': ADMIN,
  'promo.write': ALL, 'promo.clinical': DOCTOR, 'promo.ops': ADMIN,
  'customer.manage': ALL,      // liên kết hồ sơ và cấp liên kết đặt lại mật khẩu cho khách
  'customer.self': { CUSTOMER: true },
  'admin.config': ADMIN, 'admin.staff': ADMIN, 'admin.audit': ADMIN, 'admin.delete': ADMIN,
  'dashboard.read': ADMIN,
};

export function can(a: Pick<Actor, 'role' | 'isDoctor'>, perm: string): boolean {
  const rule = PERMS[perm];
  if (!rule || !rule[a.role]) return false;
  return !rule.doctorOnly || a.isDoctor;
}
export const permsOf = (a: Pick<Actor, 'role' | 'isDoctor'>) => Object.keys(PERMS).filter((p) => can(a, p));

/** Thao tác chuyên môn: bác sĩ làm thẳng; Admin vận hành phải nhập lý do và được ghi là dự phòng (BR-004). */
export function requireClinical(a: Actor) {
  if (a.role !== 'ADMIN') throw new HttpException({ message: 'Phần chuyên môn do bác sĩ thực hiện.', code: 'FORBIDDEN' }, 403);
  if (a.isDoctor) return;
  if ((a.backupReason ?? '').trim().length < 3) throw new HttpException({ message: 'Thao tác chuyên môn khi dự phòng cần nhập lý do.', code: 'BACKUP_REASON_REQUIRED' }, 400);
  a.backupUsed = true;
}
/** Tên ghi cạnh thao tác chuyên môn: dự phòng không bao giờ hiển thị như chữ ký bác sĩ. */
export const actorLabel = (a: Actor) => (a.backupUsed ? `${a.name} (dự phòng, không phải chữ ký bác sĩ)` : a.name);
