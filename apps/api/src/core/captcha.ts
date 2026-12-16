import { randomUUID } from 'node:crypto';
import { HttpException } from '@nestjs/common';
import { create } from 'svg-captcha';

const TTL_MS = 5 * 60_000;
const MAX_LIVE = 5000;

/** Mã đang chờ trả lời, giữ trong bộ nhớ: API khởi động lại thì khách chỉ cần nhập mã mới. */
export const challenges = new Map<string, { answer: string; expiresAt: number }>();

export function issueCaptcha() {
  const now = Date.now();
  for (const [id, c] of challenges) if (c.expiresAt <= now) challenges.delete(id);
  if (challenges.size >= MAX_LIVE) challenges.delete(challenges.keys().next().value!);
  // Chỉ dùng chữ số: bộ gõ Telex/VNI không làm sai mã khi người dùng đang bật tiếng Việt.
  const { text, data } = create({ size: 5, charPreset: '23456789', noise: 2, color: false, width: 132, height: 46, fontSize: 46 });
  // Chữ số màu đậm để dễ đọc, đường nhiễu nhạt hơn; nền do giao diện đặt.
  const svg = data.replace(/fill="#[^"]*"/g, 'fill="#0A4744"').replace(/stroke="[^"]*"/g, 'stroke="#8FB0A8"');
  const id = randomUUID();
  challenges.set(id, { answer: text, expiresAt: now + TTL_MS });
  return { id, svg };
}

/**
 * Sai thì mã bị huỷ để không thử nhiều lần trên cùng một mã. Đúng cũng huỷ, trừ keep:
 * bước đăng ký giữ lại vì ngay sau đó đăng nhập mới dùng hết mã (đăng ký đã có giới hạn tần suất riêng).
 */
export function assertCaptcha(id: unknown, answer: unknown, opts: { keep?: boolean } = {}) {
  if (process.env.CAPTCHA_DISABLED === 'true') return;
  const c = typeof id === 'string' ? challenges.get(id) : undefined;
  const ok = !!c && c.expiresAt > Date.now() && typeof answer === 'string' && answer.trim() === c.answer;
  if (c && (!ok || !opts.keep)) challenges.delete(id as string);
  if (!ok) throw new HttpException({ message: 'Mã xác nhận chưa đúng hoặc đã hết hạn. Vui lòng nhập mã mới.', code: 'CAPTCHA_INVALID' }, 400);
}
