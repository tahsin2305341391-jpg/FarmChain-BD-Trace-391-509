// FarmChain Trace - end-to-end UI walkthrough (Playwright).
// Prerequisites: API + frontend running, `npm run seed:demo` executed, an admin created.
// Usage: E2E_DEMO_PASSWORD=... E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... node scripts/e2e.js <screenshot-dir>
// End-to-end UI walkthrough of the full supply chain using the real frontend + API + DB.
const { chromium } = require('playwright');

const BASE = process.env.E2E_BASE_URL || 'http://localhost:5173';
const SHOTS = process.argv[2] || '.';
const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD;
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;
if (!DEMO_PASSWORD || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Set E2E_DEMO_PASSWORD, E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.');
  process.exit(1);
}
require('fs').mkdirSync(SHOTS, { recursive: true });
const stamp = Date.now();
const farmerEmail = `e2e.farmer.${stamp}@example.com`;
const errors = [];

async function shot(page, name) { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); }
async function login(page, email, password) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(`${BASE}/app`);
}
async function logout(page) {
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Log out' }).click();
  await page.waitForURL(`${BASE}/login`);
}
const step = (m) => console.log(`✔ ${m}`);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  global.__pages = [page];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

  // 1. Landing page
  await page.goto(BASE);
  await page.getByText('Batches recorded').waitFor();
  await page.waitForTimeout(400);
  await shot(page, '01-landing');
  step('landing page rendered with live stats');

  // 2. Register a farmer
  await page.goto(`${BASE}/register`);
  await page.getByLabel('Full name').fill('E2E Farmer');
  await page.getByLabel('Email address').fill(farmerEmail);
  await page.getByLabel(/^Password/).fill('FarmPass123');
  await page.getByLabel('Confirm password').fill('FarmPass123');
  await page.getByLabel('Farm name').fill('Sunrise Organic Farm');
  await page.getByLabel('Location').fill('Rangpur Sadar, Rangpur');
  await shot(page, '02-register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(`${BASE}/app`);
  await page.getByText('Farmer dashboard').waitFor();
  step('farmer registered and redirected to dashboard');

  // 3. Add a product
  await page.goto(`${BASE}/app/products`);
  await page.getByRole('button', { name: 'Add your first product' }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('Product name').fill('Mango');
  await dlg.getByLabel('Category').selectOption('Fruit');
  await dlg.getByLabel('Variety').fill('Haribhanga');
  await dlg.getByRole('button', { name: 'Add product' }).click();
  await page.getByRole('heading', { name: 'Mango' }).waitFor();
  step('product created');

  // 4. Register batch (with a validation error first)
  await page.getByRole('link', { name: 'Register batch', exact: true }).first().click();
  await page.waitForURL(/batches\/new/);
  await page.getByRole('button', { name: 'Register batch' }).click();
  await page.getByText('Enter a positive quantity.').waitFor();
  await page.getByLabel('Quantity').fill('850');
  await page.getByLabel('Unit').selectOption('KG');
  const d = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel('Harvest date').fill(d);
  await shot(page, '03-new-batch');
  await page.getByRole('button', { name: 'Register batch' }).click();
  await page.waitForURL(/\/app\/batches\/[0-9a-f-]{36}$/);
  const batchUrl = page.url();
  await page.getByText('Batch registered at farm').waitFor();
  step('batch registered (client validation + server)');

  // 5. Verify integrity, then request transfer to a distributor
  await page.getByRole('button', { name: 'Verify integrity' }).click();
  await page.getByText('Integrity verification · PASS').waitFor();
  await page.getByRole('button', { name: 'Transfer custody' }).click();
  const tdlg = page.getByRole('dialog');
  await tdlg.getByText('Northern Agro Logistics').click();
  await tdlg.getByLabel('Note to recipient').fill('Ready at the orchard gate.');
  await shot(page, '04-transfer-modal');
  await tdlg.getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Custody transfer pending').waitFor();
  await shot(page, '05-batch-pending');
  step('integrity verified (PASS) and transfer requested');
  await logout(page);

  // 6. Distributor accepts, records movement, forwards to retailer
  await login(page, 'distributor1@demo.farmchain.local', DEMO_PASSWORD);
  await page.goto(`${BASE}/app/transfers/incoming`);
  const row = page.locator('tr', { hasText: 'Mango' });
  await row.getByRole('button', { name: 'Accept' }).click();
  await shot(page, '06-accept-modal');
  await page.getByRole('dialog').getByRole('button', { name: 'Accept & take custody' }).click();
  await page.getByText('You are now the custodian').waitFor();
  step('distributor accepted the transfer');
  await page.goto(batchUrl);
  await page.getByRole('button', { name: 'Record movement' }).first().click();
  const mdlg = page.getByRole('dialog');
  await mdlg.getByLabel('Movement status').selectOption('IN_TRANSIT');
  await mdlg.getByLabel('Current location').fill('Dhaka-Rangpur Highway, Bogura');
  await mdlg.getByRole('button', { name: 'Record movement' }).click();
  await page.getByText('Movement: In transit').waitFor();
  await page.getByRole('button', { name: 'Transfer custody' }).click();
  await page.getByRole('dialog').getByText('Fresh Basket Superstore').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await page.getByText('Custody transfer pending').waitFor();
  step('movement recorded and transfer to retailer requested');
  await page.goto(`${BASE}/app`);
  await page.getByText('Distributor dashboard').waitFor();
  await shot(page, '07-distributor-dashboard');
  await logout(page);

  // 7. Retailer accepts, updates availability, generates QR
  await login(page, 'retailer1@demo.farmchain.local', DEMO_PASSWORD);
  await page.goto(batchUrl);
  await page.getByRole('button', { name: 'Accept' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Accept & take custody' }).click();
  await page.getByRole('button', { name: 'Update availability' }).waitFor();
  await page.getByRole('button', { name: 'Update availability' }).click();
  const adlg = page.getByRole('dialog');
  await adlg.getByRole('radio', { name: 'Low stock' }).click();
  await adlg.getByLabel(/Available quantity/).fill('120');
  await adlg.getByRole('button', { name: 'Save availability' }).click();
  await page.getByText('Availability updated').first().waitFor();
  await page.getByRole('button', { name: 'Generate QR code' }).click();
  await page.getByAltText(/Traceability QR code/).waitFor();
  await page.getByRole('button', { name: 'Verify integrity' }).click();
  await page.getByText('Integrity verification · PASS').waitFor();
  await shot(page, '08-retailer-batch-detail');
  const traceHref = await page.locator('a[href*="/trace/"]').first().getAttribute('href');
  step(`retailer accepted, set availability, generated QR (${traceHref})`);
  await page.goto(`${BASE}/app/qr-codes`);
  await page.getByText('QR issued').first().waitFor();
  await logout(page);

  // 8. Public consumer trace page (no login)
  const consumer = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const cpage = await consumer.newPage();
  cpage.on('pageerror', (err) => errors.push(`consumer pageerror: ${err.message}`));
  await cpage.goto(`${BASE}${traceHref}`);
  await cpage.getByText('Custody record verified').waitFor();
  const html = await cpage.content();
  if (html.includes(farmerEmail) || html.includes('@demo.farmchain.local')) throw new Error('public page leaks email');
  await shot(cpage, '09-public-trace');
  step('public trace page shows PASS without login and leaks no emails');

  // mobile public trace + scan page
  const mobile = await browser.newContext({ ...require('playwright').devices['iPhone 13'] });
  const mpage = await mobile.newPage();
  mpage.on('pageerror', (err) => errors.push(`mobile pageerror: ${err.message}`));
  await mpage.goto(`${BASE}${traceHref}`);
  await mpage.getByText('Custody record verified').waitFor();
  await shot(mpage, '10-mobile-trace');
  await mpage.goto(`${BASE}/scan`);
  await mpage.getByText('Enter the code manually').waitFor();
  await mpage.getByLabel('Trace code or link').fill(`http://example.com${traceHref}`);
  await mpage.getByRole('button', { name: 'Trace' }).click();
  await mpage.waitForURL(/\/trace\//);
  step('scan page manual entry navigates to trace page (mobile)');
  const scrollW = await mpage.evaluate(() => document.documentElement.scrollWidth);
  if (scrollW > 400) throw new Error(`horizontal overflow on mobile: ${scrollW}`);

  // 9. Admin
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await page.getByText('Administrator dashboard').waitFor();
  await page.waitForTimeout(300);
  await shot(page, '11-admin-dashboard');
  await page.goto(`${BASE}/app/admin/integrity`);
  await page.getByRole('button', { name: 'Verify all batches' }).first().click();
  await page.getByText(/All batches passed|failed verification/).first().waitFor();
  await shot(page, '12-admin-integrity');
  await page.goto(`${BASE}/app/admin/users`);
  await page.getByText(farmerEmail).first().waitFor();
  await shot(page, '13-admin-users');
  await page.goto(`${BASE}/app/admin/audit-logs`);
  await page.getByRole('button', { name: /Transfer accepted/ }).first().waitFor();
  await page.goto(`${BASE}/app/transfers/all`);
  await page.getByRole('heading', { name: 'Transfer monitoring' }).waitFor();
  step('admin dashboard, integrity verify-all, users, audit logs, transfers');

  // 10. Role guard: admin hitting a farmer-only page
  await page.goto(`${BASE}/app/batches/new`);
  await page.getByText('Access denied').waitFor();
  step('frontend role guard blocks admin from farmer page');

  // mobile dashboard layout
  const mctx = await browser.newContext({ ...require('playwright').devices['iPhone 13'] });
  const mp2 = await mctx.newPage();
  await mp2.goto(`${BASE}/login`);
  await mp2.getByLabel('Email address').fill(farmerEmail);
  await mp2.getByLabel('Password').fill('FarmPass123');
  await mp2.getByRole('button', { name: 'Log in' }).click();
  await mp2.waitForURL(`${BASE}/app`);
  await mp2.getByText('Farmer dashboard').waitFor();
  await shot(mp2, '14-mobile-farmer-dashboard');

  await browser.close();
  console.log(errors.length ? `\nBrowser errors:\n${errors.join('\n')}` : '\nNo browser console/page errors.');
})().catch(async (err) => {
  console.error('E2E FAILED:', err.message.split('\n')[0]);
  try { const pages = global.__pages || []; for (const [i, p] of pages.entries()) await p.screenshot({ path: `${SHOTS}/fail-${i}.png`, fullPage: true }); } catch (e) { /* ignore */ }
  console.log(errors.join('\n'));
  process.exit(1);
});
