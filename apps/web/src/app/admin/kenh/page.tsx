'use client';
import { ExternalLink, Pencil, Plus, RefreshCw, Search, Trash2, Unlink, X } from 'lucide-react';
import { useState } from 'react';
import { api, fmtDt, useFetch } from '@/lib/api';
import { Alert, Badge, Empty, Head, Loader, RowMenu, useUi } from '@/components/ui';

type Cred = { key: string; label: string; hint?: string };
type Platform = { value: string; label: string; page?: { label: string; hint: string }; creds: Cred[]; guide?: string };

const PAGE_TOKEN: Cred = { key: 'accessToken', label: 'Page access token' };
const PLATFORMS: Platform[] = [
  { value: 'facebook', label: 'Facebook', page: { label: 'ID trang', hint: 'Dãy số ở mục Giới thiệu → Minh bạch trang.' }, creds: [PAGE_TOKEN], guide: 'Lấy Page access token dài hạn ở Meta for Developers, cấp quyền pages_read_engagement. Thêm quyền pages_messaging thì khách nhắn tin vào trang tự thành hồ sơ khách, tin nhắn đồng bộ mỗi phút.' },
  { value: 'instagram', label: 'Instagram', page: { label: 'ID tài khoản Instagram', hint: 'Tài khoản chuyên nghiệp đã nối với trang Facebook.' }, creds: [PAGE_TOKEN], guide: 'Dùng Page access token của trang Facebook đã nối, cấp quyền instagram_basic và pages_read_engagement.' },
  { value: 'tiktok', label: 'TikTok', creds: [{ key: 'clientKey', label: 'Client key' }, { key: 'clientSecret', label: 'Client secret' }, { key: 'refreshToken', label: 'Refresh token' }], guide: 'Tạo ứng dụng ở TikTok for Developers. Refresh token có sau khi chủ tài khoản cấp quyền user.info.basic, user.info.profile, user.info.stats.' },
  { value: 'youtube', label: 'YouTube', page: { label: 'ID kênh', hint: 'Bắt đầu bằng UC, xem ở phần Cài đặt nâng cao của kênh.' }, creds: [{ key: 'apiKey', label: 'API key' }], guide: 'Tạo API key ở Google Cloud và bật YouTube Data API v3.' },
  { value: 'other', label: 'Khác', creds: [] },
];
const platformOf = (v: string) => PLATFORMS.find((p) => p.value === v) ?? PLATFORMS[PLATFORMS.length - 1];
const count = (n: number | null) => (n == null ? <span className="muted">—</span> : n.toLocaleString('vi-VN'));

function ChannelForm({ channel, close, saved }: { channel: any | null; close: () => void; saved: (c: any) => void }) {
  const [v, setV] = useState({ platform: channel?.platform ?? '', name: channel?.name ?? '', url: channel?.url ?? '', pageId: channel?.pageId ?? '', note: channel?.note ?? '' });
  const [creds, setCreds] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k: string, x: string) => setV({ ...v, [k]: x });
  const p = v.platform ? platformOf(v.platform) : null;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const { platform, ...rest } = v;
    try { saved(await (channel ? api.patch(`/admin/channels/${channel.id}`, { ...rest, credentials: creds }) : api.post('/admin/channels', { platform, ...rest, credentials: creds }))); close(); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return <div className="modal-bg" role="dialog" aria-modal="true" aria-labelledby="ch-title" onKeyDown={(e) => e.key === 'Escape' && close()}><form className="modal" onSubmit={submit}>
    <div className="row between"><h3 id="ch-title">{channel ? `Sửa kênh: ${channel.name}` : 'Thêm kênh'}</h3><button type="button" className="icon-btn" aria-label="Đóng" onClick={close}><X size={16} /></button></div>
    <div className="fgrid mt16">
      <label className="field"><span>Nền tảng *</span><select required disabled={!!channel} value={v.platform} onChange={(e) => { setCreds({}); setV({ ...v, platform: e.target.value, pageId: '' }); }}><option value="">— Chọn —</option>{PLATFORMS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
      <label className="field"><span>Tên kênh *</span><input required minLength={2} maxLength={120} value={v.name} onChange={(e) => set('name', e.target.value)} /></label>
      <label className="field full"><span>Đường dẫn</span><input type="url" placeholder="https://" value={v.url} onChange={(e) => set('url', e.target.value)} /></label>
      <label className="field full"><span>Ghi chú</span><textarea maxLength={500} value={v.note} onChange={(e) => set('note', e.target.value)} /></label>
    </div>
    {p && p.creds.length > 0 && <>
      <h4 className="strong mt16">Liên kết API</h4>
      <p className="muted small mt8">Không bắt buộc. {p.guide} Có khoá API thì số liệu tự cập nhật mỗi giờ.</p>
      <div className="fgrid mt12">
        {p.page && <label className="field full"><span>{p.page.label}</span><input maxLength={128} value={v.pageId} onChange={(e) => set('pageId', e.target.value)} /><small className="muted xs">{p.page.hint}</small></label>}
        {p.creds.map((c) => <label className="field full" key={c.key}><span>{c.label}</span><input type="password" autoComplete="new-password" placeholder={channel?.linked ? 'Đã lưu. Để trống để giữ nguyên' : ''} value={creds[c.key] ?? ''} onChange={(e) => setCreds({ ...creds, [c.key]: e.target.value })} /></label>)}
      </div>
    </>}
    {err && <div className="mt12"><Alert kind="bad">{err}</Alert></div>}
    <div className="row mt16" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={close}>Huỷ</button><button className="btn primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button></div>
  </form></div>;
}

export default function Channels() {
  const { ask, run, toast } = useUi();
  const q = useFetch('/admin/channels');
  const [form, setForm] = useState<{ channel: any | null } | null>(null);
  const [s, setS] = useState(''); const [platform, setPlatform] = useState('');

  const report = (c: any, ok: string) => { if (c?.status === 'sync_error') toast(`Chưa đồng bộ được: ${c.lastError}`, true); else if (c) toast(ok); q.reload(); };
  const sync = (c: any) => run(() => api.post(`/admin/channels/${c.id}/sync`)).then((r) => r && report(r, 'Đã cập nhật số liệu'));
  const unlink = (c: any) => ask({ title: `Ngắt liên kết API: ${c.name}`, desc: 'Khoá API đã lưu bị xoá và số liệu ngừng tự cập nhật. Kênh và số liệu lần cuối vẫn còn.', submit: 'Ngắt liên kết', danger: true, onSubmit: async () => { await api.post(`/admin/channels/${c.id}/unlink`); q.reload(); }, success: 'Đã ngắt liên kết' });
  const remove = (c: any) => ask({ title: `Xóa kênh: ${c.name}`, desc: 'Kênh, khoá API và số liệu đã đồng bộ bị xóa hẳn. Trang trên mạng xã hội không bị ảnh hưởng.', danger: true, fields: [{ key: 'reason', label: 'Lý do', type: 'textarea', required: true }], submit: 'Xóa', onSubmit: async (v) => { await api.post(`/admin/channels/${c.id}/delete`, v); q.reload(); }, success: 'Đã xóa kênh' });

  return <>
    <Head title="Kênh mạng xã hội"><button className="btn primary" onClick={() => setForm({ channel: null })}><Plus size={16} /> Thêm kênh</button></Head>
    <Loader q={q}>{(d) => {
      const needle = s.trim().toLowerCase();
      const rows = d.channels.filter((c: any) => (!platform || c.platform === platform) && (!needle || `${c.name} ${c.accountName ?? ''}`.toLowerCase().includes(needle)));
      return <>
        {!d.workerAlive && d.channels.some((c: any) => c.linked) && <div className="mb16"><Alert kind="warn">Số liệu đang không tự cập nhật. Vẫn có thể chọn Đồng bộ ngay ở từng kênh.</Alert></div>}
        <div className="toolbar">
          <div className="grow"><Search size={16} /><input className="input" placeholder="Tìm theo tên kênh" value={s} onChange={(e) => setS(e.target.value)} aria-label="Tìm" /></div>
          <select className="input" style={{ width: 'auto' }} value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Lọc theo nền tảng"><option value="">Mọi nền tảng</option>{PLATFORMS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</select>
        </div>
        <div className="tablewrap">{rows.length === 0 ? <Empty>{d.channels.length ? 'Không có kênh phù hợp.' : 'Chưa có kênh nào.'}</Empty> : <table className="t"><thead><tr><th>Kênh</th><th>Nền tảng</th><th className="right">Người theo dõi</th><th className="right">Bài đăng</th><th className="right">Lượt thích</th><th>Cập nhật lần cuối</th><th>Liên kết API</th><th /></tr></thead><tbody>
          {rows.map((c: any) => <tr key={c.id}>
            <td style={{ minWidth: 180 }}><b className="strong wrap-any">{c.name}</b>{c.accountName && c.accountName !== c.name && <div className="muted xs wrap-any">{c.accountName}</div>}{c.note && <div className="muted xs wrap-any">{c.note}</div>}</td>
            <td>{platformOf(c.platform).label}</td>
            <td className="tnum right">{count(c.followers)}</td>
            <td className="tnum right">{count(c.posts)}</td>
            <td className="tnum right">{count(c.likes)}</td>
            <td className="tnum small">{c.lastSyncAt ? fmtDt(c.lastSyncAt) : <span className="muted">Chưa có</span>}</td>
            <td><Badge s={c.status} />{c.lastError && <div className="xs wrap-any mt8" style={{ color: 'var(--danger)', minWidth: 200, maxWidth: 280 }}>{c.lastError}</div>}
              {c.platform === 'facebook' && c.linked && (c.inboxError
                ? <div className="xs wrap-any mt8" style={{ color: 'var(--danger)', minWidth: 200, maxWidth: 280 }}>Tin nhắn: {c.inboxError}</div>
                : <div className="muted xs mt8">{c.inboxSyncAt ? `Tin nhắn: đồng bộ lúc ${fmtDt(c.inboxSyncAt)}` : 'Tin nhắn: chờ đồng bộ'}</div>)}</td>
            <td className="right nowrap"><RowMenu items={[
              ...(c.url ? [{ label: 'Mở trang', icon: <ExternalLink size={14} />, onClick: () => window.open(c.url, '_blank', 'noopener,noreferrer') }] : []),
              ...(c.linked ? [{ label: 'Đồng bộ ngay', icon: <RefreshCw size={14} />, onClick: () => sync(c) }] : []),
              { label: platformOf(c.platform).creds.length ? 'Sửa và liên kết API' : 'Sửa', icon: <Pencil size={14} />, onClick: () => setForm({ channel: c }) },
              ...(c.linked ? [{ label: 'Ngắt liên kết API', icon: <Unlink size={14} />, onClick: () => unlink(c) }] : []),
              { label: 'Xóa', icon: <Trash2 size={14} />, danger: true, onClick: () => remove(c) },
            ]} /></td>
          </tr>)}
        </tbody></table>}</div>
      </>;
    }}</Loader>
    {form && <ChannelForm key={form.channel?.id ?? 'new'} channel={form.channel} close={() => setForm(null)} saved={(c) => report(c, form.channel ? 'Đã lưu kênh' : 'Đã thêm kênh')} />}
  </>;
}
