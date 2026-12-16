import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { mergeMap } from 'rxjs';
import { audit } from './audit';
import { ROUTE_ACTIONS, UNLOGGED_ROUTES } from './audit-actions';
import { prisma } from './db';
import { Actor } from './rbac';

const log = new Logger('ActivityLog');

/**
 * Mọi thao tác thay đổi dữ liệu thành công của người đã đăng nhập đều vào nhật ký, kể cả route quên gọi audit().
 * Route đã gọi audit() thì giữ dòng nghiệp vụ, không ghi thêm. Không lưu body để tránh PII.
 */
@Injectable()
export class ActivityLogInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler) {
    const req = ctx.switchToHttp().getRequest();
    return next.handle().pipe(mergeMap(async (value) => {
      const actor: Actor | undefined = req.actor;
      if (!actor || actor.audited || ctx.switchToHttp().getResponse().statusCode >= 400) return value;
      const key = `${req.method} ${String(req.route?.path ?? req.path).replace(/^\/api\//, '')}`;
      if (req.method === 'GET' || UNLOGGED_ROUTES.has(key)) return value;
      const action = ROUTE_ACTIONS[key];
      // Thao tác đã thành công: lỗi ghi nhật ký được báo trong log máy chủ, không biến thành lỗi cho người dùng.
      await audit(prisma, actor, { action: action ?? key, entityId: req.params?.id }).catch((e) => log.error(`${key}: ${e?.message}`));
      return value;
    }));
  }
}
