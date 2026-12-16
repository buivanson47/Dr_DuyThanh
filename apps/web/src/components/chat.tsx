'use client';
import { ArrowUp, ImagePlus, MessageSquarePlus, PanelLeft, Trash2, X } from 'lucide-react';
import { ClipboardEvent, DragEvent, KeyboardEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api, postStream, useFetch } from '@/lib/api';
import { useUi } from './ui';

export type ChatMsg = { id?: string; role: 'user' | 'assistant'; content: string; state?: string | null; citations?: any[]; attachments?: { id?: string; name: string; url?: string }[]; feedback?: string | null };
export const MAX_IMAGES = 4; export const MAX_BYTES = 10 * 1024 * 1024; export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export type ChatFile = { file: File; url: string };

/** Markdown tối thiểu của câu trả lời, dựng bằng phần tử React nên không chèn HTML từ model. */
function Inline({ text, onCite }: { text: string; onCite?: (n: number) => void }) {
  const parts = text.split(/(\*\*[^*]+\*\*|(?<![\w*])\*[^*\s](?:[^*]*[^*\s])?\*(?![\w*])|`[^`]+`|\[\d+\])/g);
  return <>{parts.map((p, i) => {
    if (/^\*\*.+\*\*$/.test(p)) return <strong key={i}><Inline text={p.slice(2, -2)} onCite={onCite} /></strong>;
    if (/^\*[^*].*\*$|^\*[^*]\*$/.test(p)) return <em key={i}><Inline text={p.slice(1, -1)} onCite={onCite} /></em>;
    if (/^`.+`$/.test(p)) return <code key={i}>{p.slice(1, -1)}</code>;
    const cite = p.match(/^\[(\d+)\]$/);
    if (cite && onCite) return <button key={i} type="button" className="chat-cite" aria-label={`Xem nguồn ${cite[1]}`} onClick={() => onCite(Number(cite[1]))}>{cite[1]}</button>;
    return p;
  })}</>;
}
const isRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const LI = /^(\s*)(?:[-*•]|(\d+)[.)])\s+/;
const QUOTE = /^\s*>\s?/;
const HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const HEADING = /^(#{1,4})\s+(.*)/;
export function Markdown({ text, onCite }: { text: string; onCite?: (n: number) => void }) {
  const lines = text.split('\n'); const out: ReactNode[] = []; let i = 0;
  const inline = (t: string) => <Inline text={t} onCite={onCite} />;
  const isLi = (l: string) => LI.test(l) && !HR.test(l);
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (HR.test(l)) { out.push(<hr key={i} />); i++; continue; }
    const h = l.match(HEADING);
    if (h) { out.push(h[1].length <= 2 ? <h3 key={i}>{inline(h[2])}</h3> : <h4 key={i}>{inline(h[2])}</h4>); i++; continue; }
    if (QUOTE.test(l)) {
      const start = i; const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(lines[i++].replace(QUOTE, ''));
      out.push(<blockquote key={start}>{quoted.filter((t) => t.trim()).map((t, k) => <p key={k}>{inline(t)}</p>)}</blockquote>);
      continue;
    }
    if (isRow(l) && isRow(lines[i + 1] ?? '') && /^[\s|:-]+$/.test(lines[i + 1])) {
      const head = cells(l); const start = i; i += 2; const rows: string[][] = [];
      while (i < lines.length && isRow(lines[i])) rows.push(cells(lines[i++]));
      out.push(<div className="chat-table" key={start}><table><thead><tr>{head.map((c, k) => <th key={k}>{inline(c)}</th>)}</tr></thead><tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, m) => <td key={m}>{inline(c)}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    if (isLi(l)) {
      const start = i; const first = l.match(LI)!; const ordered = first[2] !== undefined; const baseIndent = first[1].length;
      const items: { text: string; subs: string[] }[] = [];
      while (i < lines.length) {
        // Model hay để dòng trống giữa các mục: vẫn là một danh sách, không đánh số lại từ 1.
        if (!lines[i].trim()) { let n = i; while (n < lines.length && !lines[n].trim()) n++; if (n < lines.length && isLi(lines[n]) && (lines[n].match(LI)![2] !== undefined) === ordered) { i = n; continue; } break; }
        if (!isLi(lines[i])) break;
        const m = lines[i].match(LI)!; const body = lines[i++].replace(LI, '');
        if (m[1].length >= baseIndent + 2 && items.length) items[items.length - 1].subs.push(body);
        else if (m[1].length === baseIndent && (m[2] !== undefined) !== ordered) { i--; break; }
        else items.push({ text: body, subs: [] });
      }
      const body = items.map((t, k) => <li key={k}>{inline(t.text)}{t.subs.length > 0 && <ul>{t.subs.map((x, q) => <li key={q}>{inline(x)}</li>)}</ul>}</li>);
      out.push(ordered ? <ol key={start} start={Number(first[2]) || 1}>{body}</ol> : <ul key={start}>{body}</ul>);
      continue;
    }
    const start = i; const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !HEADING.test(lines[i]) && !isLi(lines[i]) && !isRow(lines[i]) && !QUOTE.test(lines[i]) && !HR.test(lines[i])) para.push(lines[i++]);
    if (!para.length) { para.push(lines[i++]); }
    out.push(<p key={start}>{para.map((t, k) => <span key={k}>{k > 0 && <br />}{inline(t)}</span>)}</p>);
  }
  return <>{out}</>;
}

type Props = {
  kind: 'kb' | 'script';
  sendPath: string;
  textField: string;
  /** Gửi qua luồng để chữ hiện dần. */
  stream?: boolean;
  extraFields?: Record<string, string>;
  greeting: string;
  placeholder: string;
  thinking: string;
  composerExtra?: ReactNode;
  newLabel?: string;
  /** Có thì hội thoại mới bắt đầu bằng biểu mẫu này thay cho ô chat. begin trả về true khi đã mở được hội thoại. */
  start?: (begin: (brief: object, images: ChatFile[]) => Promise<boolean>) => ReactNode;
  /** Thông tin đầu vào của hội thoại, hiện phía trên luồng tin. */
  header?: (brief: any) => ReactNode;
  renderBody: (m: ChatMsg) => ReactNode;
  renderActions: (m: ChatMsg, ctx: { isLast: boolean; isLatestSaved: boolean; conversationId?: string; title: string; firstUserText: string; brief: any; update: (patch: Partial<ChatMsg>) => void }) => ReactNode;
};

/** Khung chat dùng chung của Hỏi đáp và Kịch bản: danh sách hội thoại, luồng tin, ô soạn kèm ảnh. */
export function ChatWorkspace({ kind, sendPath, textField, stream, extraFields, greeting, placeholder, thinking, composerExtra, newLabel = 'Hội thoại mới', start, header, renderBody, renderActions }: Props) {
  const { ask, toast } = useUi();
  const list = useFetch<any[]>(`/knowledge/conversations?kind=${kind}`);
  const [conv, setConv] = useState<string | undefined>(); const [msgs, setMsgs] = useState<ChatMsg[]>([]); const [brief, setBrief] = useState<any>(null);
  const [text, setText] = useState(''); const [files, setFiles] = useState<ChatFile[]>([]);
  const [busy, setBusy] = useState(false); const [drag, setDrag] = useState(false); const [listOpen, setListOpen] = useState(false); const [opening, setOpening] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null); const picker = useRef<HTMLInputElement>(null); const end = useRef<HTMLDivElement>(null); const scroller = useRef<HTMLDivElement>(null);
  const active = useRef(0); // Đổi hội thoại trong lúc chờ thì bỏ qua câu trả lời đến muộn.

  useEffect(() => { const el = input.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 220)}px`; }, [text]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, busy]);
  // Chữ đang chạy: bám đáy, trừ khi người dùng đã cuộn lên đọc.
  const liveText = msgs[msgs.length - 1]?.state === 'streaming' ? msgs[msgs.length - 1].content : '';
  useEffect(() => { const el = scroller.current; if (liveText && el && el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight; }, [liveText]);

  const addFiles = useCallback((incoming: File[]) => {
    const images = incoming.filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    const ok = images.filter((f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_BYTES);
    if (ok.length < images.length) toast('Chỉ nhận ảnh JPG, PNG hoặc WEBP, tối đa 10MB mỗi ảnh.', true);
    setFiles((cur) => {
      if (cur.length + ok.length > MAX_IMAGES) toast(`Mỗi lượt gửi tối đa ${MAX_IMAGES} ảnh.`, true);
      return [...cur, ...ok.slice(0, MAX_IMAGES - cur.length).map((file) => ({ file, url: URL.createObjectURL(file) }))];
    });
  }, [toast]);
  const onPaste = (e: ClipboardEvent) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); addFiles(f); } };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); addFiles([...e.dataTransfer.files]); };

  const startNew = () => { active.current++; setConv(undefined); setMsgs([]); setBrief(null); setText(''); setFiles([]); setBusy(false); setListOpen(false); input.current?.focus(); };
  const open = async (id: string) => {
    const token = ++active.current; setListOpen(false); setConv(id); setBusy(false); setOpening(true);
    try { const c = await api.get(`/knowledge/conversations/${id}`); if (token === active.current) { setMsgs(c.messages); setBrief(c.brief ?? null); } }
    catch (x: any) { toast(x.message, true); } finally { if (token === active.current) setOpening(false); }
  };
  const remove = (c: any) => ask({ title: 'Xoá hội thoại', desc: c.title, danger: true, fields: [], submit: 'Xoá', onSubmit: async () => { await api.post(`/knowledge/conversations/${c.id}/delete`); if (conv === c.id) startNew(); await list.reload(); }, success: 'Đã xoá hội thoại' });

  const post = async (fields: Record<string, string>, shown: string, sent: ChatFile[]) => {
    const token = active.current;
    const fd = new FormData(); if (conv) fd.append('conversationId', conv);
    for (const [k, v] of Object.entries({ ...fields, ...extraFields })) fd.append(k, v);
    sent.forEach((f) => fd.append('images', f.file, f.file.name));
    setMsgs((m) => [...m, { role: 'user', content: shown, attachments: sent.map((f) => ({ name: f.file.name, url: f.url })) }]);
    setBusy(true);
    let live = ''; let timer: ReturnType<typeof setTimeout> | undefined;
    const notLive = (m: ChatMsg[]) => m.filter((x) => x.state !== 'streaming');
    const stopPaint = () => { if (timer) clearTimeout(timer); timer = undefined; };
    const paint = () => { timer = undefined; if (token === active.current) setMsgs((m) => [...notLive(m), { role: 'assistant', content: live, state: 'streaming' }]); };
    const onEvent = (e: any) => {
      if (e.type === 'reset') { live = ''; stopPaint(); if (token === active.current) setMsgs(notLive); }
      else if (e.type === 'delta') { live += e.text; timer ??= setTimeout(paint, 40); }
    };
    try {
      const r = stream ? await postStream(`${sendPath}/stream`, fd, onEvent) : await api.post(sendPath, fd);
      stopPaint();
      list.reload();
      if (token !== active.current) return false;
      setConv(r.conversationId);
      setMsgs((m) => [...notLive(m), { id: r.messageId, role: 'assistant', content: r.answer ?? r.note, state: r.state, citations: r.citations ?? [] }]);
      return true;
    } catch (x: any) {
      stopPaint();
      if (token !== active.current) return false;
      // Chưa mở được hội thoại từ biểu mẫu: quay lại biểu mẫu, không để lại khung chat rỗng.
      if (fields.brief) { setBrief(null); setMsgs([]); toast(x.message, true); }
      else setMsgs((m) => [...notLive(m), { role: 'assistant', content: x.message, state: 'error' }]);
      return false;
    } finally { if (token === active.current) { setBusy(false); input.current?.focus(); } }
  };
  const minLen = kind === 'kb' ? 1 : 3; // Hỏi đáp nhận cả lời ngắn như "hi", "ok".
  const send = () => {
    const t = text.trim();
    if (busy || (t.length < minLen && !files.length)) return;
    post({ [textField]: t }, t, files); setText(''); setFiles([]);
  };
  const begin = (b: object, images: ChatFile[]) => { setBrief(b); return post({ brief: JSON.stringify(b) }, '', images); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };

  const lastAssistant = msgs.map((m) => m.role).lastIndexOf('assistant');
  const lastSaved = msgs.map((m) => m.feedback).lastIndexOf('accepted');
  const firstUserText = msgs.find((m) => m.role === 'user')?.content ?? '';
  const title = (list.data ?? []).find((c) => c.id === conv)?.title ?? firstUserText.slice(0, 80);
  const empty = msgs.length === 0 && !opening;
  const showForm = !!start && empty;

  const composer = <form className="chat-composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
    {files.length > 0 && <div className="chat-thumbs">{files.map((f, i) => <div className="chat-thumb" key={f.url}><img src={f.url} alt={f.file.name} /><button type="button" aria-label={`Bỏ ảnh ${f.file.name}`} onClick={() => setFiles((c) => c.filter((_, k) => k !== i))}><X size={12} strokeWidth={2.4} /></button></div>)}</div>}
    <textarea ref={input} rows={1} value={text} autoFocus placeholder={placeholder} aria-label={placeholder} maxLength={kind === 'kb' ? 4000 : 6000} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onPaste={onPaste} />
    <div className="chat-tools">
      <button type="button" className="chat-tool" aria-label="Đính kèm ảnh" title="Đính kèm ảnh" disabled={files.length >= MAX_IMAGES} onClick={() => picker.current?.click()}><ImagePlus size={19} strokeWidth={1.7} /></button>
      <input ref={picker} type="file" accept={IMAGE_TYPES.join(',')} multiple hidden aria-label="Chọn ảnh" onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ''; }} />
      {composerExtra}
      <button className="chat-send" aria-label="Gửi" disabled={busy || (text.trim().length < minLen && !files.length)}><ArrowUp size={18} strokeWidth={2.2} /></button>
    </div>
  </form>;

  return <div className={`chat ${drag ? 'dragging-file' : ''}`} onDragOver={(e) => { if (!showForm && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDrag(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false); }} onDrop={onDrop}>
    {listOpen && <div className="chat-scrim" onClick={() => setListOpen(false)} />}
    <aside className={`chat-list ${listOpen ? 'open' : ''}`} aria-label="Các hội thoại">
      <button className="chat-new" onClick={startNew}><MessageSquarePlus size={16} strokeWidth={1.8} /> {newLabel}</button>
      <div className="chat-convs">
        {(list.data ?? []).map((c) => <div key={c.id} className={`chat-conv ${c.id === conv ? 'on' : ''}`}>
          <button className="chat-conv-open" aria-current={c.id === conv ? 'true' : undefined} title={c.title} onClick={() => open(c.id)}>{c.title}</button>
          <button className="chat-conv-del" aria-label={`Xoá hội thoại ${c.title}`} onClick={() => remove(c)}><Trash2 size={14} strokeWidth={1.8} /></button>
        </div>)}
      </div>
    </aside>
    <section className={`chat-main ${empty && !start ? 'is-empty' : ''}`}>
      <button className="chat-list-btn" aria-label="Mở danh sách hội thoại" onClick={() => setListOpen(true)}><PanelLeft size={18} strokeWidth={1.7} /></button>
      {showForm ? start(begin) : empty ? <div className="chat-hello"><h2>{greeting}</h2>{composer}</div> : <>
        {brief && header?.(brief)}
        <div className="chat-scroll" ref={scroller}><div className="chat-col" role="log" aria-live="polite" aria-busy={!!liveText}>
          {msgs.map((m, i) => brief && i === 0 && !m.attachments?.length ? null : m.role === 'user'
            ? <div className="chat-user" key={m.id ?? i}>
              {!!m.attachments?.length && <div className="chat-user-imgs">{m.attachments.map((a, k) => { const src = a.url ?? `/api/knowledge/attachments/${a.id}`; return <a key={k} href={src} target="_blank" rel="noreferrer"><img src={src} alt={a.name} loading="lazy" /></a>; })}</div>}
              {m.content && !(brief && i === 0) && <div className="chat-bubble">{m.content}</div>}
            </div>
            : <div className={`chat-bot ${m.state === 'error' || m.state === 'failed' ? 'is-error' : ''}`} key={m.id ?? i}>
              {renderBody(m)}
              <div className="chat-actions">{renderActions(m, { isLast: i === lastAssistant, isLatestSaved: i === lastSaved, conversationId: conv, title, firstUserText, brief, update: (patch) => setMsgs((all) => all.map((x, k) => (k === i ? { ...x, ...patch } : x))) })}</div>
            </div>)}
          {(busy || opening) && !liveText && <div className="chat-thinking" role="status"><span className="chat-dots" aria-hidden="true"><i /><i /><i /></span>{busy ? thinking : 'Đang mở hội thoại…'}</div>}
          <div ref={end} />
        </div></div>
        <div className="chat-dock">{composer}</div>
      </>}
      {drag && <div className="chat-drop"><ImagePlus size={28} strokeWidth={1.5} />Thả ảnh vào đây</div>}
    </section>
  </div>;
}
