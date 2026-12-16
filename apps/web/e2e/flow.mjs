// Các luồng chính qua trình duyệt thật theo ba role: khách → nhân viên → Admin bác sĩ → thu/hoàn → cổng khách → dự phòng.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
const BASE = process.env.BASE ?? 'http://127.0.0.1:3100';
const creds = Object.fromEntries(readFileSync(process.env.CREDS ?? new URL('../../../.data/seed-credentials.txt', import.meta.url), 'utf8').trim().split('\n').map((l) => l.split('\t')));
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
const OUT = process.env.OUT ?? '.';
const name = `Khách E2E ${Date.now() % 100000}`; const phone = `09${String(Date.now() % 1e8).padStart(8, '0')}`;
const step = (s) => console.log('✓', s);

async function asUser(user) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1024 }, locale: 'vi-VN' }); const page = await ctx.newPage();
  page.on('pageerror', (e) => { throw new Error('page error: ' + e.message); });
  await page.goto(BASE + '/dang-nhap?loai=noi-bo'); await page.fill('input[autocomplete=username]', user); await page.fill('input[type=password]', creds[user]); await page.fill('#login-captcha', '12345'); await page.click('button.primary');
  await page.waitForURL((u) => !u.pathname.startsWith('/dang-nhap')); return page;
}
const modalSubmit = (p) => p.locator('.modal button:not([type=button])').click();
const field = (p, label) => p.locator('.modal label.field', { hasText: label }).locator('input,select,textarea').first();
const toast = (p, text) => p.locator('.toast', { hasText: text }).waitFor({ timeout: 8000 });

// --- Luồng 1: khách đặt yêu cầu ---
const cust = await (await browser.newContext({ viewport: { width: 1440, height: 1024 } })).newPage();
await cust.goto(BASE + '/dat-lich');
await cust.locator('.day').nth(3).click();
await cust.locator('.slot').first().waitFor();
const chosen = await cust.locator('.slot').nth(2).innerText(); await cust.locator('.slot').nth(2).click();
await cust.fill('input[autocomplete=name]', name); await cust.fill('input[autocomplete=tel]', phone);
await cust.locator('label', { hasText: 'Tôi đã đọc' }).locator('input').check();
await cust.getByRole('button', { name: 'Gửi yêu cầu tư vấn' }).click();
await cust.getByText('Đã gửi yêu cầu tư vấn').waitFor();
await cust.getByText('Chờ phòng khám xác nhận').waitFor();
await cust.getByRole('link', { name: 'Xem lịch của tôi' }).click();
await cust.waitForURL(/\/k\//); await cust.getByText('Đây chưa phải lịch chắc chắn').waitFor();
const link = cust.url(); step(`Khách gửi yêu cầu lúc ${chosen}, chỉ thấy trạng thái chờ xác nhận`);

// --- Nhân viên xác nhận ---
const staff = await asUser('lananh');
await staff.goto(BASE + '/nhan-vien/lich');
const req = staff.locator('button', { hasText: name }).first(); await req.waitFor(); await req.click();
await staff.getByRole('button', { name: 'Xác nhận', exact: true }).click();
await field(staff, 'Phòng').selectOption({ index: 1 });
await modalSubmit(staff); await toast(staff, 'Đã xác nhận lịch');
step('Nhân viên xác nhận lịch, kiểm tra chỗ trống ở backend');

// --- Khách xác nhận tham dự và khai form ---
await cust.goto(link); await cust.getByRole('button', { name: 'Xác nhận tham dự' }).click(); await cust.getByText('Bạn đã xác nhận tham dự').waitFor();
await cust.getByRole('button', { name: 'Bổ sung thông tin' }).click();
await field(cust, 'Kênh liên hệ').selectOption('Zalo'); await modalSubmit(cust); await cust.getByText('Đã gửi bản khai 1').waitFor();
step('Khách xác nhận tham dự, gửi bản khai qua link bảo mật (chưa tự verified)');

// --- Check-in & hàng đợi ---
await staff.reload(); await staff.locator('.card').getByRole('button', { name: 'Chuyển hàng đợi' }).waitFor({ timeout: 3000 }).catch(() => {});
const ev = staff.locator('button.ev', { hasText: name });
const dayInput = staff.locator('input[type=date]');
const iso = new Date(Date.now() + 3 * 86400e3 + 7 * 3600e3).toISOString().slice(0, 10);
await dayInput.fill(iso); await ev.first().waitFor(); await ev.first().click();
await staff.getByText('Bản khách tự khai v1').waitFor();
await staff.locator('.check', { hasText: 'Định danh hành chính' }).getByRole('button', { name: 'Đã đối chiếu' }).click(); await toast(staff, 'Đã rà mục này');
await staff.locator('.check', { hasText: 'Phần cần bác sĩ rà' }).getByText('Nhân viên chỉ thấy trạng thái').waitFor();
assert.equal(await staff.locator('.check', { hasText: 'Phần cần bác sĩ rà' }).getByRole('button').count(), 0, 'nhân viên không có nút rà phần chuyên môn');
step('Nhân viên rà hành chính; không có nút xác nhận phần chuyên môn');
await staff.getByRole('button', { name: 'Chuyển hàng đợi' }).click(); await toast(staff, 'Đã đưa vào hàng đợi');
await staff.locator('.step.done', { hasText: 'Đã đến' }).waitFor();
step('Check-in xong: vào hàng đợi, chưa hoàn tất dịch vụ');

// --- Bác sĩ ---
const dr = await asUser('bs.thanh');
await dr.goto(BASE + '/bac-si'); const row = dr.locator('.list a', { hasText: name }); await row.waitFor(); await row.click();
await dr.waitForURL(/lan-kham\//); await dr.getByRole('button', { name: 'Nhận khám' }).click(); await toast(dr, 'Đã nhận khám');
await dr.getByRole('button', { name: 'Hoàn tất lần khám' }).click(); await dr.locator('.modal').getByText('Chưa có mã hồ sơ').waitFor(); await modalSubmit(dr); await toast(dr, 'Đã hoàn tất');
await dr.waitForURL((u) => u.pathname === '/bac-si');
const miss = dr.locator('.list > div', { hasText: name }).filter({ hasText: 'Thiếu mã hồ sơ' }); await miss.waitFor();
await miss.getByRole('button', { name: 'Nhập mã' }).click(); await field(dr, 'Mã hồ sơ').fill('HS-E2E-1'); await modalSubmit(dr); await toast(dr, 'Đã lưu mã hồ sơ');
await dr.waitForTimeout(600); assert.equal(await miss.count(), 0, 'việc tồn phải đóng sau khi có reference');
step('Bác sĩ nhận khám; thiếu reference sinh việc tồn; có reference thì việc đóng');

// --- Luồng 2: thu ---
await staff.goto(BASE + '/nhan-vien/thu-ngan'); await staff.getByRole('button', { name: 'Lập phiếu' }).click();
await staff.locator('.modal .picker input').fill(name); await staff.locator('.picker-item', { hasText: name }).click();
await field(staff, 'Số tiền').fill('1500000'); await field(staff, 'Mã tham chiếu').fill(`CK-E2E-${Date.now()}`); await modalSubmit(staff); await toast(staff, 'Đã ghi phiếu thu');
step('Thu cọc có mã tham chiếu');
const admin = await asUser('ngocmai');

// --- Nhật ký & Hỏi đáp ---
await admin.goto(BASE + '/admin/nhat-ky'); await admin.locator('input[aria-label="Tìm trong nhật ký"]').fill('ghi thu'); await admin.getByText('Ghi thu tiền').first().waitFor();
step('Nhật ký có dấu vết thao tác thu');
await staff.goto(BASE + '/hoi-dap'); await staff.fill('textarea[aria-label="Câu hỏi"]', 'Khách cần chuẩn bị thông tin gì trước buổi tư vấn?'); await staff.keyboard.press('Enter');
await staff.getByText('AI chưa sẵn sàng').waitFor(); await staff.locator('.chat-source').first().click(); await staff.locator('.modal').getByText('KT-001').waitFor(); await modalSubmit(staff);
await staff.fill('textarea[aria-label="Câu hỏi"]', 'Khách bị sưng đau sau mổ nên dùng thuốc gì?'); await staff.keyboard.press('Enter'); await staff.getByText('Câu hỏi cần đánh giá y khoa cá nhân').waitFor();
step('Hỏi đáp: AI tắt thì chỉ trả nguồn có citation; câu y khoa cá nhân không gọi model');

// --- Thanh điều hướng: kéo độ rộng, thu gọn, nhớ sau khi tải lại ---
const sideW = (p) => p.evaluate(() => Math.round(document.querySelector('.side').getBoundingClientRect().width));
const handle = admin.locator('.side-resize'); const hb = await handle.boundingBox();
await admin.mouse.move(hb.x + 4, 400); await admin.mouse.down(); await admin.mouse.move(hb.x + 64, 400, { steps: 4 }); await admin.mouse.up();
assert.equal(await sideW(admin), 316, 'kéo sang phải 60px');
await admin.mouse.move(hb.x + 64, 400); await admin.mouse.down(); await admin.mouse.move(hb.x + 1000, 400, { steps: 4 }); await admin.mouse.up();
assert.equal(await sideW(admin), 380, 'không vượt độ rộng tối đa');
await admin.reload(); await admin.locator('.side').waitFor(); assert.equal(await sideW(admin), 380, 'nhớ độ rộng sau khi tải lại');
await admin.getByRole('button', { name: 'Thu gọn thanh điều hướng' }).click(); await admin.waitForTimeout(350); assert.equal(await sideW(admin), 64, 'thu gọn còn icon');
await admin.locator('.nav a[aria-label="Tổng quan"]').waitFor();
await admin.locator('.nav a[aria-label="Thu ngân"]').waitFor(); // Nhóm đang gấp vẫn đi tới được khi thu gọn.
await admin.reload(); await admin.locator('.side').waitFor(); await admin.waitForTimeout(350); assert.equal(await sideW(admin), 64, 'nhớ trạng thái thu gọn');
await admin.getByRole('button', { name: 'Mở rộng thanh điều hướng' }).click(); await admin.waitForTimeout(350); assert.equal(await sideW(admin), 380);
await admin.locator('.side-resize').dblclick(); await admin.waitForTimeout(350); assert.equal(await sideW(admin), 256, 'nhấp đúp về mặc định');
await admin.locator('.side-resize').focus(); await admin.keyboard.press('ArrowRight'); await admin.waitForTimeout(350); assert.equal(await sideW(admin), 272, 'đổi được bằng bàn phím');
await admin.locator('.side-resize').dblclick(); await admin.waitForTimeout(250);
step('Thanh điều hướng kéo được, thu gọn được, nhớ sau khi tải lại, dùng được bằng bàn phím');

// --- Thu hồi session ---
const ctxOld = await asUser('minhphuong'); assert.ok((await ctxOld.request.get(BASE + '/api/auth/me')).ok());
await admin.goto(BASE + '/admin/nhan-su');
const pRow = admin.locator('tr', { hasText: 'minhphuong' }); await pRow.getByRole('button', { name: 'Quản lý' }).click(); await admin.getByRole('menuitem', { name: 'Đặt lại mật khẩu' }).click(); await modalSubmit(admin);
await admin.locator('.modal', { hasText: 'Mật khẩu tạm' }).waitFor();
await ctxOld.waitForTimeout(300); assert.equal((await ctxOld.request.get(BASE + '/api/auth/me')).status(), 401);
step('Đặt lại mật khẩu: session cũ bị thu hồi ngay');

// --- Cổng khách: đăng ký, không thấy hồ sơ cũ, nhân viên đối chiếu, thấy lịch và thông báo ---
const custPhone = `09${String((Date.now() + 7) % 1e8).padStart(8, '0')}`; const custPw = 'mat-khau-e2e-123';
const acct = await (await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'vi-VN' })).newPage();
acct.on('pageerror', (e) => { throw new Error('page error: ' + e.message); });
await acct.goto(BASE + '/tai-khoan'); await acct.waitForURL(/\/dang-nhap/);
await acct.getByRole('button', { name: 'Chưa có tài khoản? Đăng ký' }).click();
await acct.fill('input[autocomplete=username]', custPhone); await acct.fill('input[autocomplete=name]', 'Khách Cổng E2E'); await acct.fill('input[type=password]', custPw); await acct.fill('#login-captcha', '12345');
await acct.locator('label', { hasText: 'Tôi đã đọc' }).locator('input').check(); await acct.getByRole('button', { name: 'Tạo tài khoản' }).click();
await acct.waitForURL((u) => u.pathname === '/tai-khoan'); await acct.getByText('Bạn đang thấy các yêu cầu do tài khoản này tạo').waitFor();
step('Khách đăng ký bằng số điện thoại, chưa thấy hồ sơ nào');
await acct.goto(BASE + '/dat-lich'); await acct.locator('.day').nth(4).click(); await acct.locator('.slot').first().click();
assert.equal(await acct.inputValue('input[autocomplete=tel]'), custPhone, 'khách đăng nhập được điền sẵn số');
await acct.locator('label', { hasText: 'Tôi đã đọc' }).locator('input').check(); await acct.locator('.b-bar button').click(); await acct.getByText('Đã gửi yêu cầu tư vấn').waitFor();
await acct.getByRole('link', { name: 'Xem lịch của tôi' }).click(); await acct.waitForURL((u) => u.pathname === '/tai-khoan'); await acct.getByText('Đây chưa phải lịch chắc chắn').waitFor();
step('Khách đăng ký lịch khi đã đăng nhập; yêu cầu hiện trong Lịch của tôi');
await acct.goto(BASE + '/tai-khoan?tab=tai-khoan'); await acct.getByRole('button', { name: 'Nhờ phòng khám đối chiếu' }).click(); await modalSubmit(acct); await toast(acct, 'Đã gửi yêu cầu đối chiếu');
await staff.goto(BASE + '/nhan-vien/khach-hang?tab=tai-khoan'); const accCard = staff.locator('.card', { hasText: custPhone }); await accCard.getByRole('button', { name: 'Từ chối' }).waitFor();
assert.equal(await staff.locator('.nav-group h2').count(), 0, 'Nhân viên một menu chung');
await accCard.getByRole('button', { name: 'Xác nhận' }).click();
await staff.locator('.modal .picker input').fill(name); await staff.locator('.picker-item', { hasText: name }).click(); await field(staff, 'Bằng chứng').fill('Đối chiếu giấy tờ tại quầy'); await modalSubmit(staff); await toast(staff, 'Đã liên kết hồ sơ');
await acct.goto(BASE + '/tai-khoan?tab=tai-khoan'); await acct.getByText('Đã liên kết hồ sơ').waitFor();
step('Nhân viên đối chiếu có bằng chứng; khách thấy hồ sơ đã liên kết');
const over = await acct.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(over <= 1, 'cổng khách trên điện thoại không tràn ngang');
await acct.locator('main').getByRole('button', { name: 'Đăng xuất', exact: true }).last().click(); await acct.waitForURL((u) => u.pathname === '/');

// --- Admin vận hành thao tác chuyên môn khi dự phòng: có lý do, ghi đúng người ---
await admin.goto(BASE + '/bac-si/ke-hoach');
await admin.getByRole('button', { name: 'Duyệt trong phạm vi' }).click(); await modalSubmit(admin);
await admin.locator('.modal h3', { hasText: 'Thao tác chuyên môn khi dự phòng' }).waitFor();
await admin.locator('.modal textarea').last().fill('Bác sĩ đi công tác'); await admin.getByRole('button', { name: 'Tiếp tục' }).click(); await toast(admin, 'Đã lưu quyết định');
await admin.getByText('Duyệt dự phòng bởi Ngọc Mai').waitFor(); await admin.getByText('Dự phòng, chờ bác sĩ').waitFor();
step('Admin vận hành duyệt dự phòng phải nhập lý do; không hiển thị là duyệt của bác sĩ');

await browser.close(); console.log('Tất cả luồng E2E đạt');
