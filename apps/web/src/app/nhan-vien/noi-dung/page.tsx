'use client';
import { Check, Copy, History, ImagePlus, Sparkles, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, fmtDt, useFetch } from '@/lib/api';
import { Badge, Empty, Loader, useUi } from '@/components/ui';
import { canDo, useMe } from '@/components/shell';
import { ChatFile, ChatMsg, ChatWorkspace, IMAGE_TYPES, MAX_BYTES, MAX_IMAGES } from '@/components/chat';

const CHANNELS = [
  { value: 'TikTok', hint: 'Video dọc', kind: 'video' },
  { value: 'Video ngắn', hint: 'Reels, Shorts', kind: 'video' },
  { value: 'Bài viết Facebook', hint: 'Bài đăng fanpage', kind: 'post' },
  { value: 'Website', hint: 'Bài trên website', kind: 'post' },
] as const;
const LENGTHS = { video: ['15 giây', '30 giây', '45 giây', '60 giây', '90 giây'], post: ['Ngắn, khoảng 150 từ', 'Vừa, khoảng 300 từ', 'Dài, khoảng 600 từ'] };
const DEFAULT_LENGTH = { video: '45 giây', post: 'Vừa, khoảng 300 từ' };
const GOALS = ['Đặt lịch tư vấn', 'Giới thiệu dịch vụ', 'Chia sẻ kiến thức', 'Xây dựng thương hiệu'];
const TONES = ['Gần gũi', 'Chuyên môn', 'Vui tươi', 'Đồng cảm'];
const lengthKind = (channel: string) => CHANNELS.find((c) => c.value === channel)?.kind ?? 'video';

type Brief = { channel: string; topic: string; length: string; goal: string; audience: string; tone: string; notes: string };
const EMPTY_BRIEF: Brief = { channel: 'TikTok', topic: '', length: DEFAULT_LENGTH.video, goal: GOALS[0], audience: '', tone: TONES[0], notes: '' };

const guessChannel = (t: string) => (/facebook|\bfb\b/i.test(t) ? 'Bài viết Facebook' : /website|\bweb\b/i.test(t) ? 'Website' : /video|reels|shorts/i.test(t) && !/tiktok/i.test(t) ? 'Video ngắn' : 'TikTok');
// Tiêu đề mục do model viết toàn chữ hoa, như HOOK, LỜI THOẠI, SHOT LIST.
const HEADING = /^(?=.*\p{Lu})[\p{Lu}\s\d:()/&,.!?"'“”‘’-]{3,120}$/u;
const ICONS = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu;
const isHeading = (line: string) => HEADING.test(line.replace(ICONS, '').trim());
const ScriptBody = ({ text }: { text: string }) => <div className="chat-plain">{text.split('\n').map((l, i) => <span key={i} className={isHeading(l) ? 'chat-heading' : undefined}>{l}{'\n'}</span>)}</div>;
// Bản sao để đăng: bỏ dòng ghi chú nội bộ.
const forPosting = (body: string) => body.replace(/^[^\n]*GHI CHÚ:.*\n+/, '');
const MISSING = /\[[^\]]+\]/g;

function BriefForm({ value, onChange, images, onImages, onStart }: { value: Brief; onChange: (b: Brief) => void; images: ChatFile[]; onImages: (f: ChatFile[]) => void; onStart: () => void }) {
  const { toast } = useUi(); const picker = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Brief>) => onChange({ ...value, ...patch });
  const kind = lengthKind(value.channel);
  const pickChannel = (channel: string) => set({ channel, length: lengthKind(channel) === kind ? value.length : DEFAULT_LENGTH[lengthKind(channel)] });
  const addImages = (picked: File[]) => {
    const ok = picked.filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_BYTES);
    if (ok.length < picked.length) toast('Chỉ nhận ảnh JPG, PNG hoặc WEBP, tối đa 10MB mỗi ảnh.', true);
    if (images.length + ok.length > MAX_IMAGES) toast(`Tối đa ${MAX_IMAGES} ảnh.`, true);
    onImages([...images, ...ok.slice(0, MAX_IMAGES - images.length).map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); onStart(); };
  return <div className="brief-page"><form className="brief-form" onSubmit={submit}>
    <h2>Kịch bản mới</h2>
    <fieldset className="brief-group">
      <legend>Kênh</legend>
      <div className="brief-channels">{CHANNELS.map((c) => <label className="brief-channel" key={c.value}>
        <input type="radio" name="channel" checked={value.channel === c.value} onChange={() => pickChannel(c.value)} />
        <b>{c.value}</b><small>{c.hint}</small>
      </label>)}</div>
    </fieldset>
    <label className="field">Chủ đề *
      <input required minLength={3} maxLength={300} autoFocus value={value.topic} placeholder="Ví dụ: Điều nên hỏi trước khi nâng mũi" onChange={(e) => set({ topic: e.target.value })} />
    </label>
    <div className="fgrid">
      <label className="field">{kind === 'video' ? 'Thời lượng' : 'Độ dài'}
        <select value={value.length} onChange={(e) => set({ length: e.target.value })}>{LENGTHS[kind].map((x) => <option key={x}>{x}</option>)}</select>
      </label>
      <label className="field">Mục tiêu
        <select value={value.goal} onChange={(e) => set({ goal: e.target.value })}>{GOALS.map((x) => <option key={x}>{x}</option>)}</select>
      </label>
      <label className="field">Giọng điệu
        <select value={value.tone} onChange={(e) => set({ tone: e.target.value })}>{TONES.map((x) => <option key={x}>{x}</option>)}</select>
      </label>
      <label className="field">Đối tượng
        <input maxLength={200} value={value.audience} placeholder="Ví dụ: Nữ 25-40 tuổi, lần đầu tìm hiểu" onChange={(e) => set({ audience: e.target.value })} />
      </label>
    </div>
    <label className="field">Thông tin cần đưa vào
      <textarea rows={4} maxLength={4000} value={value.notes} placeholder="Giá, ưu đãi, thông tin bác sĩ, ý bắt buộc phải có" onChange={(e) => set({ notes: e.target.value })} />
    </label>
    <div className="brief-group">
      <span className="field">Ảnh tư liệu</span>
      <div className="brief-images">
        {images.length > 0 && <div className="chat-thumbs">{images.map((f, i) => <div className="chat-thumb" key={f.url}><img src={f.url} alt={f.file.name} /><button type="button" aria-label={`Bỏ ảnh ${f.file.name}`} onClick={() => onImages(images.filter((_, k) => k !== i))}><X size={12} strokeWidth={2.4} /></button></div>)}</div>}
        <button type="button" className="btn" disabled={images.length >= MAX_IMAGES} onClick={() => picker.current?.click()}><ImagePlus size={16} /> Thêm ảnh</button>
        <input ref={picker} type="file" accept={IMAGE_TYPES.join(',')} multiple hidden aria-label="Chọn ảnh tư liệu" onChange={(e) => { addImages([...(e.target.files ?? [])]); e.target.value = ''; }} />
      </div>
    </div>
    <div className="brief-submit"><button className="btn primary"><Sparkles size={16} /> Tạo kịch bản</button></div>
  </form></div>;
}

function BriefBar({ brief }: { brief: Brief }) {
  const more = [brief.audience && `Đối tượng: ${brief.audience}`, brief.notes && `Thông tin cần đưa vào: ${brief.notes}`].filter(Boolean).join('\n');
  return <div className="brief-bar"><div className="brief-bar-in">
    <b>{brief.topic}</b>
    {[brief.channel, brief.length, brief.goal, brief.tone].filter(Boolean).join(' · ')}
    {more && <details><summary>Thông tin đã nhập</summary><p>{more}</p></details>}
  </div></div>;
}

function Compose() {
  const { ask, copy, toast } = useUi();
  const [draft, setDraft] = useState(EMPTY_BRIEF); const [images, setImages] = useState<ChatFile[]>([]);
  const accept = async (m: ChatMsg, conversationId: string | undefined, title: string, firstUserText: string, brief: Brief | null, update: (p: Partial<ChatMsg>) => void) => {
    let saved: { code: string; title: string; channel: string; version: number } | null;
    try { saved = (await api.get(`/ai/script/conversations/${conversationId}/saved`)).saved; } catch (x: any) { return toast(x.message, true); }
    const missing = m.content.match(MISSING)?.length ?? 0;
    const desc = [saved && `Thay thế phiên bản ${saved.version}, bản cũ vẫn xem lại được trong Lịch sử.`, missing ? `Còn ${missing} chỗ cần bổ sung, sửa được sau khi lưu.` : ''].filter(Boolean).join(' ');
    ask({ title: saved ? `Lưu bản mới cho ${saved.code}` : 'Lưu kịch bản này', desc: desc || undefined, submit: 'Đồng ý và lưu', fields: [
      { key: 'title', label: 'Tên kịch bản', required: true, full: true, initial: saved?.title ?? (brief?.topic ?? title).split(/[.!?\n]/)[0].slice(0, 150) },
      ...(brief ? [] : [{ key: 'channel', label: 'Kênh', type: 'select' as const, required: true, full: true, initial: saved?.channel ?? guessChannel(firstUserText), options: CHANNELS.map((x) => ({ value: x.value, label: x.value })) }]),
    ], onSubmit: async (v) => { const r = await api.post(`/ai/script/messages/${m.id}/accept`, { channel: brief?.channel, ...v }); update({ feedback: 'accepted' }); return r; }, success: (r: any) => (r.version > 1 ? `Đã lưu ${r.code}, phiên bản ${r.version}` : `Đã lưu ${r.code}`) });
  };
  return <ChatWorkspace kind="script" sendPath="/ai/script/chat" textField="message" newLabel="Kịch bản mới"
    greeting="" placeholder="Yêu cầu chỉnh sửa, ví dụ: đổi hook vui hơn" thinking="Đang viết kịch bản…"
    start={(begin) => <BriefForm value={draft} onChange={setDraft} images={images} onImages={setImages} onStart={async () => {
      const { length, audience, notes, ...required } = draft;
      const sent = images; setImages([]);
      const ok = await begin({ ...required, topic: draft.topic.trim(), length, ...(audience.trim() ? { audience: audience.trim() } : {}), ...(notes.trim() ? { notes: notes.trim() } : {}) }, sent);
      if (ok) setDraft(EMPTY_BRIEF); else setImages(sent);
    }} />}
    header={(brief) => <BriefBar brief={brief} />}
    renderBody={(m) => { const body = <ScriptBody text={m.content} />; return m.state === 'draft_ready' ? <div className="script-doc">{body}</div> : body; }}
    renderActions={(m, { isLast, isLatestSaved, conversationId, title, firstUserText, brief, update }) => m.state !== 'draft_ready' ? null : <>
      <button className="chat-act" aria-label="Sao chép" title="Sao chép" onClick={() => copy(m.content)}><Copy size={15} strokeWidth={1.8} /></button>
      {m.feedback === 'accepted' ? <span className={isLatestSaved ? 'chat-saved' : 'chat-saved old'}><Check size={14} strokeWidth={2.2} /> {isLatestSaved ? 'Đã lưu' : 'Đã thay bằng bản sau'}</span> : isLast && m.id && <button className="btn sm primary" onClick={() => accept(m, conversationId, title, firstUserText, brief, update)}><Check size={14} /> Đồng ý kịch bản này</button>}
    </>} />;
}

const SOURCE: Record<string, string> = { ai: 'Lưu từ chat', edit: 'Sửa tay' };

function VersionHistory({ item, onClose }: { item: any; onClose: () => void }) {
  const { copy } = useUi(); const q = useFetch<any[]>(`/content/${item.id}/versions`);
  const [picked, setPicked] = useState<number>(item.version);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return <div className="modal-bg" role="dialog" aria-modal="true" aria-labelledby="hist-title" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="modal editor">
    <div className="row between"><h3 id="hist-title">Lịch sử {item.code} · {item.title}</h3><button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}><X size={16} /></button></div>
    <Loader q={q}>{(rows: any[]) => { const cur = rows.find((v) => v.version === picked) ?? rows[0]; return <div className="version-view mt16">
      <nav className="version-list" aria-label="Các phiên bản">{rows.map((v) => <button key={v.version} type="button" className={v.version === cur?.version ? 'on' : ''} aria-current={v.version === cur?.version ? 'true' : undefined} onClick={() => setPicked(v.version)}>
        <b>Phiên bản {v.version}{v.version === item.version && ' · Hiện tại'}</b>
        <small>{[SOURCE[v.source], v.by].filter(Boolean).join(' · ')}</small>
        <small>{fmtDt(v.createdAt)}</small>
      </button>)}</nav>
      {cur && <div className="version-body"><div className="version-tools"><button type="button" className="btn sm" onClick={() => copy(forPosting(cur.body))}><Copy size={14} /> Sao chép</button></div><div className="script-doc"><ScriptBody text={cur.body} /></div></div>}
    </div>; }}</Loader>
  </div></div>;
}

function Saved() {
  const { ask, copy } = useUi(); const me = useMe(); const q = useFetch('/content'); const [history, setHistory] = useState<any>(null);
  const edit = (c: any) => ask({ title: `Sửa ${c.code} · ${c.title}`, editor: true, fields: [{ key: 'body', label: 'Nội dung', type: 'textarea', required: true, initial: c.body }], onSubmit: async (v) => { await api.post(`/content/${c.id}/edit`, { body: v.body }); q.reload(); }, success: 'Đã lưu phiên bản mới' });
  return <div className="doc-page"><Loader q={q}>{(d) => <div className="stack">
    {d.length === 0 && <Empty>Chưa có kịch bản. Khi đồng ý một kịch bản, nó sẽ được lưu ở đây.</Empty>}
    {d.map((c: any) => <div className="card" key={c.id}>
      <div className="row between wrap"><div><b className="strong">{c.code} · {c.title}</b><div className="muted small">{[c.channel, c.goal, `Phiên bản ${c.version}`, fmtDt(c.updatedAt)].filter(Boolean).join(' · ')}</div></div>{c.status === 'published' && <Badge s={c.status} />}</div>
      <details className="mt12"><summary className="small" style={{ cursor: 'pointer' }}>Xem nội dung</summary><div className="mt8 wrap-any"><ScriptBody text={c.body} /></div></details>
      {c.missing.length > 0 && <p className="small mt8" style={{ color: 'var(--warn)' }}>Cần bổ sung: {c.missing.join(', ')}</p>}
      {c.lint.length > 0 && <p className="small mt8" style={{ color: 'var(--warn)' }}>Cụm từ nên tránh: {c.lint.join(', ')}</p>}
      <div className="row wrap mt12">
        <button className="btn sm" onClick={() => copy(forPosting(c.body))}><Copy size={14} /> Sao chép</button>
        {c.status !== 'published' && <button className="btn sm" onClick={() => edit(c)}>Sửa</button>}
        {c.version > 1 && <button className="btn sm" onClick={() => setHistory(c)}><History size={14} /> Lịch sử</button>}
        {canDo(me, 'admin.delete') && c.status !== 'published' && <button className="btn sm" onClick={() => ask({ title: `Xóa ${c.code}`, danger: true, fields: [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }], submit: 'Xóa', onSubmit: async (v) => { await api.post(`/admin/records/content/${c.id}/delete`, v); q.reload(); }, success: 'Đã xóa' })}>Xóa</button>}
      </div>
    </div>)}
  </div>}</Loader>{history && <VersionHistory item={history} onClose={() => setHistory(null)} />}</div>;
}

export default function Content() {
  const [tab, setTab] = useState('compose');
  return <div className="chat-page">
    <div className="chat-tabs" role="tablist" aria-label="Kịch bản truyền thông">
      {[['compose', 'Tạo kịch bản'], ['saved', 'Đã lưu']].map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
    </div>
    {tab === 'compose' ? <Compose /> : <Saved />}
  </div>;
}
