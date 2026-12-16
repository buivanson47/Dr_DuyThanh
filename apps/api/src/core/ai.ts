import { Prisma } from '@prisma/client';
import { prisma } from './db';

/**
 * AI gateway: mọi lời gọi OpenRouter đi qua đây. Bắt buộc ZDR, không fallback, kiểm tra cap tháng,
 * loại kết quả bị cắt và ghi AiRun kèm chi phí, không lưu prompt hay nội dung. Xem CHOT_MODEL_AI.md.
 */
export const USE_CASES = ['kb_answer', 'reply_draft', 'content_draft', 'ocr', 'embedding'] as const;
export type UseCase = (typeof USE_CASES)[number];

const API = 'https://openrouter.ai/api/v1';
const TIMEOUT_MS: Record<UseCase, number> = { kb_answer: 150_000, reply_draft: 60_000, content_draft: 180_000, ocr: 120_000, embedding: 60_000 };
export const EMBEDDING_DIMENSIONS = 1024; // Khớp cột vector(1024). Đổi số chiều phải đổi migration và lập chỉ mục lại toàn bộ.
const EMBED_BATCH = 32;
const EMBED_MAX_429_RETRIES = 5;

/** Khớp các migration AiFeature (0006 đến 0008, 0017). Không có màn hình quản lý: đổi cấu hình bằng migration. Seed dùng lại vì --reset xoá sạch bảng. */
export const AI_FEATURE_DEFAULTS = [
  { useCase: 'kb_answer', enabled: true, model: 'openai/gpt-6-luna', providers: ['azure'], temperature: 0.1, maxTokens: 6000 },
  { useCase: 'reply_draft', enabled: true, model: 'openai/gpt-6-luna', providers: ['azure'], temperature: 0.1, maxTokens: 2000 },
  { useCase: 'content_draft', enabled: true, model: 'openai/gpt-6-luna', providers: ['azure'], temperature: 0.7, maxTokens: 8000 },
  { useCase: 'ocr', enabled: true, model: 'anthropic/claude-haiku-5.5', providers: ['amazon-bedrock'], temperature: 0, maxTokens: 8000 },
  { useCase: 'embedding', enabled: true, model: 'qwen/qwen3-embedding-8b', providers: ['deepinfra'], dimensions: EMBEDDING_DIMENSIONS },
];

export const maskIdentifiers = (s: string) => s.replace(/(?:\+?84|0)(?:[\s.-]?\d){9}\b/g, '[SĐT]').replace(/\b\d{9,12}\b/g, '[SỐ]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[EMAIL]');

export async function monthUsage() {
  const now = new Date();
  const r = await prisma.aiRun.aggregate({ where: { createdAt: { gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)) } }, _sum: { costUsd: true }, _count: true });
  return { usd: Number(r._sum.costUsd ?? 0), runs: r._count };
}

export type FeatureConfig = { useCase: UseCase; model: string; providers: string[]; temperature: number | null; maxTokens: number | null; dimensions: number | null };
export type Gate = { ok: true; cfg: FeatureConfig } | { ok: false; reason: 'off' | 'not_configured' | 'budget_cap' };

/** Kiểm tra trước mỗi lời gọi. Không provider đủ điều kiện thì chặn, không gọi với cấu hình rộng hơn. */
export async function gate(useCase: UseCase): Promise<Gate> {
  const [policy, f] = await Promise.all([prisma.aiPolicy.findUnique({ where: { id: 1 } }), prisma.aiFeature.findUnique({ where: { useCase } })]);
  if (!policy?.enabled || !f?.enabled || !process.env.OPENROUTER_API_KEY) return { ok: false, reason: 'off' };
  if (!f.model || !f.providers.length) return { ok: false, reason: 'not_configured' };
  if ((await monthUsage()).usd >= Number(policy.monthlyCapUsd)) return { ok: false, reason: 'budget_cap' };
  return { ok: true, cfg: { useCase, model: f.model, providers: f.providers, temperature: f.temperature, maxTokens: f.maxTokens, dimensions: f.dimensions } };
}

export type RunMeta = Partial<Pick<Prisma.AiRunUncheckedCreateInput, 'model' | 'provider' | 'inputTokens' | 'outputTokens' | 'costUsd' | 'latencyMs' | 'sourceVersions' | 'error'>>;
export const logRun = (useCase: UseCase, userId: string | null, status: string, promptVersion: string, meta: RunMeta = {}) =>
  prisma.aiRun.create({ data: { useCase, userId, status, promptVersion, ...meta } });

/** Lỗi gọi model. Giữ meta vì lượt bị cắt vẫn tốn tiền và phải tính vào cap. */
export class AiCallError extends Error {
  constructor(public code: string, public meta: RunMeta) { super(code); }
}

// Khoá sai, hết tiền hoặc bị chặn quyền là lỗi cấu hình, không tự khỏi: ghi ra journal để người vận hành thấy, không in khoá.
const CONFIG_ERRORS: Record<number, string> = { 401: 'khoá OpenRouter bị từ chối', 402: 'tài khoản OpenRouter hết tiền', 403: 'OpenRouter chặn quyền truy cập' };
function providerError(cfg: FeatureConfig, status: number, t0: number) {
  if (CONFIG_ERRORS[status]) console.error(`[AI] ${cfg.useCase} ${cfg.model}: HTTP ${status}, ${CONFIG_ERRORS[status]}`);
  return new AiCallError(`provider_${status}`, { model: cfg.model, latencyMs: Date.now() - t0 });
}

const providerBlock = (providers: string[]) => ({ data_collection: 'deny', zdr: true, allow_fallbacks: false, only: providers });
const usageMeta = (cfg: FeatureConfig, json: any, t0: number): RunMeta => ({ model: cfg.model, provider: json?.provider ?? null, inputTokens: json?.usage?.prompt_tokens ?? null, outputTokens: json?.usage?.completion_tokens ?? null, costUsd: json?.usage?.cost ?? null, latencyMs: Date.now() - t0 });

async function post(cfg: FeatureConfig, path: string, body: any) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS[cfg.useCase]); const t0 = Date.now();
  try {
    const res = await fetch(`${API}/${path}`, {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json', 'X-Title': 'Dr Duy Thanh Clinic Internal' },
      body: JSON.stringify({ ...body, model: cfg.model, usage: { include: true }, provider: providerBlock(cfg.providers) }),
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) throw providerError(cfg, res.status, t0);
    return { json, t0 };
  } catch (e: any) {
    if (e instanceof AiCallError) throw e;
    throw new AiCallError(e?.name === 'AbortError' ? 'timeout' : 'network_error', { model: cfg.model, latencyMs: Date.now() - t0 });
  } finally { clearTimeout(timer); }
}

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string | any[] };

/** Như callChat nhưng gửi từng phần chữ qua onDelta. Điều kiện hợp lệ giống hệt, kiểm ở cuối luồng. */
export async function callChatStream(cfg: FeatureConfig, messages: ChatMessage[], onDelta: (text: string) => void) {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS[cfg.useCase]); const t0 = Date.now();
  const last: any = {}; let text = ''; let finish: string | undefined;
  try {
    const res = await fetch(`${API}/chat/completions`, {
      method: 'POST', signal: ctl.signal,
      headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json', 'X-Title': 'Dr Duy Thanh Clinic Internal' },
      body: JSON.stringify({ stream: true, temperature: cfg.temperature ?? 0.1, max_tokens: cfg.maxTokens ?? 900, messages, model: cfg.model, usage: { include: true }, provider: providerBlock(cfg.providers) }),
    });
    if (!res.ok || !res.body) throw providerError(cfg, res.status, t0);
    const reader = res.body.getReader(); const decoder = new TextDecoder(); let buf = '';
    const line = (raw: string) => {
      if (!raw.startsWith('data:')) return; // OpenRouter chèn dòng chú thích giữ kết nối.
      const data = raw.slice(5).trim(); if (!data || data === '[DONE]') return;
      let j: any; try { j = JSON.parse(data); } catch { return; }
      if (j.provider) last.provider = j.provider;
      if (j.usage) last.usage = j.usage;
      if (j.error) throw new AiCallError(`provider_${j.error.code ?? 'stream'}`, usageMeta(cfg, last, t0));
      const choice = j.choices?.[0]; const piece = choice?.delta?.content;
      if (piece) { text += piece; onDelta(piece); }
      if (choice?.finish_reason) finish = choice.finish_reason;
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split('\n'); buf = lines.pop() ?? '';
      lines.forEach(line);
    }
    line(buf);
  } catch (e: any) {
    if (e instanceof AiCallError) throw e;
    throw new AiCallError(e?.name === 'AbortError' ? 'timeout' : 'network_error', { model: cfg.model, latencyMs: Date.now() - t0 });
  } finally { clearTimeout(timer); }
  const meta = usageMeta(cfg, last, t0);
  if (finish !== 'stop') throw new AiCallError(`finish_${finish ?? 'missing'}`, meta);
  if (!text.trim()) throw new AiCallError('empty_output', meta);
  return { text: text.trim(), meta };
}

/** Chỉ trả kết quả khi finish_reason là stop và có nội dung; lượt bị cắt không được coi là câu trả lời. */
export async function callChat(cfg: FeatureConfig, messages: ChatMessage[]) {
  const { json, t0 } = await post(cfg, 'chat/completions', { temperature: cfg.temperature ?? 0.1, max_tokens: cfg.maxTokens ?? 900, messages });
  const meta = usageMeta(cfg, json, t0);
  const choice = json.choices?.[0]; const text = String(choice?.message?.content ?? '').trim();
  if (choice?.finish_reason !== 'stop') throw new AiCallError(`finish_${choice?.finish_reason ?? 'missing'}`, meta);
  if (!text) throw new AiCallError('empty_output', meta);
  return { text, meta };
}

export const errorMeta = (e: any): RunMeta => (e instanceof AiCallError ? { ...e.meta, error: e.code } : { error: String(e?.message ?? 'unknown').slice(0, 100) });

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Đơn vị chờ khi gặp 429. Biến môi trường chỉ để test chạy nhanh. */
const retryBaseMs = () => Number(process.env.AI_RETRY_BASE_MS ?? 2000);

async function embedBatch(cfg: FeatureConfig, input: string[]) {
  for (let attempt = 0; ; attempt++) {
    try {
      const { json, t0 } = await post(cfg, 'embeddings', { input, dimensions: cfg.dimensions ?? EMBEDDING_DIMENSIONS });
      const meta = usageMeta(cfg, json, t0);
      const rows = [...(json.data ?? [])].sort((a: any, b: any) => a.index - b.index).map((d: any) => d.embedding);
      if (rows.length !== input.length) throw new AiCallError('embedding_count_mismatch', meta);
      if (rows.some((v: any) => !Array.isArray(v) || v.length !== EMBEDDING_DIMENSIONS || !v.every((x: any) => Number.isFinite(x)))) throw new AiCallError('embedding_bad_vector', meta);
      return { vectors: rows as number[][], meta };
    } catch (e) {
      if (!(e instanceof AiCallError) || e.code !== 'provider_429' || attempt >= EMBED_MAX_429_RETRIES) throw e;
      await sleep(retryBaseMs() * (attempt + 1));
    }
  }
}

/** Nhúng theo lô 32 đoạn, tự thử lại khi gặp 429. Mỗi lô ghi một AiRun. Không gọi hàm này trong transaction. */
export async function embedTexts(cfg: FeatureConfig, userId: string | null, promptVersion: string, texts: string[]) {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    try {
      const { vectors, meta } = await embedBatch(cfg, texts.slice(i, i + EMBED_BATCH));
      out.push(...vectors);
      await logRun('embedding', userId, 'ok', promptVersion, meta);
    } catch (e) {
      await logRun('embedding', userId, 'failed', promptVersion, { model: cfg.model, ...errorMeta(e) });
      throw e;
    }
  }
  return out;
}

export const toPgVector = (v: number[]) => `[${v.join(',')}]`;
