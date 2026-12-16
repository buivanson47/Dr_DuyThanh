import { HttpException } from '@nestjs/common';

export const bad = (m: string, code = 'BAD_REQUEST') => new HttpException({ message: m, code }, 400);
export const forbidden = (m = 'Bạn không có quyền thực hiện thao tác này.') => new HttpException({ message: m, code: 'FORBIDDEN' }, 403);
export const notFound = (m = 'Không tìm thấy dữ liệu trong phạm vi của bạn.') => new HttpException({ message: m, code: 'NOT_FOUND' }, 404);
export const conflict = (m: string, code = 'CONFLICT') => new HttpException({ message: m, code }, 409);
export const staleVersion = () => conflict('Dữ liệu đã được người khác cập nhật. Vui lòng tải lại trước khi lưu.', 'STALE_VERSION');
