import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import { Act, Can } from '../core/auth';
import { prisma, nextCode } from '../core/db';
import { audit } from '../core/audit';
import { Actor } from '../core/rbac';
import { zp } from '../core/util';
import { bad, conflict, forbidden, notFound, staleVersion } from '../core/errors';

const fields = { title: z.string().trim().min(3).max(150), body: z.string().trim().min(5).max(2000), terms: z.string().trim().max(1000).optional().nullable(), expiresAt: z.coerce.date(), hasMedicalClaim: z.boolean().default(true) };
// Điều khoản ưu đãi không hứa kết quả điều trị (UC-KH-12): chặn các cách nói phổ biến, người duyệt vẫn rà phần còn lại.
const PROMISE = /(cam kết|đảm bảo|bảo đảm|chắc chắn|100\s*%)[^.\n]{0,40}(kết quả|hiệu quả|đẹp|thành công|khỏi)/i;

const row = (c: any) => {
  const clinicalOk = !c.hasMedicalClaim || c.clinicalApprovedVersion === c.version; const opsOk = c.opsApprovedVersion === c.version;
  const by = (s: string) => (c.recipients ?? []).filter((r: any) => r.status === s).length;
  return {
    id: c.id, code: c.code, title: c.title, body: c.body, terms: c.terms, expiresAt: c.expiresAt, version: c.version, status: c.status, hasMedicalClaim: c.hasMedicalClaim, reviewNote: c.reviewNote, scheduledFor: c.scheduledFor, sentAt: c.sentAt, clinicalOk, opsOk, updatedAt: c.updatedAt,
    stats: { recipients: c.recipients?.length ?? 0, delivered: by('delivered'), skipped: by('skipped'), read: (c.recipients ?? []).filter((r: any) => r.readAt).length, noConsent: (c.recipients ?? []).filter((r: any) => r.skipReason === 'no_consent').length, frequency: (c.recipients ?? []).filter((r: any) => r.skipReason === 'frequency_limit').length },
  };
};

/** Bác sĩ duyệt được cả hai bước; Admin vận hành chỉ duyệt vận hành (UC-AD-10). */
function reviewKind(a: Actor, c: { hasMedicalClaim: boolean; clinicalApprovedVersion: number | null; version: number }, wanted?: 'clinical' | 'ops') {
  if (wanted === 'clinical' && !a.isDoctor) throw forbidden('Tuyên bố chuyên môn do bác sĩ duyệt.');
  return wanted ?? (a.isDoctor && c.hasMedicalClaim && c.clinicalApprovedVersion !== c.version ? 'clinical' : 'ops');
}

@Controller('promotions')
export class PromotionController {
  @Get()
  @Can('promo.write')
  async list() {
    const [rows, flag] = await Promise.all([prisma.promoCampaign.findMany({ include: { recipients: true }, orderBy: { updatedAt: 'desc' }, take: 50 }), prisma.moduleFlag.findUnique({ where: { key: 'promotions' } })]);
    return { enabled: !!flag?.enabled, gateNote: flag?.gateNote ?? null, items: rows.map(row) };
  }

  /** Thời điểm mở khuyến mại do Admin quyết định (DEC-03). */
  @Post('flag')
  @Can('promo.ops')
  async flag(@Act() a: Actor, @Body(zp(z.object({ enabled: z.boolean() }))) b: any) {
    await prisma.moduleFlag.upsert({ where: { key: 'promotions' }, update: { enabled: b.enabled, updatedBy: a.userId }, create: { key: 'promotions', enabled: b.enabled, updatedBy: a.userId, gateNote: 'Bật sau nhắc lịch: cần chốt thời điểm mở khuyến mại (DEC-03).' } });
    await audit(prisma, a, { action: 'promotion.flag', meta: { enabled: b.enabled } });
    return { ok: true };
  }

  @Post()
  @Can('promo.write')
  async create(@Act() a: Actor, @Body(zp(z.object(fields))) b: any) {
    if (PROMISE.test(`${b.body} ${b.terms ?? ''}`)) throw bad('Nội dung khuyến mại không được hứa kết quả điều trị.');
    const c = await prisma.promoCampaign.create({ data: { code: await nextCode(prisma, 'KM'), ...b, createdBy: a.userId } });
    await audit(prisma, a, { action: 'promotion.create', entity: 'PromoCampaign', entityId: c.id, reference: c.code });
    return row(c);
  }

  /** Sửa trọng yếu tăng version, duyệt cũ không còn áp dụng; đã qua duyệt thì quay lại chờ duyệt (mục 8.6). */
  @Post(':id/edit')
  @Can('promo.write')
  async edit(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ ...fields, hasMedicalClaim: z.boolean().optional() }))) b: any) {
    const c = await prisma.promoCampaign.findUnique({ where: { id } }); if (!c) throw notFound();
    if (['scheduled', 'sent', 'expired'].includes(c.status)) throw conflict('Chiến dịch đã lên lịch hoặc đã gửi. Hãy hủy rồi tạo chiến dịch mới.');
    if (PROMISE.test(`${b.body} ${b.terms ?? ''}`)) throw bad('Nội dung khuyến mại không được hứa kết quả điều trị.');
    const u = await prisma.promoCampaign.update({ where: { id }, data: { ...b, version: { increment: 1 }, status: c.status === 'draft' ? 'draft' : 'pending_review', reviewNote: null } });
    await audit(prisma, a, { action: 'promotion.edit', entity: 'PromoCampaign', entityId: id, reference: c.code, version: u.version });
    return row(u);
  }

  @Post(':id/submit')
  @Can('promo.write')
  async submit(@Act() a: Actor, @Param('id') id: string) {
    const r = await prisma.promoCampaign.updateMany({ where: { id, status: 'draft' }, data: { status: 'pending_review' } });
    if (!r.count) throw conflict('Chỉ bản nháp mới gửi duyệt được.');
    await audit(prisma, a, { action: 'promotion.submit', entity: 'PromoCampaign', entityId: id });
    return { ok: true };
  }

  /** Tuyên bố chuyên môn hoặc hình ảnh khách do bác sĩ duyệt; Admin duyệt vận hành (UC-KH-12). */
  @Post(':id/review')
  @Can('promo.clinical', 'promo.ops')
  async review(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number(), approve: z.boolean(), note: z.string().trim().max(500).optional(), kind: z.enum(['clinical', 'ops']).optional() }))) b: any) {
    const c = await prisma.promoCampaign.findUnique({ where: { id } }); if (!c) throw notFound();
    if (c.version !== b.version) throw staleVersion();
    if (c.status !== 'pending_review') throw conflict('Chiến dịch không chờ duyệt.');
    if (!b.approve && !b.note) throw bad('Yêu cầu chỉnh sửa cần ghi rõ nội dung.');
    const clinical = reviewKind(a, c, b.kind) === 'clinical';
    const data: any = { reviewNote: b.note ?? null };
    if (!b.approve) data.status = 'draft';
    else if (clinical) { data.clinicalApprovedVersion = c.version; data.clinicalBy = a.userId; }
    else { data.opsApprovedVersion = c.version; data.opsBy = a.userId; }
    const nextClin = clinical && b.approve ? c.version : c.clinicalApprovedVersion; const nextOps = !clinical && b.approve ? c.version : c.opsApprovedVersion;
    if (b.approve && (!c.hasMedicalClaim || nextClin === c.version) && nextOps === c.version) data.status = 'approved';
    await prisma.promoCampaign.update({ where: { id }, data });
    await audit(prisma, a, { action: clinical ? 'promotion.clinical_review' : 'promotion.ops_review', entity: 'PromoCampaign', entityId: id, reference: c.code, version: c.version, meta: { approve: b.approve } });
    return { ok: true };
  }

  /**
   * Lên lịch và chụp danh sách nhận: mọi tài khoản đã liên kết hồ sơ, không lọc theo dữ liệu sức khỏe.
   * Lúc gửi worker mới kiểm tra đồng ý và bỏ qua có lý do (UAT-KH-13).
   */
  @Post(':id/schedule')
  @Can('promo.ops')
  async schedule(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ version: z.number(), scheduledFor: z.coerce.date() }))) b: any) {
    const flag = await prisma.moduleFlag.findUnique({ where: { key: 'promotions' } });
    if (!flag?.enabled) throw conflict('Khuyến mại chưa được bật. Admin bật khi đã chốt thời điểm mở (DEC-03).', 'PROMO_DISABLED');
    const c = await prisma.promoCampaign.findUnique({ where: { id } }); if (!c) throw notFound();
    if (c.version !== b.version) throw staleVersion();
    if (c.status !== 'approved') throw conflict('Chiến dịch chưa được duyệt ở phiên bản hiện tại.');
    if ((c.hasMedicalClaim && c.clinicalApprovedVersion !== c.version) || c.opsApprovedVersion !== c.version) throw conflict('Chiến dịch chưa đủ duyệt ở phiên bản này.');
    if (c.expiresAt <= b.scheduledFor) throw bad('Thời điểm gửi phải trước khi khuyến mại hết hạn.');
    const accounts = await prisma.customerAccount.findMany({ where: { user: { active: true }, links: { some: { status: 'verified' } } }, select: { id: true } });
    await prisma.$transaction(async (tx) => {
      await tx.promoRecipient.deleteMany({ where: { campaignId: id } });
      await tx.promoRecipient.createMany({ data: accounts.map((x) => ({ campaignId: id, accountId: x.id })) });
      await tx.promoCampaign.update({ where: { id }, data: { status: 'scheduled', scheduledFor: b.scheduledFor } });
      await audit(tx, a, { action: 'promotion.schedule', entity: 'PromoCampaign', entityId: id, reference: c.code, version: c.version, meta: { recipients: accounts.length } });
    });
    return { ok: true, recipients: accounts.length };
  }

  @Post(':id/cancel')
  @Can('promo.ops')
  async cancel(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ reason: z.string().trim().min(3).max(300) }))) b: any) {
    const c = await prisma.promoCampaign.findUnique({ where: { id } }); if (!c) throw notFound();
    if (['sent', 'expired', 'cancelled'].includes(c.status)) throw conflict('Chiến dịch đã kết thúc.');
    await prisma.promoCampaign.update({ where: { id }, data: { status: 'cancelled', reviewNote: b.reason } });
    await audit(prisma, a, { action: 'promotion.cancel', entity: 'PromoCampaign', entityId: id, reference: c.code, reason: b.reason });
    return { ok: true };
  }
}
