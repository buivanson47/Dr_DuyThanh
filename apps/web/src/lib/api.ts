'use client';
import { useCallback, useEffect, useState } from 'react';

export class ApiError extends Error { constructor(public status: number, message: string, public code?: string) { super(message); } }

/** Admin vận hành thao tác chuyên môn khi dự phòng: hỏi lý do rồi gửi lại đúng request (BR-004). */
let backupPrompt: (() => Promise<string | null>) | null = null;
export const setBackupPrompt = (fn: typeof backupPrompt) => { backupPrompt = fn; };

async function req(method: string, path: string, body?: any, reason?: string): Promise<any> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const res = await fetch(`/api${path}`, { method, credentials: 'same-origin', headers: { 'X-Requested-With': 'dt-web', ...(reason ? { 'X-Backup-Reason': encodeURIComponent(reason) } : {}), ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}) }, body: isForm ? body : body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text(); let json: any = null; try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON */ }
  if (!res.ok) {
    if (json?.code === 'BACKUP_REASON_REQUIRED' && backupPrompt && !reason) {
      const text = await backupPrompt();
      if (!text) throw new ApiError(400, 'Đã huỷ: thao tác chuyên môn khi dự phòng cần nhập lý do.', json.code);
      return req(method, path, body, text);
    }
    if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/auth/login')) {
      if (!location.pathname.startsWith('/dang-nhap')) location.href = location.pathname.startsWith('/tai-khoan') ? '/dang-nhap' : '/dang-nhap?loai=noi-bo';
    }
    throw new ApiError(res.status, json?.message ?? 'Không thể kết nối máy chủ. Thao tác chưa được ghi nhận.', json?.code);
  }
  return json;
}
export const api = { get: (p: string) => req('GET', p), post: (p: string, b: any = {}) => req('POST', p, b), patch: (p: string, b: any) => req('PATCH', p, b), del: (p: string) => req('DELETE', p) };

/** POST nhận luồng NDJSON. Trả sự kiện done; sự kiện error hoặc mất kết nối thì ném lỗi. */
export async function postStream(path: string, body: FormData, onEvent: (e: any) => void): Promise<any> {
  const res = await fetch(`/api${path}`, { method: 'POST', credentials: 'same-origin', headers: { 'X-Requested-With': 'dt-web' }, body });
  if (!res.ok || !res.body) {
    if (res.status === 401 && typeof window !== 'undefined' && !location.pathname.startsWith('/dang-nhap')) location.href = '/dang-nhap?loai=noi-bo';
    const json = await res.json().catch(() => null);
    throw new ApiError(res.status, json?.message ?? 'Không thể kết nối máy chủ. Thao tác chưa được ghi nhận.', json?.code);
  }
  const reader = res.body.getReader(); const decoder = new TextDecoder(); let buf = ''; let done: any = null;
  for (;;) {
    const { done: end, value } = await reader.read();
    buf += end ? decoder.decode() : decoder.decode(value, { stream: true });
    const lines = buf.split('\n'); buf = end ? '' : lines.pop() ?? '';
    for (const l of lines) {
      if (!l.trim()) continue;
      const e = JSON.parse(l);
      if (e.type === 'error') throw new ApiError(500, e.message);
      if (e.type === 'done') done = e; else onEvent(e);
    }
    if (end) break;
  }
  if (!done) throw new ApiError(500, 'Mất kết nối giữa chừng. Vui lòng thử lại.');
  return done;
}

export function useFetch<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    if (!path) return;
    try { setData(await api.get(path)); setError(null); } catch (e: any) { setError(e); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => { setLoading(true); reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

const TZ = 'Asia/Ho_Chi_Minh';
export const fmtMoney = (n: any) => `${Number(n ?? 0).toLocaleString('vi-VN')}đ`;
export const signedMoney = (n: number) => `${n > 0 ? '+' : ''}${fmtMoney(n)}`;
export const fmtHm = (d: any) => (d ? new Date(d).toLocaleTimeString('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }) : '—');
export const fmtDay = (d: any) => (d ? new Date(d).toLocaleDateString('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
export const fmtDayShort = (d: any) => (d ? new Date(d).toLocaleDateString('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit' }).replace(/-/g, '/') : '—');
export const fmtDt = (d: any) => (d ? `${fmtDayShort(d)} ${fmtHm(d)}` : '—');
export const fmtLong = (d: any) => (d ? new Date(d).toLocaleDateString('vi-VN', { timeZone: TZ, weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
export const todayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
export const toLocalInput = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16);
export const fromLocalInput = (s: string) => new Date(`${s}:00+07:00`).toISOString();

type Tone = 'ok' | 'warn' | 'info' | 'bad' | '';
const L: Record<string, [string, Tone]> = {
  // lịch
  requested: ['Chờ xác nhận', 'warn'], confirmed: ['Đã xác nhận', 'ok'], checked_in: ['Đã đến', 'ok'], in_progress: ['Đang khám', 'info'], completed: ['Hoàn tất', 'ok'], cancelled: ['Đã huỷ', ''], no_show: ['Không đến', 'bad'], declined: ['Từ chối', ''], expired: ['Hết hạn', ''],
  // cơ hội
  new: ['Mới', 'info'], contacting: ['Đang liên hệ', 'info'], consulting: ['Đang tư vấn', 'info'], appointment_scheduled: ['Đã hẹn', 'ok'], attended: ['Đã đến', 'ok'], won: ['Đã chốt', 'ok'], lost: ['Mất cơ hội', ''], on_hold: ['Tạm giữ', 'warn'],
  // task
  open: ['Chưa nhận', 'warn'], assigned: ['Đang giao', 'info'], waiting: ['Đang chờ', 'warn'],
  // thu chi
  received: ['Đã thực nhận', 'ok'], pending: ['Chờ xác minh', 'warn'], failed: ['Thất bại', 'bad'], unknown: ['Chưa rõ', 'warn'], reviewing: ['Đang rà', 'warn'], approved: ['Đã duyệt', 'ok'], rejected: ['Từ chối', ''], processing: ['Đang xử lý', 'info'], refunded: ['Đã hoàn', 'ok'], issued: ['Đã phát hành', 'ok'], accepted: ['Khách đồng ý', 'ok'], draft: ['Bản nháp', ''], pending_approval: ['Chờ duyệt', 'warn'], withdrawn: ['Đã thu hồi', ''], matched: ['Đã khớp', 'ok'], discrepancy: ['Có chênh lệch', 'bad'], closed: ['Đã chốt', ''], submitted: ['Đã gửi', 'info'],
  // chuyên môn
  waiting_q: ['Chờ khám', 'warn'], pending_clinical_review: ['Chờ bác sĩ duyệt', 'warn'], needs_information: ['Cần bổ sung', 'warn'], not_approved: ['Chưa phê duyệt', 'bad'], proposed: ['Đề xuất', ''], awaiting_requirements: ['Chờ đủ điều kiện', 'warn'], ready_for_scheduling: ['Sẵn sàng điều phối', 'ok'], scheduled: ['Đã lên lịch', 'ok'], postponed: ['Tạm hoãn', 'warn'],
  awaiting_ack: ['Chờ bác sĩ nhận', 'warn'], acknowledged: ['Đã tiếp nhận', 'ok'], under_review: ['Đang xử lý', 'info'], waiting_customer: ['Chờ khách', 'warn'], resolved: ['Đã giải quyết', 'ok'], booked: ['Đã có lịch', 'ok'],
  verified: ['Đã rà', 'ok'], not_applicable: ['Không áp dụng', ''], reviewed: ['Đã rà', 'ok'], missing: ['Thiếu mã hồ sơ', 'warn'], reference_added: ['Có mã hồ sơ', 'ok'],
  // tri thức
  pending_review: ['Chờ duyệt', 'warn'], changes_requested: ['Cần chỉnh sửa', 'warn'], index_failed: ['Lỗi lập chỉ mục', 'bad'], effective: ['Đang dùng', 'ok'], superseded: ['Đã thay', ''], published: ['Đã phát hành', 'ok'],
  // kênh/thông báo
  not_connected: ['Chưa liên kết', ''], connected: ['Đã liên kết', 'ok'], sync_error: ['Lỗi đồng bộ', 'bad'], provider_accepted: ['Nhà mạng nhận', 'info'], delivered: ['Đã giao', 'ok'],
  // tài khoản khách, thông báo, khuyến mại
  unlinked: ['Chưa liên kết', 'warn'], revoked: ['Đã thu hồi', ''], unread: ['Chưa đọc', 'warn'], read: ['Đã đọc', ''], sent: ['Đã gửi', 'ok'],
  // ticket
  verifying: ['Đang xác minh', 'warn'],
  // consent
  granted: ['Đã đồng ý', 'ok'], unverified: ['Chưa xác minh', 'warn'],
  no_source: ['Chưa đủ nguồn', 'warn'],
};
export const statusLabel = (s: string) => L[s]?.[0] ?? s;
export const statusTone = (s: string): Tone => L[s]?.[1] ?? '';
export const APPT_TYPE: Record<string, string> = { CONSULT: 'Tư vấn', FOLLOWUP: 'Tái khám', SERVICE: 'Dịch vụ' };
export const ROLE_LABEL: Record<string, string> = { STAFF: 'Nhân viên', ADMIN: 'Admin', CUSTOMER: 'Khách hàng' };
export const OUTCOME_LABEL: Record<string, string> = { contacted: 'Đã liên hệ', no_response: 'Không liên hệ được', declined: 'Khách từ chối', escalated: 'Chuyển bác sĩ', done: 'Hoàn tất', reference_added: 'Có mã hồ sơ', callback: 'Hẹn gọi lại', no_show: 'Không đến', cancelled: 'Đã huỷ lịch' };
export const newIdemKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

/** Site nội bộ chạy HTTP nên trình duyệt không có navigator.clipboard: khi đó sao chép qua ô ẩn. Trả về false nếu không sao chép được. */
export async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) { try { await navigator.clipboard.writeText(text); return true; } catch { /* thử cách dưới */ } }
  const before = document.activeElement as HTMLElement | null;
  const el = document.createElement('textarea');
  el.value = text; el.readOnly = true; el.style.position = 'fixed'; el.style.opacity = '0';
  document.body.appendChild(el); el.select(); el.setSelectionRange(0, text.length);
  try { return document.execCommand('copy'); } catch { return false; } finally { el.remove(); before?.focus(); }
}
