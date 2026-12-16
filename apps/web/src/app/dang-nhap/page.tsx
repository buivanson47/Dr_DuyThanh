import type { Metadata } from 'next';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Đăng nhập · Dr. Duy Thanh' };

/** Chỉ cho quay lại đường dẫn trong site. */
const safeNext = (n: unknown) => (typeof n === 'string' && /^\/(?![\\/])/.test(n) ? n : null);

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  return <LoginForm initialRole={q.loai === 'noi-bo' ? 'staff' : 'customer'} next={safeNext(q.next)} />;
}
