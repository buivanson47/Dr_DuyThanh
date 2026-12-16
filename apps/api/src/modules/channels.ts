import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Act, Can } from '../core/auth';
import { audit } from '../core/audit';
import { prisma } from '../core/db';
import { bad, conflict, notFound } from '../core/errors';
import { syncInboxNow } from './fb-inbox';
import { Actor } from '../core/rbac';
import { zp } from '../core/util';

const PLATFORMS = ['facebook', 'instagram', 'tiktok', 'youtube', 'other'] as const;
type Platform = (typeof PLATFORMS)[number];
const LABEL: Record<string, string> = { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', other: 'Kênh' };
/** Khoá xác thực từng nền tảng cần. Kênh "Khác" không có API, chỉ quản lý tên và đường dẫn. */
const CRED_KEYS: Record<Platform, string[]> = { facebook: ['accessToken'], instagram: ['accessToken'], tiktok: ['clientKey', 'clientSecret', 'refreshToken'], youtube: ['apiKey'], other: [] };
const CRED_LABEL: Record<string, string> = { accessToken: 'Access token', clientKey: 'Client key', clientSecret: 'Client secret', refreshToken: 'Refresh token', apiKey: 'API key' };
const NEEDS_PAGE_ID = new Set<string>(['facebook', 'instagram', 'youtube']);

export const GRAPH = 'https://graph.facebook.com/v25.0';
const TIMEOUT_MS = 15_000;
const SYNC_EVERY_MS = 3600_000;
const MANUAL_GAP_MS = 30_000; // Đủ dài để một lượt đang chạy kết thúc: TikTok có thể đổi refresh token nên không chạy song song.
const INT_MAX = 2_147_483_647;

// ---------- Mã hoá khoá API: DB và bản sao lưu không chứa khoá ở dạng đọc được ----------
function cipherKey() {
  const k = process.env.CHANNEL_SECRET_KEY;
  if (!k) throw conflict('Máy chủ chưa đặt CHANNEL_SECRET_KEY nên chưa lưu được khoá API.', 'NO_SECRET_KEY');
  return createHash('sha256').update(k).digest();
}
function seal(creds: Record<string, string>) {
  const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', cipherKey(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(creds), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString('base64')).join('.');
}
export function unseal(secret: string): Record<string, string> {
  const [iv, tag, body] = secret.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', cipherKey(), iv); d.setAuthTag(tag);
  return JSON.parse(Buffer.concat([d.update(body), d.final()]).toString('utf8'));
}

// ---------- Đọc số liệu từ API của từng nền tảng ----------
type Stats = { accountName: string | null; url: string | null; followers: number | null; posts: number | null; likes: number | null };
const num = (v: unknown) => { const n = Number(v); return v == null || v === '' || !Number.isFinite(n) ? null : Math.min(n, INT_MAX); };

async function call(platform: string, url: string, init: RequestInit = {}) {
  const name = LABEL[platform];
  let res: Response;
  try { res = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) }); }
  catch (e: any) { throw new Error(e?.name === 'TimeoutError' ? `${name} không phản hồi sau ${TIMEOUT_MS / 1000} giây.` : `Không kết nối được tới ${name}.`); }
  const json: any = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}
const refuse = (platform: string, status: number, detail?: string) => new Error(`${LABEL[platform]} từ chối (${status}): ${detail || 'không rõ lý do'}`);

async function graph(platform: string, pageId: string, fields: string, token: string) {
  const r = await call(platform, `${GRAPH}/${encodeURIComponent(pageId)}?fields=${fields}`, { headers: { authorization: `Bearer ${token}` } });
  if (!r.ok || !r.json || r.json.error) throw refuse(platform, r.status, r.json?.error?.message);
  return r.json;
}

/** TikTok chỉ cấp access token 24 giờ, nên mỗi lượt đổi từ refresh token; refresh token mới (nếu có) ghi lại vào creds. */
async function tiktok(creds: Record<string, string>): Promise<Stats> {
  const t = await call('tiktok', 'https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: creds.clientKey, client_secret: creds.clientSecret, grant_type: 'refresh_token', refresh_token: creds.refreshToken }).toString(),
  });
  if (!t.ok || !t.json?.access_token) throw refuse('tiktok', t.status, t.json?.error_description ?? t.json?.error);
  if (t.json.refresh_token) creds.refreshToken = t.json.refresh_token;
  const fields = 'display_name,username,follower_count,video_count,likes_count,profile_deep_link';
  const r = await call('tiktok', `https://open.tiktokapis.com/v2/user/info/?fields=${fields}`, { headers: { authorization: `Bearer ${t.json.access_token}` } });
  const u = r.json?.data?.user;
  if (!r.ok || !u || (r.json?.error?.code && r.json.error.code !== 'ok')) throw refuse('tiktok', r.status, r.json?.error?.message);
  return { accountName: u.display_name ?? u.username ?? null, url: u.profile_deep_link ?? null, followers: num(u.follower_count), posts: num(u.video_count), likes: num(u.likes_count) };
}

async function readStats(platform: string, pageId: string | null, creds: Record<string, string>): Promise<Stats> {
  if (platform === 'facebook') {
    const p = await graph(platform, pageId!, 'name,link,followers_count,fan_count', creds.accessToken);
    return { accountName: p.name ?? null, url: p.link ?? null, followers: num(p.followers_count), posts: null, likes: num(p.fan_count) };
  }
  if (platform === 'instagram') {
    const p = await graph(platform, pageId!, 'username,name,followers_count,media_count', creds.accessToken);
    return { accountName: p.name ?? p.username ?? null, url: p.username ? `https://www.instagram.com/${p.username}` : null, followers: num(p.followers_count), posts: num(p.media_count), likes: null };
  }
  if (platform === 'youtube') {
    const r = await call(platform, `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${encodeURIComponent(pageId!)}`, { headers: { 'x-goog-api-key': creds.apiKey } });
    if (!r.ok) throw refuse(platform, r.status, r.json?.error?.message);
    const c = r.json?.items?.[0];
    if (!c) throw new Error('YouTube không tìm thấy kênh với ID này.');
    return { accountName: c.snippet?.title ?? null, url: `https://www.youtube.com/channel/${pageId}`, followers: c.statistics?.hiddenSubscriberCount ? null : num(c.statistics?.subscriberCount), posts: num(c.statistics?.videoCount), likes: null };
  }
  if (platform === 'tiktok') return tiktok(creds);
  throw new Error('Kênh này không có API.');
}

/** Giành lượt đồng bộ: worker và nút "Đồng bộ ngay" không chạy song song trên cùng một kênh. */
const claim = async (id: string, gapMs: number, now: Date) => (await prisma.channel.updateMany({
  where: { id, secret: { not: null }, OR: [{ lastAttemptAt: null }, { lastAttemptAt: { lt: new Date(now.getTime() - gapMs) } }] }, data: { lastAttemptAt: now },
})).count === 1;

async function syncChannel(id: string, now = new Date()) {
  const ch = await prisma.channel.findUnique({ where: { id } });
  if (!ch?.secret) return;
  let creds: Record<string, string> = {}; let result: any;
  try {
    cipherKey(); // Thiếu cấu hình thì báo đúng lỗi này, không nhầm thành khoá API hỏng.
    try { creds = unseal(ch.secret); } catch { throw new Error('Không giải mã được khoá API. Hãy nhập lại khoá.'); }
    const before = JSON.stringify(creds);
    const s = await readStats(ch.platform, ch.pageId, creds);
    const { url, ...stats } = s;
    result = { ...stats, url: ch.url ?? (url && /^https:\/\//.test(url) ? url : null), status: 'connected', lastError: null, lastSyncAt: now, ...(JSON.stringify(creds) !== before ? { secret: seal(creds) } : {}) };
  } catch (e: any) {
    // Lỗi của nền tảng có thể lặp lại giá trị đã gửi: không để khoá lọt ra màn hình hay DB.
    const msg = Object.values(creds).reduce((m, v) => (v ? m.split(v).join('***') : m), String(e?.message ?? e)).slice(0, 300);
    result = { status: 'sync_error', lastError: msg };
  }
  // Khớp secret cũ: khoá vừa được sửa hay ngắt trong lúc gọi API thì bỏ kết quả của khoá cũ.
  await prisma.channel.updateMany({ where: { id, secret: ch.secret }, data: result });
}

/** Worker gọi định kỳ: mỗi kênh đã liên kết đồng bộ tối đa một lượt mỗi giờ, kể cả khi lỗi, để không dội API nền tảng. */
export async function processChannelSync(now = new Date(), limit = 20) {
  const due = await prisma.channel.findMany({ where: { secret: { not: null }, OR: [{ lastAttemptAt: null }, { lastAttemptAt: { lt: new Date(now.getTime() - SYNC_EVERY_MS) } }] }, select: { id: true }, take: limit, orderBy: { lastAttemptAt: { sort: 'asc', nulls: 'first' } } });
  let done = 0;
  for (const c of due) if (await claim(c.id, SYNC_EVERY_MS, now)) { await syncChannel(c.id, now); done++; }
  return done;
}

// ---------- API quản trị ----------
const nonBlank = (v?: string | null) => v?.trim() || null;
const urlField = z.string().trim().max(500).refine((v) => !v || /^https?:\/\/\S+$/i.test(v), 'Đường dẫn phải bắt đầu bằng http:// hoặc https://').optional().nullable();
const pageField = z.string().trim().max(128).refine((v) => !v || /^[\w-]+$/.test(v), 'ID chỉ gồm chữ, số, dấu gạch').optional().nullable();
const fields = { name: z.string().trim().min(2).max(120), url: urlField, pageId: pageField, note: z.string().trim().max(500).optional().nullable(), credentials: z.record(z.string(), z.string().max(4000)).optional() };
const CreateBody = z.object({ platform: z.enum(PLATFORMS), ...fields });
const UpdateBody = z.object(fields);

/** Trường khoá để trống là giữ nguyên; đã nhập thì phải đủ bộ sau khi gộp với khoá đã lưu. */
function nextSecret(platform: string, oldSecret: string | null, input: Record<string, string> = {}) {
  const keys = CRED_KEYS[platform as Platform] ?? [];
  const given = Object.fromEntries(keys.filter((k) => input[k]?.trim()).map((k) => [k, input[k].trim()]));
  if (!Object.keys(given).length) return oldSecret;
  let saved: Record<string, string> = {};
  if (oldSecret) { try { saved = unseal(oldSecret); } catch { /* Khoá cũ không giải mã được: buộc nhập đủ bộ mới. */ } }
  const merged = { ...saved, ...given };
  const missing = keys.filter((k) => !merged[k]);
  if (missing.length) throw bad(`Thiếu ${missing.map((k) => CRED_LABEL[k]).join(', ')}.`);
  return seal(merged);
}
function checkLink(platform: string, secret: string | null, pageId: string | null) {
  if (secret && NEEDS_PAGE_ID.has(platform) && !pageId) throw bad('Liên kết API cần ID trang hoặc tài khoản.');
}
const dto = ({ secret, lastAttemptAt, inboxAttemptAt, inboxCursor, ...c }: any) => ({ ...c, linked: !!secret });
const findDto = async (id: string) => { const c = await prisma.channel.findUnique({ where: { id } }); if (!c) throw notFound(); return dto(c); };

@Controller('admin/channels')
export class ChannelController {
  @Get()
  @Can('admin.config')
  async list() {
    const [rows, hb] = await Promise.all([
      prisma.channel.findMany({ orderBy: [{ platform: 'asc' }, { createdAt: 'asc' }] }),
      prisma.moduleFlag.findUnique({ where: { key: 'worker_heartbeat' } }),
    ]);
    return { channels: rows.map(dto), workerAlive: !!hb && Date.now() - hb.updatedAt.getTime() < 5 * 60_000 };
  }

  @Post()
  @Can('admin.config')
  async create(@Act() a: Actor, @Body(zp(CreateBody)) b: any) {
    const pageId = nonBlank(b.pageId);
    const secret = nextSecret(b.platform, null, b.credentials);
    checkLink(b.platform, secret, pageId);
    const c = await prisma.channel.create({ data: { platform: b.platform, name: b.name, url: nonBlank(b.url), pageId, note: nonBlank(b.note), secret } });
    await audit(prisma, a, { action: 'channel.create', entity: 'Channel', entityId: c.id, reference: c.name, meta: { platform: c.platform, linked: !!secret } });
    if (secret && (await claim(c.id, MANUAL_GAP_MS, new Date()))) await syncChannel(c.id);
    return findDto(c.id);
  }

  @Patch(':id')
  @Can('admin.config')
  async update(@Act() a: Actor, @Param('id') id: string, @Body(zp(UpdateBody)) b: any) {
    const c = await prisma.channel.findUnique({ where: { id } }); if (!c) throw notFound();
    const pageId = nonBlank(b.pageId);
    const secret = nextSecret(c.platform, c.secret, b.credentials);
    checkLink(c.platform, secret, pageId);
    const relink = secret !== c.secret || pageId !== c.pageId;
    await prisma.channel.update({ where: { id }, data: { name: b.name, url: nonBlank(b.url), pageId, note: nonBlank(b.note), secret, ...(relink ? { lastAttemptAt: null, inboxAttemptAt: null, inboxError: null } : {}) } });
    await audit(prisma, a, { action: 'channel.update', entity: 'Channel', entityId: id, reference: b.name, meta: { relink } });
    if (secret && relink && (await claim(id, MANUAL_GAP_MS, new Date()))) await syncChannel(id);
    return findDto(id);
  }

  @Post(':id/sync')
  @Can('admin.config')
  async sync(@Act() a: Actor, @Param('id') id: string) {
    const c = await prisma.channel.findUnique({ where: { id } }); if (!c) throw notFound();
    if (!c.secret) throw conflict('Kênh chưa liên kết API.');
    if (!(await claim(id, MANUAL_GAP_MS, new Date()))) throw conflict('Kênh vừa đồng bộ. Vui lòng thử lại sau ít giây.');
    await syncChannel(id);
    if (c.platform === 'facebook') await syncInboxNow(id);
    await audit(prisma, a, { action: 'channel.sync', entity: 'Channel', entityId: id, reference: c.name });
    return findDto(id);
  }

  /** Xoá khoá API, giữ kênh và số liệu lần cuối. */
  @Post(':id/unlink')
  @Can('admin.config')
  async unlink(@Act() a: Actor, @Param('id') id: string) {
    const c = await prisma.channel.update({ where: { id }, data: { secret: null, status: 'not_connected', lastError: null, lastAttemptAt: null, inboxAttemptAt: null, inboxError: null } });
    await audit(prisma, a, { action: 'channel.unlink', entity: 'Channel', entityId: id, reference: c.name });
    return dto(c);
  }

  @Post(':id/delete')
  @Can('admin.config')
  async remove(@Act() a: Actor, @Param('id') id: string, @Body(zp(z.object({ reason: z.string().trim().min(3).max(300) }))) b: any) {
    const c = await prisma.channel.delete({ where: { id } });
    await audit(prisma, a, { action: 'channel.delete', entity: 'Channel', entityId: id, reference: c.name, reason: b.reason, meta: { platform: c.platform } });
    return { ok: true };
  }
}
