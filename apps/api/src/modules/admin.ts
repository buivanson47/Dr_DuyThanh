import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { Act, Can, hashPassword, randomToken } from '../core/auth';
import { prisma, nextCode } from '../core/db';
import { audit } from '../core/audit';
import { ACTION_LABELS, actionLabel, RETIRED_ACTIONS } from '../core/audit-actions';
import { Actor, can } from '../core/rbac';
import { contactWhere } from '../core/scope';
import { initials, methodDiffs, vnDay, vnDayRange, zp } from '../core/util';
import { bad, conflict, forbidden, notFound } from '../core/errors';

const OPEN = { notIn: ['completed', 'cancelled'] as ('completed' | 'cancelled')[] };
const monthRange = (period?: string) => {
  const p = period && /^\d{4}-\d{2}$/.test(period) ? period : vnDay().slice(0, 7);
  const start = new Date(`${p}-01T00:00:00+07:00`); const [y, m] = p.split('-').map(Number);
  const end = new Date(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01T00:00:00+07:00`);
  return { p, start, end };
};

/** Dòng tiền quản trị của một khoảng: tiền đã nhận trừ tiền đã hoàn, cùng cách tính với đối soát. */
async function cashBetween(from: Date, to: Date) {
  const [pays, refunds] = await Promise.all([
    prisma.payment.groupBy({ by: ['kind'], where: { status: 'received', receivedAt: { gte: from, lt: to } }, _sum: { amount: true } }),
    prisma.refundRequest.aggregate({ where: { status: 'refunded', processedAt: { gte: from, lt: to } }, _sum: { amount: true } }),
  ]);
  const received = pays.reduce((s, x) => s + Number(x._sum.amount ?? 0n), 0);
  const refunded = Number(refunds._sum.amount ?? 0n);
  return { received, deposits: Number(pays.find((x) => x.kind === 'deposit')?._sum.amount ?? 0n), refunded, net: received - refunded };
}
const apptSummary = (rows: { status: string; _count: number }[]) => {
  const n = (...st: string[]) => rows.filter((r) => st.includes(r.status)).reduce((s, r) => s + r._count, 0);
  return { attended: n('checked_in', 'in_progress', 'completed'), noShow: n('no_show'), pending: n('requested', 'confirmed'), cancelled: n('cancelled', 'declined', 'expired') };
};

/** Bác sĩ phải là Admin; bác sĩ thứ hai cần quyết định lại trước khi cấp (DEC-02). */
async function assertDoctorFlag(role: string, isDoctor: boolean, exceptId?: string) {
  if (!isDoctor) return;
  if (role !== 'ADMIN') throw bad('Tài khoản bác sĩ phải có role Admin.');
  if (await prisma.user.count({ where: { isDoctor: true, active: true, ...(exceptId ? { id: { not: exceptId } } : {}) } })) throw conflict('Đã có tài khoản bác sĩ. Thêm bác sĩ thứ hai cần quyết định lại (DEC-02).', 'SECOND_DOCTOR');
}

const USERNAME = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/).refine((u) => !/^\d+$/.test(u), 'Tên đăng nhập toàn số dành cho tài khoản khách');
const OPEN_OPP = { notIn: ['won', 'lost'] as ('won' | 'lost')[] };
const STAFF_ALIVE = { role: { not: 'CUSTOMER' as const }, deletedAt: null };
async function findStaff(id: string) {
  const u = await prisma.user.findFirst({ where: { id, ...STAFF_ALIVE }, include: { person: true } });
  if (!u) throw notFound();
  return u;
}
async function handOver(tx: Prisma.TransactionClient, fromId: string, toId: string) {
  await tx.task.updateMany({ where: { ownerId: fromId, status: OPEN }, data: { ownerId: toId, status: 'assigned' } });
  await tx.opportunity.updateMany({ where: { ownerId: fromId, status: OPEN_OPP }, data: { ownerId: toId } });
  await tx.recall.updateMany({ where: { ownerId: fromId, status: 'open' }, data: { ownerId: toId } });
}

/** Dữ liệu phải giữ để truy vết, kể cả Admin không xóa được (mục 2.4, BR-045). */
const NOT_DELETABLE: Record<string, string> = {
  payment: 'Giao dịch đã chốt không xóa được.', refund: 'Giao dịch đã chốt không xóa được.', reconciliation: 'Đối soát đã chốt không xóa được. Hãy điều chỉnh có lý do.',
  encounter: 'Hồ sơ chuyên môn đã chốt không ghi đè hay xóa được. Hãy bổ sung phiên bản mới có lý do.', episode: 'Hồ sơ chuyên môn không xóa được. Hãy bổ sung phiên bản mới có lý do.', care_plan: 'Hồ sơ chuyên môn không xóa được. Hãy lập phiên bản mới.',
  audit: 'Nhật ký hệ thống chỉ xem, không sửa hay xóa.',
  contact: 'Khách hàng không xóa hẳn ở đây. Hãy ẩn có lý do; xóa hẳn đi theo yêu cầu của khách và thời hạn lưu trữ.', opportunity: 'Hãy đóng cơ hội có lý do thay vì xóa.', appointment: 'Hãy hủy lịch có lý do thay vì xóa.',
};

@Controller('admin')
export class AdminController {
  /** Xóa theo mục 2.4: đang được tham chiếu thì ngừng dùng, không xóa hẳn (UAT-AD-14). */
  @Post('records/:type/:id/delete')
  @Can('admin.delete')
  async deleteRecord(@Act() a: Actor, @Param('type') type: string, @Param('id') id: string, @Body(zp(z.object({ reason: z.string().trim().min(3).max(300) }))) b: any) {
    if (NOT_DELETABLE[type]) throw conflict(NOT_DELETABLE[type], 'NOT_DELETABLE');
    const inUse = () => conflict('Đối tượng đang được tham chiếu nên không xóa hẳn được. Hãy ngừng dùng thay vì xóa.', 'IN_USE');
    await prisma.$transaction(async (tx) => {
      if (type === 'service') {
        if (!(await tx.service.count({ where: { id } }))) throw notFound();
        const refs = await Promise.all([tx.appointment.count({ where: { serviceId: id } }), tx.opportunity.count({ where: { serviceId: id } }), tx.serviceEpisode.count({ where: { serviceId: id } }), tx.quoteItem.count({ where: { priceItemId: { in: (await tx.priceItem.findMany({ where: { serviceId: id }, select: { id: true } })).map((x) => x.id) } } })]);
        if (refs.some(Boolean)) throw inUse();
        await tx.priceItem.deleteMany({ where: { serviceId: id } });
        await tx.service.delete({ where: { id } });
      } else if (type === 'resource') {
        const r = await tx.resource.findUnique({ where: { id } }); if (!r) throw notFound();
        const refs = await Promise.all([tx.resourceBooking.count({ where: { resourceId: id } }), tx.appointment.count({ where: { OR: [{ doctorId: id }, { roomId: id }] } })]);
        if (r.kind === 'DOCTOR' || refs.some(Boolean)) throw inUse();
        await tx.availability.deleteMany({ where: { resourceId: id } }); await tx.timeOff.deleteMany({ where: { resourceId: id } });
        await tx.resource.delete({ where: { id } });
      } else if (type === 'template') {
        const t = await tx.formTemplate.findUnique({ where: { id } }); if (!t) throw notFound();
        if (t.status !== 'draft') throw inUse();
        await tx.formTemplate.delete({ where: { id } });
      } else if (type === 'task') {
        if (!(await tx.task.count({ where: { id } }))) throw notFound();
        await tx.task.delete({ where: { id } });
      } else if (type === 'content') {
        const c = await tx.contentItem.findUnique({ where: { id } }); if (!c) throw notFound();
        if (c.status === 'published') throw conflict('Nội dung đã phát hành: hãy thu hồi thay vì xóa.', 'IN_USE');
        await tx.contentItem.delete({ where: { id } });
      } else if (type === 'promotion') {
        const c = await tx.promoCampaign.findUnique({ where: { id } }); if (!c) throw notFound();
        if (['scheduled', 'sent'].includes(c.status)) throw conflict('Chiến dịch đã lên lịch hoặc đã gửi: hãy hủy thay vì xóa.', 'IN_USE');
        await tx.promoRecipient.deleteMany({ where: { campaignId: id } });
        await tx.promoCampaign.delete({ where: { id } });
      } else if (type === 'knowledge_version') {
        const v = await tx.knowledgeVersion.findUnique({ where: { id } }); if (!v) throw notFound();
        if (!['draft', 'rejected', 'changes_requested'].includes(v.status)) throw conflict('Bản đã dùng cho tri thức: hãy thu hồi thay vì xóa.', 'IN_USE');
        await tx.knowledgeVersion.delete({ where: { id } });
      } else throw bad('Loại đối tượng không hỗ trợ xóa.');
      await audit(tx, a, { action: `${type}.delete`, entity: type, entityId: id, reason: b.reason });
    });
    return { ok: true };
  }

  // ---------- Tổng quan: việc tồn đọng tính theo hiện tại; số theo kỳ tính từ lịch sử, không từ snapshot status ----------
  @Get('dashboard')
  @Can('dashboard.read')
  async dashboard(@Query('period') period?: string) {
    const { p, start, end } = monthRange(period);
    const now = new Date(); const today = vnDayRange(vnDay());
    const cohort = await prisma.opportunity.findMany({ where: { createdAt: { gte: start, lt: end } }, select: { id: true, source: true } });
    const ids = cohort.map((c) => c.id);
    const evs = await prisma.opportunityEvent.findMany({ where: { opportunityId: { in: ids } }, select: { opportunityId: true, toStatus: true, fromStatus: true } });
    const reached = (...st: string[]) => new Set(evs.filter((e) => e.toStatus && st.includes(e.toStatus)).map((e) => e.opportunityId)).size;
    const funnel = [
      { key: 'lead', label: 'Khách mới', value: ids.length },
      { key: 'consulting', label: 'Đang tư vấn', value: reached('contacting', 'consulting', 'appointment_scheduled', 'attended', 'won') },
      { key: 'won', label: 'Đã chốt', value: reached('won') },
    ];
    const bySource = new Map<string, number>();
    for (const c of cohort) bySource.set(c.source, (bySource.get(c.source) ?? 0) + 1);

    const [overdue, unowned, requested, recalls, records, promos, badChannels, diffs, monthAppts, todayAppts, monthCash, todayCash] = await Promise.all([
      prisma.task.count({ where: { status: OPEN, dueAt: { lt: now } } }),
      prisma.task.count({ where: { status: OPEN, ownerId: null } }),
      prisma.appointment.count({ where: { status: 'requested' } }),
      prisma.recall.count({ where: { status: 'open', OR: [{ dueAt: { lt: now } }, { nextAction: null }] } }),
      prisma.task.count({ where: { kind: 'RECORD_MISSING', status: OPEN } }),
      prisma.promoCampaign.count({ where: { status: 'pending_review' } }),
      prisma.channel.count({ where: { status: 'sync_error' } }),
      prisma.reconciliation.findMany({ where: { status: 'discrepancy' }, orderBy: { businessDay: 'asc' } }),
      prisma.appointment.groupBy({ by: ['status'], where: { startsAt: { gte: start, lt: end } }, _count: true }),
      prisma.appointment.groupBy({ by: ['status'], where: { startsAt: { gte: today.start, lt: today.end } }, _count: true }),
      cashBetween(start, end),
      cashBetween(today.start, today.end),
    ]);
    const cashiers = await prisma.user.findMany({ where: { id: { in: diffs.map((r) => r.cashierId) } }, select: { id: true, person: { select: { fullName: true } } } });
    const attention = [
      { key: 'overdue', count: overdue, label: 'Việc quá hạn', detail: 'Đã qua hạn mà chưa xong', href: '/nhan-vien', tone: 'bad' },
      { key: 'unowned', count: unowned, label: 'Việc chưa có người nhận', detail: 'Cần giao cho nhân viên', href: '/nhan-vien', tone: 'warn' },
      { key: 'requested', count: requested, label: 'Yêu cầu đặt lịch chờ xác nhận', detail: 'Khách đang chờ phòng khám phản hồi', href: '/nhan-vien/lich', tone: 'warn' },
      { key: 'recalls', count: recalls, label: 'Tái khám cần theo dõi', detail: 'Đã quá hạn hoặc chưa có bước tiếp theo', href: '/bac-si/case', tone: 'warn' },
      { key: 'records', count: records, label: 'Hồ sơ chưa hoàn thiện', detail: 'Còn thiếu sau lần khám', href: '/bac-si', tone: 'warn' },
      { key: 'promos', count: promos, label: 'Chiến dịch khuyến mại chờ duyệt', detail: 'Chưa gửi được cho đến khi duyệt', href: '/nhan-vien/khuyen-mai', tone: 'warn' },
      { key: 'channels', count: badChannels, label: 'Kênh mạng xã hội lỗi đồng bộ', detail: 'Số liệu kênh đang không cập nhật', href: '/admin/kenh', tone: 'bad' },
    ].filter((x) => x.count > 0);
    return {
      period: p, funnel, attention,
      // Lệch ròng có thể bằng 0 khi hai phương thức bù nhau, nên trả lệch theo từng phương thức.
      reconciliations: diffs.map((r) => ({ id: r.id, code: r.code, day: r.businessDay, note: r.note, cashier: cashiers.find((u) => u.id === r.cashierId)?.person.fullName ?? '—', diffs: methodDiffs(r.expected, r.counted) })),
      today: { ...apptSummary(todayAppts), cash: todayCash.net },
      month: { appointments: apptSummary(monthAppts), cash: monthCash, sources: [...bySource].map(([source, count]) => ({ source, count })).sort((x, y) => y.count - x.count) },
    };
  }

  /** Admin ghi nhận cách xử lý khoản lệch; không sửa giao dịch hay số đã đếm. */
  @Post('reconciliations/:id/close')
  @Can('dashboard.read')
  async closeReconciliation(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ note: z.string().trim().min(3).max(300) }))) b: any) {
    const r = await prisma.reconciliation.findUnique({ where: { id } }); if (!r) throw notFound();
    if (r.status !== 'discrepancy') throw conflict('Đối soát này không còn chờ xử lý.');
    await prisma.$transaction(async (tx) => {
      await tx.reconciliation.update({ where: { id }, data: { status: 'closed', decidedBy: a.userId, decidedAt: new Date(), decisionNote: b.note } });
      await audit(tx, a, { action: 'reconciliation.close', entity: 'Reconciliation', entityId: id, reference: r.code, reason: b.note });
    });
    return { ok: true };
  }

  // ---------- Nhân sự ----------
  @Get('staff')
  @Can('admin.staff')
  async staff() {
    const rows = await prisma.user.findMany({ where: STAFF_ALIVE, include: { person: true }, orderBy: { createdAt: 'asc' } });
    const [tasks, opps, recalls] = await Promise.all([
      prisma.task.groupBy({ by: ['ownerId'], where: { status: OPEN }, _count: true }),
      prisma.opportunity.groupBy({ by: ['ownerId'], where: { status: OPEN_OPP }, _count: true }),
      prisma.recall.groupBy({ by: ['ownerId'], where: { status: 'open' }, _count: true }),
    ]);
    const countOf = (list: { ownerId: string | null; _count: number }[], id: string) => list.find((x) => x.ownerId === id)?._count ?? 0;
    return {
      users: rows.map((u) => ({ id: u.id, username: u.username, name: u.person.fullName, code: u.person.code, initials: initials(u.person.fullName), role: u.role, isDoctor: u.isDoctor, scopeNote: u.scopeNote, active: u.active, createdAt: u.createdAt, openTasks: countOf(tasks, u.id), openWork: countOf(tasks, u.id) + countOf(opps, u.id) + countOf(recalls, u.id) })),
    };
  }

  /** Mọi nhân viên cùng một bộ quyền: không có bước chọn nhóm (UC-AD-02, UAT-AD-01). */
  @Post('staff')
  @Can('admin.staff')
  async addStaff(@Act() a: Actor, @Body(zp(z.object({ fullName: z.string().trim().min(2).max(100), username: USERNAME, role: z.enum(['STAFF', 'ADMIN']), isDoctor: z.boolean().default(false), personId: z.string().uuid().optional(), scopeNote: z.string().trim().max(200).optional() }))) b: any) {
    if (await prisma.user.count({ where: { username: b.username } })) throw conflict('Tên đăng nhập đã tồn tại.');
    await assertDoctorFlag(b.role, b.isDoctor);
    const temp = randomToken().slice(0, 16);
    return prisma.$transaction(async (tx) => {
      const personId = b.personId ?? (await tx.person.create({ data: { code: await nextCode(tx, 'NS'), fullName: b.fullName } })).id;
      const u = await tx.user.create({ data: { personId, username: b.username, passwordHash: await hashPassword(temp), role: b.role, isDoctor: b.isDoctor, scopeNote: b.scopeNote || null, mustChangePw: true } });
      if (b.isDoctor) await tx.resource.create({ data: { kind: 'DOCTOR', name: `BS. ${b.fullName}`, userId: u.id } });
      await audit(tx, a, { action: 'staff.create', entity: 'User', entityId: u.id, meta: { role: b.role, isDoctor: b.isDoctor } });
      return { id: u.id, temporaryPassword: temp }; // Chỉ hiện một lần.
    });
  }

  /** Sửa thông tin và quyền. Chỉ khi quyền đổi mới cần lý do và đăng xuất các phiên. */
  @Post('staff/:id')
  @Can('admin.staff')
  async updateStaff(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ fullName: z.string().trim().min(2).max(100).optional(), username: USERNAME.optional(), scopeNote: z.string().trim().max(200).optional(), role: z.enum(['STAFF', 'ADMIN']).optional(), isDoctor: z.boolean().optional(), reason: z.string().trim().max(200).optional() }))) b: any) {
    const u = await findStaff(id);
    const role = b.role ?? u.role; const isDoctor = b.isDoctor ?? u.isDoctor; const fullName = b.fullName ?? u.person.fullName;
    const accessChanged = role !== u.role || isDoctor !== u.isDoctor;
    if (accessChanged) {
      if ((b.reason ?? '').length < 3) throw bad('Đổi quyền cần nhập lý do.');
      if (u.role === 'ADMIN' && role !== 'ADMIN' && (await prisma.user.count({ where: { active: true, role: 'ADMIN' } })) <= 1) throw conflict('Không thể bỏ quyền Admin cuối cùng.');
      await assertDoctorFlag(role, isDoctor, id);
    }
    if (b.username && b.username !== u.username && (await prisma.user.count({ where: { username: b.username } }))) throw conflict('Tên đăng nhập đã tồn tại.');
    await prisma.$transaction(async (tx) => {
      await tx.person.update({ where: { id: u.personId }, data: { fullName } });
      await tx.user.update({ where: { id }, data: { role, isDoctor, username: b.username ?? u.username, scopeNote: b.scopeNote === undefined ? u.scopeNote : b.scopeNote || null } });
      if (isDoctor && (accessChanged || fullName !== u.person.fullName)) await tx.resource.upsert({ where: { userId: id }, update: { active: true, name: `BS. ${fullName}` }, create: { kind: 'DOCTOR', name: `BS. ${fullName}`, userId: id } });
      if (!isDoctor && accessChanged) await tx.resource.updateMany({ where: { userId: id, kind: 'DOCTOR' }, data: { active: false } });
      if (accessChanged) await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }); // Quyền đổi thì đăng nhập lại.
      await audit(tx, a, { action: accessChanged ? 'staff.access_change' : 'staff.update', entity: 'User', entityId: id, reason: accessChanged ? b.reason : undefined, meta: { from: u.role, role, isDoctor, fullName, username: b.username ?? u.username } });
    });
    return { ok: true };
  }

  /** Xóa nhân sự: ẩn khỏi danh sách và không đăng nhập được; giữ bản ghi để nhật ký và lịch sử vẫn truy vết được (BR-045). */
  @Post('staff/:id/delete')
  @Can('admin.staff')
  async deleteStaff(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ reason: z.string().trim().min(3).max(200), transferToId: z.string().uuid().optional() }))) b: any) {
    const u = await findStaff(id);
    if (id === a.userId) throw conflict('Không thể tự xóa tài khoản của mình.');
    const res = u.isDoctor ? await prisma.resource.findUnique({ where: { userId: id } }) : null;
    const upcoming = res ? await prisma.appointment.count({ where: { doctorId: res.id, status: 'confirmed', startsAt: { gte: new Date() } } }) : 0;
    if (upcoming) throw conflict(`Bác sĩ còn ${upcoming} lịch đã xác nhận sắp tới: hãy đổi lịch trước khi xóa.`, 'HAS_APPOINTMENTS');
    const [tasks, opps, recalls] = await Promise.all([prisma.task.count({ where: { ownerId: id, status: OPEN } }), prisma.opportunity.count({ where: { ownerId: id, status: OPEN_OPP } }), prisma.recall.count({ where: { ownerId: id, status: 'open' } })]);
    const open = tasks + opps + recalls;
    if (open && !b.transferToId) throw conflict(`Tài khoản còn ${open} việc chưa xong: cần chọn người nhận bàn giao.`, 'NEEDS_TRANSFER');
    if (b.transferToId && (b.transferToId === id || !(await prisma.user.count({ where: { id: b.transferToId, active: true, role: { not: 'CUSTOMER' } } })))) throw bad('Người nhận bàn giao không hợp lệ.');
    await prisma.$transaction(async (tx) => {
      if (b.transferToId) await handOver(tx, id, b.transferToId);
      // Trả lại tên đăng nhập để dùng cho người mới; tên cũ còn trong nhật ký.
      await tx.user.update({ where: { id }, data: { active: false, deletedAt: new Date(), username: `deleted-${id.slice(0, 8)}-${u.username}` } });
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.resource.updateMany({ where: { userId: id, kind: 'DOCTOR' }, data: { active: false } });
      await audit(tx, a, { action: 'staff.delete', entity: 'User', entityId: id, reference: u.username, reason: b.reason, meta: { transferred: open } });
    });
    return { ok: true };
  }

  /** Khoá tài khoản: thu hồi session ngay, phải có người nhận việc tồn (UAT-AD-07). */
  @Post('staff/:id/lock')
  @Can('admin.staff')
  async lock(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ reason: z.string().trim().min(3).max(200), transferToId: z.string().uuid().optional() }))) b: any) {
    const u = await findStaff(id);
    if (id === a.userId) throw conflict('Không thể tự khoá tài khoản của mình.');
    if (u.role === 'ADMIN' && (await prisma.user.count({ where: { active: true, role: 'ADMIN' } })) <= 1) throw conflict('Không thể khoá Admin cuối cùng.');
    const open = await prisma.task.count({ where: { ownerId: id, status: OPEN } });
    if (open && !b.transferToId) throw conflict(`Tài khoản còn ${open} việc chưa xong: cần chọn người nhận bàn giao.`, 'NEEDS_TRANSFER');
    await prisma.$transaction(async (tx) => {
      if (b.transferToId) await handOver(tx, id, b.transferToId);
      await tx.user.update({ where: { id }, data: { active: false } });
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await audit(tx, a, { action: 'staff.lock', entity: 'User', entityId: id, reason: b.reason, meta: { transferred: open } });
    });
    return { ok: true };
  }

  @Post('staff/:id/unlock')
  @Can('admin.staff')
  async unlock(@Act() a: Actor, @Param('id') id: string) {
    await findStaff(id);
    await prisma.user.update({ where: { id }, data: { active: true } });
    await audit(prisma, a, { action: 'staff.unlock', entity: 'User', entityId: id });
    return { ok: true };
  }

  @Post('staff/:id/reset-password')
  @Can('admin.staff')
  async resetPw(@Act() a: Actor, @Param('id') id: string) {
    await findStaff(id);
    const temp = randomToken().slice(0, 16);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { passwordHash: await hashPassword(temp), mustChangePw: true } });
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await audit(tx, a, { action: 'staff.reset_password', entity: 'User', entityId: id });
    });
    return { temporaryPassword: temp };
  }

  // ---------- Dịch vụ ----------
  @Get('catalog')
  @Can('admin.config')
  async catalog() {
    const rows = await prisma.service.findMany({ include: { prices: { select: { id: true } }, _count: { select: { appointments: true, opportunities: true, episodes: true } } }, orderBy: [{ category: 'asc' }, { name: 'asc' }] });
    // Báo giá cũ chốt theo PriceItem nên phải đếm riêng; cùng điều kiện với kiểm tra khi xóa.
    const quoted = await prisma.quoteItem.groupBy({ by: ['priceItemId'], _count: true, where: { priceItemId: { in: rows.flatMap((s) => s.prices.map((p) => p.id)) } } });
    const byPrice = new Map(quoted.map((q) => [q.priceItemId, q._count]));
    return { services: rows.map(({ _count, prices, ...s }) => ({ ...s, usage: { ..._count, quotes: prices.reduce((n, p) => n + (byPrice.get(p.id) ?? 0), 0) } })) };
  }

  /** Đổi tên nghiệp vụ cho mọi dịch vụ trong nhóm; trùng tên nhóm có sẵn thì gộp vào nhóm đó. */
  @Post('service-categories/rename')
  @Can('admin.config')
  async renameCategory(@Act() a: Actor, @Body(zp(z.object({ from: z.string().trim().max(60), to: z.string().trim().min(1).max(60) }))) b: any) {
    return prisma.$transaction(async (tx) => {
      const r = await tx.service.updateMany({ where: { category: b.from }, data: { category: b.to } });
      if (!r.count) throw notFound();
      await audit(tx, a, { action: 'service.category_rename', entity: 'Service', reference: b.to, meta: { from: b.from, to: b.to, count: r.count } });
      return { ok: true, count: r.count };
    });
  }

  @Post('services')
  @Can('admin.config')
  async addService(@Act() a: Actor, @Body(zp(z.object({ name: z.string().trim().min(2).max(120), category: z.string().trim().min(1).max(60), apptType: z.enum(['CONSULT', 'FOLLOWUP', 'SERVICE']).default('CONSULT'), durationMin: z.number().int().min(5).max(600), bufferMin: z.number().int().min(0).max(120).default(0), publicBooking: z.boolean().default(false) }))) b: any) {
    // Lịch dịch vụ/mổ không được mở đặt công khai (BR-007).
    if (b.apptType === 'SERVICE' && b.publicBooking) throw bad('Lịch dịch vụ/phẫu thuật không được mở đặt công khai.');
    return prisma.$transaction(async (tx) => {
      const s = await tx.service.create({ data: { ...b, code: await nextCode(tx, 'DM', 3) } });
      await audit(tx, a, { action: 'service.create', entity: 'Service', entityId: s.id, reference: s.code });
      return s;
    });
  }

  @Post('services/:id')
  @Can('admin.config')
  async updateService(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ name: z.string().trim().min(2).max(120).optional(), category: z.string().trim().min(1).max(60).optional(), durationMin: z.number().int().min(5).max(600).optional(), bufferMin: z.number().int().min(0).max(120).optional(), publicBooking: z.boolean().optional(), active: z.boolean().optional() }))) b: any) {
    const s = await prisma.service.findUnique({ where: { id } }); if (!s) throw notFound();
    if (s.apptType === 'SERVICE' && b.publicBooking) throw bad('Lịch dịch vụ/phẫu thuật không được mở đặt công khai.');
    const r = await prisma.service.update({ where: { id }, data: b });
    await audit(prisma, a, { action: 'service.update', entity: 'Service', entityId: id, reference: s.code, meta: b });
    return r;
  }

  /** Giờ làm theo tuần và ngày nghỉ sắp tới của bác sĩ, phòng: nguồn của giờ trống khi khách đặt lịch. */
  @Get('resources')
  @Can('admin.config')
  async resources() {
    const [rows, offs] = await Promise.all([
      prisma.resource.findMany({ where: { active: true }, include: { availability: { orderBy: [{ weekday: 'asc' }, { startMin: 'asc' }] } }, orderBy: [{ kind: 'asc' }, { name: 'asc' }] }),
      prisma.timeOff.findMany({ where: { endsAt: { gt: new Date() } }, orderBy: { startsAt: 'asc' } }),
    ]);
    return rows.map((r) => ({ id: r.id, kind: r.kind, name: r.name, availability: r.availability.map(({ weekday, startMin, endMin }) => ({ weekday, startMin, endMin })), timeOff: offs.filter((o) => o.resourceId === r.id).map(({ id, startsAt, endsAt, reason }) => ({ id, startsAt, endsAt, reason })) }));
  }

  @Post('time-off/:id/delete')
  @Can('admin.config')
  async deleteTimeOff(@Act() a: Actor, @Param('id') id: string) {
    const t = await prisma.timeOff.findUnique({ where: { id } }); if (!t) throw notFound();
    await prisma.$transaction(async (tx) => {
      await tx.timeOff.delete({ where: { id } });
      await audit(tx, a, { action: 'resource.time_off_delete', entity: 'Resource', entityId: t.resourceId, reason: t.reason ?? undefined });
    });
    return { ok: true };
  }

  @Post('resources')
  @Can('admin.config')
  async addResource(@Act() a: Actor, @Body(zp(z.object({ name: z.string().trim().min(2).max(80) }))) b: any) {
    const r = await prisma.resource.create({ data: { kind: 'ROOM', name: b.name } });
    await audit(prisma, a, { action: 'resource.create', entity: 'Resource', entityId: r.id });
    return r;
  }

  @Post('resources/:id/availability')
  @Can('admin.config')
  async setAvail(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ slots: z.array(z.object({ weekday: z.number().int().min(0).max(6), startMin: z.number().int().min(0).max(1440), endMin: z.number().int().min(0).max(1440) })).max(30) }))) b: any) {
    if (b.slots.some((s: any) => s.endMin <= s.startMin)) throw bad('Giờ kết thúc phải sau giờ bắt đầu.');
    await prisma.$transaction(async (tx) => {
      await tx.availability.deleteMany({ where: { resourceId: id } });
      await tx.availability.createMany({ data: b.slots.map((s: any) => ({ ...s, resourceId: id })) });
      await audit(tx, a, { action: 'resource.availability', entity: 'Resource', entityId: id });
    });
    // Lịch đã xác nhận không tự biến mất: chỉ báo số lịch nằm ngoài giờ mới.
    const upcoming = await prisma.appointment.count({ where: { doctorId: id, status: 'confirmed', startsAt: { gte: new Date() } } });
    return { ok: true, confirmedUpcoming: upcoming };
  }

  @Post('resources/:id/time-off')
  @Can('admin.config')
  async timeOff(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ startsAt: z.coerce.date(), endsAt: z.coerce.date(), reason: z.string().trim().max(120) }))) b: any) {
    if (b.endsAt <= b.startsAt) throw bad('Khoảng thời gian không hợp lệ.');
    return prisma.$transaction(async (tx) => {
      await tx.timeOff.create({ data: { resourceId: id, ...b } });
      const list = await tx.appointment.findMany({ where: { OR: [{ doctorId: id }, { roomId: id }], status: 'confirmed', startsAt: { lt: b.endsAt }, endsAt: { gt: b.startsAt } } });
      for (const x of list) await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'RESCHEDULE_NEEDED', title: `Liên hệ đổi lịch ${x.code} (nguồn lực vắng)`, contactId: x.contactId, appointmentId: x.id, status: 'open', dueAt: new Date(Date.now() + 2 * 3600_000) } });
      await audit(tx, a, { action: 'resource.time_off', entity: 'Resource', entityId: id, reason: b.reason, meta: { affected: list.length } });
      return { ok: true, affected: list.length };
    });
  }

  /** Phiên bản mới là bản nháp; bản đang dùng và câu trả lời cũ giữ nguyên (UAT-AD-13). */
  @Post('templates/:id/new-version')
  @Can('admin.config')
  async newTemplateVersion(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ fields: z.array(z.object({ label: z.string().trim().min(2).max(120), required: z.boolean() })).min(1).max(20) }))) b: any) {
    const t = await prisma.formTemplate.findUnique({ where: { id } }); if (!t) throw notFound();
    const last = await prisma.formTemplate.findFirstOrThrow({ where: { code: t.code }, orderBy: { version: 'desc' } });
    if (['draft', 'pending_review'].includes(last.status)) throw conflict(`Đã có bản nháp v${last.version} chưa công bố.`);
    const old = t.fields as any[];
    const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
    const fields = b.fields.map((f: any) => {
      const prev = old.find((x) => x.label === f.label);
      // Trường có dấu hiệu y khoa bị đánh dấu để chặn công bố ở P0 (BR-039, mục 4.6 kế hoạch).
      return { ...(prev ?? { key: slug(f.label), type: 'text' }), label: f.label, required: f.required, ...(/(tiền sử|dị ứng|bệnh|thuốc|triệu chứng|phẫu thuật|mang thai|chẩn đoán)/i.test(f.label) ? { medical: true } : {}) };
    });
    const v = await prisma.formTemplate.create({ data: { code: t.code, version: last.version + 1, name: t.name, status: 'draft', fields, checklist: t.checklist as any } });
    await audit(prisma, a, { action: 'template.new_version', entity: 'FormTemplate', entityId: v.id, version: v.version });
    return { id: v.id, version: v.version, hasMedical: fields.some((f: any) => f.medical) };
  }

  @Post('templates/:id/publish')
  @Can('admin.config')
  async publishTpl(@Act() a: Actor, @Param('id') id: string) {
    const t = await prisma.formTemplate.findUnique({ where: { id } }); if (!t) throw notFound();
    if (!['draft', 'pending_review'].includes(t.status)) throw conflict('Mẫu đã công bố.');
    // Mẫu có mục chuyên môn phải chờ bác sĩ duyệt và gate riêng, kể cả Admin (UC-AD-14).
    if ((t.fields as any[]).some((f) => f.medical)) throw forbidden('Mẫu có trường y khoa cần bác sĩ duyệt và qua gate pháp lý.');
    await prisma.$transaction(async (tx) => {
      await tx.formTemplate.updateMany({ where: { code: t.code, status: 'effective' }, data: { status: 'superseded' } });
      await tx.formTemplate.update({ where: { id }, data: { status: 'effective', effectiveFrom: new Date() } });
      await audit(tx, a, { action: 'template.publish', entity: 'FormTemplate', entityId: id, version: t.version });
    });
    return { ok: true };
  }

  // ---------- Nhật ký hệ thống ----------
  /** Nhật ký chỉ đọc. q khớp cả tên thao tác tiếng Việt, vì mã thao tác trong DB là tiếng Anh. */
  @Get('audit')
  @Can('admin.audit')
  async audit(@Query() q: any) {
    const page = Math.max(1, Number(q.page) || 1); const pageSize = 50;
    const text = String(q.q ?? '').trim();
    const day = (v: any) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) ? new Date(`${v}T00:00:00+07:00`) : null);
    const from = day(q.from); const to = day(q.to);
    const staff = await prisma.user.findMany({ where: { role: { not: 'CUSTOMER' } }, select: { id: true, isDoctor: true, person: { select: { fullName: true } } }, orderBy: { person: { fullName: 'asc' } } });
    const doctorIds = staff.filter((u) => u.isDoctor).map((u) => u.id);
    const byRole: any = {
      doctor: { actorUser: { in: doctorIds } }, admin: { role: 'ADMIN', actorUser: { notIn: doctorIds } }, staff: { role: 'STAFF', actorUser: { notIn: doctorIds } },
      customer: { role: 'CUSTOMER' }, system: { role: 'SYSTEM' },
    };
    const needle = text.toLowerCase();
    const labelled = text ? Object.entries(ACTION_LABELS).filter(([, label]) => label.toLowerCase().includes(needle)).map(([code]) => code) : [];
    const where: any = {
      ...(byRole[q.group] ?? {}),
      action: { notIn: RETIRED_ACTIONS },
      AND: [
        ...(q.userId ? [{ actorUser: String(q.userId) }] : []),
        ...(from ? [{ at: { gte: from } }] : []),
        ...(to ? [{ at: { lt: new Date(to.getTime() + 86_400_000) } }] : []),
        ...(text ? [{ OR: [{ action: { in: labelled } }, ...['action', 'reference', 'actorName', 'reason'].map((f) => ({ [f]: { contains: text, mode: 'insensitive' } }))] }] : []),
      ],
    };
    const [rows, total] = await Promise.all([prisma.auditLog.findMany({ where, orderBy: { id: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }), prisma.auditLog.count({ where })]);
    const doctors = new Set(doctorIds);
    return {
      page, pageSize, total,
      people: staff.map((u) => ({ id: u.id, name: u.person.fullName })),
      rows: rows.map((r) => ({ id: String(r.id), at: r.at, actorName: r.actorName, role: r.role, isDoctor: !!r.actorUser && doctors.has(r.actorUser), action: r.action, label: actionLabel(r.action), reference: r.reference, version: r.version, reason: r.reason })),
    };
  }

  @Post('sessions/revoke-user/:id')
  @Can('admin.staff')
  async revokeUser(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ reason: z.string().trim().min(3).max(200) }))) b: any) {
    const r = await prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(prisma, a, { action: 'session.revoke', entity: 'User', entityId: id, reason: b.reason, meta: { count: r.count } });
    return { ok: true, revoked: r.count };
  }
}

/** Tìm nhanh cho nhân sự. */
@Controller('me')
export class MeController {
  @Get('search')
  @Can('task.read')
  async search(@Act() a: Actor, @Query('q') q: string) {
    const s = String(q ?? '').trim(); if (s.length < 2) return { contacts: [], appointments: [] };
    if (!can(a, 'crm.read')) return { contacts: [], appointments: [] };
    const ph = s.replace(/\D/g, '');
    const contacts = await prisma.contact.findMany({ where: { AND: [contactWhere(), { OR: [{ displayName: { contains: s, mode: 'insensitive' } }, { code: { contains: s, mode: 'insensitive' } }, ...(ph.length >= 4 ? [{ phoneNorm: { contains: ph } }] : [])] }] }, take: 6 });
    return { contacts: contacts.map((c) => ({ id: c.id, code: c.code, name: c.displayName })) };
  }
}

