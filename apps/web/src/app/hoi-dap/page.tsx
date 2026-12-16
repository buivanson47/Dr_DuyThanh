'use client';
import { Copy, Download, ExternalLink, Eye, FileUp, Pencil, RotateCw, Search, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, fmtDay, useFetch } from '@/lib/api';
import { Alert, Badge, Empty, Loader, RowMenu, useUi } from '@/components/ui';
import { canDo, useMe } from '@/components/shell';
import { ChatMsg, ChatWorkspace, Markdown } from '@/components/chat';

const viewUrl = (versionId: string, page?: number | null) => `/api/knowledge/versions/${versionId}/view${page ? `#page=${page}` : ''}`;
const FLAG: Record<string, string> = { conflict: 'Các nguồn ghi khác nhau.', image_only: 'Không có tài liệu liên quan, câu trả lời chỉ dựa trên ảnh.' };
const ANSWERED = ['draft_ready', 'conflict', 'image_only'];

function Ask() {
  const { ask, copy, run } = useUi(); const [mode, setMode] = useState<'kb_answer' | 'reply_draft'>('kb_answer');
  const openChunk = async (id: string) => {
    const r = await run(() => api.get(`/knowledge/chunks/${id}`));
    if (r) ask({ title: `${r.doc.code} · v${r.version}`, desc: <><b>{r.doc.title}</b>{r.section ? ` · ${r.section}` : ''}{r.page ? ` · Trang ${r.page}` : ''}<p className="mt8 wrap-any" style={{ color: 'var(--text)', whiteSpace: 'pre-wrap' }}>{r.text}</p>{r.hasFile && <a className="btn sm mt12" href={viewUrl(r.versionId, r.page)} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Xem bản gốc</a>}</>, fields: [], submit: 'Đóng', onSubmit: async () => {} });
  };
  const body = (m: ChatMsg) => {
    const cite = (n: number) => { const c = m.citations?.find((x) => x.n === n); if (c) openChunk(c.chunkId); };
    return <>
      {m.state && FLAG[m.state] && <p className="chat-flag">{FLAG[m.state]}</p>}
      <div className={`chat-md ${m.state === 'streaming' ? 'is-live' : ''}`}><Markdown text={m.content} onCite={m.citations?.length || m.state === 'streaming' ? cite : undefined} /></div>
      {!!m.citations?.length && <div className="chat-sources">{m.citations.map((c) => <button key={c.chunkId} type="button" className="chat-source" title={c.title} onClick={() => openChunk(c.chunkId)}><b>{c.n}</b><span>{c.docCode} · {c.title}{c.page ? ` · tr. ${c.page}` : ''}</span></button>)}</div>}
    </>;
  };
  return <ChatWorkspace kind="kb" sendPath="/knowledge/ask" textField="question" extraFields={{ mode }} stream={mode === 'kb_answer'}
    greeting={mode === 'reply_draft' ? 'Dán tin của khách để soạn nháp' : 'Chào bạn, hôm nay mình giúp gì được? 👋'}
    placeholder={mode === 'reply_draft' ? 'Tin của khách' : 'Câu hỏi'} thinking={mode === 'reply_draft' ? 'Đang soạn nháp…' : 'Mình đang xem…'}
    composerExtra={<div className="chat-mode" role="group" aria-label="Chế độ"><button type="button" aria-pressed={mode === 'kb_answer'} onClick={() => setMode('kb_answer')}>Hỏi đáp</button><button type="button" aria-pressed={mode === 'reply_draft'} onClick={() => setMode('reply_draft')}>Nháp trả lời khách</button></div>}
    renderBody={body}
    renderActions={(m) => m.state && ANSWERED.includes(m.state) && <button className="chat-act" aria-label="Sao chép" title="Sao chép" onClick={() => copy(m.content.replace(/\s*\[\d+\]/g, ''))}><Copy size={15} strokeWidth={1.8} /></button>} />;
}

const REASON: Record<string, string> = { no_text: 'Không đọc được chữ trong tệp.', no_chunks: 'Không có nội dung để lập chỉ mục.' };
function DocStatus({ v }: { v: any }) {
  if (v.ocrState === 'processing') return <Badge tone="info">Đang OCR {v.ocrDone}/{v.ocrTotal} trang</Badge>;
  if (v.status === 'approved') return <Badge tone="info">Đang lập chỉ mục</Badge>;
  if (v.status === 'effective') return <Badge tone="ok">Sẵn sàng</Badge>;
  if (v.status === 'index_failed') return <Badge tone="bad">Lỗi</Badge>;
  return <Badge s={v.status} />;
}

const AUDIENCES = [{ value: 'BOTH', label: 'Tất cả nhân viên' }, { value: 'ADMIN', label: 'Chỉ Admin' }];
const NEW_GROUP = '__new';
const MAX_FILE = 25 * 1024 * 1024;
const ALL = '__all';
const UNGROUPED = 'Chưa phân nhóm';
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
type Picked = { key: string; file: File; title: string; error?: string };

/** Tải tài liệu mới (nhiều tệp), tải bản mới của một tài liệu, hoặc sửa thông tin. Chỉ gửi khi nhấn nút. */
function DocDialog({ doc, edit, groups, initialGroup, close, done }: { doc?: any; edit?: boolean; groups: string[]; initialGroup: string; close: () => void; done: (topic?: string) => void }) {
  const { toast } = useUi(); const cur = doc?.versions[0];
  const uploading = !edit; const isNew = !doc;
  const [files, setFiles] = useState<Picked[]>([]); const [over, setOver] = useState(false);
  const [title, setTitle] = useState<string>(edit ? doc.title : '');
  const [group, setGroup] = useState<string>(doc?.topic ?? initialGroup); const [newGroup, setNewGroup] = useState('');
  const [audience, setAudience] = useState<string>(doc && !doc.audience.includes('STAFF') ? 'ADMIN' : 'BOTH');
  const [source, setSource] = useState<string>(cur?.sourceNote ?? ''); const [change, setChange] = useState('');
  const [busy, setBusy] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) close(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [busy, close]);

  const add = (incoming: File[]) => {
    const ok = incoming.filter((f) => /\.(pdf|docx)$/i.test(f.name) && f.size <= MAX_FILE);
    setErr(ok.length < incoming.length ? 'Chỉ nhận tệp PDF hoặc DOCX, tối đa 25MB mỗi tệp.' : '');
    const picked = ok.map((file) => ({ key: `${file.name}-${file.size}`, file, title: file.name.replace(/\.\w+$/, '') }));
    setFiles((c) => (isNew ? [...c, ...picked.filter((p) => !c.some((x) => x.key === p.key))] : picked.length ? picked.slice(0, 1) : c));
  };
  // Gõ lại tên nhóm đã có thì vào đúng nhóm đó, không tạo nhóm trùng khác hoa thường.
  const topic = () => { const t = newGroup.trim().replace(/\s+/g, ' '); return group !== NEW_GROUP ? group : groups.find((g) => fold(g) === fold(t)) ?? t; };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (group === NEW_GROUP && topic().length < 2) return setErr('Tên nhóm cần ít nhất 2 ký tự.');
    if (edit) {
      setBusy('Đang lưu…');
      try { await api.post(`/knowledge/docs/${doc.id}/edit`, { title, topic: topic(), audience, sourceNote: source }); toast('Đã lưu thông tin tài liệu'); done(topic()); close(); }
      catch (x: any) { setErr(x.message); } finally { setBusy(''); }
      return;
    }
    const failed: Picked[] = [];
    for (const [i, p] of files.entries()) {
      setBusy(files.length > 1 ? `Đang tải ${i + 1}/${files.length}…` : 'Đang tải…');
      const fd = new FormData(); fd.append('sourceNote', source);
      if (doc) { fd.append('docId', doc.id); if (change.trim()) fd.append('changeNote', change); }
      else { fd.append('title', p.title); fd.append('topic', topic()); fd.append('audience', audience); }
      fd.append('file', p.file);
      try { await api.post('/knowledge/upload', fd); } catch (x: any) { failed.push({ ...p, error: x.message }); }
    }
    setBusy('');
    const ok = files.length - failed.length;
    if (ok) done(doc ? undefined : topic());
    if (!failed.length) { toast(ok > 1 ? `Đã tải ${ok} tài liệu` : 'Đã tải tài liệu'); close(); return; }
    setFiles(failed); setErr(`${ok ? `Đã tải ${ok} tệp. ` : ''}Còn ${failed.length} tệp lỗi, xem chi tiết ở từng tệp.`);
  };

  const heading = edit ? 'Sửa thông tin tài liệu' : doc ? 'Tải bản mới' : 'Tải tài liệu lên';
  const action = edit ? 'Lưu' : files.length > 1 ? `Tải lên ${files.length} tệp` : 'Tải lên';
  return <div className="modal-bg" role="dialog" aria-modal="true" aria-labelledby="doc-dlg"><form className="modal wide" onSubmit={submit}>
    <div className="row between"><h3 id="doc-dlg">{heading}</h3><button type="button" className="icon-btn" aria-label="Đóng" disabled={!!busy} onClick={close}><X size={16} /></button></div>
    {doc && <div className="muted small mt8 wrap-any">{doc.code} · {doc.title}{uploading && <> · đang dùng v{cur.version}. Bản cũ vẫn dùng cho hỏi đáp tới khi bản mới sẵn sàng.</>}</div>}
    {uploading && <div className="mt16">
      <label className={`doc-drop ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
        <Upload size={16} /> {isNew ? 'Chọn hoặc kéo thả tệp PDF, DOCX vào đây (được chọn nhiều tệp)' : 'Chọn hoặc kéo thả tệp PDF, DOCX của bản mới'}
        <input className="sr-only" type="file" accept=".pdf,.docx" multiple={isNew} aria-label="Chọn tệp PDF hoặc DOCX" onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ''; }} />
      </label>
      {files.length > 0 && <div className="doc-files">{files.map((p) => <div className="doc-file" key={p.key}>
        <div className="grow">
          {isNew ? <input className="input" required maxLength={200} aria-label={`Tên tài liệu của tệp ${p.file.name}`} value={p.title} onChange={(e) => setFiles((c) => c.map((x) => (x.key === p.key ? { ...x, title: e.target.value } : x)))} /> : <b className="strong wrap-any">{p.file.name}</b>}
          <small>{isNew ? `${p.file.name} · ` : ''}{(p.file.size / 1048576).toFixed(1)} MB</small>
          {p.error && <small className="err">{p.error}</small>}
        </div>
        <button type="button" className="btn sm" aria-label={`Bỏ tệp ${p.file.name}`} disabled={!!busy} onClick={() => setFiles((c) => c.filter((x) => x.key !== p.key))}><X size={14} /></button>
      </div>)}</div>}
    </div>}
    <div className="fgrid mt16">
      {edit && <label className="field full"><span>Tên tài liệu *</span><input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></label>}
      {(isNew || edit) && <>
        <label className="field"><span>Nhóm *</span><select required value={group} onChange={(e) => setGroup(e.target.value)}><option value="">— Chọn nhóm —</option>{groups.map((g) => <option key={g} value={g}>{g}</option>)}<option value={NEW_GROUP}>+ Thêm nhóm mới</option></select></label>
        <label className="field"><span>Ai được xem *</span><select required value={audience} onChange={(e) => setAudience(e.target.value)}>{AUDIENCES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
        {group === NEW_GROUP && <label className="field full"><span>Tên nhóm mới *</span><input required autoFocus maxLength={100} value={newGroup} placeholder="Ví dụ: Quy trình nội bộ" onChange={(e) => setNewGroup(e.target.value)} /></label>}
      </>}
      <label className="field full"><span>Nguồn tài liệu *</span><input required maxLength={300} value={source} placeholder="Ví dụ: Bộ Y tế, Europe PMC" onChange={(e) => setSource(e.target.value)} /></label>
      {doc && uploading && <label className="field full"><span>Nội dung thay đổi</span><textarea maxLength={500} value={change} onChange={(e) => setChange(e.target.value)} /></label>}
    </div>
    {err && <div className="mt12"><Alert kind="bad">{err}</Alert></div>}
    <div className="row mt16" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" disabled={!!busy} onClick={close}>Huỷ</button><button className="btn primary" disabled={!!busy || (uploading && !files.length)}>{busy || action}</button></div>
  </form></div>;
}

function Library() {
  const me = useMe(); const { ask, toast } = useUi(); const [s, setS] = useState(''); const [picked, setPicked] = useState(ALL);
  const [dlg, setDlg] = useState<{ doc?: any; edit?: boolean } | null>(null);
  const q = useFetch<any[]>('/knowledge/docs');
  const can = canDo(me, 'knowledge.upload');
  const docs = q.data ?? [];
  const groups = [...new Set(docs.map((d: any) => d.topic as string))].sort((a, b) => (a === UNGROUPED ? 1 : b === UNGROUPED ? -1 : a.localeCompare(b, 'vi')));
  const needle = fold(s.trim());
  const matched = needle ? docs.filter((d: any) => fold(`${d.title} ${d.code} ${d.versions[0].fileName ?? ''}`).includes(needle)) : docs;
  const count = (g: string) => matched.filter((d: any) => d.topic === g).length;
  // Nhóm đang chọn có thể vừa hết tài liệu sau khi xoá hoặc chuyển nhóm.
  const group = groups.includes(picked) ? picked : ALL;
  const shown = group === ALL ? matched : matched.filter((d: any) => d.topic === group);
  const working = docs.some((d: any) => d.versions[0] && (d.versions[0].status === 'approved' || d.versions[0].ocrState === 'processing'));
  useEffect(() => { if (!working) return; const h = setInterval(q.reload, 4000); return () => clearInterval(h); }, [working, q.reload]);
  const remove = (d: any) => ask({ title: 'Xoá tài liệu', desc: `${d.code} · ${d.title}`, danger: true, fields: [], submit: 'Xoá', onSubmit: async () => { await api.post(`/knowledge/docs/${d.id}/remove`); q.reload(); }, success: 'Đã xoá khỏi hỏi đáp' });
  const retry = async (v: any) => { try { await api.post(`/knowledge/versions/${v.id}/retry`); toast('Đã chạy lại'); q.reload(); } catch (x: any) { toast(x.message, true); } };
  const groupBtn = (key: string, label: string, n: number) => <button key={key} type="button" className={`doc-group ${key === ALL ? 'is-all' : ''} ${n ? '' : 'is-zero'}`} aria-pressed={group === key} onClick={() => setPicked(key)}><span className="wrap-any">{label}</span><b>{n}</b></button>;
  return <div className="doc-page">
    <Loader q={q}>{() => <div className="doc-lib">
      <nav className="doc-groups" aria-label="Nhóm tài liệu">{groupBtn(ALL, 'Tất cả', matched.length)}{groups.map((g) => groupBtn(g, g, count(g)))}</nav>
      <div>
        <div className="toolbar">
          <div className="grow"><Search size={16} /><input className="input" placeholder="Tìm tên, mã, tên tệp" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm tài liệu" /></div>
          <span className="doc-count small" role="status"><b className="strong">{group === ALL ? 'Tất cả' : group}</b> <span className="muted">· {shown.length} tệp</span></span>
          {can && <button className="btn primary doc-upload" onClick={() => setDlg({})}><Upload size={16} /> Tải tài liệu lên</button>}
        </div>
        <div className="tablewrap"><table className="t m-cards"><thead><tr><th>Tài liệu</th>{group === ALL && <th>Nhóm</th>}<th>Tải lên</th><th>Trạng thái</th><th /></tr></thead><tbody>
          {shown.length === 0 && <tr><td colSpan={group === ALL ? 5 : 4}><Empty>{s ? 'Không có tài liệu khớp.' : 'Chưa có tài liệu. Tải PDF hoặc DOCX lên là dùng được cho hỏi đáp.'}</Empty></td></tr>}
          {shown.map((doc: any) => { const v = doc.versions[0]; const retryable = v.status === 'index_failed' ? v.indexError !== 'no_text' || v.ocrFailed > 0 : v.ocrFailed > 0; return <tr key={doc.id}>
            <td>{v.fileName ? <a className="doc-title strong wrap-any" href={viewUrl(v.id)} target="_blank" rel="noreferrer" title="Xem bản gốc">{doc.title}</a> : <b className="strong wrap-any">{doc.title}</b>}<div className="muted xs">{doc.code} · v{v.version}{v.pageCount ? ` · ${v.pageCount} trang` : ''}{v.chunkCount ? ` · ${v.chunkCount} đoạn` : ''}{doc.audience.includes('STAFF') ? '' : ' · Chỉ Admin'}</div>{v.sourceNote !== 'Tải lên nội bộ' && <div className="muted xs wrap-any">Nguồn: {v.sourceNote}</div>}</td>
            {group === ALL && <td className="small">{doc.topic}</td>}
            <td className="tnum small nowrap">{fmtDay(v.createdAt)}</td>
            <td><DocStatus v={v} />{v.status === 'index_failed' && <div className="muted xs mt4">{REASON[v.indexError] ?? 'Lập chỉ mục chưa thành công.'}</div>}{v.extractWarning && <div className="xs mt4" style={{ color: 'var(--warn)' }}>{v.extractWarning}</div>}{v.containsPiiFlag && <div className="xs mt4" style={{ color: 'var(--danger)' }}>Có số điện thoại hoặc số định danh</div>}</td>
            <td className="right"><RowMenu items={[
              ...(v.fileName ? [{ label: 'Xem bản gốc', icon: <Eye size={14} />, onClick: () => { window.open(viewUrl(v.id), '_blank', 'noreferrer'); } }] : []),
              ...(doc.canManage ? [{ label: 'Sửa thông tin', icon: <Pencil size={14} />, onClick: () => setDlg({ doc, edit: true }) }] : []),
              ...(can && retryable ? [{ label: 'Chạy lại', icon: <RotateCw size={14} />, onClick: () => retry(v) }] : []),
              ...(can ? [{ label: 'Tải bản mới', icon: <FileUp size={14} />, onClick: () => setDlg({ doc }) }] : []),
              ...(v.fileName ? [{ label: 'Tải tệp gốc', icon: <Download size={14} />, onClick: () => { location.href = `/api/knowledge/versions/${v.id}/file`; } }] : []),
              ...(doc.canManage ? [{ label: 'Xoá', icon: <Trash2 size={14} />, danger: true, onClick: () => remove(doc) }] : []),
            ]} /></td>
          </tr>; })}
        </tbody></table></div>
      </div>
    </div>}</Loader>
    {dlg && <DocDialog {...dlg} groups={groups} initialGroup={group === ALL ? '' : group} close={() => setDlg(null)} done={(topic) => { q.reload(); if (topic && !dlg.edit) setPicked(topic); }} />}
  </div>;
}

export default function Page() {
  const [tab, setTab] = useState('ask');
  return <div className="chat-page">
    <div className="chat-tabs" role="tablist" aria-label="Hỏi đáp và tài liệu">
      {[['ask', 'Hỏi đáp'], ['lib', 'Tài liệu']].map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
    </div>
    {tab === 'ask' ? <Ask /> : <Library />}
  </div>;
}
