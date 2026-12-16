'use client';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Phone } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, useFetch } from '@/lib/api';
import { Badge, Empty, Loader } from '@/components/ui';
import { CustFoot } from '@/components/cust';
import { keepWords, SiteNav } from '@/components/site';
import { CLINIC_INFO, DOCTOR, SERVICES } from '@/lib/site-content';

const WD = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];
const LONG = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const CHANNELS = ['Điện thoại', 'Zalo', 'SMS'];
const dayStr = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const fmtPhone = (p: string) => p.replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3');
/** Mô tả ngắn của dịch vụ, khớp theo tên trong danh mục công khai. */
const leadOf = (name: string) => SERVICES.find((s) => s.name === name)?.lead;
type Bad = { field: 'time' | 'name' | 'phone' | 'privacy' | 'form'; msg: string } | null;

function Head({ title, lede }: { title: string; lede: string }) {
  return <section className="b-head">
    <img className="s-mesh" src="/site/van-nen.svg" alt="" aria-hidden />
    <div className="b-head-copy"><h1>{title}</h1><p className="s-lede">{lede}</p></div>
    <div className="b-doc"><img src="/site/bs-hoang-duy-thanh-tach.webp" width={810} height={1110} alt={`Chân dung ${DOCTOR.name}`} /><p><b>{DOCTOR.name}</b><span>Bác sĩ trực tiếp tư vấn</span></p></div>
  </section>;
}

export default function Book() {
  const opts = useFetch('/public/booking-options');
  const [serviceId, setServiceId] = useState(''); const [doctorId, setDoctorId] = useState('');
  const [offset, setOffset] = useState(0); const [date, setDate] = useState(''); const [time, setTime] = useState(''); const [cleared, setCleared] = useState(false);
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [channel, setChannel] = useState(CHANNELS[0]); const [privacy, setPrivacy] = useState(false); const [mkt, setMkt] = useState(false); const [hp, setHp] = useState('');
  const [bad, setBad] = useState<Bad>(null); const [busy, setBusy] = useState(false); const [done, setDone] = useState<any>(null);
  const [slots, setSlots] = useState<string[] | null>(null);
  // Giờ đã chọn ở trang chủ (?service=&date=&time=); áp dụng một lần sau khi có dữ liệu.
  const pre = useRef<{ service?: string; time?: string } | null>(null);
  const picked = useRef(''); picked.current = time;
  const root = useRef<HTMLDivElement>(null);
  // Khách đã đăng nhập: điền sẵn thông tin, yêu cầu hiện trong "Lịch của tôi" (UC-KH-03). Dùng fetch trực tiếp để 401 không chuyển trang.
  const [account, setAccount] = useState(false);
  useEffect(() => { fetch('/api/customer/overview').then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d) return; setAccount(true); setName((v) => v || d.account.name); setPhone((v) => v || d.account.phone); setMkt(d.account.marketingOptIn); }).catch(() => {}); }, []);

  // Tư vấn trước, tái khám sau; mặc định là tư vấn khuôn mặt.
  const services = useMemo(() => [...(opts.data?.services ?? [])].sort((a: any, b: any) => (a.apptType === b.apptType ? 0 : a.apptType === 'CONSULT' ? -1 : 1)), [opts.data]);
  const doctors: any[] = opts.data?.doctors ?? [];
  useEffect(() => { if (services.length && !services.some((s: any) => s.id === serviceId)) setServiceId((services.find((s: any) => s.name.includes('khuôn mặt')) ?? services[0]).id); }, [services, serviceId]);
  useEffect(() => { if (doctors[0] && !doctorId) setDoctorId(doctors[0].id); }, [doctors, doctorId]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(Date.now() + (i + offset) * 86400e3)), [offset]);
  useEffect(() => { const p = new URLSearchParams(location.search); const d = p.get('date'); pre.current = { service: p.get('service') ?? undefined, time: p.get('time') ?? undefined }; setDate(d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : dayStr(new Date(Date.now() + 86400e3))); }, []);
  useEffect(() => { const svcs = opts.data?.services; const want = pre.current?.service; if (!svcs || !want) return; const f = svcs.find((x: any) => x.id === want); if (f) setServiceId(f.id); pre.current!.service = undefined; }, [opts.data]);
  useEffect(() => {
    if (!date || !serviceId) return; let live = true; setSlots(null); setCleared(!!picked.current); setTime('');
    api.get(`/public/slots?date=${date}&serviceId=${serviceId}${doctorId ? `&doctorId=${doctorId}` : ''}`).then((r) => { if (!live) return; setSlots(r); const t = pre.current?.time; if (t && !pre.current?.service && r.includes(t)) { setTime(t); setCleared(false); pre.current!.time = undefined; } }).catch(() => { if (live) setSlots([]); });
    return () => { live = false; };
  }, [date, serviceId, doctorId]);
  useEffect(() => { if (root.current) keepWords(root.current); }, [opts.data, done, serviceId]);
  useEffect(() => { if (done) scrollTo(0, 0); }, [done]);

  const svc = services.find((s: any) => s.id === serviceId);
  const when = (d: string) => { const o = new Date(`${d}T12:00:00+07:00`); return `${LONG[new Date(o.getTime() + 7 * 3600e3).getUTCDay()]}, ${Number(d.slice(8))}/${Number(d.slice(5, 7))}`; };
  const short = date ? (() => { const o = new Date(new Date(`${date}T12:00:00+07:00`).getTime() + 7 * 3600e3); return `${WD[o.getUTCDay()]}, ${Number(date.slice(8))}/${Number(date.slice(5, 7))}`; })() : '';
  const morning = (slots ?? []).filter((t) => t < '12:00'); const afternoon = (slots ?? []).filter((t) => t >= '12:00');

  const show = (b: NonNullable<Bad>) => {
    setBad(b);
    const el = document.getElementById(`b-${b.field}`); if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    (el.matches('input') ? el : el.querySelector<HTMLElement>('.slot') ?? el).focus({ preventScroll: true });
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBad(null);
    if (!time) return show({ field: 'time', msg: 'Vui lòng chọn giờ bạn muốn gặp bác sĩ.' });
    if (name.trim().length < 2) return show({ field: 'name', msg: 'Vui lòng nhập họ và tên.' });
    if (!phone.trim()) return show({ field: 'phone', msg: 'Vui lòng nhập số điện thoại để phòng khám liên hệ.' });
    if (!privacy) return show({ field: 'privacy', msg: 'Vui lòng đọc và xác nhận thông báo xử lý thông tin.' });
    setBusy(true);
    try { setDone({ ...(await api.post('/public/booking-requests', { type: svc?.apptType, serviceId, doctorId: doctorId || null, date, time, name, phone, contactChannel: channel, privacyAccepted: privacy, marketingOptIn: mkt, ...(hp ? { website: hp } : {}) })), date, time, service: svc?.name, channel }); }
    catch (x: any) {
      if (x.code === 'SLOT_TAKEN') { api.get(`/public/slots?date=${date}&serviceId=${serviceId}`).then(setSlots); setTime(''); show({ field: 'time', msg: x.message }); }
      else if (/điện thoại/i.test(x.message ?? '')) show({ field: 'phone', msg: x.message });
      else setBad({ field: 'form', msg: x.message });
    } finally { setBusy(false); }
  };
  const Err = ({ field }: { field: NonNullable<Bad>['field'] }) => bad?.field === field ? <p className="b-err" role="alert">{bad.msg}</p> : null;

  if (done) return <div className="s" ref={root}><SiteNav />
    <main>
      <Head title="Đã gửi yêu cầu tư vấn" lede="Phòng khám đã nhận yêu cầu của bạn và sẽ liên hệ để xác nhận lịch." />
      <div className="b-done">
        <div className="b-recap">
          <p className="b-date">{when(done.date)}</p><p className="b-time">{done.time}</p>
          <p className="b-svc">{done.service}</p>
          <div className="b-badge"><Badge tone="warn">Chờ phòng khám xác nhận</Badge></div>
          <p className="b-code">Mã yêu cầu <b>{done.code}</b></p>
        </div>
        <div className="b-next">
          <h2 className="s-h2">Tiếp theo</h2>
          <ol className="b-steps"><li><Check size={17} /> Yêu cầu đã được gửi</li><li>Phòng khám liên hệ qua {done.channel}</li><li>Xác nhận lịch và địa điểm</li></ol>
          <Link className="s-btn dark" href={account ? '/tai-khoan' : done.linkPath}>Xem lịch của tôi <ArrowRight size={17} /></Link>
          <p className="s-note">{account ? 'Yêu cầu đã có trong tài khoản của bạn.' : 'Hãy lưu liên kết này để theo dõi, đổi lịch hoặc bổ sung thông tin. Liên kết chỉ dành cho bạn, có hạn 30 ngày.'}</p>
          {opts.data?.hotline && <a className="b-tel" href={`tel:${opts.data.hotline}`}><Phone size={18} /> {fmtPhone(opts.data.hotline)}</a>}
        </div>
      </div>
    </main><CustFoot /></div>;

  return <div className="s book" ref={root}><SiteNav />
    <main>
      <Head title="Đặt lịch tư vấn" lede="Chọn giờ bạn muốn gặp bác sĩ, phòng khám sẽ liên hệ xác nhận lịch và địa điểm." />
      <Loader q={opts}>{(o) => <form className="b-form" onSubmit={submit} noValidate>
        <div className="b-main">
          <fieldset className="b-sec">
            <legend><h2>Bạn muốn gặp bác sĩ về điều gì?</h2></legend>
            <div className="b-cards">{services.map((s: any) => <label key={s.id} className={`b-card ${serviceId === s.id ? 'on' : ''}`}><input type="radio" name="service" checked={serviceId === s.id} onChange={() => setServiceId(s.id)} /><b>{s.name}</b>{leadOf(s.name) && <span>{leadOf(s.name)}</span>}</label>)}</div>
            {doctors.length > 1 && <label className="field mt16"><span>Bác sĩ</span><select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>{doctors.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
          </fieldset>

          <section className="b-sec" id="b-time" tabIndex={-1}>
            <div className="b-sec-h"><h2>Thời gian mong muốn</h2>
              <div className="b-week"><span>Tháng {new Date(days[0].getTime() + 7 * 3600e3).getUTCMonth() + 1}, {new Date(days[0].getTime() + 7 * 3600e3).getUTCFullYear()}</span><button type="button" aria-label="Tuần trước" disabled={offset <= 0} onClick={() => setOffset(Math.max(0, offset - 7))}><ChevronLeft size={18} /></button><button type="button" aria-label="Tuần sau" disabled={offset >= 56} onClick={() => setOffset(offset + 7)}><ChevronRight size={18} /></button></div></div>
            <div className="days">{days.map((d) => { const s = dayStr(d); const x = new Date(d.getTime() + 7 * 3600e3); return <button type="button" key={s} className={`day ${date === s ? 'on' : ''}`} aria-pressed={date === s} aria-label={when(s)} onClick={() => { setDate(s); setBad(null); }}><small>{WD[x.getUTCDay()]}</small><b className="tnum">{x.getUTCDate()}/{x.getUTCMonth() + 1}</b></button>; })}</div>
            <div aria-live="polite">{cleared && !time && slots !== null && <p className="b-hint">Giờ đã chọn trước đó không còn áp dụng, vui lòng chọn lại.</p>}</div>
            {slots === null ? <p className="b-hint">Đang tải khung giờ…</p> : slots.length === 0 ? <div className="b-empty"><Empty>Ngày này chưa có khung giờ trống. Vui lòng chọn ngày khác.</Empty></div> : <>
              {[['Buổi sáng', morning], ['Buổi chiều', afternoon]].map(([label, list]) => (list as string[]).length > 0 && <div className="b-part" key={label as string}><h3>{label as string}</h3><div className="slots">{(list as string[]).map((t) => <button type="button" key={t} className={`slot tnum ${time === t ? 'on' : ''}`} aria-pressed={time === t} aria-label={`${t}, ${when(date)}`} onClick={() => { setTime(t); setCleared(false); setBad(null); }}>{t}</button>)}</div></div>)}
            </>}
            <Err field="time" />
          </section>

          <section className="b-sec">
            <h2>Thông tin liên hệ</h2>
            <p className="b-reassure">Không cần gửi ảnh, giấy tờ hay hồ sơ bệnh án ở bước này.</p>
            <div className="b-fields">
              <label className="field"><span>Họ và tên</span><input id="b-name" autoComplete="name" aria-invalid={bad?.field === 'name'} value={name} onChange={(e) => setName(e.target.value)} /><Err field="name" /></label>
              <label className="field"><span>Số điện thoại</span><input id="b-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="0912 345 678" aria-invalid={bad?.field === 'phone'} value={phone} onChange={(e) => setPhone(e.target.value)} /><Err field="phone" /></label>
            </div>
            <fieldset className="b-channel"><legend>Phòng khám liên hệ qua</legend><div>{CHANNELS.map((c) => <label key={c} className={channel === c ? 'on' : ''}><input type="radio" name="channel" checked={channel === c} onChange={() => setChannel(c)} />{c}</label>)}</div></fieldset>
            <input type="text" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: 'absolute', left: -9999 }} value={hp} onChange={(e) => setHp(e.target.value)} name="website" />
            <div className="b-checks">
              <label><input id="b-privacy" type="checkbox" aria-invalid={bad?.field === 'privacy'} checked={privacy} onChange={(e) => { setPrivacy(e.target.checked); setBad(null); }} /> <span>Tôi đã đọc <Link href="/rieng-tu" target="_blank">thông báo xử lý thông tin đặt lịch</Link>.</span></label>
              <Err field="privacy" />
              <label><input type="checkbox" checked={mkt} onChange={(e) => setMkt(e.target.checked)} /> <span>Nhận thông tin chương trình qua kênh liên hệ (không bắt buộc).</span></label>
            </div>
          </section>
          <Err field="form" />
          <button className="s-btn dark b-submit" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu tư vấn'} <ArrowRight size={18} /></button>
        </div>

        <aside className="b-side">
          <h2>Yêu cầu của bạn</h2>
          <p className="b-date">{date ? when(date) : '—'}</p>
          <p className={`b-time ${time ? '' : 'none'}`} aria-live="polite">{time || 'Chưa chọn giờ'}</p>
          <p className="b-svc">{svc?.name ?? '—'}</p>
          <dl>
            <div><dt>Địa điểm</dt><dd>{CLINIC_INFO.address || 'Thông báo khi xác nhận'}</dd></div>
          </dl>
          <ol className="b-steps"><li>Bạn gửi yêu cầu</li><li>Phòng khám liên hệ qua {channel}</li><li>Xác nhận lịch và địa điểm</li></ol>
          {o.hotline && <a className="b-tel" href={`tel:${o.hotline}`}><Phone size={18} /> {fmtPhone(o.hotline)}</a>}
        </aside>

        <div className="b-bar">
          <p className={time ? '' : 'none'}>{time ? <><b>{time}</b> {short}</> : 'Chưa chọn giờ'}</p>
          {o.hotline && <a href={`tel:${o.hotline}`} aria-label={`Gọi ${fmtPhone(o.hotline)}`}><Phone size={20} /></a>}
          <button className="s-btn dark" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
        </div>
      </form>}</Loader>
    </main><CustFoot /></div>;
}
