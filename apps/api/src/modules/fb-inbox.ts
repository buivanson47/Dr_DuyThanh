import { prisma, nextCode, Tx } from '../core/db';
import { audit } from '../core/audit';
import { addMin } from '../core/util';
import { createOpportunity } from './crm';
import { GRAPH, unseal } from './channels';

/**
 * Đồng bộ hộp thư Messenger của trang Facebook vào CRM.
 * Máy chủ chưa có HTTPS công khai nên không nhận webhook: worker hỏi Conversations API mỗi phút.
 * Người nhắn mới thành hồ sơ khách + cơ hội + việc "Liên hệ lần đầu"; mọi tin nhắn (khách và trang) ghi vào lịch sử trao đổi.
 * Danh tính theo PSID, chỉ có nghĩa trong một trang; không tự gộp với khách đã có (BR-005).
 */
const EVERY_MS = 60_000;
const RETRY_AFTER_ERROR_MS = 15 * 60_000;
const FIRST_RUN_DAYS = 7;
const TIMEOUT_MS = 15_000;
const MAX_CONV_PAGES = 10;
const MAX_MSG_PAGES = 5;

type Msg = { id: string; created_time: string; from?: { id: string; name?: string }; message?: string; attachments?: { data?: any[] }; sticker?: string };
type Conv = { id: string; updated_time: string; link?: string; participants?: { data?: { id: string; name?: string }[] } };

/** Graph trả "2026-11-08T05:40:00+0000": thêm dấu ":" cho múi giờ để Date đọc chắc chắn. */
const fbDate = (s: string) => new Date(s.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

class GraphError extends Error { constructor(message: string, public code?: number) { super(message); } }

async function get(path: string, token: string): Promise<any> {
  let res: Response;
  const url = path.startsWith('https://') ? path : `${GRAPH}${path}`;
  // Liên kết trang kế do Graph trả về: chỉ theo khi vẫn ở máy chủ Graph, để token không đi nơi khác.
  if (!url.startsWith('https://graph.facebook.com/')) throw new GraphError('Liên kết phân trang không hợp lệ.');
  try { res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) }); }
  catch (e: any) { throw new GraphError(e?.name === 'TimeoutError' ? 'Facebook không phản hồi.' : 'Không kết nối được tới Facebook.'); }
  const json: any = await res.json().catch(() => null);
  if (!res.ok || !json || json.error) throw new GraphError(json?.error?.message ?? `HTTP ${res.status}`, json?.error?.code);
  return json;
}

function explain(e: any, token: string) {
  const code = e instanceof GraphError ? e.code : undefined;
  if (code === 190) return 'Page access token hết hạn hoặc đã bị thu hồi. Hãy lấy token mới.';
  if (code === 200 || code === 10) return 'Token chưa có quyền pages_messaging nên chưa đọc được tin nhắn. Hãy lấy lại Page access token có quyền này.';
  if (code === 4 || code === 32 || code === 613) return 'Facebook đang giới hạn tần suất gọi. Hệ thống sẽ thử lại sau.';
  const msg = String(e?.message ?? e);
  return (token ? msg.split(token).join('***') : msg).slice(0, 300);
}

/** Hội thoại cập nhật từ `since`, cũ trước mới sau để con trỏ chỉ tiến khi đã xử lý xong. */
async function conversationsSince(pageId: string, since: Date, token: string): Promise<Conv[]> {
  const out: Conv[] = [];
  let next: string | null = `/${encodeURIComponent(pageId)}/conversations?platform=messenger&fields=id,updated_time,link,participants&limit=25`;
  for (let i = 0; next && i < MAX_CONV_PAGES; i++) {
    const r = await get(next, token);
    const page: Conv[] = r.data ?? [];
    for (const c of page) if (fbDate(c.updated_time) >= since) out.push(c);
    next = page.length && fbDate(page[page.length - 1].updated_time) >= since ? r.paging?.next ?? null : null;
  }
  return out.sort((a, b) => fbDate(a.updated_time).getTime() - fbDate(b.updated_time).getTime());
}

async function messagesAfter(convId: string, after: Date | null, token: string): Promise<Msg[]> {
  const out: Msg[] = [];
  let next: string | null = `/${encodeURIComponent(convId)}/messages?fields=id,created_time,from,message,sticker,attachments.limit(1){mime_type}&limit=50`;
  for (let i = 0; next && i < MAX_MSG_PAGES; i++) {
    const r = await get(next, token);
    const page: Msg[] = r.data ?? [];
    let reached = false;
    for (const m of page) { if (after && fbDate(m.created_time) <= after) { reached = true; break; } out.push(m); }
    next = reached ? null : r.paging?.next ?? null;
  }
  return out.reverse();
}

/** Tên và ảnh đại diện theo PSID. Thiếu thì dùng tên trong danh sách người tham gia. */
async function profile(psid: string, token: string): Promise<{ name: string | null; avatar: string | null }> {
  try {
    const p = await get(`/${encodeURIComponent(psid)}?fields=first_name,last_name,name,profile_pic`, token);
    const name = p.name ?? ([p.last_name, p.first_name].filter(Boolean).join(' ') || null);
    return { name, avatar: typeof p.profile_pic === 'string' && p.profile_pic.startsWith('https://') ? p.profile_pic : null };
  } catch { return { name: null, avatar: null }; }
}

function summary(m: Msg) {
  if (m.message?.trim()) return clip(m.message.trim(), 1000);
  const mime: string = m.attachments?.data?.[0]?.mime_type ?? '';
  if (mime.startsWith('image/')) return '[Ảnh]';
  if (mime.startsWith('video/')) return '[Video]';
  if (mime.startsWith('audio/')) return '[Tin nhắn thoại]';
  if (m.attachments?.data?.length) return '[Tệp đính kèm]';
  if (m.sticker) return '[Nhãn dán]';
  return '[Tin nhắn không có nội dung văn bản]';
}

const threadUrl = (link?: string) => (!link ? null : link.startsWith('https://') ? link : link.startsWith('/') ? `https://www.facebook.com${link}` : null);

async function syncConversation(ch: { pageId: string; accountName: string | null; name: string }, conv: Conv, token: string) {
  const user = conv.participants?.data?.find((p) => p.id !== ch.pageId);
  if (!user) return;
  const where = { platform_pageId_externalId: { platform: 'facebook', pageId: ch.pageId, externalId: user.id } };
  const known = await prisma.channelIdentity.findUnique({ where });
  const msgs = await messagesAfter(conv.id, known?.lastMessageAt ?? null, token);
  const prof = await profile(user.id, token);
  const name = clip(prof.name ?? user.name ?? 'Khách Facebook', 120);
  const lastAt = msgs.length ? fbDate(msgs[msgs.length - 1].created_time) : known?.lastMessageAt ?? null;
  const fromCustomer = msgs.filter((m) => m.from?.id === user.id);
  const meta = { displayName: name, avatarUrl: prof.avatar ?? known?.avatarUrl ?? null, threadId: conv.id, threadUrl: threadUrl(conv.link) ?? known?.threadUrl ?? null, lastMessageAt: lastAt };

  await prisma.$transaction(async (tx: Tx) => {
    let contactId: string; let opportunityId: string | null = null;
    const identity = await tx.channelIdentity.findUnique({ where });
    if (identity) {
      contactId = identity.contactId;
      await tx.channelIdentity.update({ where: { id: identity.id }, data: meta });
      if (fromCustomer.length) await tx.contact.update({ where: { id: contactId }, data: { lastSource: 'Facebook' } });
    } else {
      // Trang nhắn trước mà khách chưa trả lời: chưa phải khách tiềm năng, chờ khách nhắn.
      if (!fromCustomer.length) return;
      const c = await tx.contact.create({ data: { code: await nextCode(tx, 'KH'), displayName: name, firstSource: 'Facebook', lastSource: 'Facebook', note: `Tự tạo từ tin nhắn trang ${ch.accountName ?? ch.name}.` } });
      contactId = c.id;
      await tx.channelIdentity.create({ data: { contactId, platform: 'facebook', pageId: ch.pageId, externalId: user.id, ...meta } });
      await audit(tx, null, { action: 'contact.create', entity: 'Contact', entityId: c.id, reference: c.code, meta: { source: 'facebook_inbox' } });
      const first = fromCustomer.find((m) => m.message?.trim());
      const need = first ? `Nhắn tin Facebook: ${clip(first.message!.trim().replace(/\s+/g, ' '), 260)}` : 'Nhắn tin qua Facebook';
      const due = addMin(new Date(), 15);
      const opp = await createOpportunity(tx, null, { contactId, need, source: 'Facebook', campaign: ch.name, nextAction: 'Trả lời tin nhắn Facebook', nextActionAt: due });
      opportunityId = opp.id;
      await tx.task.create({ data: { code: await nextCode(tx, 'CV'), kind: 'FIRST_CONTACT', title: 'Liên hệ lần đầu (tin nhắn Facebook)', contactId, opportunityId, status: 'open', dueAt: due } });
      await tx.activity.create({ data: { contactId, opportunityId, kind: 'intake', channel: 'Facebook', summary: `Tiếp nhận tự động từ tin nhắn trang ${ch.accountName ?? ch.name}.`, actorName: 'Hệ thống', isHuman: false } });
    }
    if (msgs.length) await tx.activity.createMany({
      skipDuplicates: true,
      data: msgs.map((m) => ({ externalId: `fb:${m.id}`, contactId, opportunityId, kind: 'message', channel: 'Facebook', summary: summary(m), actorName: clip(m.from?.id === user.id ? name : m.from?.name ?? ch.accountName ?? ch.name, 120), isHuman: true, at: fbDate(m.created_time) })),
    });
  });
}

async function syncInbox(id: string, now: Date) {
  const ch = await prisma.channel.findUnique({ where: { id } });
  if (!ch?.secret || !ch.pageId || ch.platform !== 'facebook') return;
  let token = '';
  let cursor = ch.inboxCursor;
  try {
    try { token = unseal(ch.secret).accessToken; } catch { throw new Error('Không giải mã được khoá API. Hãy nhập lại khoá.'); }
    const since = cursor ?? new Date(now.getTime() - FIRST_RUN_DAYS * 86_400_000);
    for (const conv of await conversationsSince(ch.pageId, since, token)) {
      await syncConversation({ pageId: ch.pageId, accountName: ch.accountName, name: ch.name }, conv, token);
      cursor = fbDate(conv.updated_time);
    }
    await prisma.channel.updateMany({ where: { id, secret: ch.secret }, data: { inboxCursor: cursor, inboxSyncAt: now, inboxError: null } });
  } catch (e: any) {
    // Giữ con trỏ tới hội thoại cuối đã xử lý xong: lượt sau làm tiếp, tin đã ghi không ghi lại.
    await prisma.channel.updateMany({ where: { id, secret: ch.secret }, data: { inboxCursor: cursor, inboxError: explain(e, token) } });
  }
}

/** Giành lượt qua DB: worker và nút "Đồng bộ ngay" (process API) không chạy chồng trên cùng một trang. */
const claim = async (id: string, gapMs: number, now: Date) => (await prisma.channel.updateMany({
  where: { id, platform: 'facebook', secret: { not: null }, pageId: { not: null }, OR: [{ inboxAttemptAt: null }, { inboxAttemptAt: { lt: new Date(now.getTime() - gapMs) } }] },
  data: { inboxAttemptAt: now },
})).count === 1;

/** Nút "Đồng bộ ngay": trả false nếu lượt khác vừa chạy. */
export async function syncInboxNow(id: string, now = new Date()) {
  if (!(await claim(id, 30_000, now))) return false;
  await syncInbox(id, now);
  return true;
}

/** Worker gọi mỗi phút. Kênh đang lỗi chờ 15 phút mới thử lại để không dội API Facebook. */
export async function processInboxSync(now = new Date()) {
  const rows = await prisma.channel.findMany({ where: { platform: 'facebook', secret: { not: null }, pageId: { not: null } }, select: { id: true, inboxError: true } });
  let done = 0;
  for (const c of rows) if (await claim(c.id, c.inboxError ? RETRY_AFTER_ERROR_MS : EVERY_MS - 5_000, now)) { await syncInbox(c.id, now); done++; }
  return done;
}
