import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { Act, Can } from '../core/auth';
import { prisma, nextCode, Tx } from '../core/db';
import { audit } from '../core/audit';
import { Actor } from '../core/rbac';
import { initials, methodDiffs, vnDay, vnDayRange, zp } from '../core/util';
import { bad, conflict, notFound } from '../core/errors';

const money = z.number().int().positive().max(100_000_000_000);
const DISCOUNT_LIMIT_BP = 1000; // Hệ thống chỉ lập báo giá giảm tối đa 10%; giảm hơn phòng khám xử lý ngoài hệ thống (cấu hình tạm, chờ DEC-06).
const QUOTE_VALID_DAYS = 30;
const search = (q: string) => ({ contains: q, mode: 'insensitive' as const });

const payRow = (p: any) => ({ id: p.id, code: p.code, kind: p.kind, amount: p.amount, method: p.method, reference: p.reference, receivedAt: p.receivedAt, reconciled: !!p.reconciliationId, quoteCode: p.quote?.code ?? null, contact: { id: p.contact.id, code: p.contact.code, name: p.contact.displayName, initials: initials(p.contact.displayName) } });

/** Phiếu của một thu ngân trong ngày chưa thuộc đợt đối soát nào. */
function pendingWhere(day: string, cashierId: string) {
  const { start, end } = vnDayRange(day);
  return { status: 'received' as const, receivedBy: cashierId, receivedAt: { gte: start, lt: end }, reconciliationId: null };
}

async function assertContact(tx: Tx, id: string) {
  if (!(await tx.contact.count({ where: { id, mergedIntoId: null } }))) throw notFound();
}

@Controller('finance')
export class FinanceController {
  @Get('cashier')
  @Can('finance.read')
  async cashier(@Act() a: Actor, @Query('date') date?: string, @Query('q') q?: string) {
    const day = date ?? vnDay(); const { start, end } = vnDayRange(day);
    const receivedAt = { gte: start, lt: end };
    const [rows, byKind, pending, mine] = await Promise.all([
      prisma.payment.findMany({ where: { receivedAt, ...(q ? { OR: [{ code: search(q) }, { reference: search(q) }, { contact: { displayName: search(q) } }] } : {}) }, include: { contact: true, quote: true }, orderBy: { receivedAt: 'desc' } }),
      prisma.payment.groupBy({ by: ['kind'], where: { status: 'received', receivedAt }, _sum: { amount: true } }),
      prisma.payment.groupBy({ by: ['method'], where: pendingWhere(day, a.userId), _sum: { amount: true }, _count: true }),
      prisma.reconciliation.findMany({ where: { businessDay: day, cashierId: a.userId }, orderBy: { createdAt: 'asc' } }),
    ]);
    const sumOf = (kind: string) => byKind.find((x) => x.kind === kind)?._sum.amount ?? 0n;
    return {
      day, payments: rows.map(payRow),
      totals: { received: sumOf('deposit') + sumOf('payment'), deposits: sumOf('deposit') },
      pending: pending.map((x) => ({ method: x.method, amount: x._sum.amount ?? 0n, count: x._count })),
      reconciliations: mine.map((r) => ({ id: r.id, code: r.code, status: r.status, diffs: methodDiffs(r.expected, r.counted) })),
    };
  }

  @Post('payments')
  @Can('finance.write')
  async pay(@Act() a: Actor, @Body(zp(z.object({ contactId: z.string().uuid(), quoteId: z.string().uuid().optional().nullable(), kind: z.enum(['deposit', 'payment']), amount: money, method: z.enum(['Tiền mặt', 'Chuyển khoản', 'Thẻ']), reference: z.string().trim().max(60).optional().nullable(), idempotencyKey: z.string().min(8).max(100) }))) b: any) {
    if (b.method !== 'Tiền mặt' && !b.reference) throw bad('Chuyển khoản/thẻ cần mã tham chiếu để đối soát.');
    const dup = await prisma.payment.findUnique({ where: { idemKey: b.idempotencyKey }, include: { contact: true, quote: true } });
    if (dup) return { ...payRow(dup), duplicate: true }; // Retry không ghi thu hai lần (UAT tài chính).
    if (b.reference && await prisma.payment.count({ where: { reference: b.reference, method: b.method } })) throw conflict('Mã tham chiếu này đã được ghi nhận. Kiểm tra lại trước khi thu.', 'DUP_REFERENCE');
    return prisma.$transaction(async (tx) => {
      await assertContact(tx, b.contactId);
      if (b.quoteId) {
        const q = await tx.quote.findUnique({ where: { id: b.quoteId } });
        if (!q || q.contactId !== b.contactId) throw bad('Báo giá không thuộc khách này.');
        if (q.status !== 'issued') throw conflict('Báo giá không còn hiệu lực.');
      }
      const p = await tx.payment.create({ data: { code: await nextCode(tx, 'PT'), idemKey: b.idempotencyKey, contactId: b.contactId, quoteId: b.quoteId, kind: b.kind, amount: BigInt(b.amount), method: b.method, reference: b.reference, receivedBy: a.userId, status: 'received' }, include: { contact: true, quote: true } });
      await audit(tx, a, { action: 'payment.receive', entity: 'Payment', entityId: p.id, reference: p.code, meta: { kind: b.kind, amount: b.amount, method: b.method } });
      return payRow(p);
    });
  }

  /** Danh mục lập báo giá: gồm cả dịch vụ không mở đặt công khai; số tiền do người lập nhập. */
  @Get('services')
  @Can('finance.read')
  async services() {
    return prisma.service.findMany({ where: { active: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  }

  @Get('quotes')
  @Can('finance.read')
  async quotes(@Query('q') q?: string) {
    const rows = await prisma.quote.findMany({ where: q ? { OR: [{ code: search(q) }, { contact: { displayName: search(q) } }] } : {}, include: { contact: true, items: true, payments: true }, orderBy: { createdAt: 'desc' }, take: 50 });
    return rows.map((x) => ({ id: x.id, code: x.code, status: x.status, total: x.total, service: x.items.map((i) => i.description).join(', '), contact: { id: x.contact.id, name: x.contact.displayName, code: x.contact.code, initials: initials(x.contact.displayName) }, paid: x.payments.filter((p) => p.status === 'received').reduce((s, p) => s + p.amount, 0n) }));
  }

  /** Dịch vụ không niêm yết giá: người lập nhập số tiền, báo giá giữ nguyên số đó sau khi phát hành. */
  @Post('quotes')
  @Can('finance.write')
  async newQuote(@Act() a: Actor, @Body(zp(z.object({ contactId: z.string().uuid(), items: z.array(z.object({ serviceId: z.string().uuid(), qty: z.number().int().min(1).max(100), unitAmount: z.number().int().min(0) })).min(1), discount: z.number().int().min(0).default(0), discountReason: z.string().trim().max(200).optional() }))) b: any) {
    return prisma.$transaction(async (tx) => {
      await assertContact(tx, b.contactId);
      const items: any[] = []; let subtotal = 0n;
      for (const i of b.items) {
        const service = await tx.service.findFirst({ where: { id: i.serviceId, active: true } });
        if (!service) throw bad('Dịch vụ không tồn tại hoặc đã ngừng dùng.');
        const unitAmount = BigInt(i.unitAmount);
        subtotal += unitAmount * BigInt(i.qty);
        items.push({ description: service.name, qty: i.qty, unitAmount });
      }
      const discount = BigInt(b.discount);
      if (discount > subtotal) throw bad('Giảm giá vượt tổng tiền.');
      if (discount > 0n && !b.discountReason) throw bad('Giảm giá cần lý do.');
      if (discount * 10000n > subtotal * BigInt(DISCOUNT_LIMIT_BP)) throw bad('Giảm trên 10% không lập được trên hệ thống. Phòng khám xử lý riêng.', 'DISCOUNT_OVER_LIMIT');
      const q = await tx.quote.create({ data: { code: await nextCode(tx, 'BG'), contactId: b.contactId, subtotal, discount, discountReason: b.discountReason, total: subtotal - discount, validUntil: new Date(Date.now() + QUOTE_VALID_DAYS * 86400_000), status: 'issued', createdBy: a.userId, createdByPerson: a.personId, items: { create: items } } });
      await audit(tx, a, { action: 'quote.create', entity: 'Quote', entityId: q.id, reference: q.code, meta: { status: q.status } });
      return { id: q.id, code: q.code, status: q.status };
    });
  }

  /** Đối soát các phiếu đang chờ của người gửi: không sửa giao dịch để khớp; lệch thì lưu số lệch kèm lý do. Một ngày có thể có nhiều đợt. */
  @Post('reconciliations')
  @Can('finance.write')
  async reconcile(@Act() a: Actor, @Body(zp(z.object({ day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), counted: z.record(z.string(), z.number().int().min(0)), note: z.string().trim().max(300).optional() }))) b: any) {
    const day = b.day ?? vnDay();
    return prisma.$transaction(async (tx) => {
      const pays = await tx.payment.findMany({ where: pendingWhere(day, a.userId), select: { id: true, method: true, amount: true } });
      if (pays.length === 0) throw conflict('Không có phiếu nào chờ đối soát.');
      const expected: Record<string, number> = {};
      for (const p of pays) expected[p.method] = (expected[p.method] ?? 0) + Number(p.amount);
      const diffs = methodDiffs(expected, b.counted);
      if (diffs.length > 0 && !b.note) throw bad('Có chênh lệch: cần ghi lý do.');
      const difference = diffs.reduce((s, x) => s + x.diff, 0); // Lệch ròng có thể bằng 0 khi hai phương thức bù nhau; trạng thái dựa trên từng phương thức.
      const rec = await tx.reconciliation.create({ data: { code: await nextCode(tx, 'DS'), businessDay: day, cashierId: a.userId, expected, counted: b.counted, difference: BigInt(difference), note: b.note, status: diffs.length === 0 ? 'matched' : 'discrepancy' } });
      const marked = await tx.payment.updateMany({ where: { id: { in: pays.map((p) => p.id) }, reconciliationId: null }, data: { reconciliationId: rec.id } });
      if (marked.count !== pays.length) throw conflict('Các phiếu này vừa được đối soát. Vui lòng tải lại.');
      await audit(tx, a, { action: 'reconciliation.submit', entity: 'Reconciliation', entityId: rec.id, reference: rec.code, meta: { difference, status: rec.status } });
      return { id: rec.id, code: rec.code, status: rec.status, diffs };
    });
  }
}
