import { createCanvas, loadImage } from '@napi-rs/canvas';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ChatMessage, maskIdentifiers } from './ai';
import { Actor } from './rbac';
import { prisma } from './db';
import { bad, notFound } from './errors';

/** Phần dùng chung của chat hỏi đáp và chat kịch bản: hội thoại, lịch sử gửi model, ảnh đính kèm. */
export const STORAGE = () => process.env.FILE_STORAGE_DIR ?? join(process.cwd(), '.files');
const chatDir = () => join(STORAGE(), 'chat');
export const MAX_IMAGES = 4;
export const CHAT_UPLOAD = { limits: { fileSize: 10 * 1024 * 1024, files: MAX_IMAGES } };
const MAX_SIDE = 1568; // Lớn hơn thì model tự thu nhỏ, chỉ tốn băng thông.
const UUID = /^[0-9a-f-]{36}$/i;
export type Attachment = { id: string; name: string };
const dataUrl = (jpeg: Buffer) => `data:image/jpeg;base64,${jpeg.toString('base64')}`;

const isSupported = (b: Buffer) => (b[0] === 0xff && b[1] === 0xd8) || b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) || (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP');

/** Chuyển ảnh về JPEG cỡ vừa. Vẽ lại nên EXIF, gồm vị trí chụp, không đi theo. */
async function normalize(buf: Buffer) {
  if (!isSupported(buf)) throw bad('Chỉ nhận ảnh JPG, PNG hoặc WEBP.');
  let img;
  try { img = await loadImage(buf); } catch { throw bad('Không đọc được ảnh này. Tệp có thể bị hỏng.'); }
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const canvas = createCanvas(Math.max(1, Math.round(img.width * scale)), Math.max(1, Math.round(img.height * scale)));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); // PNG trong suốt không bị thành nền đen.
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.encode('jpeg', 82);
}

export async function saveChatImages(files: any[] | undefined) {
  const attachments: Attachment[] = []; const images: string[] = [];
  if (!files?.length) return { attachments, images };
  const jpegs = await Promise.all(files.map((f) => normalize(f.buffer)));
  await mkdir(chatDir(), { recursive: true });
  for (const [i, jpeg] of jpegs.entries()) {
    const id = randomUUID();
    await writeFile(join(chatDir(), `${id}.jpg`), jpeg, { mode: 0o600 });
    attachments.push({ id, name: Buffer.from(files[i].originalname, 'latin1').toString('utf8').slice(0, 120) });
    images.push(dataUrl(jpeg));
  }
  return { attachments, images };
}

export const readAttachment = (id: string) => (UUID.test(id) ? readFile(join(chatDir(), `${id}.jpg`)).catch(() => null) : Promise.resolve(null));
export const removeAttachments = (list: Attachment[]) => Promise.all(list.filter((x) => UUID.test(x.id)).map((x) => rm(join(chatDir(), `${x.id}.jpg`), { force: true })));
export const withImages = (text: string, images: string[]) => [{ type: 'text', text }, ...images.map((url) => ({ type: 'image_url', image_url: { url } }))];

/** Hội thoại của chính người dùng, đúng loại; không có id thì tạo mới. */
export async function openConversation(a: Actor, kind: 'kb' | 'script', id: string | undefined, firstText: string, brief?: object) {
  if (id) {
    if (!(await prisma.aiConversation.count({ where: { id, userId: a.userId, kind } }))) throw notFound();
    return id;
  }
  return (await prisma.aiConversation.create({ data: { userId: a.userId, kind, title: maskIdentifiers(firstText).replace(/\s+/g, ' ').slice(0, 80), brief } })).id;
}

export const chatHistory = async (conversationId: string, limit: number) => (await prisma.aiMessage.findMany({ where: { conversationId }, orderBy: { createdAt: 'desc' }, take: limit })).reverse();

/** Chỉ gửi model các lượt có câu trả lời thật; bỏ số [n] vì mỗi lượt đánh số nguồn lại từ đầu. */
export const modelHistory = (rows: { role: string; content: string; state: string | null }[], maxChars: number): ChatMessage[] =>
  rows.filter((m) => m.content && (m.role === 'user' || ['draft_ready', 'conflict', 'image_only'].includes(m.state ?? '')))
    .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content.replace(/\s*\[\d+\]/g, '').slice(0, maxChars) }));
