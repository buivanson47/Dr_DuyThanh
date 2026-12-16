import { redirect } from 'next/navigation';

/** Đăng nhập khách đã gộp vào /dang-nhap; giữ đường dẫn này cho các liên kết cũ. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next } = await searchParams;
  redirect(typeof next === 'string' ? `/dang-nhap?next=${encodeURIComponent(next)}` : '/dang-nhap');
}
