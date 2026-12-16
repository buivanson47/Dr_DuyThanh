import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Catch, ArgumentsHost, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

@Catch()
class AllErrors implements ExceptionFilter {
  private log = new Logger('API');
  catch(e: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse();
    if (e instanceof HttpException) {
      const r: any = e.getResponse();
      return res.status(e.getStatus()).json(typeof r === 'string' ? { message: r } : { message: r.message, code: r.code });
    }
    const text = String(e?.message ?? '');
    if (text.includes('resource_booking_no_overlap')) {
      return res.status(409).json({ message: 'Khung giờ này vừa có lịch khác cho bác sĩ/phòng. Vui lòng chọn giờ khác.', code: 'SLOT_TAKEN' });
    }
    if (e?.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy dữ liệu.', code: 'NOT_FOUND' });
    if (e?.code === 'P2002') return res.status(409).json({ message: 'Dữ liệu đã tồn tại (trùng).', code: 'DUPLICATE' });
    // Không log nội dung body/PII.
    this.log.error(`${e?.code ?? ''} ${e?.name}: ${text.split('\n').slice(-1)[0].slice(0, 300)}`);
    res.status(500).json({ message: 'Lỗi hệ thống. Thao tác chưa được ghi nhận thành công.', code: 'INTERNAL' });
  }
}

export async function createApp() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  app.use(cookieParser());
  app.getHttpAdapter().getInstance().set('trust proxy', 'loopback');
  app.useGlobalFilters(new AllErrors());
  app.setGlobalPrefix('api');
  return app;
}

if (require.main === module) {
  createApp().then(async (app) => {
    const port = Number(process.env.API_PORT ?? 4100);
    await app.listen(port, '127.0.0.1');
    console.log(`API http://127.0.0.1:${port}/api`);
  });
}
