// Duyệt mọi trang theo vai trò: bắt lỗi console, API >= 400, tràn ngang; chụp ảnh desktop và mobile.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
const BASE = process.env.BASE ?? 'http://127.0.0.1:3100';
const OUT = process.env.OUT ?? './e2e-shots'; mkdirSync(OUT, { recursive: true });
const creds = Object.fromEntries(readFileSync(process.env.CREDS ?? new URL('../../../.data/seed-credentials.txt', import.meta.url), 'utf8').trim().split('\n').map((l) => l.split('\t')));
const WORK = ['/nhan-vien', '/nhan-vien/khach-hang', '/nhan-vien/lich', '/nhan-vien/thu-ngan', '/nhan-vien/noi-dung', '/nhan-vien/khach-hang?tab=tai-khoan', '/hoi-dap'];
const DOCTOR = ['/bac-si', '/bac-si/lan-kham', '/bac-si/ke-hoach', '/bac-si/case'];
const ADMIN = ['/admin', '/admin/nhan-su', '/admin/dich-vu', '/admin/kenh', '/admin/nhat-ky'];
const ROUTES = { lananh: WORK, 'bs.thanh': [...DOCTOR, ...ADMIN, ...WORK], ngocmai: [...ADMIN, ...DOCTOR] };
const CUSTOMER = '0900000218';
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
let problems = 0;
async function sweep(user) {
  for (const [label, viewport] of [['d', { width: 1440, height: 1024 }], ['m', { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport, locale: 'vi-VN' }); const page = await ctx.newPage();
    const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); }); page.on('pageerror', (e) => errs.push('EXC ' + e.message.slice(0, 160)));
    page.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 400) errs.push(`${r.status()} ${r.url().replace(BASE, '')}`); });
    if (user === CUSTOMER) {
      await page.goto(BASE + '/tai-khoan/dang-nhap'); await page.fill('input[autocomplete=username]', user); await page.fill('input[type=password]', creds[user]); await page.fill('#login-captcha', '12345'); await page.click('button.primary'); await page.waitForURL((u) => u.pathname === '/tai-khoan');
    } else if (user) {
      await page.goto(BASE + '/dang-nhap?loai=noi-bo'); await page.fill('input[autocomplete=username]', user); await page.fill('input[type=password]', creds[user]); await page.fill('#login-captcha', '12345'); await page.click('button.primary'); await page.waitForURL((u) => !u.pathname.startsWith('/dang-nhap'));
    }
    for (const path of user === CUSTOMER ? ['/tai-khoan', '/tai-khoan?tab=thong-bao', '/tai-khoan?tab=tai-khoan', '/dat-lich'] : user ? ROUTES[user] : ['/', '/gioi-thieu', '/tong-quan', '/dich-vu', '/cau-hoi', '/lien-he', '/rieng-tu', '/dat-lich', '/dang-nhap', '/tai-khoan/dang-nhap']) {
      errs.length = 0;
      await page.goto(BASE + path); await page.waitForLoadState('networkidle');
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const name = `${user ?? 'public'}${path.replace(/[\/?=]/g, '_')}-${label}.png`;
      await page.screenshot({ path: `${OUT}/${name}`, fullPage: true });
      const bad = [...new Set(errs)].filter((e) => !e.includes('Failed to load resource') && !(['/dang-nhap', '/tai-khoan/dang-nhap'].includes(path) && e.startsWith('401 /api/auth/me')) && !(!user && path === '/dat-lich' && e.startsWith('401 /api/customer/overview'))); // Trang đăng nhập dò phiên hiện có; chưa đăng nhập thì 401 là đúng.
      const api = [...new Set(errs)].filter((e) => /^\d{3} /.test(e));
      if (over > 1 || bad.length) { problems++; console.log(`✖ ${user ?? 'public'} ${path} [${label}] overflow=${over} ${bad.join(' | ')}`); }
      else console.log(`✓ ${user ?? 'public'} ${path} [${label}]`);
    }
    await ctx.close();
  }
}
for (const u of [null, ...Object.keys(ROUTES), CUSTOMER]) await sweep(u);
await browser.close();
console.log(problems ? `${problems} trang có vấn đề` : 'Không có vấn đề');
