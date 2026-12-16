'use client';
import { AlertTriangle, Info, X } from 'lucide-react';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, ApiError, copyText, setBackupPrompt, statusLabel, statusTone } from '@/lib/api';

export const Badge = ({ s, tone, children }: { s?: string; tone?: string; children?: ReactNode }) => <span className={`badge ${tone ?? (s ? statusTone(s) : '')}`}>{children ?? (s ? statusLabel(s) : '')}</span>;
export const Avatar = ({ text }: { text?: string }) => <span className="av" aria-hidden>{text ?? '?'}</span>;
export const Person = ({ c, sub }: { c: any; sub?: ReactNode }) => c ? <div className="person"><Avatar text={c.initials} /><div className="grow"><b className="wrap-any">{c.name}</b><small>{sub ?? c.code}</small></div></div> : <span className="muted">—</span>;
export const Stats = ({ items }: { items: { label: string; value: ReactNode; note?: ReactNode; alarm?: boolean }[] }) => <div className="stats">{items.map((x, i) => <div className={`stat ${x.alarm ? 'alarm' : ''}`} key={i}><label>{x.label}</label><b>{x.value}</b>{x.note && <small>{x.note}</small>}</div>)}</div>;
export const Head = ({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) => <div className="head"><div className="grow"><h1>{title}</h1>{sub && <p className="sub">{sub}</p>}</div>{children && <div className="row wrap">{children}</div>}</div>;
export const Alert = ({ kind = 'info', children }: { kind?: 'info' | 'warn' | 'bad'; children: ReactNode }) => <div className={`alert ${kind === 'info' ? '' : kind}`}>{kind === 'info' ? <Info size={16} /> : <AlertTriangle size={16} />}<div>{children}</div></div>;
export const Sec = ({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) => <section className="sec"><div className="row between mb12 sec-head"><h2 className="h2">{title}</h2>{action}</div>{children}</section>;
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const KV = ({ k, children }: { k: string; children: ReactNode }) => <div className="kv"><span>{k}</span><b>{children}</b></div>;
export const Tabs = ({ tabs, value, onChange }: { tabs: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) => <div className="tabs" role="tablist">{tabs.map((t) => <button key={t.key} role="tab" aria-selected={value === t.key} className={value === t.key ? 'on' : ''} onClick={() => onChange(t.key)}>{t.label}</button>)}</div>;

/** Một nút cho mọi thao tác của hàng. Dùng position:fixed để không bị khung cuộn của bảng cắt. */
export function RowMenu({ label = 'Quản lý', items }: { label?: string; items: { label: string; icon?: ReactNode; danger?: boolean; onClick: () => void }[] }) {
  const [pos, setPos] = useState<{ right: number; top?: number; bottom?: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null); const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setPos(null), []);
  useEffect(() => {
    if (!pos) return;
    box.current?.querySelector('button')?.focus();
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); btn.current?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const list = [...(box.current?.querySelectorAll('button') ?? [])]; const i = list.indexOf(document.activeElement as HTMLButtonElement); list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus(); }
    };
    document.addEventListener('mousedown', out); document.addEventListener('keydown', key); window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', key); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [pos !== null, close]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => { if (pos) return close(); const r = btn.current!.getBoundingClientRect(); const right = window.innerWidth - r.right; setPos(window.innerHeight - r.bottom < items.length * 38 + 24 ? { right, bottom: window.innerHeight - r.top + 4 } : { right, top: r.bottom + 4 }); };
  return <><button ref={btn} className="btn sm" aria-haspopup="menu" aria-expanded={!!pos} onClick={toggle}>{label}</button>
    {pos && <div ref={box} className="row-menu" role="menu" style={pos}>{items.map((i) => <button key={i.label} role="menuitem" className={i.danger ? 'danger' : ''} onClick={() => { close(); i.onClick(); }}>{i.icon}{i.label}</button>)}</div>}</>;
}

export function Loader({ q, children }: { q: { data: any; error: ApiError | null; loading: boolean }; children: (d: any) => ReactNode }) {
  if (q.error) return <Alert kind={q.error.status === 403 ? 'warn' : 'bad'}>{q.error.status === 403 ? 'Tài khoản của bạn chưa được cấp quyền xem mục này.' : q.error.message}</Alert>;
  if (q.loading && !q.data) return <div className="skel" role="status"><span className="sr-only">Đang tải…</span><i /><i /><i /><i /></div>;
  if (!q.data) return null;
  return <>{children(q.data)}</>;
}

// ---------- Hộp thoại form và toast dùng chung ----------
export type FieldDef = { key: string; label: string; type?: 'text' | 'textarea' | 'select' | 'number' | 'datetime' | 'date' | 'checkbox' | 'contact'; options?: { value: string; label: string }[]; /** Gợi ý cho ô text, vẫn gõ được giá trị mới. */ suggestions?: string[]; required?: boolean; initial?: any; hint?: string; full?: boolean };
type AskOpts = { title: string; desc?: ReactNode; fields?: FieldDef[]; submit?: string; cancel?: string; danger?: boolean; /** Khung soạn cỡ lớn cho văn bản dài. Chỉ đóng bằng nút để không mất chữ đang sửa. */ editor?: boolean; onSubmit: (v: any) => Promise<any>; success?: string | ((r: any) => string) };
const Ctx = createContext<{ ask: (o: AskOpts) => void; toast: (m: string, err?: boolean) => void; run: (fn: () => Promise<any>, ok?: string) => Promise<any>; copy: (text: string) => Promise<void> }>(null as any);
export const useUi = () => useContext(Ctx);

/** Tìm khách theo tên/mã/SĐT ở backend, đúng phạm vi quyền; không giới hạn ở trang đầu danh sách. */
function ContactPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [q, setQ] = useState(''); const [rows, setRows] = useState<any[]>([]); const [picked, setPicked] = useState<any>(null); const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const h = setTimeout(() => api.get(`/crm/contacts?page=1&q=${encodeURIComponent(q)}`).then((r) => setRows(r.rows)).catch(() => setRows([])), 200);
    return () => clearTimeout(h);
  }, [q, open]);
  if (value && picked) return <div className="row between picker-picked"><span><b className="strong">{picked.displayName}</b> <span className="muted xs">{picked.code} · {picked.phoneMasked ?? 'Chưa có SĐT'}</span></span><button type="button" className="btn sm" onClick={() => { onChange(''); setPicked(null); setQ(''); }}>Đổi</button></div>;
  return <div className="picker"><input className="input" role="combobox" aria-expanded={open} placeholder="Gõ tên, mã khách hoặc số điện thoại" value={q} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} onChange={(e) => setQ(e.target.value)} />
    {open && <div className="picker-pop">{rows.length === 0 ? <div className="muted small" style={{ padding: 10 }}>Không có khách phù hợp</div> : rows.map((c) => <button type="button" className="picker-item" key={c.id} onMouseDown={(e) => e.preventDefault()} onClick={() => { setPicked(c); onChange(c.id); setOpen(false); }}><b className="strong">{c.displayName}</b> <span className="muted xs">{c.code} · {c.phoneMasked ?? 'Chưa có SĐT'}</span></button>)}</div>}
  </div>;
}

function Dialog({ o, close, toast }: { o: AskOpts; close: () => void; toast: (m: string, e?: boolean) => void }) {
  const [v, setV] = useState<any>(() => Object.fromEntries((o.fields ?? []).map((f) => [f.key, f.initial ?? (f.type === 'checkbox' ? false : '')])));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { if (o.editor) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [close, o.editor]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const missing = (o.fields ?? []).find((f) => f.type === 'contact' && f.required && !v[f.key]);
    if (missing) return setErr(`Vui lòng chọn: ${missing.label}`);
    setBusy(true);
    try { const r = await o.onSubmit(v); close(); if (o.success) toast(typeof o.success === 'function' ? o.success(r) : o.success); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return <div className="modal-bg" role="dialog" aria-modal="true" aria-labelledby="dlg-title" onMouseDown={(e) => !o.editor && e.target === e.currentTarget && close()}><form className={`modal ${o.editor ? 'editor' : ''}`} onSubmit={submit}>
    <div className="row between"><h3 id="dlg-title">{o.title}</h3><button type="button" className="icon-btn" aria-label="Đóng" onClick={close}><X size={16} /></button></div>
    {o.desc && <div className="muted small mt8">{o.desc}</div>}
    <div className="fgrid mt16">{(o.fields ?? []).map((f) => <label className={`field ${f.type === 'checkbox' || f.type === 'contact' || f.type === 'textarea' || f.full ? 'full' : ''}`} key={f.key} style={f.type === 'checkbox' ? { flexDirection: 'row', alignItems: 'center', gap: 8 } : undefined}>
      {f.type !== 'checkbox' && <span>{f.label}{f.required && ' *'}</span>}
      {f.type === 'contact' ? <ContactPicker value={v[f.key]} onChange={(id) => setV({ ...v, [f.key]: id })} /> : f.type === 'textarea' ? <textarea required={f.required} autoFocus={o.editor} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />
        : f.type === 'select' ? <select required={f.required} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })}><option value="">— Chọn —</option>{f.options!.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select>
          : f.type === 'checkbox' ? <><input type="checkbox" style={{ width: 16, height: 16 }} checked={!!v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.checked })} /><span>{f.label}</span></>
            : <><input required={f.required} list={f.suggestions ? `dl-${f.key}` : undefined} type={f.type === 'datetime' ? 'datetime-local' : f.type ?? 'text'} value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: e.target.value })} />{f.suggestions && <datalist id={`dl-${f.key}`}>{f.suggestions.map((x) => <option key={x} value={x} />)}</datalist>}</>}
      {f.hint && <small className="muted xs">{f.hint}</small>}
    </label>)}</div>
    {err && <div className="mt12"><Alert kind="bad">{err}</Alert></div>}
    <div className="row mt16" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={close}>{o.cancel ?? 'Huỷ'}</button><button className={`btn ${o.danger ? 'danger' : 'primary'}`} disabled={busy}>{busy ? 'Đang lưu…' : o.submit ?? 'Lưu'}</button></div>
  </form></div>;
}

function BackupDialog({ done }: { done: (reason: string | null) => void }) {
  const [v, setV] = useState('');
  return <div className="modal-bg" role="dialog" aria-modal="true" aria-labelledby="bk-title"><form className="modal" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (v.trim().length >= 3) done(v.trim()); }}>
    <h3 id="bk-title">Thao tác chuyên môn khi dự phòng</h3>
    <div className="muted small mt8">Việc này thuộc về bác sĩ. Thao tác được ghi đúng tên bạn cùng lý do, không hiển thị như kết luận hoặc chữ ký của bác sĩ.</div>
    <label className="field mt16"><span>Lý do *</span><textarea autoFocus required minLength={3} value={v} onChange={(e) => setV(e.target.value)} /></label>
    <div className="row mt16" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={() => done(null)}>Huỷ</button><button className="btn primary" disabled={v.trim().length < 3}>Tiếp tục</button></div>
  </form></div>;
}

export function UiProvider({ children }: { children: ReactNode }) {
  const [backup, setBackup] = useState<((r: string | null) => void) | null>(null);
  useEffect(() => { setBackupPrompt(() => new Promise((resolve) => setBackup(() => resolve))); return () => setBackupPrompt(null); }, []);
  const [dlg, setDlg] = useState<AskOpts | null>(null);
  const [t, setT] = useState<{ m: string; err?: boolean } | null>(null);
  const toast = useCallback((m: string, err?: boolean) => { setT({ m, err }); setTimeout(() => setT(null), err ? 7000 : 3500); }, []);
  const run = useCallback(async (fn: () => Promise<any>, ok?: string) => { try { const r = await fn(); if (ok) toast(ok); return r; } catch (e: any) { toast(e.message, true); return undefined; } }, [toast]);
  const copy = useCallback(async (text: string) => { if (await copyText(text)) toast('Đã sao chép'); else toast('Trình duyệt không cho sao chép. Hãy bôi đen nội dung rồi nhấn Ctrl+C.', true); }, [toast]);
  return <Ctx.Provider value={{ ask: setDlg, toast, run, copy }}>{children}{dlg && <Dialog key={dlg.title} o={dlg} close={() => setDlg(null)} toast={toast} />}{backup && <BackupDialog done={(r) => { backup(r); setBackup(null); }} />}{t && <div role="status" className={`toast ${t.err ? 'err' : ''}`}>{t.m}</div>}</Ctx.Provider>;
}
