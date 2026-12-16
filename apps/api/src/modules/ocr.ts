import { createCanvas } from '@napi-rs/canvas';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { AiCallError, callChat, errorMeta, gate, logRun } from '../core/ai';
import { prisma } from '../core/db';
import { hasPii } from './knowledge';

const PROMPT_VERSION = 'ocr-v1';
const OCR_PROMPT = 'Chép nguyên văn toàn bộ chữ trong ảnh trang văn bản tiếng Việt này sang Markdown, đúng thứ tự đọc, đủ dấu tiếng Việt. Bảng chuyển thành bảng Markdown. Sơ đồ thì ghi [SƠ ĐỒ] ở dòng đầu rồi chép chữ theo từng khối, thể hiện quan hệ bằng tiêu đề. Không sửa lỗi, không tóm tắt, không thêm giải thích. Chữ không đọc chắc thì ghi [?]. Chỉ trả về nội dung trang.';
const IMAGE_WIDTH = 1232; // Cỡ ảnh đã chấm thử trong CHOT_MODEL_AI.md.
const MAX_ATTEMPTS = 3;

const pdfjsDir = () => dirname(require.resolve('pdfjs-dist/package.json'));

/** Render một trang PDF thành JPEG. Không gọi API ngoài. */
export async function renderPdfPage(buf: Buffer, pageNumber: number) {
  const pdfjs: any = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const root = pdfjsDir();
  const task = pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0, useSystemFonts: false, standardFontDataUrl: join(root, 'standard_fonts/'), cMapUrl: join(root, 'cmaps/'), cMapPacked: true, wasmUrl: join(root, 'wasm/'), iccUrl: join(root, 'iccs/') });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(pageNumber);
    const viewport = page.getViewport({ scale: IMAGE_WIDTH / page.getViewport({ scale: 1 }).width });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
    return canvas.encode('jpeg', 80);
  } finally { await task.destroy(); }
}

/** Hết trang chờ: gộp chữ OCR vào bản trích xuất rồi đưa vào hàng đợi lập chỉ mục. Trang lỗi được báo lại và chạy lại được. */
async function finishOcr(versionId: string) {
  const [v, pages] = await Promise.all([prisma.knowledgeVersion.findUniqueOrThrow({ where: { id: versionId } }), prisma.knowledgeOcrPage.findMany({ where: { versionId }, orderBy: { page: 'asc' } })]);
  const read = new Map(pages.filter((p) => p.text).map((p) => [p.page, p.text!]));
  const merged = (JSON.parse(v.extractedText ?? '[]') as { page: number; text: string }[]).map((p) => ({ page: p.page, text: read.get(p.page) ?? p.text }));
  const fullText = merged.map((p) => p.text).join('\n');
  const failed = pages.filter((p) => p.status === 'failed').map((p) => p.page);
  const empty = fullText.replace(/\s/g, '').length < 50;
  await prisma.knowledgeVersion.updateMany({ where: { id: versionId, ocrState: 'processing' }, data: {
    ocrState: 'done', extractedText: JSON.stringify(merged), containsPiiFlag: hasPii(fullText),
    extractWarning: failed.length ? `Chưa đọc được trang ${failed.join(', ')}.` : null,
    ...(empty ? { status: 'index_failed', indexError: 'no_text' } : { status: 'approved', indexAttempts: 0, indexError: null }),
  } });
}

/** Worker: gửi từng trang một, lỗi trang nào chạy lại trang đó. Hết cap hoặc AI tắt thì giữ hàng đợi, không tính là lỗi. */
export async function processOcrQueue(maxPages = 5) {
  const pages = await prisma.knowledgeOcrPage.findMany({ where: { status: 'pending', version: { ocrState: 'processing' } }, include: { version: { select: { filePath: true, uploadedBy: true } } }, orderBy: [{ versionId: 'asc' }, { page: 'asc' }], take: maxPages });
  let processed = 0;
  for (const p of pages) {
    const g = await gate('ocr'); if (!g.ok) break;
    try {
      if (!p.version.filePath) throw new Error('missing_file');
      const image = await renderPdfPage(await readFile(p.version.filePath), p.page);
      const r = await callChat(g.cfg, [{ role: 'user', content: [{ type: 'text', text: OCR_PROMPT }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image.toString('base64')}` } }] }]);
      await prisma.knowledgeOcrPage.update({ where: { id: p.id }, data: { status: 'done', text: r.text, attempts: { increment: 1 }, error: null } });
      await logRun('ocr', p.version.uploadedBy, 'ok', PROMPT_VERSION, r.meta);
    } catch (e: any) {
      const attempts = p.attempts + 1;
      await prisma.knowledgeOcrPage.update({ where: { id: p.id }, data: { attempts, status: attempts >= MAX_ATTEMPTS ? 'failed' : 'pending', error: e instanceof AiCallError ? e.code : String(e?.message ?? 'render_error').slice(0, 100) } });
      await logRun('ocr', p.version.uploadedBy, 'failed', PROMPT_VERSION, { model: g.cfg.model, ...errorMeta(e) });
    }
    processed++;
  }
  const finished = await prisma.knowledgeVersion.findMany({ where: { ocrState: 'processing', ocrPages: { none: { status: 'pending' } } }, select: { id: true } });
  for (const v of finished) await finishOcr(v.id);
  return processed;
}
