const api = process.env.API_ORIGIN ?? 'http://127.0.0.1:4100';
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' }, // Link /k/<token> không rò qua Referer.
];
export default {
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || '.next', // `npm run dev` đặt .next-dev để không ghi đè bản production đang chạy.
  experimental: { proxyTimeout: 200_000 }, // Câu trả lời dài và ảnh có thể mất vài phút; mặc định chỉ 30 giây.
  async rewrites() { return [{ source: '/api/:path*', destination: `${api}/api/:path*` }]; },
  async headers() { return [{ source: '/:path*', headers: securityHeaders }]; },
};
