import { Body, Controller, Get, Param, Post, Patch, Query } from '@nestjs/common';
import { OppStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { Act, Can } from '../core/auth';
import { prisma, nextCode, Tx } from '../core/db';
import { audit } from '../core/audit';
import { Actor } from '../core/rbac';
import { addMin, maskPhone, normName, normPhone, zp } from '../core/util';
import { bad, forbidden, notFound, staleVersion } from '../core/errors';
import { assertContact, contactWhere } from '../core/scope';

const SOURCES = ['Facebook', 'TikTok', 'Website', 'Hotline', 'Giới thiệu', 'Trực tiếp'] as const;

export async function createOpportunity(tx: Tx, a: Actor | null, d: { contactId: string; need: string; source: string; serviceId?: string | null; campaign?: string | null; ownerId?: string | null; nextAction?: string | null; nextActionAt?: Date | null }) {
  const code = await nextCode(tx, 'CH');
  const opp = await tx.opportunity.create({ data: { code, contactId: d.contactId, need: d.need, source: d.source, serviceId: d.serviceId, campaign: d.campaign, ownerId: d.ownerId, nextAction: d.nextAction, nextActionAt: d.nextActionAt, status: 'new' } });
  await tx.opportunityEvent.create({ data: { opportunityId: opp.id, toStatus: 'new', toOwnerId: d.ownerId, actorId: a?.userId } });
  await audit(tx, a, { action: 'opportunity.create', entity: 'Opportunity', entityId: opp.id, reference: code });
  return opp;
}

/** Có lịch xác nhận hoặc khách đến: cơ hội còn Mới tự sang Đang tư vấn. */
export async function oppEventTransition(tx: Tx, opportunityId: string | null | undefined, actorId?: string) {
  if (!opportunityId) return;
  const o = await tx.opportunity.findUnique({ where: { id: opportunityId } });
  if (!o || o.status !== 'new') return;
  await tx.opportunity.update({ where: { id: o.id }, data: { status: 'consulting', version: { increment: 1 } } });
  await tx.opportunityEvent.create({ data: { opportunityId: o.id, fromStatus: o.status, toStatus: 'consulting', actorId, reason: 'event' } });
}

const NEXT_STATUS: Partial<Record<OppStatus, OppStatus[]>> = {
  new: ['consulting', 'lost'],
  consulting: ['won', 'lost'],
};

/** Gộp hai hồ sơ: chuyển toàn bộ dữ liệu sang hồ sơ giữ lại, bản cũ trỏ mergedInto để truy vết. */
export async function mergeContacts(tx: Tx, a: Actor | null, keepId: string, dropId: string, reason: string) {
  if (keepId === dropId) throw bad('Không thể gộp một hồ sơ với chính nó.');
  const [keep, drop] = await Promise.all([tx.contact.findUnique({ where: { id: keepId } }), tx.contact.findUnique({ where: { id: dropId } })]);
  if (!keep || !drop || keep.mergedIntoId || drop.mergedIntoId) throw notFound();
  const w = { contactId: drop.id }; const d = { contactId: keep.id };
  const moved = {
    opportunities: (await tx.opportunity.updateMany({ where: w, data: d })).count,
    appointments: (await tx.appointment.updateMany({ where: w, data: d })).count,
    tasks: (await tx.task.updateMany({ where: w, data: d })).count,
    activities: (await tx.activity.updateMany({ where: w, data: d })).count,
    identities: (await tx.channelIdentity.updateMany({ where: w, data: d })).count,
    consents: (await tx.consent.updateMany({ where: w, data: d })).count,
    quotes: (await tx.quote.updateMany({ where: w, data: d })).count,
    payments: (await tx.payment.updateMany({ where: w, data: d })).count,
    tickets: (await tx.ticket.updateMany({ where: w, data: d })).count,
    customerLinks: (await tx.customerLink.updateMany({ where: w, data: d })).count,
    submissions: (await tx.formSubmission.updateMany({ where: w, data: d })).count,
    encounters: (await tx.encounter.updateMany({ where: w, data: d })).count,
    episodes: (await tx.serviceEpisode.updateMany({ where: w, data: d })).count,
    recalls: (await tx.recall.updateMany({ where: w, data: d })).count,
    cases: (await tx.clinicalCase.updateMany({ where: w, data: d })).count,
    notifications: (await tx.notificationJob.updateMany({ where: w, data: d })).count,
    inbox: (await tx.customerNotification.updateMany({ where: w, data: d })).count,
  };
  await tx.linkToken.updateMany({ where: w, data: { revokedAt: new Date() } });
  await tx.contact.update({ where: { id: drop.id }, data: { mergedIntoId: keep.id, version: { increment: 1 } } });
  // Hồ sơ giữ lại còn thiếu gì thì lấy từ hồ sơ bị gộp; nguồn đầu lấy theo hồ sơ có trước.
  await tx.contact.update({ where: { id: keep.id }, data: {
    ...(!keep.phoneNorm && drop.phoneNorm ? { phone: drop.phone, phoneNorm: drop.phoneNorm, verification: drop.verification } : {}),
    ...(!keep.email && drop.email ? { email: drop.email } : {}),
    ...(!keep.note && drop.note ? { note: drop.note } : {}),
    ...(drop.createdAt < keep.createdAt ? { firstSource: drop.firstSource } : {}),
    version: { increment: 1 },
  } });
  await audit(tx, a, { action: 'contact.merge', entity: 'Contact', entityId: keep.id, reference: `${drop.code}→${keep.code}`, reason, meta: moved });
  return moved;
}

const contactCreate = z.object({
  displayName: z.string().trim().min(1).max(120), phone: z.string().max(20).optional().nullable(), email: z.string().email().optional().nullable(),
  source: z.enum(SOURCES), need: z.string().trim().min(1).max(300), serviceId: z.string().uuid().optional().nullable(), campaign: z.string().max(100).optional().nullable(),
  ownerId: z.string().uuid().optional().nullable(), channel: z.object({ platform: z.string(), pageId: z.string(), externalId: z.string() }).optional().nullable(), note: z.string().max(500).optional().nullable(),
  existingContactId: z.string().uuid().optional().nullable(),
});

function listRow(a: Actor, c: any) {
  const opp = c.opportunities?.[0];
  return {
    id: c.id, code: c.code, displayName: c.displayName, phone: c.phone, phoneMasked: maskPhone(c.phone), verification: c.verification, firstSource: c.firstSource, lastSource: c.lastSource,
    opportunity: opp ? { id: opp.id, code: opp.code, need: opp.need, status: opp.status, owner: opp.owner?.person?.fullName ?? null, ownerId: opp.ownerId, nextActionAt: opp.nextActionAt, nextAction: opp.nextAction } : null,
    opportunityCount: c._count?.opportunities ?? 0,
  };
}

@Controller('crm')
export class CrmController {
  @Get('contacts')
  @Can('crm.read')
  async list(@Act() a: Actor, @Query() q: any) {
    const page = Math.max(1, Number(q.page ?? 1)); const take = 20;
    const s = String(q.q ?? '').trim();
    const and: Prisma.ContactWhereInput[] = [contactWhere()];
    if (s) {
      const ph = s.replace(/\D/g, '');
      and.push({ OR: [{ displayName: { contains: s, mode: 'insensitive' } }, { code: { contains: s, mode: 'insensitive' } }, ...(ph.length >= 4 ? [{ phoneNorm: { contains: ph } }] : [])] });
    }
    if (q.source) and.push({ firstSource: String(q.source) });
    if (q.status || q.mine === '1') and.push({ opportunities: { some: { ...(q.status ? { status: q.status as OppStatus } : {}), ...(q.mine === '1' ? { ownerId: a.userId } : {}) } } });
    const where = { AND: and };
    const [rows, total] = await Promise.all([
      prisma.contact.findMany({ where, skip: (page - 1) * take, take, orderBy: { updatedAt: 'desc' }, include: { _count: { select: { opportunities: true } }, opportunities: { orderBy: { updatedAt: 'desc' }, take: 1, include: { owner: { include: { person: true } } } } } }),
      prisma.contact.count({ where }),
    ]);
    return { rows: rows.map((c) => listRow(a, c)), total, page, pageSize: take };
  }

  /** Gợi ý hồ sơ trùng khi tiếp nhận. Trùng SĐT sẽ tự nối vào hồ sơ có sẵn lúc lưu; trùng tên chỉ là gợi ý. */
  @Get('duplicates')
  @Can('crm.write')
  async dupes(@Act() a: Actor, @Query('phone') phone: string, @Query('name') name: string) {
    const norm = normPhone(phone);
    const OR: Prisma.ContactWhereInput[] = [];
    if (norm) OR.push({ phoneNorm: norm });
    if (name && name.trim().length >= 3) OR.push({ displayName: { equals: name.trim(), mode: 'insensitive' } });
    if (!OR.length) return [];
    const rows = await prisma.contact.findMany({ where: { mergedIntoId: null, OR }, take: 5, include: { _count: { select: { opportunities: true } } } });
    return rows.map((c) => ({ id: c.id, code: c.code, displayName: c.displayName, phone: maskPhone(c.phone), samePhone: !!norm && c.phoneNorm === norm, verification: c.verification, opportunityCount: c._count.opportunities }));
  }

  @Post('contacts')
  @Can('crm.write')
  async create(@Act() a: Actor, @Body(zp(contactCreate)) b: z.infer<typeof contactCreate>) {
    const phoneNorm = normPhone(b.phone);
    if (b.phone && !phoneNorm) throw bad('Số điện thoại chưa đúng định dạng. Có thể bỏ trống nếu khách chưa cung cấp.');
    return prisma.$transaction(async (tx) => {
      // Trùng SĐT: tự nối vào hồ sơ có sẵn, không tạo hồ sơ mới.
      const samePhone = !b.existingContactId && phoneNorm ? await tx.contact.findFirst({ where: { phoneNorm, mergedIntoId: null }, orderBy: { createdAt: 'asc' } }) : null;
      let contactId = b.existingContactId ?? samePhone?.id ?? null;
      if (contactId) {
        await assertContact(contactId);
        await tx.contact.update({ where: { id: contactId }, data: { lastSource: b.source, version: { increment: 1 } } }); // Nguồn đầu giữ nguyên.
      } else {
        const c = await tx.contact.create({ data: { code: await nextCode(tx, 'KH'), displayName: b.displayName, phone: phoneNorm, phoneNorm, email: b.email, firstSource: b.source, lastSource: b.source, note: b.note } });
        contactId = c.id;
        if (b.channel) await tx.channelIdentity.create({ data: { contactId, ...b.channel } });
        await audit(tx, a, { action: 'contact.create', entity: 'Contact', entityId: c.id, reference: c.code });
      }
      const ownerId = b.ownerId ?? (a.role === 'STAFF' ? a.userId : null);
      const opp = await createOpportunity(tx, a, { contactId, need: b.need, source: b.source, serviceId: b.serviceId, campaign: b.campaign, ownerId, nextAction: 'Liên hệ lần đầu', nextActionAt: addMin(new Date(), 15) });
      await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'FIRST_CONTACT', title: 'Liên hệ lần đầu', contactId, opportunityId: opp.id, ownerId, status: ownerId ? 'assigned' : 'open', dueAt: addMin(new Date(), 15) } });
      await tx.activity.create({ data: { contactId, opportunityId: opp.id, kind: 'intake', channel: b.source, summary: `Tiếp nhận nhu cầu: ${b.need}${samePhone && normName(samePhone.displayName) !== normName(b.displayName) ? ` (tên khai: ${b.displayName})` : ''}`, actorId: a.userId, actorName: a.name } });
      return { contactId, opportunityId: opp.id, merged: !!samePhone };
    });
  }

  @Get('contacts/:id')
  @Can('crm.read')
  async detail(@Act() a: Actor, @Param('id') id: string) {
    await assertContact(id);
    const c = await prisma.contact.findUniqueOrThrow({
      where: { id },
      include: {
        identities: true,
        opportunities: { orderBy: { createdAt: 'desc' }, include: { owner: { include: { person: true } }, service: true } },
        activities: { orderBy: { at: 'desc' }, take: 50 },
        appointments: { orderBy: { startsAt: 'desc' }, take: 20, include: { service: true } },
        tasks: { where: { status: { notIn: ['completed', 'cancelled'] } }, orderBy: { dueAt: 'asc' }, include: { owner: { include: { person: true } } } },
        consents: { orderBy: { at: 'desc' } },
      },
    });
    // Consent hiện hành theo mục đích = bản mới nhất.
    const latest = new Map<string, any>(); for (const k of c.consents) if (!latest.has(k.purpose)) latest.set(k.purpose, k);
    return {
      id: c.id, code: c.code, displayName: c.displayName, phone: c.phone, email: c.email,
      verification: c.verification, firstSource: c.firstSource, lastSource: c.lastSource, note: c.note, version: c.version, identities: c.identities.map((i) => ({ platform: i.platform, pageId: i.pageId, displayName: i.displayName, avatarUrl: i.avatarUrl, threadUrl: i.threadUrl, lastMessageAt: i.lastMessageAt })),
      opportunities: c.opportunities.map((o) => ({ id: o.id, code: o.code, need: o.need, status: o.status, source: o.source, version: o.version, ownerId: o.ownerId, owner: o.owner?.person.fullName ?? null, service: o.service?.name ?? null, nextAction: o.nextAction, nextActionAt: o.nextActionAt, lostReason: o.lostReason, createdAt: o.createdAt })),
      activities: c.activities, appointments: c.appointments.map((x) => ({ id: x.id, code: x.code, type: x.type, status: x.status, startsAt: x.startsAt, endsAt: x.endsAt, service: x.service?.name ?? null })),
      tasks: c.tasks.map((t) => ({ id: t.id, code: t.code, title: t.title, status: t.status, dueAt: t.dueAt, owner: t.owner?.person.fullName ?? null })),
      consents: [...latest.values()].map((k) => ({ purpose: k.purpose, status: k.status, at: k.at, textVersion: k.textVersion })),
    };
  }

  @Patch('contacts/:id')
  @Can('crm.write')
  async update(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number(), displayName: z.string().trim().min(1).max(120).optional(), phone: z.string().max(20).nullable().optional(), email: z.string().email().nullable().optional(), verification: z.enum(['unverified', 'pending', 'verified']).optional(), note: z.string().max(500).nullable().optional() }))) b: any) {
    const cur = await assertContact(id);
    const data: any = {}; for (const k of ['displayName', 'email', 'note', 'verification']) if (b[k] !== undefined) data[k] = b[k];
    let phoneNorm: string | null = null;
    if (b.phone !== undefined) {
      phoneNorm = normPhone(b.phone); if (b.phone && !phoneNorm) throw bad('Số điện thoại không hợp lệ.');
      data.phone = phoneNorm; data.phoneNorm = phoneNorm;
      if (phoneNorm !== cur.phoneNorm) data.verification = b.verification ?? 'unverified';
    }
    return prisma.$transaction(async (tx) => {
      const r = await tx.contact.updateMany({ where: { id, version: b.version }, data: { ...data, version: { increment: 1 } } });
      if (!r.count) throw staleVersion();
      await audit(tx, a, { action: 'contact.update', entity: 'Contact', entityId: id, version: b.version + 1, meta: { fields: Object.keys(data) } });
      // Số mới trùng hồ sơ khác: tự gộp hồ sơ đó vào hồ sơ đang sửa.
      let merged = 0;
      if (phoneNorm && phoneNorm !== cur.phoneNorm) for (const o of await tx.contact.findMany({ where: { phoneNorm, mergedIntoId: null, id: { not: id } } })) { await mergeContacts(tx, a, id, o.id, 'Tự gộp do trùng số điện thoại'); merged++; }
      return { ok: true, merged };
    });
  }

  @Post('contacts/:id/activities')
  @Can('crm.write')
  async addActivity(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ opportunityId: z.string().uuid().optional().nullable(), kind: z.enum(['call', 'message', 'note', 'meeting']), channel: z.string().max(40).optional().nullable(), summary: z.string().trim().min(1).max(1000), outcome: z.enum(['contacted', 'no_response', 'declined', 'callback']).optional().nullable() }))) b: any) {
    await assertContact(id);
    return prisma.activity.create({ data: { contactId: id, ...b, actorId: a.userId, actorName: a.name } });
  }

  @Post('opportunities/:id/transition')
  @Can('crm.write')
  async transition(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ to: z.nativeEnum(OppStatus), version: z.number(), reason: z.string().trim().max(300).optional() }))) b: any) {
    const o = await prisma.opportunity.findUnique({ where: { id } }); if (!o) throw notFound();
    await assertContact(o.contactId);
    if (!NEXT_STATUS[o.status]?.includes(b.to)) throw bad('Không thể chuyển sang bước này.');
    if (b.to === 'lost' && !b.reason) throw bad('Đóng cơ hội phải có lý do.');
    return prisma.$transaction(async (tx) => {
      const r = await tx.opportunity.updateMany({ where: { id, version: b.version }, data: { status: b.to, lostReason: b.to === 'lost' ? b.reason : undefined, version: { increment: 1 } } });
      if (!r.count) throw staleVersion();
      await tx.opportunityEvent.create({ data: { opportunityId: id, fromStatus: o.status, toStatus: b.to, actorId: a.userId, reason: b.reason } });
      await audit(tx, a, { action: 'opportunity.transition', entity: 'Opportunity', entityId: id, reference: o.code, version: b.version + 1, reason: b.reason, meta: { from: o.status, to: b.to } });
      return { ok: true };
    });
  }

  /** Bàn giao owner: chuyển task chưa xong, giữ deadline gốc và nguồn (BR-006). */
  @Post('opportunities/:id/assign')
  @Can('crm.write')
  async assign(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ ownerId: z.string().uuid(), reason: z.string().trim().min(1).max(300), version: z.number() }))) b: any) {
    const o = await prisma.opportunity.findUnique({ where: { id } }); if (!o) throw notFound();
    await assertContact(o.contactId);
    if (a.role !== 'ADMIN' && o.ownerId && o.ownerId !== a.userId) throw forbidden('Chỉ owner hiện tại hoặc Admin được chuyển người phụ trách.');
    const target = await prisma.user.findFirst({ where: { id: b.ownerId, active: true, role: { in: ['STAFF', 'ADMIN'] } } });
    if (!target) throw bad('Người nhận không hợp lệ.');
    return prisma.$transaction(async (tx) => {
      const r = await tx.opportunity.updateMany({ where: { id, version: b.version }, data: { ownerId: b.ownerId, version: { increment: 1 } } });
      if (!r.count) throw staleVersion();
      await tx.task.updateMany({ where: { opportunityId: id, status: { notIn: ['completed', 'cancelled'] } }, data: { ownerId: b.ownerId, status: 'assigned' } });
      await tx.opportunityEvent.create({ data: { opportunityId: id, fromOwnerId: o.ownerId, toOwnerId: b.ownerId, actorId: a.userId, reason: b.reason } });
      await audit(tx, a, { action: 'opportunity.assign', entity: 'Opportunity', entityId: id, reference: o.code, reason: b.reason });
      return { ok: true };
    });
  }

  /** Nhân viên bấm gộp thủ công: hồ sơ đang mở được giữ lại. */
  @Post('contacts/:id/merge')
  @Can('crm.write')
  async merge(@Act() a: Actor, @Param('id') keepId: string, @Body(zp(z.object({ mergeId: z.string().uuid(), reason: z.string().trim().max(300).optional() }))) b: any) {
    return prisma.$transaction(async (tx) => ({ ok: true, moved: await mergeContacts(tx, a, keepId, b.mergeId, b.reason ?? 'Nhân viên gộp thủ công') }));
  }

  @Get('owners')
  @Can('crm.read')
  async owners() {
    const rows = await prisma.user.findMany({ where: { active: true, role: 'STAFF' }, include: { person: true } });
    return rows.map((u) => ({ id: u.id, name: u.person.fullName }));
  }
}
