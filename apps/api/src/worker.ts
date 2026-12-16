import { prisma, nextCode, Tx } from './core/db';
import { vnMinuteOfDay } from './core/util';
import { audit } from './core/audit';
import { notifyAppointment } from './modules/notify';
import { processEmbeddingBackfill, processIndexQueue } from './modules/knowledge';
import { processOcrQueue } from './modules/ocr';
import { processChannelSync } from './modules/channels';
import { processInboxSync } from './modules/fb-inbox';

/**
 * Worker cùng codebase, process riêng. Hàng đợi bền vững là bảng NotificationJob (SKIP LOCKED),
 * nên restart không mất job. Trạng thái không bao giờ giả delivered khi chưa có provider.
 */
interface SendResult { status: 'provider_accepted' | 'failed' | 'unknown'; providerId?: string; error?: string }
const smsAdapter = { async send(): Promise<SendResult> { return { status: 'failed', error: 'no_provider_configured' }; } };

const QUIET_START = 21 * 60; const QUIET_END = 7 * 60 + 30;
const isQuiet = (now: Date) => { const m = vnMinuteOfDay(now); return m >= QUIET_START || m < QUIET_END; };
const CALL_TITLE: Record<string, string> = { confirmation: 'xác nhận lịch', rescheduled: 'đổi lịch' };

async function fallbackCallTask(tx: Tx, job: any, why: string) {
  const dedupKey = `notif-fallback:${job.appointmentId ?? job.contactId}:${job.apptVersion ?? 0}:${job.kind}`;
  await tx.task.upsert({
    where: { dedupKey }, update: {},
    create: { code: await nextCode(tx, 'CV'), kind: 'CALL_FALLBACK', title: `Gọi khách thay tin ${CALL_TITLE[job.kind] ?? 'nhắc lịch'}`, outcomeNote: why, contactId: job.contactId, appointmentId: job.appointmentId, status: 'open', dueAt: new Date(Date.now() + 60 * 60_000), dedupKey },
  });
}

export async function processNotifications(now = new Date(), limit = 25) {
  let processed = 0;
  for (let i = 0; i < limit; i++) {
    const done = await prisma.$transaction(async (tx) => {
      const rows: any[] = await tx.$queryRaw`SELECT * FROM "NotificationJob" WHERE status = 'scheduled' AND "scheduledFor" <= ${now} ORDER BY "scheduledFor" LIMIT 1 FOR UPDATE SKIP LOCKED`;
      const job = rows[0]; if (!job) return false;
      const stop = (reason: string) => tx.notificationJob.update({ where: { id: job.id }, data: { status: 'cancelled', lastError: reason } });

      // Kiểm tra lại mọi điều kiện ngay lúc gửi (BR-016, UAT-SYS-03).
      const a = job.appointmentId ? await tx.appointment.findUnique({ where: { id: job.appointmentId } }) : null;
      if (job.appointmentId) {
        if (!a || a.version !== job.apptVersion) { await stop('stale_version'); return true; }
        if (a.status !== 'confirmed') { await stop(`status_${a.status}`); return true; }
        if (!['confirmation', 'rescheduled'].includes(job.kind) && a.startsAt <= now) { await stop('past_start'); return true; }
      }
      const opt = await tx.consent.findFirst({ where: { contactId: job.contactId, purpose: 'transactional_notice' }, orderBy: { at: 'desc' } });
      if (opt && (opt.status === 'withdrawn' || opt.status === 'declined')) {
        await fallbackCallTask(tx, job, 'Khách đã tắt kênh tin giao dịch');
        await stop('opted_out'); return true;
      }

      // Kênh đầu tiên: thông báo trong web. Đã tạo thông báo không có nghĩa khách đã đọc (UC-KH-11).
      if (a && (await notifyAppointment(tx, a, job.kind))) {
        await tx.notificationJob.update({ where: { id: job.id }, data: { status: 'delivered', channel: 'web', attempts: { increment: 1 }, sentAt: now } });
        return true;
      }

      const c = await tx.contact.findUnique({ where: { id: job.contactId } });
      if (!c?.phone) { await fallbackCallTask(tx, job, 'Không có số điện thoại'); await stop('no_phone'); return true; }

      // Giờ yên lặng 21:00–07:30: dời, không gửi.
      const m = vnMinuteOfDay(now);
      if (isQuiet(now)) {
        const until = new Date(now.getTime() + ((m >= QUIET_START ? 24 * 60 - m + QUIET_END : QUIET_END - m) * 60_000));
        await tx.notificationJob.update({ where: { id: job.id }, data: { scheduledFor: until } });
        return true;
      }

      const r = await smsAdapter.send();
      await tx.notificationJob.update({ where: { id: job.id }, data: { status: r.status, providerId: r.providerId, lastError: r.error, attempts: { increment: 1 }, sentAt: r.status === 'provider_accepted' ? now : null } });
      if (r.status !== 'provider_accepted') await fallbackCallTask(tx, job, r.error ?? r.status); // Kênh lỗi → task gọi; không tự đổi kênh.
      return true;
    });
    if (!done) break;
    processed++;
  }
  return processed;
}

/** Khách chưa mở web trước giờ hẹn: tạo việc gọi. Nhắc đã gửi không được coi là đã đọc (UC-KH-11). */
export async function callForUnreadReminders(now = new Date(), withinHours = 3) {
  // Lọc theo lịch sắp tới trước: nhắc chưa đọc của lịch đã qua không chiếm chỗ của lịch cần gọi.
  const soon = await prisma.appointment.findMany({ where: { status: 'confirmed', customerConfirmedAt: null, startsAt: { gt: now, lte: new Date(now.getTime() + withinHours * 3600_000) } }, select: { id: true } });
  if (!soon.length) return 0;
  const list = await prisma.customerNotification.findMany({ where: { status: 'unread', kind: { in: ['reminder_24h', 'reminder_2h'] }, appointmentId: { in: soon.map((x) => x.id) } } });
  let created = 0;
  for (const n of list) {
    await prisma.$transaction(async (tx) => {
      const a = await tx.appointment.findUnique({ where: { id: n.appointmentId! } });
      if (!a || a.status !== 'confirmed' || a.version !== n.apptVersion || a.customerConfirmedAt) return;
      const left = a.startsAt.getTime() - now.getTime();
      if (left <= 0 || left > withinHours * 3600_000) return;
      await fallbackCallTask(tx, { appointmentId: a.id, contactId: a.contactId, apptVersion: a.version, kind: 'reminder_unread' }, 'Khách chưa đọc nhắc lịch trong web');
      created++;
    });
  }
  return created;
}

/** Mỗi tài khoản tối đa một khuyến mại trong khoảng này (đề xuất, chờ DEC-03). */
const PROMO_MIN_GAP_MS = 7 * 86400_000;

/** Gửi chiến dịch đến hạn: kiểm tra lại đồng ý, giờ yên lặng, tần suất; không có fallback gọi (UC-KH-12). */
export async function processCampaigns(now = new Date()) {
  const flag = await prisma.moduleFlag.findUnique({ where: { key: 'promotions' } });
  if (!flag?.enabled || isQuiet(now)) return 0;
  const due = await prisma.promoCampaign.findMany({ where: { status: 'scheduled', scheduledFor: { lte: now } }, include: { recipients: { where: { status: 'pending' } } } });
  for (const c of due) {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.promoCampaign.updateMany({ where: { id: c.id, status: 'scheduled' }, data: c.expiresAt <= now ? { status: 'expired' } : { status: 'sent', sentAt: now } });
      if (!claimed.count) return;
      if (c.expiresAt <= now) { await audit(tx, null, { action: 'promotion.expired', entity: 'PromoCampaign', entityId: c.id, reference: c.code }); return; }
      for (const r of c.recipients) {
        const links = await tx.customerLink.findMany({ where: { accountId: r.accountId, status: 'verified', contactId: { not: null } }, select: { contactId: true } });
        let consented = false;
        for (const l of links) {
          const k = await tx.consent.findFirst({ where: { contactId: l.contactId!, purpose: 'marketing' }, orderBy: { at: 'desc' } });
          if (k?.status === 'granted') consented = true;
        }
        const recent = await tx.promoRecipient.count({ where: { accountId: r.accountId, status: 'delivered', sentAt: { gt: new Date(now.getTime() - PROMO_MIN_GAP_MS) } } });
        const skip = !consented ? 'no_consent' : recent ? 'frequency_limit' : null;
        await tx.promoRecipient.update({ where: { id: r.id }, data: skip ? { status: 'skipped', skipReason: skip } : { status: 'delivered', sentAt: now } });
      }
      await audit(tx, null, { action: 'promotion.sent', entity: 'PromoCampaign', entityId: c.id, reference: c.code, version: c.version });
    });
  }
  return due.length;
}

/** Yêu cầu quá giờ hẹn mà chưa xử lý: expired, có người được báo, không âm thầm mất. */
export async function expireRequests(now = new Date()) {
  const list = await prisma.appointment.findMany({ where: { status: 'requested', startsAt: { lt: now } }, take: 50 });
  for (const a of list) {
    await prisma.$transaction(async (tx) => {
      const r = await tx.appointment.updateMany({ where: { id: a.id, status: 'requested', version: a.version }, data: { status: 'expired', version: { increment: 1 } } });
      if (!r.count) return;
      await tx.appointmentEvent.create({ data: { appointmentId: a.id, fromStatus: 'requested', toStatus: 'expired', version: a.version + 1, actorLabel: 'Hệ thống', reason: 'Quá giờ hẹn chưa xác nhận' } });
      await tx.task.updateMany({ where: { appointmentId: a.id, kind: 'CONFIRM_APPOINTMENT', status: { notIn: ['completed', 'cancelled'] } }, data: { status: 'cancelled' } });
      await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'FIRST_CONTACT', title: `Liên hệ lại: yêu cầu ${a.code} đã quá giờ`, contactId: a.contactId, opportunityId: a.opportunityId, status: 'open', dueAt: new Date(now.getTime() + 2 * 3600_000) } });
      await audit(tx, null, { action: 'appointment.expired', entity: 'Appointment', entityId: a.id, reference: a.code });
    });
  }
  await prisma.quote.updateMany({ where: { status: 'issued', validUntil: { lt: now } }, data: { status: 'expired' } });
  return list.length;
}

export async function tick() {
  await processNotifications(); await callForUnreadReminders(); await processCampaigns(); await expireRequests();
  await prisma.moduleFlag.upsert({ where: { key: 'worker_heartbeat' }, update: { enabled: true }, create: { key: 'worker_heartbeat', enabled: true, gateNote: 'internal' } });
}

/** Việc AI gọi API ngoài, có thể lâu nên chạy vòng riêng để không làm trễ nhắc lịch. */
export async function aiTick() {
  const work = (await processOcrQueue()) + (await processIndexQueue()) + (await processEmbeddingBackfill());
  return work;
}

if (require.main === module) {
  console.log('Worker started');
  const loop = async () => { try { await tick(); } catch (e: any) { console.error('tick error', String(e?.message).slice(0, 200)); } setTimeout(loop, 30_000); };
  const aiLoop = async () => { let work = 0; try { work = await aiTick(); } catch (e: any) { console.error('ai tick error', String(e?.message).slice(0, 200)); } setTimeout(aiLoop, work ? 1000 : 15_000); };
  // Gọi API mạng xã hội ở vòng riêng: nền tảng chậm không làm trễ nhắc lịch.
  const channelLoop = async () => { for (const job of [processChannelSync, processInboxSync]) { try { await job(); } catch (e: any) { console.error('channel tick error', String(e?.message).slice(0, 200)); } } setTimeout(channelLoop, 60_000); };
  loop(); aiLoop(); channelLoop();
}
