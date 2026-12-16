import { Body, Controller, Delete, Get, Param, Post, Req, Res } from '@nestjs/common';
import { z } from 'zod';
import { Act, Public, SESSION_COOKIE, SESSION_TTL_MS, hashPassword, randomToken, sha256, verifyPassword } from '../core/auth';
import { assertCaptcha, issueCaptcha } from '../core/captcha';
import { prisma, nextCode } from '../core/db';
import { audit } from '../core/audit';
import { Actor, permsOf } from '../core/rbac';
import { normPhone, rateLimit, zp } from '../core/util';
import { bad, forbidden } from '../core/errors';
import { HttpException } from '@nestjs/common';

const PRIVACY_VERSION = 'privacy-2026-11';
const attempts = new Map<string, { n: number; until: number }>();
const DUMMY = 'scrypt$00000000000000000000000000000000$' + '0'.repeat(128);

function cookieOpts() {
  return { httpOnly: true, sameSite: 'lax' as const, secure: process.env.COOKIE_SECURE === 'true', path: '/', maxAge: SESSION_TTL_MS };
}

@Controller('auth')
export class AuthController {
  @Public()
  @Get('captcha')
  captcha(@Req() req: any, @Res({ passthrough: true }) res: any) {
    rateLimit(`captcha:${req.ip}`, 60, 60_000);
    res.setHeader('Cache-Control', 'no-store');
    return issueCaptcha();
  }

  @Public()
  @Post('login')
  async login(@Body(zp(z.object({ username: z.string().min(1).max(100), password: z.string().min(1).max(200), captchaId: z.string().max(64).optional(), captcha: z.string().max(10).optional() }))) b: any, @Req() req: any, @Res({ passthrough: true }) res: any) {
    if (req.headers['x-requested-with'] !== 'dt-web') throw forbidden();
    // Khách đăng nhập bằng số điện thoại, chấp nhận mọi cách viết số.
    const uname = normPhone(b.username) ?? b.username.toLowerCase();
    const key = `${req.ip}|${uname}`;
    const att = attempts.get(key);
    if (att && att.n >= 5 && att.until > Date.now()) throw new HttpException({ message: 'Đăng nhập sai quá nhiều lần. Thử lại sau 10 phút.', code: 'RATE_LIMIT' }, 429);
    assertCaptcha(b.captchaId, b.captcha);
    const user = await prisma.user.findUnique({ where: { username: uname }, include: { person: true } });
    // Luôn chạy scrypt để không lộ tài khoản qua thời gian phản hồi.
    const ok = await verifyPassword(b.password, user?.passwordHash ?? DUMMY);
    if (!user || !ok || !user.active) {
      attempts.set(key, { n: (att?.until ?? 0) > Date.now() ? att!.n + 1 : 1, until: Date.now() + 600_000 });
      if (attempts.size > 5000) for (const [k, v] of attempts) if (v.until <= Date.now()) attempts.delete(k);
      throw new HttpException({ message: 'Tên đăng nhập hoặc mật khẩu không đúng.', code: 'INVALID_LOGIN' }, 401);
    }
    attempts.delete(key);
    const token = randomToken();
    const role = user.role;
    await prisma.session.create({ data: { tokenHash: sha256(token), userId: user.id, userAgent: String(req.headers['user-agent'] ?? '').slice(0, 200), expiresAt: new Date(Date.now() + SESSION_TTL_MS) } });
    res.cookie(SESSION_COOKIE, token, cookieOpts());
    return { ok: true, role, isDoctor: user.isDoctor, mustChangePw: user.mustChangePw };
  }

  /**
   * Khách tự đăng ký. Luôn trả cùng một kết quả, không tiết lộ số đã có tài khoản hay chưa, không mở phiên ở đây.
   * Role luôn là CUSTOMER, không nhận role từ client. Tài khoản mới chưa liên kết hồ sơ nào (BR-047).
   */
  @Public()
  @Post('register')
  async register(@Body(zp(z.object({ phone: z.string().max(20), fullName: z.string().trim().min(2).max(120), password: z.string().min(10).max(200), privacyAccepted: z.literal(true), marketingOptIn: z.boolean().default(false), captchaId: z.string().max(64).optional(), captcha: z.string().max(10).optional() }))) b: any, @Req() req: any) {
    if (req.headers['x-requested-with'] !== 'dt-web') throw forbidden();
    rateLimit(`register:${req.ip}`, 5, 600_000);
    assertCaptcha(b.captchaId, b.captcha, { keep: true });
    const phone = normPhone(b.phone);
    if (!phone) throw bad('Số điện thoại chưa đúng. Vui lòng nhập số di động Việt Nam 10 chữ số.');
    const passwordHash = await hashPassword(b.password); // Tính cả khi số đã có để thời gian phản hồi như nhau.
    if (!(await prisma.user.count({ where: { username: phone } }))) {
      try {
        await prisma.$transaction(async (tx) => {
          const person = await tx.person.create({ data: { code: await nextCode(tx, 'TK'), fullName: b.fullName } });
          const user = await tx.user.create({ data: { personId: person.id, username: phone, passwordHash, role: 'CUSTOMER' } });
          await tx.customerAccount.create({ data: { userId: user.id, phone, privacyVersion: PRIVACY_VERSION, marketingOptIn: b.marketingOptIn } });
          await audit(tx, null, { action: 'customer.register', entity: 'User', entityId: user.id });
        });
      } catch (e: any) { if (e?.code !== 'P2002') throw e; } // Đăng ký trùng đồng thời: giữ nguyên phản hồi chung.
    }
    return { ok: true };
  }

  /** Đặt lại mật khẩu khách bằng liên kết có hạn do nhân viên cấp sau khi xác minh; mỗi liên kết dùng một lần. */
  @Public()
  @Post('reset-password')
  async resetPassword(@Body(zp(z.object({ token: z.string().min(10).max(200), password: z.string().min(10).max(200) }))) b: any, @Req() req: any) {
    if (req.headers['x-requested-with'] !== 'dt-web') throw forbidden();
    rateLimit(`reset:${req.ip}`, 10, 600_000);
    const t = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(b.token) } });
    if (!t || t.usedAt || t.expiresAt < new Date()) throw bad('Liên kết đặt lại đã hết hạn hoặc đã dùng. Vui lòng liên hệ phòng khám để nhận liên kết mới.');
    const passwordHash = await hashPassword(b.password);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: t.userId }, data: { passwordHash } });
      await tx.passwordResetToken.update({ where: { id: t.id }, data: { usedAt: new Date() } });
      await tx.session.updateMany({ where: { userId: t.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      await audit(tx, null, { action: 'customer.password_reset', entity: 'User', entityId: t.userId });
    });
    return { ok: true };
  }

  @Get('me')
  async me(@Act() a: Actor) {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: a.userId } });
    return { id: a.userId, name: a.name, title: a.title, username: a.username, role: a.role, isDoctor: a.isDoctor, perms: permsOf(a), mustChangePw: u.mustChangePw };
  }

  @Post('logout')
  async logout(@Act() a: Actor, @Res({ passthrough: true }) res: any) {
    await prisma.session.update({ where: { id: a.sessionId }, data: { revokedAt: new Date() } });
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  }

  /** Hồ sơ cá nhân của tài khoản nội bộ. Quyền, vị trí công việc do Admin quản lý ở trang Nhân sự; ở đây chỉ xem. */
  @Get('profile')
  async profile(@Act() a: Actor) {
    if (a.role === 'CUSTOMER') throw forbidden();
    const u = await prisma.user.findUniqueOrThrow({ where: { id: a.userId }, include: { person: true } });
    return { code: u.person.code, fullName: u.person.fullName, title: u.person.title, username: u.username, role: u.role, isDoctor: u.isDoctor, scopeNote: u.scopeNote, createdAt: u.createdAt };
  }

  @Post('profile')
  async updateProfile(@Act() a: Actor, @Body(zp(z.object({ fullName: z.string().trim().min(2).max(100) }))) b: any) {
    if (a.role === 'CUSTOMER') throw forbidden();
    const u = await prisma.user.findUniqueOrThrow({ where: { id: a.userId }, include: { person: true } });
    if (b.fullName === u.person.fullName) return { ok: true };
    await prisma.$transaction(async (tx) => {
      await tx.person.update({ where: { id: u.personId }, data: { fullName: b.fullName } });
      // Tên hiển thị trên lịch bác sĩ đi theo họ tên.
      if (u.isDoctor) await tx.resource.updateMany({ where: { userId: u.id }, data: { name: `BS. ${b.fullName}` } });
      await audit(tx, a, { action: 'auth.update_profile', entity: 'User', entityId: a.userId, meta: { from: u.person.fullName, fullName: b.fullName } });
    });
    return { ok: true };
  }

  @Post('change-password')
  async changePw(@Act() a: Actor, @Body(zp(z.object({ current: z.string(), next: z.string().min(10).max(200) }))) b: any) {
    const u = await prisma.user.findUniqueOrThrow({ where: { id: a.userId } });
    if (!(await verifyPassword(b.current, u.passwordHash))) throw bad('Mật khẩu hiện tại không đúng.');
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: a.userId }, data: { passwordHash: await hashPassword(b.next), mustChangePw: false } });
      await tx.session.updateMany({ where: { userId: a.userId, revokedAt: null, id: { not: a.sessionId } }, data: { revokedAt: new Date() } });
      await audit(tx, a, { action: 'auth.change_password', entity: 'User', entityId: a.userId });
    });
    return { ok: true };
  }

  @Get('sessions')
  async sessions(@Act() a: Actor) {
    const rows = await prisma.session.findMany({ where: { userId: a.userId, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
    return rows.map((s) => ({ id: s.id, userAgent: s.userAgent, createdAt: s.createdAt, current: s.id === a.sessionId }));
  }

  @Delete('sessions/:id')
  async revoke(@Act() a: Actor, @Param('id') id: string) {
    await prisma.session.updateMany({ where: { id, userId: a.userId }, data: { revokedAt: new Date() } });
    return { ok: true };
  }
}
