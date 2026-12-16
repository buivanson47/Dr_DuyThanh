import { Prisma } from '@prisma/client';
import { prisma } from './db';
import { Actor } from './rbac';
import { notFound } from './errors';

/** Nhân viên và Admin xem toàn bộ khách (mục 2.2), trừ hồ sơ đã gộp. */
export function contactWhere(): Prisma.ContactWhereInput {
  return { mergedIntoId: null };
}
export async function doctorResourceId(userId: string) {
  return (await prisma.resource.findUnique({ where: { userId } }))?.id ?? null;
}
export async function assertContact(contactId: string) {
  const c = await prisma.contact.findFirst({ where: { id: contactId, ...contactWhere() } });
  if (!c) throw notFound();
  return c;
}
/** Hàng đợi riêng của bác sĩ; Admin vận hành khi dự phòng thấy toàn bộ. */
export const doctorFilter = (a: Actor) => (a.isDoctor ? { doctorId: a.userId } : {});
