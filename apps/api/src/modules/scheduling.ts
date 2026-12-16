import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Appointment, AppointmentStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { Act, Can, randomToken, sha256 } from '../core/auth';
import { prisma, nextCode, Tx } from '../core/db';
import { audit } from '../core/audit';
import { Actor, actorLabel, requireClinical } from '../core/rbac';
import { addDays, addMin, initials, maskPhone, vnDay, vnDayRange, vnHm, vnMinuteOfDay, vnWeekday, zp } from '../core/util';
import { bad, conflict, notFound, staleVersion } from '../core/errors';
import { oppEventTransition } from './crm';
import { notifyAppointment } from './notify';

export const TEMPLATE_VERSION_CONFIRM = 'confirm-v1';
export const TEMPLATE_VERSION_REMIND = 'remind-v1';
export const NOTICE_VERSION = 'privacy-2026-11';

export async function logEvent(tx: Tx, appt: { id: string; version: number }, from: AppointmentStatus | null, to: AppointmentStatus | null, actor: Actor | null, label?: string, reason?: string) {
  await tx.appointmentEvent.create({ data: { appointmentId: appt.id, fromStatus: from, toStatus: to, version: appt.version, actorId: actor?.userId, actorLabel: label ?? actor?.name, reason } });
}

/** Giữ nguồn lực: đặt trong transaction; exclusion constraint là chốt chặn cuối cùng cho race. */
export async function assertResourceAvailable(tx: Tx, resourceId: string, start: Date, end: Date) {
  const res = await tx.resource.findUnique({ where: { id: resourceId }, include: { availability: true } });
  if (!res || !res.active) throw bad('Nguồn lực không khả dụng.');
  const off = await tx.timeOff.count({ where: { resourceId, startsAt: { lt: end }, endsAt: { gt: start } } });
  if (off) throw conflict(`${res.name} đang nghỉ trong khung giờ này.`, 'RESOURCE_OFF');
  if (res.availability.length) {
    const wd = vnWeekday(start); const s = vnMinuteOfDay(start); const e = s + Math.round((end.getTime() - start.getTime()) / 60000);
    if (!res.availability.some((x) => x.weekday === wd && x.startMin <= s && x.endMin >= e)) throw conflict(`${res.name} không có lịch làm việc trong khung giờ này.`, 'OUTSIDE_HOURS');
  }
}

export async function holdResources(tx: Tx, appointmentId: string, ids: string[], start: Date, endWithBuffer: Date) {
  for (const resourceId of ids) {
    await assertResourceAvailable(tx, resourceId, start, endWithBuffer);
    await tx.resourceBooking.create({ data: { appointmentId, resourceId, startsAt: start, endsAt: endWithBuffer } });
  }
}

export const releaseResources = (tx: Tx, appointmentId: string) => tx.resourceBooking.updateMany({ where: { appointmentId, active: true }, data: { active: false } });

/** Tạo job theo version: job của version cũ bị huỷ và worker cũng kiểm tra lại lúc gửi (BR-016, UAT-SYS-03). */
export async function scheduleNotifications(tx: Tx, appt: Appointment, first: 'confirmation' | 'rescheduled' = 'confirmation') {
  await tx.notificationJob.updateMany({ where: { appointmentId: appt.id, status: { in: ['scheduled', 'queued'] }, apptVersion: { lt: appt.version } }, data: { status: 'cancelled', lastError: 'superseded' } });
  const now = Date.now();
  const jobs: { kind: string; at: Date; tv: string }[] = [{ kind: first, at: new Date(now), tv: TEMPLATE_VERSION_CONFIRM }];
  const r24 = appt.startsAt.getTime() - 24 * 3600_000; const r2 = appt.startsAt.getTime() - 2 * 3600_000;
  if (r24 > now) jobs.push({ kind: 'reminder_24h', at: new Date(r24), tv: TEMPLATE_VERSION_REMIND });
  // Lịch sát giờ: không dồn hai tin liên tiếp.
  if (r2 > now && r24 > now - 3600_000) jobs.push({ kind: 'reminder_2h', at: new Date(r2), tv: TEMPLATE_VERSION_REMIND });
  for (const j of jobs) {
    await tx.notificationJob.upsert({
      where: { dedupKey: `appt:${appt.id}:v${appt.version}:${j.kind}:sms` }, update: {},
      create: { dedupKey: `appt:${appt.id}:v${appt.version}:${j.kind}:sms`, appointmentId: appt.id, apptVersion: appt.version, contactId: appt.contactId, kind: j.kind, channel: 'sms', templateVersion: j.tv, scheduledFor: j.at },
    });
  }
}
export const cancelNotifications = (tx: Tx, appointmentId: string, why: string) =>
  tx.notificationJob.updateMany({ where: { appointmentId, status: { in: ['scheduled', 'queued'] } }, data: { status: 'cancelled', lastError: why } });

export async function buildChecklist(tx: Tx, appt: Appointment) {
  const tpl = await tx.formTemplate.findFirst({ where: { code: appt.type === 'FOLLOWUP' ? 'INTAKE_FOLLOWUP' : 'INTAKE_CONSULT', status: 'effective' }, orderBy: { version: 'desc' } })
    ?? await tx.formTemplate.findFirst({ where: { status: 'effective' }, orderBy: { version: 'desc' } });
  if (!tpl) return;
  for (const i of tpl.checklist as any[]) {
    await tx.checklistItem.upsert({ where: { appointmentId_key: { appointmentId: appt.id, key: i.key } }, update: {}, create: { appointmentId: appt.id, key: i.key, label: i.label, hint: i.hint, scope: i.scope, templateVer: tpl.version } });
  }
}

/** limited: chỉ mở đúng lịch này, không mở hồ sơ và không dùng để liên kết tài khoản. */
export async function issueLink(tx: Tx, contactId: string, appointmentId: string | null, days = 30, limited = false) {
  const token = randomToken();
  await tx.linkToken.create({ data: { tokenHash: sha256(token), contactId, appointmentId, limited, expiresAt: addDays(new Date(), days) } });
  return token;
}

/** Slot khả dụng cho một ngày: chỉ giờ, không lộ thông tin khách khác. */
export async function availableSlots(day: string, durationMin: number, bufferMin: number, doctorId?: string) {
  const { start, end } = vnDayRange(day);
  const doctors = await prisma.resource.findMany({ where: { kind: 'DOCTOR', active: true, ...(doctorId ? { id: doctorId } : {}) }, include: { availability: true } });
  const [booked, offs] = await Promise.all([
    prisma.resourceBooking.findMany({ where: { active: true, resourceId: { in: doctors.map((d) => d.id) }, startsAt: { lt: end }, endsAt: { gt: start } } }),
    prisma.timeOff.findMany({ where: { resourceId: { in: doctors.map((d) => d.id) }, startsAt: { lt: end }, endsAt: { gt: start } } }),
  ]);
  const earliest = addMin(new Date(), 120);
  const free = new Set<string>();
  for (const d of doctors) {
    for (const av of d.availability.filter((x) => x.weekday === vnWeekday(new Date(start.getTime() + 12 * 3600_000)))) {
      // Thời gian đệm cũng phải nằm trong giờ làm, khớp kiểm tra khi xác nhận lịch.
      for (let m = av.startMin; m + durationMin + bufferMin <= av.endMin; m += 30) {
        const s = addMin(start, m); const e = addMin(s, durationMin + bufferMin);
        if (s < earliest) continue;
        const clash = booked.some((b) => b.resourceId === d.id && b.startsAt < e && b.endsAt > s) || offs.some((o) => o.resourceId === d.id && o.startsAt < e && o.endsAt > s);
        if (!clash) free.add(vnHm(s));
      }
    }
  }
  return [...free].sort();
}

export async function confirmCore(tx: Tx, a: Actor, id: string, b: { version: number; doctorId: string; roomId?: string | null; startsAt?: Date; site?: string | null }) {
  const appt = await tx.appointment.findUnique({ where: { id }, include: { service: true } });
  if (!appt) throw notFound();
  if (appt.version !== b.version) throw staleVersion();
  if (appt.status !== 'requested') throw conflict('Chỉ yêu cầu đang chờ mới được xác nhận.', 'BAD_STATE');
  if (appt.type === 'SERVICE') throw conflict('Lịch dịch vụ/mổ phải đi qua kế hoạch được bác sĩ duyệt, không xác nhận từ yêu cầu.', 'CLINICAL_GATE');
  const start = b.startsAt ?? appt.startsAt;
  if (start < new Date()) throw bad('Không thể xác nhận lịch ở quá khứ.');
  const dur = appt.service?.durationMin ?? Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60000);
  const end = addMin(start, dur);
  const endBuf = addMin(end, appt.service?.bufferMin ?? 0);
  const doctor = await tx.resource.findFirst({ where: { id: b.doctorId, kind: 'DOCTOR' } });
  if (!doctor) throw bad('Bác sĩ không hợp lệ.');
  await holdResources(tx, id, [b.doctorId, ...(b.roomId ? [b.roomId] : [])], start, endBuf);
  const updated = await tx.appointment.update({ where: { id }, data: { status: 'confirmed', startsAt: start, endsAt: end, doctorId: b.doctorId, roomId: b.roomId, site: b.site ?? appt.site, version: { increment: 1 } } });
  await logEvent(tx, updated, 'requested', 'confirmed', a);
  await buildChecklist(tx, updated);
  await scheduleNotifications(tx, updated);
  await oppEventTransition(tx, appt.opportunityId, a.userId);
  await tx.task.updateMany({ where: { appointmentId: id, kind: 'CONFIRM_APPOINTMENT', status: { notIn: ['completed', 'cancelled'] } }, data: { status: 'completed', outcome: 'done', doneBy: a.userId, doneAt: new Date() } });
  await audit(tx, a, { action: 'appointment.confirm', entity: 'Appointment', entityId: id, reference: appt.code, version: updated.version });
  return updated;
}

const ACTIVE: AppointmentStatus[] = ['requested', 'confirmed', 'checked_in', 'in_progress', 'completed', 'no_show'];

function row(x: any) {
  const items = x.checklist ?? [];
  const adm = items.filter((i: any) => i.scope === 'ADMINISTRATIVE'); const cl = items.filter((i: any) => i.scope === 'CLINICAL');
  const done = (i: any) => i.status === 'verified' || i.status === 'not_applicable';
  return {
    id: x.id, code: x.code, type: x.type, status: x.status, version: x.version, startsAt: x.startsAt, endsAt: x.endsAt, hm: vnHm(x.startsAt), doctorId: x.doctorId, roomId: x.roomId, site: x.site, source: x.source, note: x.note,
    service: x.service?.name ?? null, customerConfirmedAt: x.customerConfirmedAt,
    contact: x.contact ? { id: x.contact.id, code: x.contact.code, name: x.contact.displayName, initials: initials(x.contact.displayName), phone: maskPhone(x.contact.phone) } : null,
    readiness: {
      administrative: !adm.length ? 'none' : adm.every(done) ? 'reviewed' : 'pending',
      clinical: !cl.length ? 'none' : cl.every(done) ? 'approved' : cl.some((i: any) => i.status === 'needs_information') ? 'needs_review' : 'pending',
    },
    pendingChange: x.changes?.find((c: any) => c.status === 'pending') ? { id: x.changes.find((c: any) => c.status === 'pending').id, code: x.changes.find((c: any) => c.status === 'pending').code, proposedStart: x.changes.find((c: any) => c.status === 'pending').proposedStart, note: x.changes.find((c: any) => c.status === 'pending').note } : null,
  };
}
const INC = { contact: true, service: true, checklist: true, changes: true } satisfies Prisma.AppointmentInclude;

const createSchema = z.object({
  contactId: z.string().uuid(), opportunityId: z.string().uuid().optional().nullable(), serviceId: z.string().uuid().optional().nullable(),
  type: z.enum(['CONSULT', 'FOLLOWUP']).default('CONSULT'), startsAt: z.coerce.date(), doctorId: z.string().uuid(), roomId: z.string().uuid().optional().nullable(),
  note: z.string().max(300).optional().nullable(), site: z.string().max(100).optional().nullable(), walkIn: z.boolean().default(false),
});

@Controller('schedule')
export class ScheduleController {
  @Get('resources')
  @Can('schedule.read')
  async resources() {
    return prisma.resource.findMany({ where: { active: true }, orderBy: [{ kind: 'asc' }, { name: 'asc' }], select: { id: true, kind: true, name: true, userId: true } });
  }

  @Get('day')
  @Can('schedule.read')
  async day(@Act() a: Actor, @Query('date') date?: string) {
    const day = date ?? vnDay();
    const { start, end } = vnDayRange(day);
    const where: Prisma.AppointmentWhereInput = { startsAt: { gte: start, lt: end }, status: { in: ACTIVE } };
    const [rows, resources, off, pendingAny] = await Promise.all([
      prisma.appointment.findMany({ where, include: INC, orderBy: { startsAt: 'asc' } }),
      prisma.resource.findMany({ where: { active: true }, orderBy: [{ kind: 'asc' }, { name: 'asc' }], select: { id: true, kind: true, name: true } }),
      prisma.timeOff.findMany({ where: { startsAt: { lt: end }, endsAt: { gt: start } } }),
      prisma.appointment.findMany({ where: { status: 'requested', startsAt: { gte: new Date() } }, include: INC, orderBy: { startsAt: 'asc' }, take: 30 }),
    ]);
    return { day, resources, timeOff: off, appointments: rows.map(row), pendingRequests: pendingAny.map(row) };
  }

  @Get('changes')
  @Can('schedule.read')
  async changes() {
    const rows = await prisma.changeRequest.findMany({ where: { status: 'pending' }, include: { appointment: { include: { contact: true } } }, orderBy: { createdAt: 'asc' } });
    return rows.map((c) => ({ id: c.id, code: c.code, proposedStart: c.proposedStart, note: c.note, requestedBy: c.requestedBy, appointment: { id: c.appointment.id, code: c.appointment.code, startsAt: c.appointment.startsAt, version: c.appointment.version, doctorId: c.appointment.doctorId, roomId: c.appointment.roomId, contactName: c.appointment.contact.displayName } }));
  }

  @Get('appointments/:id')
  @Can('schedule.read')
  async detail(@Act() a: Actor, @Param('id') id: string) {
    const x = await prisma.appointment.findUnique({ where: { id }, include: { ...INC, events: { orderBy: { at: 'asc' } }, encounter: true, notifications: { orderBy: { scheduledFor: 'asc' } }, submissions: { orderBy: { revision: 'desc' }, include: { template: true } } } });
    if (!x) throw notFound();
    const clinicalVisible = a.isDoctor;
    return {
      ...row(x), events: x.events,
      checklist: x.checklist.map((i) => ({ id: i.id, key: i.key, label: i.label, hint: i.hint, scope: i.scope, status: i.status, actorName: i.actorName, actedAt: i.actedAt, evidence: i.scope === 'CLINICAL' && !clinicalVisible ? null : i.evidence })),
      encounter: x.encounter ? { id: x.encounter.id, code: x.encounter.code, status: x.encounter.status, checkedInAt: x.encounter.checkedInAt } : null,
      notifications: x.notifications.map((n) => ({ id: n.id, kind: n.kind, channel: n.channel, status: n.status, scheduledFor: n.scheduledFor, apptVersion: n.apptVersion, lastError: n.lastError })),
      submissions: x.submissions.map((s) => ({ id: s.id, revision: s.revision, status: s.status, answers: s.answers, createdAt: s.createdAt, templateVersion: s.template.version, submittedVia: s.submittedVia })),
    };
  }

  @Post('appointments')
  @Can('schedule.write')
  async create(@Act() a: Actor, @Body(zp(createSchema)) b: z.infer<typeof createSchema>) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.contact.findFirst({ where: { id: b.contactId, mergedIntoId: null } }); if (!c) throw notFound();
      if (b.startsAt < addMin(new Date(), b.walkIn ? -30 : 0)) throw bad('Không thể đặt lịch ở quá khứ.');
      const svc = b.serviceId ? await tx.service.findUnique({ where: { id: b.serviceId } }) : null;
      const end = addMin(b.startsAt, svc?.durationMin ?? 30);
      const appt = await tx.appointment.create({ data: { code: await nextCode(tx, 'LH'), contactId: b.contactId, opportunityId: b.opportunityId, serviceId: b.serviceId, type: b.type, startsAt: b.startsAt, endsAt: end, source: b.walkIn ? 'Trực tiếp' : 'Nội bộ', note: b.note, site: b.site, status: 'requested' } });
      await logEvent(tx, appt, null, 'requested', a);
      const conf = await confirmCore(tx, a, appt.id, { version: appt.version, doctorId: b.doctorId, roomId: b.roomId, startsAt: b.startsAt });
      if (b.walkIn) await checkInCore(tx, a, conf.id, conf.version);
      return { id: appt.id, code: appt.code };
    });
  }

  @Post('appointments/:id/confirm')
  @Can('schedule.write')
  async confirm(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number(), doctorId: z.string().uuid(), roomId: z.string().uuid().nullable().optional(), startsAt: z.coerce.date().optional(), site: z.string().max(100).nullable().optional() }))) b: any) {
    const u = await prisma.$transaction((tx) => confirmCore(tx, a, id, b));
    return { id: u.id, status: u.status, version: u.version };
  }

  @Post('appointments/:id/decline')
  @Can('schedule.write')
  async decline(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number(), reason: z.string().trim().min(1).max(300) }))) b: any) {
    return prisma.$transaction(async (tx) => {
      const appt = await tx.appointment.findUnique({ where: { id } }); if (!appt) throw notFound();
      if (appt.status !== 'requested') throw conflict('Chỉ yêu cầu đang chờ mới được từ chối.');
      const r = await tx.appointment.updateMany({ where: { id, version: b.version }, data: { status: 'declined', cancelReason: b.reason, version: { increment: 1 } } });
      if (!r.count) throw staleVersion();
      await logEvent(tx, { id, version: b.version + 1 }, 'requested', 'declined', a, undefined, b.reason);
      await tx.task.updateMany({ where: { appointmentId: id, kind: 'CONFIRM_APPOINTMENT', status: { notIn: ['completed', 'cancelled'] } }, data: { status: 'cancelled' } });
      await notifyAppointment(tx, { ...appt, version: b.version + 1 }, 'declined');
      await audit(tx, a, { action: 'appointment.decline', entity: 'Appointment', entityId: id, reference: appt.code, reason: b.reason });
      return { ok: true };
    });
  }

  @Post('appointments/:id/cancel')
  @Can('schedule.write')
  async cancel(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number(), reason: z.string().trim().min(1).max(300) }))) b: any) {
    return prisma.$transaction((tx) => cancelCore(tx, a, id, b.version, b.reason));
  }

  @Post('appointments/:id/check-in')
  @Can('schedule.write')
  async checkIn(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number() }))) b: any) {
    return prisma.$transaction((tx) => checkInCore(tx, a, id, b.version));
  }

  @Post('appointments/:id/no-show')
  @Can('schedule.write')
  async noShow(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number(), reason: z.string().trim().max(300).optional() }))) b: any) {
    return prisma.$transaction(async (tx) => {
      const appt = await tx.appointment.findUnique({ where: { id } }); if (!appt) throw notFound();
      if (appt.status !== 'confirmed') throw conflict('Chỉ lịch đã xác nhận mới ghi vắng mặt được.');
      if (appt.startsAt > new Date()) throw bad('Chưa tới giờ hẹn, chưa thể ghi vắng mặt.');
      const r = await tx.appointment.updateMany({ where: { id, version: b.version }, data: { status: 'no_show', version: { increment: 1 } } });
      if (!r.count) throw staleVersion();
      await releaseResources(tx, id); await cancelNotifications(tx, id, 'no_show');
      await logEvent(tx, { id, version: b.version + 1 }, 'confirmed', 'no_show', a, undefined, b.reason);
      // Tái khám no-show không tự kết thúc theo dõi (BR-042): recall vẫn mở, tạo việc liên hệ.
      const rec = await tx.recall.findFirst({ where: { appointmentId: id } });
      if (rec) {
        await tx.recall.update({ where: { id: rec.id }, data: { status: 'open', lastOutcome: 'no_show', nextAction: 'Liên hệ đặt lại tái khám', appointmentId: null, version: { increment: 1 } } });
        await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'RECALL_CONTACT', title: `Liên hệ lại sau no-show ${rec.code}`, contactId: appt.contactId, refType: 'recall', refId: rec.id, ownerId: rec.ownerId, status: rec.ownerId ? 'assigned' : 'open', dueAt: addDays(new Date(), 1) } });
      }
      await audit(tx, a, { action: 'appointment.no_show', entity: 'Appointment', entityId: id, reference: appt.code });
      return { ok: true };
    });
  }

  @Post('appointments/:id/change-request')
  @Can('schedule.write')
  async newChange(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ proposedStart: z.coerce.date(), note: z.string().max(300).optional() }))) b: any) {
    return prisma.$transaction((tx) => createChange(tx, id, b.proposedStart, b.note, a.name));
  }

  /** Đổi lịch: giữ lịch cũ tới khi quyết định; đặt chỗ mới cùng transaction (BR-009). */
  @Post('changes/:id/decide')
  @Can('schedule.write')
  async decide(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ accept: z.boolean(), startsAt: z.coerce.date().optional(), reason: z.string().trim().max(300).optional() }))) b: any) {
    return prisma.$transaction(async (tx) => {
      const c = await tx.changeRequest.findUnique({ where: { id }, include: { appointment: { include: { service: true } } } });
      if (!c) throw notFound();
      if (c.status !== 'pending') throw conflict('Yêu cầu đã được xử lý.');
      if (!b.accept) {
        await tx.changeRequest.update({ where: { id }, data: { status: 'rejected', decidedBy: a.userId, decidedAt: new Date(), reason: b.reason } });
        await audit(tx, a, { action: 'appointment.change_rejected', entity: 'ChangeRequest', entityId: id, reference: c.code, reason: b.reason });
        return { ok: true };
      }
      const appt = c.appointment;
      if (appt.status !== 'confirmed' && appt.status !== 'requested') throw conflict('Lịch này không còn đổi được.');
      const start = b.startsAt ?? c.proposedStart; if (!start) throw bad('Cần giờ mới.');
      if (start < new Date()) throw bad('Không thể đổi về quá khứ.');
      const dur = Math.round((appt.endsAt.getTime() - appt.startsAt.getTime()) / 60000);
      const end = addMin(start, dur); const endBuf = addMin(end, appt.service?.bufferMin ?? 0);
      if (appt.status === 'confirmed') {
        await releaseResources(tx, appt.id);
        await holdResources(tx, appt.id, [appt.doctorId, appt.roomId].filter(Boolean) as string[], start, endBuf);
      }
      const u = await tx.appointment.update({ where: { id: appt.id }, data: { startsAt: start, endsAt: end, version: { increment: 1 } } });
      await logEvent(tx, u, u.status, u.status, a, undefined, `Đổi lịch ${c.code}`);
      if (u.status === 'confirmed') await scheduleNotifications(tx, u, 'rescheduled');
      await tx.changeRequest.update({ where: { id }, data: { status: 'accepted', decidedBy: a.userId, decidedAt: new Date(), reason: b.reason } });
      await audit(tx, a, { action: 'appointment.change_accepted', entity: 'Appointment', entityId: appt.id, reference: c.code, version: u.version });
      return { ok: true, version: u.version };
    });
  }

  @Post('appointments/:id/link')
  @Can('schedule.write')
  async link(@Act() a: Actor, @Param('id') id: string) {
    const appt = await prisma.appointment.findUnique({ where: { id } }); if (!appt) throw notFound();
    const token = await prisma.$transaction(async (tx) => {
      await tx.linkToken.updateMany({ where: { appointmentId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      const t = await issueLink(tx, appt.contactId, id);
      await audit(tx, a, { action: 'link.issue', entity: 'Appointment', entityId: id, reference: appt.code });
      return t;
    });
    return { path: `/k/${token}` };
  }

  // ---- Chuẩn bị ----
  @Post('checklist/:id')
  @Can('prep.review', 'clinical.act')
  async reviewItem(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ status: z.enum(['verified', 'needs_information', 'not_applicable', 'pending']), evidence: z.string().trim().max(300).optional() }))) b: any) {
    return prisma.$transaction(async (tx) => {
      const i = await tx.checklistItem.findUnique({ where: { id }, include: { appointment: true } }); if (!i) throw notFound();
      // Tách quyền: nhân viên chỉ mục hành chính; phần chuyên môn do bác sĩ, dự phòng phải có lý do.
      if (i.scope === 'CLINICAL') requireClinical(a);
      if (b.status === 'not_applicable' && !b.evidence) throw bad('Đánh dấu không áp dụng cần lý do.');
      if (b.status === 'needs_information' && !b.evidence) throw bad('Ghi rõ phần còn thiếu.');
      await tx.checklistItem.update({ where: { id }, data: { status: b.status, evidence: b.evidence, actorId: a.userId, actorName: actorLabel(a), actedAt: new Date() } });
      if (b.status === 'needs_information') {
        await tx.task.upsert({
          where: { dedupKey: `checklist:${id}:missing` }, update: { status: 'assigned' },
          create: { code: await nextCode(tx, 'CV'), kind: 'PREP_MISSING', title: `Bổ sung: ${i.label}`, contactId: i.appointment.contactId, appointmentId: i.appointmentId, ownerId: a.role === 'STAFF' ? a.userId : null, status: a.role === 'STAFF' ? 'assigned' : 'open', dueAt: i.appointment.startsAt, dedupKey: `checklist:${id}:missing` },
        });
      }
      await audit(tx, a, { action: 'checklist.review', entity: 'ChecklistItem', entityId: id, reference: i.appointment.code, meta: { key: i.key, status: b.status } });
      return { ok: true };
    });
  }
}

export async function createChange(tx: Tx, appointmentId: string, proposedStart: Date | null, note: string | undefined, by: string) {
  const appt = await tx.appointment.findUnique({ where: { id: appointmentId } }); if (!appt) throw notFound();
  if (!['requested', 'confirmed'].includes(appt.status)) throw conflict('Lịch này không còn đổi được.');
  if (await tx.changeRequest.count({ where: { appointmentId, status: 'pending' } })) throw conflict('Đã có yêu cầu đổi lịch đang chờ xử lý.');
  const c = await tx.changeRequest.create({ data: { code: await nextCode(tx, 'DL'), appointmentId, proposedStart, note, requestedBy: by } });
  await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'CHANGE_REQUEST', title: `Xử lý xin đổi lịch ${appt.code}`, contactId: appt.contactId, appointmentId, status: 'open', dueAt: addMin(new Date(), 120) } });
  return { id: c.id, code: c.code };
}

export async function cancelCore(tx: Tx, a: Actor | null, id: string, version: number, reason: string, label?: string) {
  const appt = await tx.appointment.findUnique({ where: { id } }); if (!appt) throw notFound();
  if (!['requested', 'confirmed'].includes(appt.status)) throw conflict('Lịch ở trạng thái này không thể huỷ.');
  const r = await tx.appointment.updateMany({ where: { id, version }, data: { status: 'cancelled', cancelReason: reason, version: { increment: 1 } } });
  if (!r.count) throw staleVersion();
  await releaseResources(tx, id); await cancelNotifications(tx, id, 'appointment_cancelled');
  await tx.changeRequest.updateMany({ where: { appointmentId: id, status: 'pending' }, data: { status: 'withdrawn' } });
  await logEvent(tx, { id, version: version + 1 }, appt.status, 'cancelled', a, label, reason);
  await tx.task.updateMany({ where: { appointmentId: id, kind: { in: ['CONFIRM_APPOINTMENT', 'CHANGE_REQUEST', 'PREP_MISSING'] }, status: { notIn: ['completed', 'cancelled'] } }, data: { status: 'cancelled' } });
  // Có recall: quay lại mở, không mất nhu cầu tái khám.
  const rec = await tx.recall.findFirst({ where: { appointmentId: id } });
  if (rec) {
    await tx.recall.update({ where: { id: rec.id }, data: { status: 'open', lastOutcome: 'cancelled', nextAction: 'Liên hệ đặt lại tái khám', appointmentId: null, version: { increment: 1 } } });
    await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'RECALL_CONTACT', title: `Liên hệ lại sau khi huỷ ${rec.code}`, contactId: appt.contactId, refType: 'recall', refId: rec.id, ownerId: rec.ownerId, status: rec.ownerId ? 'assigned' : 'open', dueAt: addDays(new Date(), 1) } });
  }
  await notifyAppointment(tx, { ...appt, version: version + 1 }, 'cancelled');
  await audit(tx, a, { action: 'appointment.cancel', entity: 'Appointment', entityId: id, reference: appt.code, reason });
  return { ok: true };
}

/** Check-in: chỉ tạo attendance và hàng đợi; không sinh thu tiền/chăm sóc (BR-010, UAT-NV-04). */
export async function checkInCore(tx: Tx, a: Actor, id: string, version: number) {
  const appt = await tx.appointment.findUnique({ where: { id } }); if (!appt) throw notFound();
  if (appt.status !== 'confirmed') throw conflict('Chỉ lịch đã xác nhận mới check-in được.');
  const r = await tx.appointment.updateMany({ where: { id, version }, data: { status: 'checked_in', version: { increment: 1 } } });
  if (!r.count) throw staleVersion();
  const res = appt.doctorId ? await tx.resource.findUnique({ where: { id: appt.doctorId } }) : null;
  const enc = await tx.encounter.create({ data: { code: await nextCode(tx, 'LK'), appointmentId: id, contactId: appt.contactId, doctorId: res?.userId, checkedInBy: a.userId } });
  await logEvent(tx, { id, version: version + 1 }, 'confirmed', 'checked_in', a);
  await oppEventTransition(tx, appt.opportunityId, a.userId);
  await cancelNotifications(tx, id, 'checked_in');
  await audit(tx, a, { action: 'appointment.check_in', entity: 'Appointment', entityId: id, reference: appt.code });
  return { ok: true, encounterId: enc.id };
}
