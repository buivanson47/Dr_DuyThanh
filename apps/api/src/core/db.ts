import { Prisma, PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
export type Tx = Prisma.TransactionClient;

// BigInt (VND) -> number trong JSON. VND nguyên, dưới 2^53.
(BigInt.prototype as any).toJSON = function () { return Number(this); };

/** Sinh mã nghiệp vụ tăng dần an toàn đồng thời. Mã chỉ để đọc, không phải bằng chứng quyền. */
export async function nextCode(tx: Tx | PrismaClient, prefix: string, pad = 4): Promise<string> {
  const r = await (tx as any).$queryRaw`INSERT INTO "Sequence"(name, value) VALUES (${prefix}, 1)
    ON CONFLICT (name) DO UPDATE SET value = "Sequence".value + 1 RETURNING value`;
  return `${prefix}-${String(r[0].value).padStart(pad, '0')}`;
}
