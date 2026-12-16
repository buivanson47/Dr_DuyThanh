import { CanActivate, ExecutionContext, Injectable, SetMetadata, createParamDecorator, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { prisma } from './db';
import { Actor, can, requireClinical } from './rbac';
import { forbidden } from './errors';

const scrypt = promisify(_scrypt) as (p: string, s: Buffer, l: number) => Promise<Buffer>;
export const SESSION_COOKIE = 'dt_sid';
export const SESSION_TTL_MS = 12 * 3600_000;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${(await scrypt(pw, salt, 64)).toString('hex')}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [, s, h] = stored.split('$');
  if (!s || !h) return false;
  const a = await scrypt(pw, Buffer.from(s, 'hex'), 64);
  return timingSafeEqual(a, Buffer.from(h, 'hex'));
}
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const randomToken = () => randomBytes(32).toString('base64url');

export const Public = () => SetMetadata('public', true);
export const Can = (...perms: string[]) => SetMetadata('perms', perms);
/** Route chuyên môn: Admin vận hành phải gửi lý do dự phòng (BR-004). */
export const Clinical = () => SetMetadata('clinical', true);
export const Act = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => ctx.switchToHttp().getRequest().actor);

const reflector = new Reflector();

function backupReason(req: any) {
  const raw = req.headers['x-backup-reason'];
  if (typeof raw !== 'string' || !raw) return undefined;
  try { return decodeURIComponent(raw).slice(0, 300); } catch { return undefined; }
}

/** Đọc phiên cho route công khai (đặt lịch khi đã đăng nhập). Không có phiên hợp lệ thì trả null. */
export async function customerFromRequest(req: any) {
  const token = req.cookies?.[SESSION_COOKIE]; if (!token) return null;
  const s = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { include: { customer: true } } } });
  if (!s || s.revokedAt || s.expiresAt < new Date() || !s.user.active || s.user.role !== 'CUSTOMER' || !s.user.customer) return null;
  return s.user;
}

/** Mọi route mặc định phải đăng nhập; session kiểm tra ở DB nên thu hồi có hiệu lực ngay. */
@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (reflector.getAllAndOverride<boolean>('public', targets)) return true;
    const req = ctx.switchToHttp().getRequest();

    // Chống CSRF: request ghi phải có header tuỳ biến mà form khác origin không gửi được (kèm cookie SameSite=Lax).
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers['x-requested-with'] !== 'dt-web') {
      throw new HttpException({ message: 'Thiếu header chống CSRF', code: 'CSRF' }, 403);
    }
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) throw new HttpException({ message: 'Vui lòng đăng nhập.', code: 'UNAUTHENTICATED' }, 401);
    const s = await prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { include: { person: true } } } });
    if (!s || s.revokedAt || s.expiresAt < new Date() || !s.user.active) {
      throw new HttpException({ message: 'Phiên đăng nhập đã hết hiệu lực.', code: 'UNAUTHENTICATED' }, 401);
    }
    const actor: Actor = {
      userId: s.userId, personId: s.user.personId, name: s.user.person.fullName, role: s.user.role, isDoctor: s.user.isDoctor,
      sessionId: s.id, username: s.user.username, title: s.user.person.title, backupReason: backupReason(req),
    };
    req.actor = actor;
    const perms = reflector.getAllAndOverride<string[]>('perms', targets);
    if (perms?.length && !perms.some((p) => can(actor, p))) throw forbidden();
    if (reflector.getAllAndOverride<boolean>('clinical', targets)) requireClinical(actor);
    return true;
  }
}
