import { BadRequestException, HttpException, PipeTransform } from '@nestjs/common';
import { ZodSchema } from 'zod';

export const zp = <T>(schema: ZodSchema<T>): PipeTransform<unknown, T> => ({
  transform(v) {
    const r = schema.safeParse(v);
    if (!r.success) {
      const i = r.error.issues[0];
      throw new BadRequestException({ message: `Dữ liệu không hợp lệ: ${i.path.join('.') || 'body'} — ${i.message}`, code: 'VALIDATION' });
    }
    return r.data;
  },
});

const OFFSET_MS = 7 * 3600_000; // Việt Nam không có DST

/** Chuẩn hoá SĐT VN. Trùng số chuẩn hoá thì hồ sơ khách tự gộp (quyết định 08/11/2026). */
export function normPhone(p?: string | null): string | null {
  if (!p) return null;
  let d = p.replace(/[^\d+]/g, '');
  if (d.startsWith('+84')) d = '0' + d.slice(3);
  else if (d.startsWith('84') && d.length === 11) d = '0' + d.slice(2);
  return /^0\d{9}$/.test(d) ? d : null;
}
export const maskPhone = (p?: string | null) => (p && p.length >= 6 ? `${p.slice(0, 2)}•• ••• ${p.slice(-3)}` : p ? '•••' : null);
export const normName = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

/** Ngày làm việc theo giờ VN, dạng YYYY-MM-DD. */
export const vnDay = (d: Date = new Date()) => new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
export function vnDayRange(day: string) {
  const start = new Date(`${day}T00:00:00+07:00`);
  if (isNaN(start.getTime())) throw new BadRequestException({ message: 'Ngày không hợp lệ', code: 'VALIDATION' });
  return { start, end: new Date(start.getTime() + 86400_000) };
}
export const vnWeekday = (d: Date) => new Date(d.getTime() + OFFSET_MS).getUTCDay();
export const vnMinuteOfDay = (d: Date) => { const x = new Date(d.getTime() + OFFSET_MS); return x.getUTCHours() * 60 + x.getUTCMinutes(); };
export const vnHm = (d: Date) => new Date(d.getTime() + OFFSET_MS).toISOString().slice(11, 16);
export const initials = (n: string) => { const p = n.trim().split(/\s+/); return (p.length > 1 ? p[p.length - 2][0] + p[p.length - 1][0] : p[0].slice(0, 2)).toUpperCase(); };
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400_000);
export const addMin = (d: Date, n: number) => new Date(d.getTime() + n * 60_000);

const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now(); const list = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (list.length >= max) throw new HttpException({ message: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.', code: 'RATE_LIMIT' }, 429);
  list.push(now); hits.set(key, list);
  // Khoá theo IP/số điện thoại tăng mãi nếu không dọn; cửa sổ dài nhất đang dùng là 1 giờ.
  if (hits.size > 5000) for (const [k, v] of hits) if (v[v.length - 1] <= now - 3600_000) hits.delete(k);
}

/** Chênh lệch đối soát theo từng phương thức, chỉ giữ khoản lệch khác 0. */
export const methodDiffs = (expected: any, counted: any) => [...new Set([...Object.keys(expected), ...Object.keys(counted)])]
  .map((method) => ({ method, diff: (counted[method] ?? 0) - (expected[method] ?? 0) })).filter((x) => x.diff !== 0);
