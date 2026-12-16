import { Body, Controller, Get, HttpException, Param, Post, Query, Req } from '@nestjs/common';
import { ConsentPurpose } from '@prisma/client';
import { z } from 'zod';
import { customerFromRequest, Public, sha256 } from '../core/auth';
import { prisma, nextCode, Tx } from '../core/db';
import { addMin, maskPhone, normName, normPhone, rateLimit, zp } from '../core/util';
import { bad, conflict, forbidden, notFound } from '../core/errors';
import { audit } from '../core/audit';
import { availableSlots, createChange, issueLink, logEvent, NOTICE_VERSION } from './scheduling';
import { createOpportunity } from './crm';

const csrf = (req: any) => { if (req.headers['x-requested-with'] !== 'dt-web') throw forbidden(); };

const bookSchema = z.object({
  type: z.enum(['CONSULT', 'FOLLOWUP']), serviceId: z.string().uuid(), doctorId: z.string().uuid().optional().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/),
  name: z.string().trim().min(2).max(120), phone: z.string().max(20), contactChannel: z.enum(['Điện thoại', 'Zalo', 'SMS']).default('Điện thoại'),
  privacyAccepted: z.literal(true), marketingOptIn: z.boolean().default(false), website: z.string().max(0).optional(), // honeypot
});

@Public()
@Controller('public')
export class PublicController {
  @Get('booking-options')
  async options() {
    const [services, doctors] = await Promise.all([
      prisma.service.findMany({ where: { active: true, publicBooking: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, category: true, apptType: true, durationMin: true } }),
      prisma.resource.findMany({ where: { kind: 'DOCTOR', active: true }, select: { id: true, name: true } }),
    ]);
    return { services, doctors, hotline: process.env.CLINIC_HOTLINE ?? null, noticeVersion: NOTICE_VERSION };
  }

  @Get('slots')
  async slots(@Req() req: any, @Query('date') date: string, @Query('serviceId') serviceId: string, @Query('doctorId') doctorId?: string) {
    rateLimit(`slots:${req.ip}`, 120, 600_000);
    const s = await prisma.service.findFirst({ where: { id: serviceId, active: true, publicBooking: true } });
    if (!s) throw notFound();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw bad('Ngày không hợp lệ.');
    return availableSlots(date, s.durationMin, s.bufferMin, doctorId);
  }

  /** Tạo yêu cầu, không phải lịch chắc chắn (BR-007). Không tiết lộ khách đã có hay chưa. */
  @Post('booking-requests')
  async book(@Req() req: any, @Body(zp(bookSchema)) b: z.infer<typeof bookSchema>) {
    csrf(req); rateLimit(`book:${req.ip}`, 5, 600_000);
    const account = await customerFromRequest(req); // Khách đã đăng nhập: yêu cầu hiện trong "Lịch của tôi".
    const phone = normPhone(b.phone); if (!phone) throw bad('Số điện thoại chưa đúng. Vui lòng nhập số di động Việt Nam 10 chữ số.');
    const s = await prisma.service.findFirst({ where: { id: b.serviceId, active: true, publicBooking: true } });
    if (!s) throw bad('Dịch vụ này chưa mở đặt công khai.');
    const start = new Date(`${b.date}T${b.time}:00+07:00`);
    if (isNaN(start.getTime()) || start < addMin(new Date(), 60)) throw bad('Giờ này đã qua hoặc quá sát. Vui lòng chọn giờ khác.');
    const free = await availableSlots(b.date, s.durationMin, s.bufferMin, b.doctorId ?? undefined);
    if (!free.includes(b.time)) throw conflict('Khung giờ này vừa hết. Vui lòng chọn giờ khác.', 'SLOT_TAKEN');

    return prisma.$transaction(async (tx) => {
      // Trùng SĐT: tự nối vào hồ sơ có sẵn, tên khai khác được ghi ở lịch hẹn.
      let contact = await tx.contact.findFirst({ where: { phoneNorm: phone, mergedIntoId: null }, orderBy: { createdAt: 'asc' } });
      const otherName = contact && normName(contact.displayName) !== normName(b.name) ? b.name : null;
      // Trùng SĐT không chứng minh đúng chủ hồ sơ: chỉ mở đúng lịch vừa gửi, không mở hồ sơ có sẵn (mục 2.3, BR-047).
      const matchedExisting = !!contact;
      if (!contact) contact = await tx.contact.create({ data: { code: await nextCode(tx, 'KH'), displayName: b.name, phone, phoneNorm: phone, firstSource: 'Website', lastSource: 'Website', verification: 'unverified' } });
      else contact = await tx.contact.update({ where: { id: contact.id }, data: { lastSource: 'Website' } });

      const existing = await tx.appointment.findFirst({ where: { contactId: contact.id, startsAt: start, status: { in: ['requested', 'confirmed'] } } });
      if (existing) throw conflict('Bạn đã gửi yêu cầu cho khung giờ này. Phòng khám sẽ liên hệ xác nhận.', 'DUP_REQUEST');

      await tx.consent.create({ data: { contactId: contact.id, purpose: 'data_processing', status: 'granted', textVersion: NOTICE_VERSION, collectedBy: 'public_form', scope: 'đặt lịch tư vấn' } });
      // Người chưa xác minh không được đổi lựa chọn marketing của hồ sơ có sẵn.
      if (!matchedExisting) await tx.consent.create({ data: { contactId: contact.id, purpose: 'marketing', status: b.marketingOptIn ? 'granted' : 'declined', textVersion: NOTICE_VERSION, collectedBy: 'public_form' } });

      const opp = await createOpportunity(tx, null, { contactId: contact.id, need: s.name, source: 'Website', serviceId: s.id, nextAction: 'Xác nhận lịch', nextActionAt: addMin(new Date(), 120) });
      const end = addMin(start, s.durationMin);
      const appt = await tx.appointment.create({ data: { code: await nextCode(tx, 'LH'), contactId: contact.id, opportunityId: opp.id, serviceId: s.id, type: b.type, status: 'requested', startsAt: start, endsAt: end, doctorId: b.doctorId, source: 'Website', note: `Kênh mong muốn: ${b.contactChannel}${otherName ? ` · Tên khai khi đặt: ${otherName}` : ''}`, createdByUserId: account?.id } });
      await logEvent(tx, appt, null, 'requested', null, 'Khách (web)');
      await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'CONFIRM_APPOINTMENT', title: `Đối chiếu yêu cầu lịch ${appt.code}`, contactId: contact.id, opportunityId: opp.id, appointmentId: appt.id, status: 'open', dueAt: addMin(new Date(), 120) } });
      const token = await issueLink(tx, contact.id, appt.id, 30, matchedExisting);
      await audit(tx, null, { action: 'appointment.request_public', entity: 'Appointment', entityId: appt.id, reference: appt.code });
      return { code: appt.code, status: 'requested', startsAt: start, linkPath: `/k/${token}` };
    });
  }
}

export const PURPOSE_LABEL: Record<string, string> = { marketing: 'Thông tin chương trình', media_use: 'Sử dụng ảnh truyền thông', transactional_notice: 'Thông báo lịch và chăm sóc', data_processing: 'Xử lý thông tin đặt lịch' };

/** Dùng chung cho liên kết bảo mật và tài khoản khách (UC-KH-04). */
export function apptView(a: any, doctors: { id: string; name: string }[]) {
  return {
    id: a.id, code: a.code, type: a.type, status: a.status, version: a.version, startsAt: a.startsAt, endsAt: a.endsAt, service: a.service?.name ?? null, doctor: doctors.find((d) => d.id === a.doctorId)?.name ?? null, site: a.status === 'requested' ? null : a.site, customerConfirmedAt: a.customerConfirmedAt,
    checklist: a.checklist.filter((i: any) => i.scope === 'ADMINISTRATIVE').map((i: any) => ({ key: i.key, label: i.label, hint: i.hint, status: i.status, actedAt: i.actedAt })),
    change: a.changes[0] ? { code: a.changes[0].code, status: a.changes[0].status, proposedStart: a.changes[0].proposedStart } : null,
    submission: a.submissions[0] ? { revision: a.submissions[0].revision, status: a.submissions[0].status, answers: a.submissions[0].answers } : null,
  };
}
export const APPT_VIEW_INCLUDE = { service: true, checklist: true, changes: { orderBy: { createdAt: 'desc' as const }, take: 1 }, submissions: { orderBy: { revision: 'desc' as const }, take: 1 } };

export async function customerConfirm(a: { id: string; code: string; status: string }) {
  if (a.status !== 'confirmed') throw conflict('Lịch này chưa ở trạng thái có thể xác nhận tham dự.');
  await prisma.appointment.update({ where: { id: a.id }, data: { customerConfirmedAt: new Date() } });
  await audit(prisma, null, { action: 'appointment.customer_confirmed', entity: 'Appointment', entityId: a.id, reference: a.code });
  return { ok: true };
}
export async function customerChange(a: { id: string; code: string }, proposedStart: Date | null | undefined, note: string | undefined) {
  if (proposedStart && proposedStart < new Date()) throw bad('Thời gian đề nghị đã qua.');
  const r = await prisma.$transaction((tx) => createChange(tx, a.id, proposedStart ?? null, note, 'Khách hàng'));
  await audit(prisma, null, { action: 'appointment.change_requested', entity: 'Appointment', entityId: a.id, reference: a.code });
  return r; // Lịch cũ vẫn giữ tới khi phòng khám quyết định.
}
/** Bản tự khai: mỗi lần gửi là revision mới, không ghi đè; submitted ≠ verified (BR-039). */
export async function submitForm(a: { id: string; code: string; status: string; contactId: string }, b: { templateVersion: number; answers: Record<string, string> }, via: string) {
  if (!['requested', 'confirmed'].includes(a.status)) throw conflict('Lịch này không còn nhận biểu mẫu.');
  const tpl = await prisma.formTemplate.findFirst({ where: { code: 'INTAKE_CONSULT', status: 'effective' }, orderBy: { version: 'desc' } });
  if (!tpl) throw conflict('Biểu mẫu đang tạm đóng. Phòng khám sẽ hỗ trợ tại quầy.');
  if (tpl.version !== b.templateVersion) throw conflict('Biểu mẫu đã có phiên bản mới. Vui lòng tải lại trang.', 'TEMPLATE_CHANGED');
  const fields = tpl.fields as any[]; const clean: Record<string, string> = {};
  for (const f of fields) {
    const v = (b.answers[f.key] ?? '').trim();
    if (f.required && !v) throw bad(`Vui lòng nhập: ${f.label}`);
    if (v) clean[f.key] = v;
  }
  return prisma.$transaction(async (tx) => {
    const last = await tx.formSubmission.findFirst({ where: { appointmentId: a.id }, orderBy: { revision: 'desc' } });
    const sub = await tx.formSubmission.create({ data: { templateId: tpl.id, appointmentId: a.id, contactId: a.contactId, revision: (last?.revision ?? 0) + 1, answers: clean, submittedVia: via, status: 'submitted' } });
    await tx.checklistItem.updateMany({ where: { appointmentId: a.id, key: 'self_report', status: { in: ['verified', 'needs_information'] } }, data: { status: 'pending' } }); // Bản mới cần rà lại.
    await audit(tx, null, { action: 'form.submit', entity: 'FormSubmission', entityId: sub.id, reference: a.code, version: sub.revision });
    return { ok: true, revision: sub.revision, status: 'submitted' };
  });
}
/** Mỗi mục đích một bản ghi. Rút marketing không ảnh hưởng lịch (UAT-KH-05). */
export async function setConsent(tx: Tx | typeof prisma, contact: { id: string; code: string }, purpose: string, granted: boolean, via: string) {
  const prior = await (tx as Tx).consent.findFirst({ where: { contactId: contact.id, purpose: purpose as ConsentPurpose }, orderBy: { at: 'desc' } });
  await (tx as Tx).consent.create({ data: { contactId: contact.id, purpose: purpose as ConsentPurpose, status: granted ? 'granted' : prior?.status === 'granted' ? 'withdrawn' : 'declined', textVersion: NOTICE_VERSION, collectedBy: via } });
  await audit(tx, null, { action: 'consent.change', entity: 'Contact', entityId: contact.id, reference: contact.code, meta: { purpose, granted } });
}
export const consentView = (consents: { purpose: string; status: string; at: Date }[]) => {
  const latest = new Map<string, any>(); for (const k of consents) if (!latest.has(k.purpose)) latest.set(k.purpose, k);
  return Object.entries(PURPOSE_LABEL).map(([purpose, label]) => ({ purpose, label, status: latest.get(purpose)?.status ?? 'pending', at: latest.get(purpose)?.at ?? null }));
};

/** Mọi route chỉ dựa token: phạm vi cố định đúng một contact, không nhận contactId từ client (UAT-KH-04). */
@Public()
@Controller('portal/:token')
export class PortalController {
  private async ctx(token: string, req: any) {
    rateLimit(`portal:${req.ip}`, 300, 600_000);
    const t = await prisma.linkToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!t || t.revokedAt || t.expiresAt < new Date()) throw new HttpException({ message: 'Liên kết đã hết hạn hoặc bị thu hồi. Vui lòng liên hệ phòng khám để nhận liên kết mới.', code: 'LINK_INVALID' }, 410);
    const contact = await prisma.contact.findUnique({ where: { id: t.contactId } });
    if (!contact || contact.mergedIntoId) throw new HttpException({ message: 'Liên kết không còn hiệu lực.', code: 'LINK_INVALID' }, 410);
    return { t, contact };
  }
  private async ownAppt(t: { contactId: string; limited: boolean; appointmentId: string | null }, id: string) {
    if (t.limited && id !== t.appointmentId) throw notFound();
    const a = await prisma.appointment.findFirst({ where: { id, contactId: t.contactId } });
    if (!a) throw notFound();
    return a;
  }

  @Get()
  async overview(@Param('token') token: string, @Req() req: any) {
    const { t, contact: c } = await this.ctx(token, req);
    // Liên kết giới hạn: chỉ đúng lịch vừa gửi, không có giao dịch, chăm sóc, lựa chọn của hồ sơ.
    const none = async () => [] as any[]; const full = !t.limited;
    const [appts, doctors, consents, quotes, payments, plans, recalls, tpl] = await Promise.all([
      prisma.appointment.findMany({ where: t.limited ? { id: t.appointmentId ?? '__none__' } : { contactId: c.id }, include: APPT_VIEW_INCLUDE, orderBy: { startsAt: 'desc' } }),
      prisma.resource.findMany({ where: { kind: 'DOCTOR' } }),
      full ? prisma.consent.findMany({ where: { contactId: c.id }, orderBy: { at: 'desc' } }) : none(),
      full ? prisma.quote.findMany({ where: { contactId: c.id, status: { in: ['issued', 'accepted'] } }, include: { items: true, payments: true }, orderBy: { createdAt: 'desc' } }) : none(),
      full ? prisma.payment.findMany({ where: { contactId: c.id }, orderBy: { receivedAt: 'desc' } }) : none(),
      full ? prisma.carePlan.findMany({ where: { active: true, released: true, episode: { contactId: c.id } }, include: { episode: true }, orderBy: { approvedAt: 'desc' } }) : none(),
      full ? prisma.recall.findMany({ where: { contactId: c.id, status: 'open' }, orderBy: { dueAt: 'asc' } }) : none(),
      prisma.formTemplate.findFirst({ where: { code: 'INTAKE_CONSULT', status: 'effective' }, orderBy: { version: 'desc' } }),
    ]);
    return {
      limited: t.limited,
      contact: { code: full ? c.code : null, name: c.displayName, phone: maskPhone(c.phone), verification: full ? c.verification : 'unverified' },
      focusAppointmentId: t.appointmentId, expiresAt: t.expiresAt,
      appointments: appts.map((a) => apptView(a, doctors)),
      form: tpl ? { version: tpl.version, name: tpl.name, fields: tpl.fields } : null,
      consents: consentView(consents),
      quotes: quotes.map((q: any) => ({ code: q.code, version: q.version, status: q.status, total: q.total, discount: q.discount, validUntil: q.validUntil, items: q.items.map((i: any) => ({ description: i.description, qty: i.qty, unitAmount: i.unitAmount })), received: q.payments.filter((p: any) => p.status === 'received').reduce((s: bigint, p: any) => s + p.amount, 0n) })),
      payments: payments.map((p: any) => ({ code: p.code, kind: p.kind, amount: p.amount, method: p.method, status: p.status, receivedAt: p.receivedAt })),
      carePlans: plans.map((p: any) => ({ version: p.version, instruction: p.instruction, approvedAt: p.approvedAt, episodeCode: p.episode.code })),
      recalls: recalls.map((r: any) => ({ code: r.code, dueAt: r.dueAt })),
      hotline: process.env.CLINIC_HOTLINE ?? null,
    };
  }

  @Post('appointments/:id/confirm')
  async confirm(@Param('token') token: string, @Param('id') id: string, @Req() req: any) {
    csrf(req); const { t } = await this.ctx(token, req);
    return customerConfirm(await this.ownAppt(t, id));
  }

  @Post('appointments/:id/change')
  async change(@Param('token') token: string, @Param('id') id: string, @Req() req: any, @Body(zp(z.object({ proposedStart: z.coerce.date().optional().nullable(), note: z.string().trim().max(300).optional() }))) b: any) {
    csrf(req); const { t } = await this.ctx(token, req);
    return customerChange(await this.ownAppt(t, id), b.proposedStart, b.note);
  }

  @Post('appointments/:id/form')
  async form(@Param('token') token: string, @Param('id') id: string, @Req() req: any, @Body(zp(z.object({ templateVersion: z.number(), answers: z.record(z.string(), z.string().max(300)) }))) b: any) {
    csrf(req); const { t } = await this.ctx(token, req);
    return submitForm(await this.ownAppt(t, id), b, 'secure_link');
  }

  @Post('consents')
  async consent(@Param('token') token: string, @Req() req: any, @Body(zp(z.object({ purpose: z.enum(['marketing', 'media_use', 'transactional_notice']), granted: z.boolean() }))) b: any) {
    csrf(req); const { t, contact } = await this.ctx(token, req);
    if (t.limited) throw forbidden('Liên kết này chỉ dùng cho lịch vừa gửi. Vui lòng liên hệ phòng khám để xác minh hồ sơ.');
    await setConsent(prisma, contact, b.purpose, b.granted, 'secure_link');
    return { ok: true };
  }

  /** Phản hồi chuyên môn: tạo case chờ bác sĩ xác nhận, không có bot trả lời (UAT-KH-08). */
  @Post('feedback')
  async feedback(@Param('token') token: string, @Req() req: any, @Body(zp(z.object({ topic: z.string().max(60), message: z.string().trim().min(5).max(1000) }))) b: any) {
    csrf(req); rateLimit(`fb:${token.slice(0, 12)}`, 10, 3600_000);
    const { t, contact } = await this.ctx(token, req);
    if (t.limited) throw forbidden('Liên kết này chỉ dùng cho lịch vừa gửi. Vui lòng liên hệ phòng khám để xác minh hồ sơ.');
    const ep = await prisma.serviceEpisode.findFirst({ where: { contactId: contact.id }, orderBy: { createdAt: 'desc' } });
    const assignee = ep?.doctorId ?? (await prisma.user.findFirst({ where: { isDoctor: true, active: true } }))?.id;
    const code = await nextCode(prisma, 'CS');
    await prisma.clinicalCase.create({ data: { code, contactId: contact.id, episodeId: ep?.id, summary: `${b.topic}: ${b.message}`, sourceRef: 'Khách gửi qua liên kết bảo mật', assigneeId: assignee } });
    return { code, status: 'awaiting_ack' };
  }
}
