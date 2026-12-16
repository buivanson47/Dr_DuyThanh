import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { Act, Can } from '../core/auth';
import { prisma, nextCode } from '../core/db';
import { audit } from '../core/audit';
import { Actor } from '../core/rbac';
import { initials, vnDay, vnDayRange, zp } from '../core/util';
import { bad, conflict, forbidden, notFound, staleVersion } from '../core/errors';

export const taskRow = (t: any) => ({
  id: t.id, code: t.code, kind: t.kind, title: t.title, status: t.status, dueAt: t.dueAt, originAt: t.originAt, version: t.version, overdue: !!t.dueAt && t.dueAt < new Date() && !['completed', 'cancelled'].includes(t.status),
  contact: t.contact ? { id: t.contact.id, code: t.contact.code, name: t.contact.displayName, initials: initials(t.contact.displayName) } : null,
  owner: t.owner?.person?.fullName ?? null, ownerId: t.ownerId, outcome: t.outcome, nextAction: t.nextAction, nextActionAt: t.nextActionAt, refType: t.refType, refId: t.refId, appointmentId: t.appointmentId, opportunityId: t.opportunityId,
});
const inc = { contact: true, owner: { include: { person: true } } } as const;
const OPEN = { notIn: ['completed', 'cancelled'] as ('completed' | 'cancelled')[] };

// Việc liên hệ phải có outcome thật; no_response không được tính là đã liên hệ.
const OUTCOMES = ['done', 'contacted', 'no_response', 'declined', 'escalated', 'reference_added'] as const;
const CONTACT_KINDS = ['FIRST_CONTACT', 'CALL_FALLBACK', 'CARE_FOLLOWUP', 'RECALL_CONTACT', 'CONFIRM_APPOINTMENT'];

@Controller('tasks')
export class TaskController {
  @Get('today')
  @Can('task.read')
  async today(@Act() a: Actor) {
    const { start, end } = vnDayRange(vnDay());
    const scope = a.role === 'ADMIN' ? {} : { OR: [{ ownerId: a.userId }, { ownerId: null, status: 'open' as const }] };
    const tasks = await prisma.task.findMany({ where: { ...scope, status: OPEN }, include: inc, orderBy: [{ dueAt: { sort: 'asc', nulls: 'last' } }], take: 50 });
    const urgent = tasks.filter((t) => t.dueAt && t.dueAt.getTime() < Date.now() + 2 * 3600_000).length;
    const [appts, arrived, handovers] = await Promise.all([
      prisma.appointment.count({ where: { startsAt: { gte: start, lt: end }, status: { notIn: ['cancelled', 'declined', 'expired'] } } }),
      prisma.appointment.count({ where: { startsAt: { gte: start, lt: end }, status: { in: ['checked_in', 'in_progress', 'completed'] } } }),
      prisma.handover.findMany({ where: { toId: a.userId, status: 'sent' }, orderBy: { createdAt: 'desc' } }),
    ]);
    const froms = await prisma.user.findMany({ where: { id: { in: handovers.map((h) => h.fromId) } }, include: { person: true } });
    return {
      stats: { tasks: tasks.length, urgent, appointments: appts, arrived, pendingHandovers: handovers.length },
      tasks: tasks.map(taskRow),
      handovers: handovers.map((h) => ({ id: h.id, code: h.code, note: h.note, taskCount: h.taskIds.length, from: froms.find((f) => f.id === h.fromId)?.person.fullName ?? '—', createdAt: h.createdAt })),
    };
  }

  @Get()
  @Can('task.read')
  async list(@Act() a: Actor, @Query() q: any) {
    const where: any = { status: q.done === '1' ? undefined : OPEN };
    if (a.role !== 'ADMIN') where.OR = [{ ownerId: a.userId }, { ownerId: null, status: 'open' }];
    if (q.kind) where.kind = { in: String(q.kind).split(',') };
    return (await prisma.task.findMany({ where, include: inc, orderBy: { dueAt: { sort: 'asc', nulls: 'last' } }, take: 100 })).map(taskRow);
  }

  @Post()
  @Can('task.write')
  async create(@Act() a: Actor, @Body(zp(z.object({ title: z.string().trim().min(1).max(200), kind: z.string().max(40).default('GENERAL'), contactId: z.string().uuid().optional().nullable(), ownerId: z.string().uuid().optional().nullable(), dueAt: z.coerce.date().optional().nullable() }))) b: any) {
    const ownerId = a.role === 'ADMIN' ? b.ownerId ?? null : b.ownerId ?? a.userId;
    if (ownerId && ownerId !== a.userId && a.role !== 'ADMIN') {
      // Nhân viên chuyển việc cho bác sĩ/đồng nghiệp là hợp lệ; người nhận phải còn hoạt động.
      if (!(await prisma.user.count({ where: { id: ownerId, active: true } }))) throw bad('Người nhận không hợp lệ.');
    }
    const t = await prisma.task.create({ data: { code: await nextCode(prisma, 'CV'), title: b.title, kind: b.kind, contactId: b.contactId, ownerId, dueAt: b.dueAt, status: ownerId ? 'assigned' : 'open' }, include: inc });
    await audit(prisma, a, { action: 'task.create', entity: 'Task', entityId: t.id, reference: t.code });
    return taskRow(t);
  }

  /** Claim đồng thời: updateMany có điều kiện ownerId=null nên chỉ một người thắng (UC-NV-01). */
  @Post(':id/claim')
  @Can('task.write')
  async claim(@Act() a: Actor, @Param('id') id: string) {
    const r = await prisma.task.updateMany({ where: { id, ownerId: null, status: 'open' }, data: { ownerId: a.userId, status: 'assigned', version: { increment: 1 } } });
    if (!r.count) throw conflict('Việc này đã có người nhận.', 'ALREADY_CLAIMED');
    await audit(prisma, a, { action: 'task.claim', entity: 'Task', entityId: id });
    return { ok: true };
  }

  @Post(':id/complete')
  @Can('task.write')
  async complete(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ outcome: z.enum(OUTCOMES), note: z.string().trim().max(500).optional(), nextAction: z.string().trim().max(200).optional(), nextActionAt: z.coerce.date().optional(), version: z.number() }))) b: any) {
    const t = await prisma.task.findUnique({ where: { id } }); if (!t) throw notFound();
    if (a.role !== 'ADMIN' && t.ownerId !== a.userId) throw forbidden('Chỉ người được giao mới hoàn tất được việc này.');
    if (t.status === 'completed' || t.status === 'cancelled') throw conflict('Việc đã đóng.');
    if (CONTACT_KINDS.includes(t.kind) && b.outcome === 'done') throw bad('Việc liên hệ cần ghi kết quả thực tế: đã liên hệ / không liên lạc được / từ chối / chuyển bác sĩ.');
    if (b.outcome === 'no_response' && (!b.nextAction || !b.nextActionAt)) throw bad('Không liên hệ được phải có bước tiếp theo và thời điểm.');
    return prisma.$transaction(async (tx) => {
      const r = await tx.task.updateMany({ where: { id, version: b.version }, data: { status: 'completed', outcome: b.outcome, outcomeNote: b.note, nextAction: b.nextAction, nextActionAt: b.nextActionAt, doneBy: a.userId, doneAt: new Date(), version: { increment: 1 } } });
      if (!r.count) throw staleVersion();
      if (t.contactId && CONTACT_KINDS.includes(t.kind)) {
        await tx.activity.create({ data: { contactId: t.contactId, opportunityId: t.opportunityId, kind: 'call', summary: `${t.title}${b.note ? ': ' + b.note : ''}`, outcome: b.outcome === 'escalated' ? 'contacted' : b.outcome, actorId: a.userId, actorName: a.name } });
      }
      // Không liên hệ được: tạo lượt thử tiếp giữ nguyên trách nhiệm, không xoá dấu vết.
      if (b.outcome === 'no_response') {
        await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: t.kind, title: `${t.title} (thử lại)`, contactId: t.contactId, opportunityId: t.opportunityId, appointmentId: t.appointmentId, refType: t.refType, refId: t.refId, ownerId: t.ownerId, status: 'assigned', dueAt: b.nextActionAt, originAt: t.originAt } });
      }
      await audit(tx, a, { action: 'task.complete', entity: 'Task', entityId: id, reference: t.code, meta: { outcome: b.outcome } });
      return { ok: true };
    });
  }
}

@Controller('handovers')
export class HandoverController {
  /** Bàn giao cuối ca: chỉ chuyển owner khi người nhận xác nhận; deadline giữ nguyên (UAT-NV-08). */
  @Post()
  @Can('task.write')
  async create(@Act() a: Actor, @Body(zp(z.object({ toId: z.string().uuid(), note: z.string().trim().max(500).optional() }))) b: any) {
    if (b.toId === a.userId) throw bad('Không thể bàn giao cho chính mình.');
    const tasks = await prisma.task.findMany({ where: { ownerId: a.userId, status: OPEN }, select: { id: true } });
    const h = await prisma.handover.create({ data: { code: await nextCode(prisma, 'BGC'), fromId: a.userId, toId: b.toId, note: b.note, taskIds: tasks.map((t) => t.id) } });
    await audit(prisma, a, { action: 'handover.create', entity: 'Handover', entityId: h.id, reference: h.code, meta: { tasks: tasks.length } });
    return h;
  }

  @Post(':id/ack')
  @Can('task.write')
  async ack(@Act() a: Actor, @Param('id') id: string) {
    return prisma.$transaction(async (tx) => {
      const h = await tx.handover.findUnique({ where: { id } });
      if (!h || h.toId !== a.userId) throw notFound();
      if (h.status !== 'sent') throw conflict('Bàn giao đã được xử lý.');
      await tx.task.updateMany({ where: { id: { in: h.taskIds }, status: OPEN, ownerId: h.fromId }, data: { ownerId: a.userId, status: 'assigned' } });
      await tx.handover.update({ where: { id }, data: { status: 'acknowledged', ackAt: new Date() } });
      await audit(tx, a, { action: 'handover.ack', entity: 'Handover', entityId: id, reference: h.code });
      return { ok: true };
    });
  }
}
