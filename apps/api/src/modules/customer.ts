import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { Act, Can, randomToken, sha256 } from '../core/auth';
import { prisma, nextCode, Tx } from '../core/db';
import { audit } from '../core/audit';
import { Actor } from '../core/rbac';
import { addDays, addMin, rateLimit, zp } from '../core/util';
import { bad, conflict, forbidden, notFound } from '../core/errors';
import { APPT_VIEW_INCLUDE, apptView, consentView, customerChange, customerConfirm, setConsent, submitForm } from './portal';

async function accountOf(a: Actor) {
  const acc = await prisma.customerAccount.findUnique({ where: { userId: a.userId }, include: { links: { orderBy: { createdAt: 'desc' }, include: { contact: true } } } });
  if (!acc) throw forbidden();
  return acc;
}
const verifiedContactIds = (acc: { links: { status: string; contactId: string | null }[] }) => [...new Set(acc.links.filter((l) => l.status === 'verified' && l.contactId).map((l) => l.contactId!))];

/** Tài khoản chưa liên kết chỉ thấy yêu cầu do chính nó tạo, không thấy hồ sơ cũ dù trùng số (BR-047, UAT-KH-11). */
const apptScope = (a: Actor, contactIds: string[]) => ({ OR: [{ createdByUserId: a.userId }, ...(contactIds.length ? [{ contactId: { in: contactIds } }] : [])] });

async function ownAppt(a: Actor, id: string) {
  const acc = await accountOf(a);
  const x = await prisma.appointment.findFirst({ where: { id, ...apptScope(a, verifiedContactIds(acc)) } });
  if (!x) throw notFound(); // Đổi ID không xem hay đổi được lịch của khách khác.
  return x;
}

async function applyVerifiedLink(tx: Tx, link: { id: string; accountId: string }, contactId: string, method: string, evidence: string, decidedBy: string | null) {
  const u = await tx.customerLink.update({ where: { id: link.id }, data: { status: 'verified', contactId, method, evidence, decidedBy, decidedAt: new Date() } });
  // Lựa chọn nhận khuyến mại lúc đăng ký áp dụng cho hồ sơ từ khi liên kết; có version và nguồn riêng.
  const acc = await tx.customerAccount.findUniqueOrThrow({ where: { id: link.accountId } });
  const contact = await tx.contact.findUniqueOrThrow({ where: { id: contactId } });
  if (acc.marketingOptIn) await setConsent(tx, contact, 'marketing', true, 'customer_account');
  await tx.task.updateMany({ where: { refType: 'customer_link', refId: link.id, status: { notIn: ['completed', 'cancelled'] } }, data: { status: 'completed', outcome: 'done', doneAt: new Date(), doneBy: decidedBy } });
  return u;
}

@Controller('customer')
export class CustomerController {
  @Get('overview')
  @Can('customer.self')
  async overview(@Act() a: Actor) {
    const acc = await accountOf(a); const ids = verifiedContactIds(acc);
    const [appts, doctors, tpl, unread, promos, consents, flag] = await Promise.all([
      prisma.appointment.findMany({ where: apptScope(a, ids), include: APPT_VIEW_INCLUDE, orderBy: { startsAt: 'desc' }, take: 50 }),
      prisma.resource.findMany({ where: { kind: 'DOCTOR' }, select: { id: true, name: true } }),
      prisma.formTemplate.findFirst({ where: { code: 'INTAKE_CONSULT', status: 'effective' }, orderBy: { version: 'desc' } }),
      prisma.customerNotification.count({ where: { accountId: acc.id, status: 'unread' } }),
      prisma.promoRecipient.count({ where: { accountId: acc.id, status: 'delivered', readAt: null, campaign: { expiresAt: { gt: new Date() } } } }),
      ids.length ? prisma.consent.findMany({ where: { contactId: ids[0] }, orderBy: { at: 'desc' } }) : Promise.resolve([]),
      prisma.moduleFlag.findUnique({ where: { key: 'promotions' } }),
    ]);
    return {
      account: { name: a.name, phone: acc.phone, marketingOptIn: acc.marketingOptIn },
      linkState: ids.length ? 'verified' : acc.links.some((l) => l.status === 'pending') ? 'pending' : 'unlinked',
      links: acc.links.map((l) => ({ code: l.code, status: l.status, method: l.method, createdAt: l.createdAt, contactName: l.status === 'verified' ? l.contact?.displayName ?? null : null })), // Chưa verified thì không lộ tên hồ sơ.
      appointments: appts.map((x) => apptView(x, doctors)), form: tpl ? { version: tpl.version, name: tpl.name, fields: tpl.fields } : null,
      unread, promoUnread: promos, promotionsEnabled: !!flag?.enabled,
      consents: ids.length ? consentView(consents) : [],
      hotline: process.env.CLINIC_HOTLINE ?? null,
    };
  }

  @Post('appointments/:id/confirm')
  @Can('customer.self')
  async confirm(@Act() a: Actor, @Param('id') id: string) { return customerConfirm(await ownAppt(a, id)); }

  @Post('appointments/:id/change')
  @Can('customer.self')
  async change(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ proposedStart: z.coerce.date().optional().nullable(), note: z.string().trim().max(300).optional() }))) b: any) {
    return customerChange(await ownAppt(a, id), b.proposedStart, b.note);
  }

  @Post('appointments/:id/form')
  @Can('customer.self')
  async form(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ templateVersion: z.number(), answers: z.record(z.string(), z.string().max(300)) }))) b: any) {
    return submitForm(await ownAppt(a, id), b, 'customer_account');
  }

  // ---------- Thông báo ----------
  @Get('notifications')
  @Can('customer.self')
  async notifications(@Act() a: Actor) {
    const acc = await accountOf(a);
    const rows = await prisma.customerNotification.findMany({ where: { accountId: acc.id, status: { not: 'archived' } }, orderBy: { createdAt: 'desc' }, take: 50 });
    return rows.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body, status: n.status, readAt: n.readAt, createdAt: n.createdAt, appointmentId: n.appointmentId }));
  }

  /** Trạng thái đọc chỉ chủ tài khoản đổi được (mục 8.6). */
  @Post('notifications/:id/:action')
  @Can('customer.self')
  async notificationAction(@Act() a: Actor, @Param('id') id: string, @Param('action') action: string) {
    if (!['read', 'archive'].includes(action)) throw notFound();
    const acc = await accountOf(a);
    const r = await prisma.customerNotification.updateMany({ where: { id, accountId: acc.id }, data: action === 'read' ? { status: 'read', readAt: new Date() } : { status: 'archived' } });
    if (!r.count) throw notFound();
    return { ok: true };
  }

  // ---------- Khuyến mại: tách khỏi thông báo lịch (BR-046) ----------
  @Get('promotions')
  @Can('customer.self')
  async promotions(@Act() a: Actor) {
    const acc = await accountOf(a);
    const rows = await prisma.promoRecipient.findMany({ where: { accountId: acc.id, status: 'delivered', campaign: { expiresAt: { gt: new Date() } } }, include: { campaign: true }, orderBy: { sentAt: 'desc' }, take: 20 });
    return { marketingOptIn: acc.marketingOptIn, items: rows.map((r) => ({ id: r.id, title: r.campaign.title, body: r.campaign.body, terms: r.campaign.terms, expiresAt: r.campaign.expiresAt, readAt: r.readAt })) };
  }

  @Post('promotions/:id/read')
  @Can('customer.self')
  async promoRead(@Act() a: Actor, @Param('id') id: string) {
    const acc = await accountOf(a);
    const r = await prisma.promoRecipient.updateMany({ where: { id, accountId: acc.id, status: 'delivered' }, data: { readAt: new Date() } });
    if (!r.count) throw notFound();
    return { ok: true };
  }

  // ---------- Thông tin và lựa chọn riêng tư ----------
  @Post('consents')
  @Can('customer.self')
  async consent(@Act() a: Actor, @Body(zp(z.object({ purpose: z.enum(['marketing', 'media_use', 'transactional_notice']), granted: z.boolean() }))) b: any) {
    const acc = await accountOf(a); const ids = verifiedContactIds(acc);
    if (b.purpose !== 'marketing' && !ids.length) throw conflict('Cần liên kết hồ sơ trước khi đổi lựa chọn này.', 'NOT_LINKED');
    await prisma.$transaction(async (tx) => {
      if (b.purpose === 'marketing') await tx.customerAccount.update({ where: { id: acc.id }, data: { marketingOptIn: b.granted } });
      for (const id of ids) await setConsent(tx, await tx.contact.findUniqueOrThrow({ where: { id } }), b.purpose, b.granted, 'customer_account');
    });
    return { ok: true };
  }

  /** Sửa tên hiển thị của tài khoản. Đổi số điện thoại cần xác minh lại nên đi qua yêu cầu hỗ trợ (UC-KH-02). */
  @Post('profile')
  @Can('customer.self')
  async profile(@Act() a: Actor, @Body(zp(z.object({ fullName: z.string().trim().min(2).max(120) }))) b: any) {
    await prisma.person.update({ where: { id: a.personId }, data: { fullName: b.fullName } });
    await audit(prisma, a, { action: 'customer.profile_update', entity: 'User', entityId: a.userId });
    return { ok: true };
  }

  /**
   * Liên kết hồ sơ (UC-KH-01): bằng liên kết bảo mật phòng khám đã cấp, hoặc yêu cầu nhân viên đối chiếu.
   * Số điện thoại một mình không đủ; trường hợp không rõ ràng chuyển nhân viên, không bypass.
   */
  @Post('link')
  @Can('customer.self')
  async link(@Act() a: Actor, @Body(zp(z.object({ token: z.string().max(200).optional(), note: z.string().trim().max(300).optional() }))) b: any) {
    rateLimit(`link:${a.userId}`, 10, 3600_000);
    const acc = await accountOf(a);
    const reviewTask = async (tx: Tx, linkId: string, code: string, contactId: string | null, why: string) => tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'ACCOUNT_LINK_REVIEW', title: `Đối chiếu liên kết tài khoản ${code}: ${why}`, contactId, refType: 'customer_link', refId: linkId, status: 'open', dueAt: addMin(new Date(), 240) } });

    if (!b.token) {
      if (acc.links.some((l) => l.status === 'pending')) throw conflict('Yêu cầu liên kết của bạn đang chờ phòng khám đối chiếu.', 'LINK_PENDING');
      return prisma.$transaction(async (tx) => {
        const code = await nextCode(tx, 'LK-TK');
        const l = await tx.customerLink.create({ data: { code, accountId: acc.id, method: 'staff_check', note: b.note } });
        await reviewTask(tx, l.id, code, null, 'khách yêu cầu đối chiếu');
        await audit(tx, a, { action: 'customer.link_request', entity: 'CustomerLink', entityId: l.id, reference: code });
        return { status: 'pending', code };
      });
    }

    const t = await prisma.linkToken.findUnique({ where: { tokenHash: sha256(b.token) } });
    if (!t || t.revokedAt || t.expiresAt < new Date()) throw bad('Liên kết đã hết hạn hoặc bị thu hồi. Vui lòng liên hệ phòng khám.');
    if (t.limited) throw forbidden('Liên kết này chỉ dùng cho lịch vừa gửi, không dùng để mở hồ sơ. Vui lòng nhờ phòng khám đối chiếu.');
    const contact = await prisma.contact.findUnique({ where: { id: t.contactId } });
    if (!contact || contact.mergedIntoId) throw bad('Hồ sơ không còn hiệu lực. Vui lòng liên hệ phòng khám.');
    if (acc.links.some((l) => l.contactId === contact.id && l.status === 'verified')) return { status: 'verified' };

    const [samePhone, otherOwner] = await Promise.all([
      contact.phoneNorm ? prisma.contact.count({ where: { phoneNorm: contact.phoneNorm, mergedIntoId: null } }) : 0,
      prisma.customerLink.count({ where: { contactId: contact.id, status: 'verified', accountId: { not: acc.id } } }),
    ]);
    const why = contact.phoneNorm !== acc.phone ? 'số tài khoản khác số trên hồ sơ' : samePhone > 1 ? 'số điện thoại dùng chung nhiều hồ sơ' : otherOwner ? 'hồ sơ đã liên kết tài khoản khác' : null;
    return prisma.$transaction(async (tx) => {
      const code = await nextCode(tx, 'LK-TK');
      const l = await tx.customerLink.create({ data: { code, accountId: acc.id, contactId: contact.id, method: 'secure_link', evidence: `link:${t.id}`, status: 'pending' } });
      if (why) { await reviewTask(tx, l.id, code, contact.id, why); await audit(tx, a, { action: 'customer.link_pending', entity: 'CustomerLink', entityId: l.id, reference: code, reason: why }); return { status: 'pending', code }; }
      await applyVerifiedLink(tx, l, contact.id, 'secure_link', `link:${t.id}`, null);
      await audit(tx, a, { action: 'customer.link_verified', entity: 'CustomerLink', entityId: l.id, reference: code, meta: { method: 'secure_link' } });
      return { status: 'verified', code };
    });
  }
}

/** Nhân viên đối chiếu liên kết tại quầy/qua điện thoại và cấp liên kết đặt lại mật khẩu. */
@Controller('customer-accounts')
export class CustomerAccountController {
  @Get()
  @Can('customer.manage')
  async list(@Query('q') q?: string, @Query('state') state?: string) {
    const s = String(q ?? '').replace(/\D/g, '');
    const where: any = { ...(s.length >= 3 ? { phone: { contains: s } } : {}), ...(state === 'pending' ? { links: { some: { status: 'pending' } } } : {}) };
    const rows = await prisma.customerAccount.findMany({ where, include: { user: { include: { person: true } }, links: { orderBy: { createdAt: 'desc' }, include: { contact: true } } }, orderBy: { createdAt: 'desc' }, take: 50 });
    return rows.map((c) => ({
      id: c.id, userId: c.userId, name: c.user.person.fullName, phone: c.phone, active: c.user.active, createdAt: c.createdAt,
      links: c.links.map((l) => ({ id: l.id, code: l.code, status: l.status, method: l.method, note: l.note, createdAt: l.createdAt, contact: l.contact ? { id: l.contact.id, code: l.contact.code, name: l.contact.displayName, phone: l.contact.phone } : null })),
    }));
  }

  /** Đối chiếu tại quầy: nhân viên ghi bằng chứng, hệ thống lưu người xác minh. */
  @Post(':id/link')
  @Can('customer.manage')
  async link(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ contactId: z.string().uuid(), evidence: z.string().trim().min(3).max(300), linkId: z.string().uuid().optional() }))) b: any) {
    const acc = await prisma.customerAccount.findUnique({ where: { id } }); if (!acc) throw notFound();
    if (!(await prisma.contact.count({ where: { id: b.contactId, mergedIntoId: null } }))) throw notFound();
    return prisma.$transaction(async (tx) => {
      const existing = b.linkId ? await tx.customerLink.findFirst({ where: { id: b.linkId, accountId: id, status: 'pending' } }) : null;
      if (b.linkId && !existing) throw conflict('Yêu cầu liên kết đã được xử lý.');
      const l = existing ?? await tx.customerLink.create({ data: { code: await nextCode(tx, 'LK-TK'), accountId: id, method: 'staff_check' } });
      await applyVerifiedLink(tx, l, b.contactId, 'staff_check', b.evidence, a.userId);
      await audit(tx, a, { action: 'customer.link_verified', entity: 'CustomerLink', entityId: l.id, reference: l.code, reason: b.evidence, meta: { method: 'staff_check' } });
      return { ok: true };
    });
  }

  @Post('links/:id/decide')
  @Can('customer.manage')
  async decide(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ action: z.enum(['reject', 'revoke']), reason: z.string().trim().min(3).max(300) }))) b: any) {
    const l = await prisma.customerLink.findUnique({ where: { id } }); if (!l) throw notFound();
    if (b.action === 'reject' && l.status !== 'pending') throw conflict('Yêu cầu không còn chờ xử lý.');
    if (b.action === 'revoke' && l.status !== 'verified') throw conflict('Chỉ liên kết đã xác minh mới thu hồi được.');
    await prisma.$transaction(async (tx) => {
      await tx.customerLink.update({ where: { id }, data: { status: b.action === 'reject' ? 'rejected' : 'revoked', note: b.reason, decidedBy: a.userId, decidedAt: new Date() } });
      await tx.task.updateMany({ where: { refType: 'customer_link', refId: id, status: { notIn: ['completed', 'cancelled'] } }, data: { status: 'cancelled' } });
      await audit(tx, a, { action: `customer.link_${b.action}`, entity: 'CustomerLink', entityId: id, reference: l.code, reason: b.reason });
    });
    return { ok: true };
  }

  /** Chưa có SMS/Zalo: nhân viên xác minh rồi cấp liên kết đặt lại có hạn, dùng một lần (UC-KH-01). */
  @Post(':id/reset-link')
  @Can('customer.manage')
  async resetLink(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ evidence: z.string().trim().min(3).max(300) }))) b: any) {
    const acc = await prisma.customerAccount.findUnique({ where: { id } }); if (!acc) throw notFound();
    const token = randomToken();
    await prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({ where: { userId: acc.userId, usedAt: null }, data: { usedAt: new Date() } });
      await tx.passwordResetToken.create({ data: { tokenHash: sha256(token), userId: acc.userId, issuedBy: a.userId, expiresAt: addDays(new Date(), 1) } });
      await audit(tx, a, { action: 'customer.reset_link', entity: 'User', entityId: acc.userId, reason: b.evidence });
    });
    return { path: `/tai-khoan/dat-lai/${token}` };
  }
}
