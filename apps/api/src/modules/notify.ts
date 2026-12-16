import { Tx } from '../core/db';
import { vnDay, vnHm } from '../core/util';

/**
 * Hộp thông báo trong web (UC-KH-11). Không phụ thuộc Nest để worker dùng chung.
 * Nội dung chỉ có giờ hẹn, không có dịch vụ hay chi tiết y khoa vì có thể hiện trên màn hình khóa.
 */
const when = (d: Date) => { const day = vnDay(d); return `${vnHm(d)} ngày ${Number(day.slice(8))}/${Number(day.slice(5, 7))}`; };
const TEXT: Record<string, (d: Date) => [string, string]> = {
  confirmation: (d) => ['Lịch hẹn đã được xác nhận', `Phòng khám đã xác nhận lịch hẹn của bạn lúc ${when(d)}. Mở để xác nhận tham dự hoặc xin đổi lịch.`],
  rescheduled: (d) => ['Lịch hẹn đã được đổi', `Lịch hẹn của bạn đã đổi sang ${when(d)}. Mở để xác nhận tham dự hoặc xin đổi lịch.`],
  reminder_24h: (d) => ['Nhắc lịch hẹn ngày mai', `Bạn có lịch hẹn lúc ${when(d)}. Mở để xác nhận tham dự hoặc xin đổi lịch.`],
  reminder_2h: (d) => ['Sắp đến giờ hẹn', `Bạn có lịch hẹn lúc ${when(d)}.`],
  cancelled: (d) => ['Lịch hẹn đã hủy', `Lịch hẹn lúc ${when(d)} đã được hủy. Phòng khám sẽ liên hệ nếu cần.`],
  declined: (d) => ['Yêu cầu lịch chưa được nhận', `Yêu cầu lịch lúc ${when(d)} chưa được nhận. Vui lòng chọn thời gian khác hoặc liên hệ phòng khám.`],
};

/** Người nhận: tài khoản đã liên kết verified với hồ sơ, và tài khoản đã tạo chính yêu cầu này. */
export async function accountsFor(tx: Tx, contactId: string, createdByUserId?: string | null) {
  const links = await tx.customerLink.findMany({ where: { contactId, status: 'verified', account: { user: { active: true } } }, select: { accountId: true } });
  const own = createdByUserId ? await tx.customerAccount.findMany({ where: { userId: createdByUserId, user: { active: true } }, select: { id: true } }) : [];
  return [...new Set([...links.map((l) => l.accountId), ...own.map((o) => o.id)])];
}

/** Tạo thông báo theo đúng version lịch; retry không sinh trùng. Trả về số tài khoản nhận. */
export async function notifyAppointment(tx: Tx, appt: { id: string; contactId: string; startsAt: Date; version: number; createdByUserId?: string | null }, kind: string) {
  const accounts = await accountsFor(tx, appt.contactId, appt.createdByUserId);
  const text = TEXT[kind]; if (!text) throw new Error(`Thiếu mẫu thông báo: ${kind}`);
  const [title, body] = text(appt.startsAt);
  for (const accountId of accounts) {
    const dedupKey = `appt:${appt.id}:v${appt.version}:${kind}:${accountId}`;
    await tx.customerNotification.upsert({ where: { dedupKey }, update: {}, create: { dedupKey, accountId, contactId: appt.contactId, appointmentId: appt.id, apptVersion: appt.version, kind, title, body } });
  }
  return accounts.length;
}
