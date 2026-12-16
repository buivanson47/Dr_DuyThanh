import { redirect } from 'next/navigation';

/** Hồ sơ còn thiếu đã gộp vào trang Hôm nay; giữ đường dẫn cũ cho bookmark. */
export default function MissingRecords() { redirect('/bac-si'); }
