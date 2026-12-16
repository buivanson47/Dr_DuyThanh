import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { Act, Can, Clinical } from '../core/auth';
import { prisma, nextCode, Tx } from '../core/db';
import { audit } from '../core/audit';
import { Actor, actorLabel, requireClinical } from '../core/rbac';
import { addDays, initials, vnDay, vnDayRange, vnHm, zp } from '../core/util';
import { bad, conflict, forbidden, notFound, staleVersion } from '../core/errors';
import { doctorFilter, doctorResourceId } from '../core/scope';
import { logEvent } from './scheduling';

const person = (c: any) => c ? { id: c.id, code: c.code, name: c.displayName, initials: initials(c.displayName) } : null;
const OPEN = { notIn: ['completed', 'cancelled'] as ('completed' | 'cancelled')[] };

/** Requirements mặc định của đợt dịch vụ: mỗi gate độc lập, paid/check-in không thay được. */
export const DEFAULT_REQS = [
  { key: 'source', label: 'Đối chiếu thông tin nguồn', hint: 'Dữ liệu tự khai cần kiểm chứng', scope: 'CLINICAL', status: 'pending' },
  { key: 'decision', label: 'Quyết định chuyên môn', hint: 'Bác sĩ có thẩm quyền duyệt tại nguồn hồ sơ', scope: 'CLINICAL', status: 'pending' },
  { key: 'consent', label: 'Đồng thuận đúng mục đích', hint: 'Cần có phiên bản theo quy trình', scope: 'OPERATIONAL', status: 'pending' },
  { key: 'facility', label: 'Điều kiện cơ sở / nguồn lực', hint: 'Điều phối xác nhận sau clinical approval', scope: 'OPERATIONAL', status: 'pending' },
];

/** Admin mở được mọi lần khám (UAT-BS-01); Admin vận hành cần lý do ở route, mọi lần xem đều có audit. */
async function getEncounter(id: string) {
  const e = await prisma.encounter.findUnique({ where: { id }, include: { appointment: true, contact: true } });
  if (!e) throw notFound();
  return e;
}

/** Sinh task chăm sóc đúng một lần theo event/plan version (BR-014). */
export async function generateCareTasks(tx: Tx, a: Actor, episodeId: string, planVersion: number, contactId: string, followerId: string | null, steps: any[], from: Date) {
  for (const s of steps) {
    await tx.task.upsert({
      where: { dedupKey: `care:${episodeId}:v${planVersion}:${s.key}` }, update: {},
      create: { code: await nextCode(tx, 'CV'), kind: 'CARE_FOLLOWUP', title: s.title, contactId, refType: 'episode', refId: episodeId, ownerId: followerId, status: followerId ? 'assigned' : 'open', dueAt: addDays(from, Number(s.offsetDays)), dedupKey: `care:${episodeId}:v${planVersion}:${s.key}` },
    });
  }
}

@Controller('doctor')
export class DoctorController {
  @Get('today')
  @Can('clinical.act')
  async today(@Act() a: Actor) {
    const res = a.isDoctor ? await doctorResourceId(a.userId) : null;
    const { start, end } = vnDayRange(vnDay());
    const [appts, queue, cases, plans, missing, recalls] = await Promise.all([
      prisma.appointment.findMany({ where: { ...(a.isDoctor ? { doctorId: res ?? '__' } : {}), startsAt: { gte: start, lt: end }, status: { in: ['confirmed', 'checked_in', 'in_progress', 'completed'] } }, include: { contact: true, checklist: true }, orderBy: { startsAt: 'asc' } }),
      prisma.encounter.findMany({ where: { ...doctorFilter(a), status: { in: ['waiting', 'in_progress'] } }, include: { contact: true, appointment: { include: { checklist: true } } }, orderBy: { checkedInAt: 'asc' } }),
      prisma.clinicalCase.findMany({ where: { ...(a.isDoctor ? { assigneeId: a.userId } : {}), status: { in: ['new', 'awaiting_ack'] } }, include: { contact: true }, orderBy: { createdAt: 'asc' } }),
      prisma.serviceEpisode.findMany({ where: { ...doctorFilter(a), clinicalStatus: 'pending_clinical_review' }, include: { contact: true } }),
      prisma.task.findMany({ where: { ...(a.isDoctor ? { ownerId: a.userId } : {}), kind: 'RECORD_MISSING', status: OPEN }, include: { contact: true }, orderBy: { dueAt: 'asc' } }),
      prisma.recall.findMany({ where: { ...doctorFilter(a), status: 'open' }, include: { contact: true }, orderBy: { dueAt: 'asc' }, take: 20 }),
    ]);
    return {
      stats: { appointments: appts.length, arrived: queue.length, casesAwaitingAck: cases.length, missingRecords: missing.length },
      queue: queue.map((e) => ({ id: e.id, code: e.code, status: e.status, checkedInAt: e.checkedInAt, appointmentId: e.appointmentId, type: e.appointment.type, hm: vnHm(e.appointment.startsAt), contact: person(e.contact), recordRef: e.recordRef, pendingClinical: e.appointment.checklist.filter((i) => i.scope === 'CLINICAL' && i.status !== 'verified' && i.status !== 'not_applicable').length, pendingAdmin: e.appointment.checklist.filter((i) => i.scope === 'ADMINISTRATIVE' && i.status !== 'verified' && i.status !== 'not_applicable').length })),
      schedule: appts.map((x) => ({ id: x.id, code: x.code, hm: vnHm(x.startsAt), type: x.type, status: x.status, contact: person(x.contact) })),
      cases: cases.map((c) => ({ id: c.id, code: c.code, status: c.status, createdAt: c.createdAt, contact: person(c.contact) })),
      plans: plans.map((p) => ({ id: p.id, code: p.code, contact: person(p.contact) })),
      missing: missing.map((t) => ({ id: t.id, code: t.code, title: t.title, dueAt: t.dueAt, version: t.version, contact: person(t.contact), overdue: !!t.dueAt && t.dueAt < new Date(), refId: t.refId })),
      recalls: recalls.map((r) => ({ id: r.id, code: r.code, dueAt: r.dueAt, lastOutcome: r.lastOutcome, nextAction: r.nextAction, contact: person(r.contact) })),
    };
  }

  @Get('encounters')
  @Can('clinical.act')
  async encounters(@Act() a: Actor) {
    const rows = await prisma.encounter.findMany({ where: doctorFilter(a), include: { contact: true, appointment: true }, orderBy: { checkedInAt: 'desc' }, take: 50 });
    return rows.map((e) => ({ id: e.id, code: e.code, status: e.status, handoff: e.handoff, recordRef: e.recordRef, checkedInAt: e.checkedInAt, startedAt: e.startedAt, contact: person(e.contact), appointmentCode: e.appointment.code, type: e.appointment.type }));
  }

  @Get('encounters/:id')
  @Can('clinical.act')
  async encounter(@Act() a: Actor, @Param('id') id: string) {
    const e = await getEncounter(id);
    const [checklist, history, submission] = await Promise.all([
      prisma.checklistItem.findMany({ where: { appointmentId: e.appointmentId }, orderBy: { scope: 'asc' } }),
      prisma.encounter.findMany({ where: { contactId: e.contactId, id: { not: id } }, orderBy: { checkedInAt: 'desc' }, take: 10, select: { id: true, code: true, checkedInAt: true, recordRef: true, recordVersion: true, sourceSystem: true, status: true } }),
      prisma.formSubmission.findFirst({ where: { appointmentId: e.appointmentId }, orderBy: { revision: 'desc' }, include: { template: true } }),
    ]);
    return {
      id: e.id, code: e.code, status: e.status, handoff: e.handoff, sourceSystem: e.sourceSystem, recordRef: e.recordRef, recordVersion: e.recordVersion, checkedInAt: e.checkedInAt, startedAt: e.startedAt, completedAt: e.completedAt,
      appointment: { id: e.appointment.id, code: e.appointment.code, type: e.appointment.type, status: e.appointment.status, version: e.appointment.version, startsAt: e.appointment.startsAt, note: e.appointment.note },
      contact: { ...person(e.contact), verification: e.contact.verification }, checklist, history,
      submission: submission ? { revision: submission.revision, status: submission.status, answers: submission.answers, templateVersion: submission.template.version, createdAt: submission.createdAt, selfReported: true } : null,
    };
  }

  @Post('encounters/next')
  @Can('clinical.act')
  @Clinical()
  async next(@Act() a: Actor) {
    const e = await prisma.encounter.findFirst({ where: { ...doctorFilter(a), status: 'waiting' }, orderBy: { checkedInAt: 'asc' } });
    if (!e) throw conflict('Hàng đợi đang trống.', 'EMPTY_QUEUE');
    return this.accept(a, e.id);
  }

  @Post('encounters/:id/accept')
  @Can('clinical.act')
  @Clinical()
  async accept(@Act() a: Actor, @Param('id') id: string) {
    return prisma.$transaction(async (tx) => {
      const e = await tx.encounter.findUnique({ where: { id }, include: { appointment: true } });
      if (!e) throw notFound();
      if (e.status !== 'waiting') throw conflict('Lần khám đã được nhận.');
      const v = e.appointment.version + 1;
      await tx.encounter.update({ where: { id }, data: { status: 'in_progress', startedAt: new Date() } });
      await tx.appointment.update({ where: { id: e.appointmentId }, data: { status: 'in_progress', version: v } });
      await logEvent(tx, { id: e.appointmentId, version: v }, 'checked_in', 'in_progress', a);
      await audit(tx, a, { action: 'encounter.accept', entity: 'Encounter', entityId: id, reference: e.code });
      return { id };
    });
  }

  /** Chỉ lưu reference tới nguồn hồ sơ chính, không chép bệnh án (BR-043). */
  @Post('encounters/:id/reference')
  @Can('clinical.act')
  @Clinical()
  async reference(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ sourceSystem: z.string().trim().min(1).max(100), recordRef: z.string().trim().min(1).max(60), recordVersion: z.string().trim().max(30).optional() }))) b: any) {
    const e = await getEncounter(id);
    await prisma.$transaction(async (tx) => {
      await tx.encounter.update({ where: { id }, data: { ...b, handoff: 'reference_added' } });
      await tx.task.updateMany({ where: { refType: 'encounter', refId: id, kind: 'RECORD_MISSING', status: OPEN }, data: { status: 'completed', outcome: 'reference_added', doneBy: a.userId, doneAt: new Date() } });
      await audit(tx, a, { action: 'encounter.reference', entity: 'Encounter', entityId: id, reference: e.code, meta: { recordRef: b.recordRef, recordVersion: b.recordVersion } });
    });
    return { ok: true };
  }

  /** Hoàn tất lần khám; thiếu reference thì sinh việc tồn, không giả "đã bàn giao". Không phải service_completed. */
  @Post('encounters/:id/complete')
  @Can('clinical.act')
  @Clinical()
  async complete(@Act() a: Actor, @Param('id') id: string) {
    return prisma.$transaction(async (tx) => {
      const e = await tx.encounter.findUnique({ where: { id }, include: { appointment: true } });
      if (!e) throw notFound();
      if (e.status !== 'in_progress') throw conflict('Chỉ lần khám đang thực hiện mới hoàn tất được.');
      const v = e.appointment.version + 1;
      await tx.encounter.update({ where: { id }, data: { status: 'completed', completedAt: new Date() } });
      await tx.appointment.update({ where: { id: e.appointmentId }, data: { status: 'completed', version: v } });
      await logEvent(tx, { id: e.appointmentId, version: v }, 'in_progress', 'completed', a);
      if (!e.recordRef) {
        await tx.task.upsert({ where: { dedupKey: `encounter:${id}:record` }, update: {}, create: { code: await nextCode(tx, 'CV'), kind: 'RECORD_MISSING', title: `Cập nhật kết quả/reference ${e.code}`, contactId: e.contactId, refType: 'encounter', refId: id, ownerId: e.doctorId ?? a.userId, status: 'assigned', dueAt: addDays(new Date(), 1), dedupKey: `encounter:${id}:record` } });
      }
      await audit(tx, a, { action: 'encounter.complete', entity: 'Encounter', entityId: id, reference: e.code });
      return { ok: true, recordMissing: !e.recordRef };
    });
  }

  @Post('checklist/:id')
  @Can('clinical.act')
  @Clinical()
  async reviewClinical(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ status: z.enum(['verified', 'needs_information', 'not_applicable']), evidence: z.string().trim().max(300).optional() }))) b: any) {
    const i = await prisma.checklistItem.findUnique({ where: { id } }); if (!i) throw notFound();
    await prisma.checklistItem.update({ where: { id }, data: { status: b.status, evidence: b.evidence, actorId: a.userId, actorName: actorLabel(a), actedAt: new Date() } });
    await audit(prisma, a, { action: 'checklist.clinical_review', entity: 'ChecklistItem', entityId: id, meta: { key: i.key, status: b.status } });
    return { ok: true };
  }
}

/** Duyệt dự phòng của Admin vận hành được ghi nhận nhưng không mở cổng chuyên môn: chờ bác sĩ xác nhận (BR-004). */
const approvalValid = (e: { clinicalStatus: string; approvedVersion: number | null; planVersion: number; approvedAsBackup: boolean }) => e.clinicalStatus === 'approved' && e.approvedVersion === e.planVersion && !e.approvedAsBackup;
const withApprover = async <T extends { approvedBy: string | null }>(rows: T[]) => {
  const users = await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.approvedBy!).filter(Boolean) } }, include: { person: true } });
  return rows.map((r) => ({ ...r, approvedByName: users.find((u) => u.id === r.approvedBy)?.person.fullName ?? null }));
};

@Controller('episodes')
export class EpisodeController {
  private row(e: any) {
    return {
      id: e.id, code: e.code, status: e.status, clinicalStatus: e.clinicalStatus, planRef: e.planRef, planVersion: e.planVersion, approvedVersion: e.approvedVersion, approvedAt: e.approvedAt, site: e.site, decisionNote: e.decisionNote, requirements: e.requirements, completedAt: e.completedAt, doctorId: e.doctorId,
      contact: person(e.contact), service: e.service?.name ?? null, approvalValid: approvalValid(e), approvedAsBackup: e.approvedAsBackup, approvedByName: e.approvedByName ?? null,
      paid: e.quotes ? e.quotes.flatMap((q: any) => q.payments).filter((p: any) => p.status === 'received').reduce((s: bigint, p: any) => s + p.amount, 0n) : undefined,
      carePlan: e.carePlans?.find((p: any) => p.active) ?? null,
    };
  }
  private inc = { contact: true, service: true, quotes: { include: { payments: true } }, carePlans: true };

  @Get()
  @Can('clinical.read', 'care.work')
  async list(@Act() a: Actor) {
    return (await withApprover(await prisma.serviceEpisode.findMany({ include: this.inc, orderBy: { createdAt: 'desc' }, take: 50 }))).map((e) => this.row(e));
  }

  @Post()
  @Can('clinical.act')
  @Clinical()
  async create(@Act() a: Actor, @Body(zp(z.object({ contactId: z.string().uuid(), serviceId: z.string().uuid().optional().nullable(), planRef: z.string().trim().max(60).optional(), site: z.string().trim().max(100).optional() }))) b: any) {
    const e = await prisma.serviceEpisode.create({ data: { code: await nextCode(prisma, 'DV'), contactId: b.contactId, serviceId: b.serviceId, planRef: b.planRef, site: b.site, doctorId: a.isDoctor ? a.userId : (await prisma.user.findFirst({ where: { isDoctor: true, active: true } }))?.id, clinicalStatus: 'pending_clinical_review', requirements: DEFAULT_REQS } });
    await audit(prisma, a, { action: 'episode.create', entity: 'ServiceEpisode', entityId: e.id, reference: e.code });
    return e;
  }

  private async mine(a: Actor, id: string) {
    const e = await prisma.serviceEpisode.findUnique({ where: { id }, include: this.inc });
    if (!e) throw notFound();
    return e;
  }

  @Get(':id')
  @Can('clinical.read', 'care.work')
  async get(@Act() a: Actor, @Param('id') id: string) { return this.row((await withApprover([await this.mine(a, id)]))[0]); }

  /** Thay trọng yếu (cơ sở, kế hoạch): tăng planVersion, approval cũ mất hiệu lực (UAT-BS-04). */
  @Post(':id/change-plan')
  @Can('clinical.act')
  @Clinical()
  async change(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ site: z.string().trim().max(100).optional(), planRef: z.string().trim().max(60).optional(), reason: z.string().trim().min(3).max(300) }))) b: any) {
    const e = await this.mine(a, id);
    if (['completed', 'cancelled'].includes(e.status)) throw conflict('Đợt dịch vụ đã đóng.');
    await prisma.$transaction(async (tx) => {
      await tx.serviceEpisode.update({ where: { id }, data: { site: b.site ?? e.site, planRef: b.planRef ?? e.planRef, planVersion: { increment: 1 }, clinicalStatus: 'pending_clinical_review', approvedAsBackup: false, status: e.status === 'proposed' ? 'proposed' : 'awaiting_requirements', decisionNote: b.reason } });
      await audit(tx, a, { action: 'episode.plan_changed', entity: 'ServiceEpisode', entityId: id, reference: e.code, version: e.planVersion + 1, reason: b.reason });
    });
    return { ok: true };
  }

  @Post(':id/requirement')
  @Can('clinical.act', 'care.work')
  async req(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ key: z.string(), status: z.enum(['pending', 'verified']), evidence: z.string().trim().max(200).optional() }))) b: any) {
    const e = await this.mine(a, id);
    const list = e.requirements as any[]; const it = list.find((r) => r.key === b.key); if (!it) throw notFound();
    if (it.scope === 'CLINICAL') requireClinical(a);
    if (b.key === 'decision' && !a.isDoctor) throw forbidden('Quyết định chuyên môn đi qua bước duyệt của bác sĩ.');
    Object.assign(it, { status: b.status, evidence: b.evidence, actor: actorLabel(a), at: new Date() });
    const allOk = list.every((r) => r.status === 'verified');
    const approved = approvalValid(e);
    await prisma.serviceEpisode.update({ where: { id }, data: { requirements: list, status: allOk && approved && ['proposed', 'awaiting_requirements'].includes(e.status) ? 'ready_for_scheduling' : undefined } });
    await audit(prisma, a, { action: 'episode.requirement', entity: 'ServiceEpisode', entityId: id, reference: e.code, meta: { key: b.key, status: b.status } });
    return { ok: true };
  }

  /** Quyết định chuyên môn của bác sĩ; không phụ thuộc tiền cọc (UAT-BS-03). Admin vận hành: có lý do, ghi đúng người, không mở cổng (UAT-AD-02). */
  @Post(':id/decision')
  @Can('clinical.act')
  @Clinical()
  async decide(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ decision: z.enum(['approved', 'needs_information', 'not_approved']), note: z.string().trim().max(500).optional() }))) b: any) {
    const e = await this.mine(a, id);
    if (b.decision !== 'approved' && !b.note) throw bad('Cần ghi lý do.');
    const list = (e.requirements as any[]);
    const backup = !!a.backupUsed;
    const d = list.find((r) => r.key === 'decision');
    if (b.decision === 'approved' && d) Object.assign(d, backup ? { status: 'pending', actor: actorLabel(a), at: new Date() } : { status: 'verified', actor: a.name, at: new Date() });
    const allOk = list.every((r) => r.status === 'verified');
    await prisma.serviceEpisode.update({ where: { id }, data: {
      clinicalStatus: b.decision, decisionNote: b.note, requirements: list,
      approvedVersion: b.decision === 'approved' ? e.planVersion : null, approvedBy: b.decision === 'approved' ? a.userId : null, approvedAt: b.decision === 'approved' ? new Date() : null, approvedAsBackup: b.decision === 'approved' && backup,
      status: b.decision === 'approved' ? (allOk && !backup ? 'ready_for_scheduling' : 'awaiting_requirements') : b.decision === 'not_approved' ? 'postponed' : e.status,
    } });
    await audit(prisma, a, { action: 'episode.decision', entity: 'ServiceEpisode', entityId: id, reference: e.code, version: e.planVersion, reason: b.note, meta: { decision: b.decision } });
    if (b.decision === 'approved' && !backup) {
      await prisma.task.upsert({ where: { dedupKey: `episode:${id}:v${e.planVersion}:coord` }, update: {}, create: { code: await nextCode(prisma, 'CV'), kind: 'COORDINATE_SERVICE', title: `Điều phối nguồn lực ${e.code}`, contactId: e.contactId, refType: 'episode', refId: id, status: 'open', dueAt: addDays(new Date(), 1), dedupKey: `episode:${id}:v${e.planVersion}:coord` } });
    }
    return { ok: true };
  }

  /** service_completed: một event/plan version; retry không sinh task trùng (UAT-BS-05). */
  @Post(':id/complete')
  @Can('clinical.act')
  @Clinical()
  async complete(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ performedAt: z.coerce.date(), note: z.string().trim().max(300).optional() }))) b: any) {
    const e = await this.mine(a, id);
    if (!approvalValid(e)) throw conflict(e.approvedAsBackup ? 'Kế hoạch mới có duyệt dự phòng, cần bác sĩ xác nhận.' : 'Kế hoạch chưa được duyệt ở phiên bản hiện tại.', 'CLINICAL_GATE');
    if (!(e.requirements as any[]).every((r) => r.status === 'verified')) throw conflict('Còn điều kiện chưa đủ. Đã cọc hoặc check-in không thay được các điều kiện này.', 'REQUIREMENTS');
    return prisma.$transaction(async (tx) => {
      const exists = await tx.serviceCompletion.findUnique({ where: { episodeId_planVersion: { episodeId: id, planVersion: e.planVersion } } });
      if (!exists) {
        await tx.serviceCompletion.create({ data: { episodeId: id, planVersion: e.planVersion, actorId: a.userId, performedAt: b.performedAt, note: b.note } });
        await tx.serviceEpisode.update({ where: { id }, data: { status: 'completed', completedAt: b.performedAt, completedBy: a.userId } });
        await audit(tx, a, { action: 'episode.service_completed', entity: 'ServiceEpisode', entityId: id, reference: e.code, version: e.planVersion });
      }
      const plan = await tx.carePlan.findFirst({ where: { episodeId: id, active: true }, orderBy: { version: 'desc' } });
      if (plan) await generateCareTasks(tx, a, id, plan.version, e.contactId, plan.followerId, plan.steps as any[], b.performedAt);
      return { ok: true, duplicate: !!exists, tasksGenerated: !!plan };
    });
  }

  /** Kế hoạch chăm sóc do bác sĩ chốt theo ca; không có mốc 1-7-30 mặc định (BR-014). */
  @Post(':id/care-plan')
  @Can('clinical.act')
  @Clinical()
  async carePlan(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ instruction: z.string().trim().max(2000).optional(), followerId: z.string().uuid().nullable().optional(), released: z.boolean().default(false), steps: z.array(z.object({ key: z.string(), title: z.string().trim().min(1).max(150), offsetDays: z.number().int().min(0).max(730) })).min(1), recallDays: z.number().int().min(1).max(730).optional() }))) b: any) {
    const e = await this.mine(a, id);
    return prisma.$transaction(async (tx) => {
      const last = await tx.carePlan.findFirst({ where: { episodeId: id }, orderBy: { version: 'desc' } });
      const version = (last?.version ?? 0) + 1;
      await tx.carePlan.updateMany({ where: { episodeId: id, active: true }, data: { active: false } });
      if (last) {
        // Bản mới vô hiệu các task chưa làm của bản cũ.
        await tx.task.updateMany({ where: { refType: 'episode', refId: id, kind: 'CARE_FOLLOWUP', status: OPEN, dedupKey: { startsWith: `care:${id}:v${last.version}:` } }, data: { status: 'cancelled', outcomeNote: `Thay bằng kế hoạch v${version}` } });
      }
      const p = await tx.carePlan.create({ data: { episodeId: id, version, steps: b.steps, instruction: b.instruction, released: b.released && !a.backupUsed, followerId: b.followerId, approvedBy: a.userId } });
      if (e.status === 'completed' && e.completedAt) await generateCareTasks(tx, a, id, version, e.contactId, b.followerId ?? null, b.steps, e.completedAt);
      if (b.recallDays) {
        await tx.recall.create({ data: { code: await nextCode(tx, 'RC'), contactId: e.contactId, episodeId: id, doctorId: e.doctorId ?? a.userId, ownerId: b.followerId, dueAt: addDays(new Date(), b.recallDays), planRef: `${e.code} · Kế hoạch v${version}`, nextAction: 'Điều phối lịch tái khám' } });
      }
      await audit(tx, a, { action: 'careplan.publish', entity: 'CarePlan', entityId: p.id, reference: e.code, version });
      return { ok: true, version };
    });
  }
}

@Controller('cases')
export class CaseController {
  private row(c: any) { return { id: c.id, code: c.code, status: c.status, summary: c.summary, sourceRef: c.sourceRef, ackAt: c.ackAt, resolution: c.resolution, createdAt: c.createdAt, version: c.version, assigneeId: c.assigneeId, assignee: c.assignee ?? null, contact: person(c.contact) }; }

  @Get()
  @Can('clinical.act', 'care.work')
  async list(@Act() a: Actor, @Query('state') state?: string) {
    const where: any = a.role === 'ADMIN' ? {} : { createdBy: a.userId };
    if (state === 'open') where.status = { not: 'resolved' };
    const rows = await prisma.clinicalCase.findMany({ where, include: { contact: true }, orderBy: { createdAt: 'desc' }, take: 50 });
    const users = await prisma.user.findMany({ where: { id: { in: rows.map((r) => r.assigneeId!).filter(Boolean) } }, include: { person: true } });
    return rows.map((c) => this.row({ ...c, assignee: users.find((u) => u.id === c.assigneeId)?.person.fullName }));
  }

  /** Nhân viên chuyển bác sĩ. Thông báo không phải acknowledgement (BR-015). */
  @Post()
  @Can('care.work')
  async create(@Act() a: Actor, @Body(zp(z.object({ contactId: z.string().uuid(), episodeId: z.string().uuid().optional().nullable(), summary: z.string().trim().min(3).max(500), sourceRef: z.string().max(100).optional(), assigneeId: z.string().uuid().optional() }))) b: any) {
    const assignee = b.assigneeId ?? (await prisma.user.findFirst({ where: { isDoctor: true, active: true } }))?.id;
    if (!assignee) throw conflict('Chưa có bác sĩ nhận case. Báo Admin và dùng hướng dẫn liên hệ đã duyệt.');
    const c = await prisma.clinicalCase.create({ data: { code: await nextCode(prisma, 'CS'), contactId: b.contactId, episodeId: b.episodeId, summary: b.summary, sourceRef: b.sourceRef, createdBy: a.userId, assigneeId: assignee } });
    await audit(prisma, a, { action: 'case.create', entity: 'ClinicalCase', entityId: c.id, reference: c.code });
    return { id: c.id, code: c.code };
  }

  @Post(':id/ack')
  @Can('clinical.act')
  @Clinical()
  async ack(@Act() a: Actor, @Param('id') id: string) {
    const r = await prisma.clinicalCase.updateMany({ where: { id, status: { in: ['new', 'awaiting_ack'] } }, data: { status: 'acknowledged', ackAt: new Date(), ackBy: a.userId, version: { increment: 1 } } });
    if (!r.count) throw conflict('Case không ở trạng thái chờ xác nhận.');
    await audit(prisma, a, { action: 'case.ack', entity: 'ClinicalCase', entityId: id });
    return { ok: true };
  }

  @Post(':id/resolve')
  @Can('clinical.act')
  @Clinical()
  async resolve(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ resolution: z.string().trim().min(3).max(500) }))) b: any) {
    const c = await prisma.clinicalCase.findUnique({ where: { id } });
    if (!c) throw notFound();
    if (!c.ackAt) throw conflict('Phải xác nhận tiếp nhận trước khi đóng case.');
    await prisma.clinicalCase.update({ where: { id }, data: { status: 'resolved', resolution: b.resolution, resolvedBy: a.userId, resolvedAt: new Date() } });
    await audit(prisma, a, { action: 'case.resolve', entity: 'ClinicalCase', entityId: id, reference: c.code });
    return { ok: true };
  }
}

@Controller('recalls')
export class RecallController {
  @Get()
  @Can('care.work', 'clinical.act')
  async list(@Act() a: Actor) {
    const where: any = { status: 'open' }; // Người phụ trách để biết ai chịu trách nhiệm, không giới hạn quyền xem (mục 2.2).
    const rows = await prisma.recall.findMany({ where, include: { contact: true }, orderBy: { dueAt: 'asc' }, take: 100 });
    return rows.map((r) => ({ id: r.id, code: r.code, dueAt: r.dueAt, status: r.status, lastOutcome: r.lastOutcome, nextAction: r.nextAction, nextActionAt: r.nextActionAt, planRef: r.planRef, version: r.version, contact: person(r.contact), overdue: r.dueAt < new Date(), hasNextAction: !!r.nextAction }));
  }

  /** Ghi kết quả thực tế; gửi tin hay không nghe máy không tự đóng recall (BR-042). */
  @Post(':id/outcome')
  @Can('care.work')
  async outcome(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ outcome: z.enum(['contacted', 'no_response', 'declined']), nextAction: z.string().trim().min(1).max(200), nextActionAt: z.coerce.date(), version: z.number() }))) b: any) {
    const rc = await prisma.recall.findUnique({ where: { id } }); if (!rc) throw notFound();
    const r = await prisma.recall.updateMany({ where: { id, version: b.version, status: 'open' }, data: { lastOutcome: b.outcome, nextAction: b.nextAction, nextActionAt: b.nextActionAt, version: { increment: 1 } } });
    if (!r.count) throw staleVersion();
    await prisma.activity.create({ data: { contactId: rc.contactId, kind: 'call', summary: `Recall ${rc.code}: ${b.nextAction}`, outcome: b.outcome, actorId: a.userId, actorName: a.name } });
    await audit(prisma, a, { action: 'recall.outcome', entity: 'Recall', entityId: id, reference: rc.code, meta: { outcome: b.outcome } });
    return { ok: true };
  }

  /** Kết thúc theo dõi là quyết định của bác sĩ; dự phòng phải có lý do. */
  @Post(':id/close')
  @Can('clinical.act')
  @Clinical()
  async close(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ reason: z.string().trim().min(3).max(300) }))) b: any) {
    const rc = await prisma.recall.findUnique({ where: { id } });
    if (!rc) throw notFound();
    await prisma.recall.update({ where: { id }, data: { status: 'closed', closedBy: a.userId, closedReason: b.reason, version: { increment: 1 } } });
    await audit(prisma, a, { action: 'recall.close', entity: 'Recall', entityId: id, reference: rc.code, reason: b.reason });
    return { ok: true };
  }
}
