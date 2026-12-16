import { prisma, Tx } from './db';
import { Actor } from './rbac';

type AuditInput = { action: string; entity?: string; entityId?: string; reference?: string; version?: number; reason?: string; meta?: any };

/** Không đưa PII/secret vào meta. */
export async function audit(tx: Tx | typeof prisma, actor: Actor | null, a: AuditInput) {
  if (actor) actor.audited = true;
  await (tx as Tx).auditLog.create({
    data: {
      actorUser: actor?.userId, actorPerson: actor?.personId, actorName: actor?.name ?? 'Hệ thống', role: actor?.role ?? 'SYSTEM',
      action: a.action, entity: a.entity, entityId: a.entityId, reference: a.reference, version: a.version,
      // Thao tác chuyên môn dự phòng: luôn lưu lý do và đánh dấu riêng (BR-004).
      reason: a.reason ?? (actor?.backupUsed ? actor.backupReason : undefined),
      meta: actor?.backupUsed ? { ...(a.meta ?? {}), backup: true, backupReason: actor.backupReason } : a.meta,
    },
  });
}
