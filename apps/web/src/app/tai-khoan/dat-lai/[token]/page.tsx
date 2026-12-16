'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Alert } from '@/components/ui';
import { CustFoot, CustTop } from '@/components/cust';

export default function Reset() {
  const { token } = useParams<{ token: string }>(); const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const [err, setErr] = useState(''); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (pw !== pw2) return setErr('Hai mật khẩu chưa khớp.');
    setBusy(true);
    try { await api.post('/auth/reset-password', { token, password: pw }); setDone(true); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return <><CustTop active="" tabs={[['book', 'Đặt tư vấn']]} />
    <main className="cust-page"><form className="cust-card stack" onSubmit={submit} style={{ maxWidth: 440, margin: '12px auto' }}>
      <h1 className="serif" style={{ fontSize: 26 }}>Đặt lại mật khẩu</h1>
      {done ? <><Alert>Đã đặt lại mật khẩu. Các phiên đăng nhập cũ đã được đăng xuất.</Alert><Link className="btn primary" href="/tai-khoan/dang-nhap">Đăng nhập</Link></> : <>
        <label className="field"><span>Mật khẩu mới (tối thiểu 10 ký tự)</span><input type="password" autoComplete="new-password" required minLength={10} value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <label className="field"><span>Nhập lại mật khẩu</span><input type="password" autoComplete="new-password" required minLength={10} value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
        {err && <Alert kind="bad">{err}</Alert>}
        <button className="btn primary" disabled={busy} style={{ height: 42 }}>{busy ? 'Đang lưu…' : 'Lưu mật khẩu mới'}</button>
      </>}
    </form></main><CustFoot /></>;
}
