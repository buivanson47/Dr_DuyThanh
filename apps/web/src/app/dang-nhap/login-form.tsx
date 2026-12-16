'use client';
import { ArrowLeft, Eye, EyeOff, RefreshCw, Stethoscope, UserRound } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { homeOf } from '@/components/shell';
import { Alert } from '@/components/ui';

export type LoginRole = 'customer' | 'staff';

const ROLES = [
  { key: 'customer', label: 'Khách hàng', Icon: UserRound },
  { key: 'staff', label: 'Bác sĩ / Nhân viên', Icon: Stethoscope },
] as const;

const ASIDE: Record<LoginRole, { title: string; text: string; note?: string }> = {
  customer: { title: 'Tư vấn trực tiếp với bác sĩ', text: 'BS.CKI Hoàng Duy Thanh, thẩm mỹ khuôn mặt và tạo hình cơ thể.' },
  staff: { title: 'Hệ thống vận hành phòng khám', text: 'Khách, lịch, chuẩn bị trước khám, chăm sóc và đối soát trên cùng một nơi.', note: 'Khu vực nội bộ. Mọi truy cập đều được ghi nhật ký.' },
};

export function LoginForm({ initialRole, next }: { initialRole: LoginRole; next: string | null }) {
  const [role, setRole] = useState<LoginRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState(''); const [password, setPassword] = useState(''); const [fullName, setFullName] = useState('');
  const [privacy, setPrivacy] = useState(false); const [marketing, setMarketing] = useState(false);
  const [showPw, setShowPw] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [captcha, setCaptcha] = useState<{ id: string; svg: string } | null>(null); const [captchaText, setCaptchaText] = useState(''); const [captchaFailed, setCaptchaFailed] = useState(false);
  const registering = role === 'customer' && mode === 'register';
  const aside = ASIDE[role];

  // Đã có phiên: vào thẳng khu vực của mình (dùng fetch trực tiếp để 401 không tự chuyển trang).
  useEffect(() => { fetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)).then((m) => { if (m?.role) location.href = m.role === 'CUSTOMER' && next ? next : homeOf(m.role, m.isDoctor); }).catch(() => {}); }, [next]);

  const newCaptcha = useCallback(async () => {
    setCaptchaText('');
    try { setCaptcha(await api.get('/auth/captcha')); setCaptchaFailed(false); } catch { setCaptcha(null); setCaptchaFailed(true); }
  }, []);
  useEffect(() => { newCaptcha(); }, [newCaptcha]);

  const chooseRole = (r: LoginRole) => {
    setRole(r); setMode('login'); setUsername(''); setPassword(''); setCaptchaText(''); setShowPw(false); setErr('');
    // Giữ lựa chọn trên URL để tải lại hoặc lưu bookmark vẫn đúng thẻ.
    const q = new URLSearchParams(); if (r === 'staff') q.set('loai', 'noi-bo'); if (next) q.set('next', next);
    history.replaceState(null, '', q.size ? `/dang-nhap?${q}` : '/dang-nhap');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const proof = { captchaId: captcha?.id, captcha: captchaText };
      if (registering) await api.post('/auth/register', { phone: username, fullName, password, privacyAccepted: privacy, marketingOptIn: marketing, ...proof });
      const r = await api.post('/auth/login', { username: username.trim(), password, ...proof });
      const isCustomer = r.role === 'CUSTOMER';
      if (isCustomer !== (role === 'customer')) {
        await api.post('/auth/logout');
        throw new Error(isCustomer ? 'Đây là tài khoản khách hàng. Hãy chọn Khách hàng rồi đăng nhập lại.' : 'Đây là tài khoản nội bộ. Hãy chọn Bác sĩ / Nhân viên rồi đăng nhập lại.');
      }
      location.href = isCustomer && next ? next : homeOf(r.role, r.isDoctor);
    } catch (x: any) {
      // Đăng ký không tiết lộ số đã có tài khoản; nếu không đăng nhập được thì hướng dẫn chung.
      if (x.code === 'INVALID_LOGIN' && registering) setErr('Không thể hoàn tất đăng ký với số này. Nếu bạn đã có tài khoản, hãy đăng nhập hoặc liên hệ phòng khám.');
      else if (x.code === 'INVALID_LOGIN' && role === 'customer') setErr('Số điện thoại hoặc mật khẩu không đúng.');
      else setErr(x.message);
      newCaptcha(); // Mỗi mã chỉ dùng được một lần.
      setBusy(false);
    }
  };

  return <div className="login">
    <div className="login-l">
      <img className="mesh" src="/site/van-nen.svg" alt="" aria-hidden />
      <img className="face" src="/site/bs-hoang-duy-thanh-tach.webp" width={810} height={1110} alt="" />
      <Link href="/" className="brand"><img src="/brand/mark-light.png" alt="" width={40} height={38} /><span><b>DR. DUY THANH</b><small>Nâng tầm nhan sắc</small></span></Link>
      <blockquote className="login-quote">
        <p>“Sứ mệnh của tôi là kiến tạo vẻ đẹp riêng biệt, tận lực và tận tâm đưa khách hàng chạm tới đỉnh cao của vẻ đẹp hoàn mỹ.”</p>
        <cite>Dr. Duy Thanh</cite>
      </blockquote>
      <div style={{ maxWidth: 400 }}>
        <p className="serif" style={{ color: 'var(--ivory)', fontSize: 32, lineHeight: 1.25, margin: 0 }}>{aside.title}</p>
        <p className="mt12" style={{ color: '#CFE0DB' }}>{aside.text}</p>
        {aside.note && <p className="mt12 small" style={{ color: '#A9C7BF' }}>{aside.note}</p>}
      </div>
    </div>

    <main className="login-r">
      <div className="login-top">
        <Link href="/" className="login-mark"><img src="/brand/mark.png" alt="" width={36} height={34} /><span>DR. DUY THANH</span></Link>
        <Link href="/" className="login-back" aria-label="Về trang chủ"><ArrowLeft size={16} aria-hidden /><span>Về trang chủ</span></Link>
      </div>

      <form className="login-card" onSubmit={submit}>
        <h1>{registering ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>

        <fieldset className="login-role">
          <legend className="sr-only">Loại tài khoản</legend>
          {ROLES.map(({ key, label, Icon }) => <label key={key} className={role === key ? 'on' : ''}>
            <input className="sr-only" type="radio" name="loai" checked={role === key} onChange={() => chooseRole(key)} />
            <Icon size={16} aria-hidden /> {label}
          </label>)}
        </fieldset>

        <p className="login-lede">{role === 'staff' ? 'Dùng tài khoản do Admin cấp cho bạn.' : registering ? 'Tài khoản mới chỉ thấy các yêu cầu bạn tạo. Hồ sơ cũ mở sau khi phòng khám đối chiếu.' : 'Theo dõi lịch hẹn, nhận nhắc lịch và quản lý lựa chọn riêng tư của bạn.'}</p>

        {/* Cùng một ô cho cả hai loại: autoFocus chỉ chạy lúc mở trang, đổi lựa chọn không kéo con trỏ khỏi nút chọn. */}
        <div className="field">
          <label htmlFor="login-id">{role === 'customer' ? 'Số điện thoại' : 'Tên đăng nhập'}</label>
          <input id="login-id" autoFocus type={role === 'customer' ? 'tel' : 'text'} inputMode={role === 'customer' ? 'tel' : 'text'} autoComplete="username" autoCapitalize="none" spellCheck={false} required placeholder={role === 'customer' ? '0912 345 678' : undefined} value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>

        {registering && <div className="field"><label htmlFor="login-name">Họ và tên</label><input id="login-name" autoComplete="name" required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>}

        <div className="field">
          <label htmlFor="login-pw">Mật khẩu</label>
          <div className="login-pw">
            <input id="login-pw" type={showPw ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} required minLength={registering ? 10 : 1} aria-describedby={registering ? 'login-pw-hint' : undefined} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShowPw(!showPw)}>{showPw ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}</button>
          </div>
          {registering && <small id="login-pw-hint" className="muted">Tối thiểu 10 ký tự.</small>}
        </div>

        <div className="field">
          <label htmlFor="login-captcha">Mã xác nhận</label>
          <div className="login-captcha">
            <input id="login-captcha" inputMode="numeric" autoComplete="off" maxLength={5} required value={captchaText} onChange={(e) => setCaptchaText(e.target.value)} />
            {captcha ? <img src={`data:image/svg+xml;utf8,${encodeURIComponent(captcha.svg)}`} width={132} height={46} alt="Ảnh mã xác nhận gồm 5 chữ số" /> : <span className="login-captcha-empty">{captchaFailed ? 'Chưa tải được' : 'Đang tải…'}</span>}
            <button type="button" aria-label="Đổi mã xác nhận khác" title="Đổi mã khác" onClick={newCaptcha}><RefreshCw size={18} aria-hidden /></button>
          </div>
        </div>

        {registering && <div className="login-checks">
          <label><input type="checkbox" required checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} /> <span>Tôi đã đọc <Link href="/rieng-tu" target="_blank">thông báo xử lý thông tin</Link>.</span></label>
          <label><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} /> <span>Nhận thông tin khuyến mại (không bắt buộc, tắt được bất cứ lúc nào).</span></label>
        </div>}

        {err && <div role="alert"><Alert kind="bad">{err}</Alert></div>}

        <button className="btn primary" disabled={busy}>{busy ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}</button>

        {role === 'customer' && <button type="button" className="login-switch" onClick={() => { setMode(registering ? 'login' : 'register'); setErr(''); }}>{registering ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}</button>}

        {role === 'staff' && <p className="login-help">Chưa có tài khoản hoặc quên mật khẩu: vui lòng liên hệ Admin của phòng khám.</p>}
        {role === 'customer' && !registering && <p className="login-help">Quên mật khẩu: vui lòng liên hệ phòng khám. Sau khi xác minh, nhân viên sẽ gửi liên kết đặt lại có hạn cho bạn.</p>}
      </form>
    </main>
  </div>;
}
