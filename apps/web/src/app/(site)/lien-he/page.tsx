import type { Metadata } from 'next';
import Link from 'next/link';
import { ChannelCards, Hotline } from '@/components/site';

export const metadata: Metadata = { title: 'Liên hệ' };

const ASK = ['Hỏi giờ còn trống', 'Xin đổi hoặc huỷ lịch đã hẹn', 'Báo phản hồi sau dịch vụ để được chuyển cho bác sĩ', 'Hỏi lại địa điểm của buổi hẹn'];

export default function Contact() {
  return <main>
    <section className="s-pagehead">
      <img className="s-mesh" src="/site/van-nen.svg" alt="" aria-hidden />
      <h1 className="s-pagetitle">Liên hệ phòng khám</h1>
      <p className="s-lede">Nhắn tin cho phòng khám qua trang chính thức. Nhân viên tư vấn sẽ trả lời bạn.</p>
    </section>
    <section className="s-channels">
      <ChannelCards />
      <dl data-rv="1">
        <div><dt>Điện thoại</dt><dd><Hotline /></dd></div>
        <div><dt>Địa điểm</dt><dd>Thông báo khi xác nhận lịch</dd></div>
        <div><dt>Khẩn cấp</dt><dd>Gọi 115 hoặc đến cơ sở y tế gần nhất</dd></div>
      </dl>
    </section>
    <section className="s-contact-more">
      <div>
        <h2 className="s-h2" data-rv="0">Bạn có thể nhắn để</h2>
        <ul className="s-plain" data-rv="1">{ASK.map((c) => <li key={c}>{c}</li>)}</ul>
      </div>
      <div>
        <p className="s-state" data-rv="1">Nhân viên có thể sắp xếp lịch và chuyển phản hồi cho bác sĩ, nhưng không thay được một buổi gặp bác sĩ.</p>
        <Link className="s-btn dark mt24" href="/dat-lich" data-rv="2">Đặt lịch tư vấn</Link>
      </div>
    </section>
  </main>;
}
