#!/usr/bin/env node
/**
 * Read-only production checks for FarmChain Trace.
 *
 *   node scripts/prod-readonly-check.js <frontend-url> <api-base-url> <output-dir>
 *   e.g. node scripts/prod-readonly-check.js https://farm-chain-bd-trace-391-509.vercel.app \
 *          https://farmchain-trace-api.onrender.com docs/deployment/production-checks
 *
 * This script never creates, changes or deletes data:
 *  - HTTP checks send GET / HEAD / OPTIONS requests only, plus ONE login attempt for an
 *    account that cannot exist (an .invalid address), which the API rejects with 401.
 *  - The browser blocks every request that is not GET / HEAD / OPTIONS, never fills or
 *    submits a form, and never logs in.
 * Do NOT use scripts/e2e.js against production: it registers users and creates batches.
 */
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const [FRONT_IN, API_IN, OUT_IN] = process.argv.slice(2);
if (!FRONT_IN || !API_IN || !OUT_IN) {
  console.error('usage: node scripts/prod-readonly-check.js <frontend-url> <api-base-url> <output-dir>');
  process.exit(2);
}
const FRONT = FRONT_IN.replace(/\/+$/, '');
const API = API_IN.replace(/\/+$/, '');
const OUT = path.resolve(OUT_IN);
const SHOTS = path.join(OUT, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const UNKNOWN_TRACE = 'ZZZZZZZZZZZZZZZZ'; // valid format, cannot match a real code
const FOREIGN_ORIGIN = 'https://not-farmchain.example';
const results = [];
const record = (group, name, pass, detail) => {
  results.push({ group, name, pass: Boolean(pass), detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  [${group}] ${name}${detail ? ' — ' + detail : ''}`);
};

/** curl wrapper: returns { status, headers (lower-case keys), body }. */
function http(method, url, { headers = {}, body } = {}) {
  if (!['GET', 'HEAD', 'OPTIONS', 'POST'].includes(method)) throw new Error('method not allowed in read-only script');
  const args = method === 'HEAD'
    ? ['-s', '-m', '90', '-I', url]
    : ['-s', '-m', '90', '-X', method, '-D', '-', '-o', '-', url];
  for (const [k, v] of Object.entries(headers)) args.push('-H', `${k}: ${v}`);
  if (body !== undefined) args.push('--data-raw', body);
  const raw = execFileSync('curl', args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  // curl -D - prints every response header block (proxy CONNECT first); keep the last one.
  const blocks = raw.split(/\r?\n\r?\n/);
  let i = 0;
  let last = 0;
  while (i < blocks.length && /^HTTP\/\S+ \d{3}/.test(blocks[i])) { last = i; i += 1; }
  const head = blocks[last] || '';
  const status = Number((head.match(/^HTTP\/\S+ (\d{3})/) || [])[1] || 0);
  const hdrs = {};
  head.split(/\r?\n/).slice(1).forEach((l) => {
    const m = l.match(/^([^:]+):\s*(.*)$/);
    if (m) hdrs[m[1].toLowerCase()] = m[2];
  });
  return { status, headers: hdrs, body: blocks.slice(i).join('\n\n') };
}

function httpChecks() {
  // 1. Frontend root + deep-link refresh (SPA rewrite must serve index.html, not a Vercel 404)
  const root = http('GET', `${FRONT}/`);
  const isShell = (r) => r.status === 200 && /<div id="root">/.test(r.body);
  record('Frontend', 'Root page loads', isShell(root), `HTTP ${root.status}, ${root.headers['content-type'] || ''}`);
  const deep = ['/login', '/register', '/scan', '/how-it-works', '/about', '/credits',
    `/trace/${UNKNOWN_TRACE}`, '/app', '/app/batches', '/app/admin/users', '/route-that-does-not-exist'];
  for (const p of deep) {
    const r = http('GET', `${FRONT}${p}`);
    record('Deep-link refresh', `GET ${p}`, isShell(r), `HTTP ${r.status}`);
  }

  // 2. Frontend bundle points at the production API
  const js = (root.body.match(/\/assets\/index-[^"']+\.js/) || [])[0];
  const bundle = js ? http('GET', `${FRONT}${js}`) : { status: 0, body: '' };
  const apiInBundle = bundle.body.includes(`${API}/api`);
  const localhostInBundle = /localhost:5000/.test(bundle.body);
  record('Connectivity', 'Frontend bundle uses production API URL', apiInBundle && !localhostInBundle,
    `${js || 'no bundle found'}; contains ${API}/api: ${apiInBundle}; contains localhost:5000: ${localhostInBundle}`);

  // 3. Backend health
  const health = http('GET', `${API}/api/health`, { headers: { Origin: FRONT } });
  let healthOk = false;
  try { healthOk = health.status === 200 && JSON.parse(health.body).data.status === 'ok'; } catch (e) { /* fail below */ }
  record('Connectivity', 'API health', healthOk, `HTTP ${health.status} ${health.body.slice(0, 80)}`);

  // 4. CORS allow / reject
  const pre = http('OPTIONS', `${API}/api/auth/login`, {
    headers: { Origin: FRONT, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,authorization' },
  });
  record('CORS', 'Preflight from frontend origin allowed',
    pre.status < 300 && pre.headers['access-control-allow-origin'] === FRONT,
    `HTTP ${pre.status}, allow-origin=${pre.headers['access-control-allow-origin'] || '(none)'}, allow-methods=${pre.headers['access-control-allow-methods'] || '(none)'}`);
  const getAllowed = http('GET', `${API}/api/health`, { headers: { Origin: FRONT } });
  record('CORS', 'GET from frontend origin allowed', getAllowed.headers['access-control-allow-origin'] === FRONT,
    `allow-origin=${getAllowed.headers['access-control-allow-origin'] || '(none)'}`);
  const preBad = http('OPTIONS', `${API}/api/auth/login`, {
    headers: { Origin: FOREIGN_ORIGIN, 'Access-Control-Request-Method': 'POST' },
  });
  const getBad = http('GET', `${API}/api/health`, { headers: { Origin: FOREIGN_ORIGIN } });
  record('CORS', 'Preflight from foreign origin rejected', !preBad.headers['access-control-allow-origin'],
    `HTTP ${preBad.status}, allow-origin=${preBad.headers['access-control-allow-origin'] || '(none)'}`);
  record('CORS', 'GET from foreign origin gets no allow-origin header', !getBad.headers['access-control-allow-origin'],
    `allow-origin=${getBad.headers['access-control-allow-origin'] || '(none)'}`);

  // 5. Security headers
  const fh = http('HEAD', `${FRONT}/`).headers;
  const want = (h, k, re) => re.test(h[k] || '');
  record('Security headers (frontend)', 'X-Content-Type-Options: nosniff', want(fh, 'x-content-type-options', /nosniff/i), fh['x-content-type-options']);
  record('Security headers (frontend)', 'X-Frame-Options: DENY', want(fh, 'x-frame-options', /deny/i), fh['x-frame-options']);
  record('Security headers (frontend)', 'Referrer-Policy', want(fh, 'referrer-policy', /strict-origin/i), fh['referrer-policy']);
  record('Security headers (frontend)', 'Permissions-Policy (camera self only)', want(fh, 'permissions-policy', /camera=\(self\)/), fh['permissions-policy']);
  record('Security headers (frontend)', 'Strict-Transport-Security', want(fh, 'strict-transport-security', /max-age=\d+/), fh['strict-transport-security']);
  const ah = health.headers;
  record('Security headers (API)', 'Strict-Transport-Security', want(ah, 'strict-transport-security', /max-age=\d+/), ah['strict-transport-security']);
  record('Security headers (API)', 'Content-Security-Policy', want(ah, 'content-security-policy', /default-src/), (ah['content-security-policy'] || '').slice(0, 60));
  record('Security headers (API)', 'X-Content-Type-Options: nosniff', want(ah, 'x-content-type-options', /nosniff/i), ah['x-content-type-options']);
  record('Security headers (API)', 'X-Frame-Options', want(ah, 'x-frame-options', /sameorigin|deny/i), ah['x-frame-options']);
  record('Security headers (API)', 'No X-Powered-By', !ah['x-powered-by'], ah['x-powered-by'] || '(absent)');

  // 6. Unknown trace code
  const tr = http('GET', `${API}/api/public/trace/${UNKNOWN_TRACE}`, { headers: { Origin: FRONT } });
  record('Public trace', 'Unknown trace code returns 404 with message', tr.status === 404 && /not found|No product/i.test(tr.body),
    `HTTP ${tr.status} ${tr.body.slice(0, 90)}`);
  const trBad = http('GET', `${API}/api/public/trace/bad!code`, { headers: { Origin: FRONT } });
  record('Public trace', 'Malformed trace code rejected by validation', trBad.status === 422, `HTTP ${trBad.status}`);

  // 7. Invalid login (account that cannot exist; nothing is stored)
  const login = http('POST', `${API}/api/auth/login`, {
    headers: { Origin: FRONT, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'no-such-user@readonly-check.invalid', password: 'Not-a-real-password-1' }),
  });
  let generic = false;
  try { generic = JSON.parse(login.body).message === 'Invalid email or password.'; } catch (e) { /* fail below */ }
  record('Authentication', 'Invalid login rejected with 401 and generic message', login.status === 401 && generic,
    `HTTP ${login.status} ${login.body.slice(0, 80)}`);
  record('Authentication', 'Invalid login response carries no token', !/token/i.test(login.body), '');
  record('Authentication', 'Login rate-limit headers present', Boolean(login.headers['ratelimit-limit'] || login.headers['ratelimit-policy'] || login.headers['ratelimit']),
    login.headers['ratelimit-policy'] || login.headers['ratelimit-limit'] || '(none)');
}

async function browserChecks() {
  const { chromium } = require('playwright');
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy } } : {});
  const blocked = [];
  const apiCalls = [];
  const pages = [
    { name: '01-home', path: '/', expect: /FarmChain/i },
    { name: '02-login', path: '/login', expect: /sign in|log in|login/i },
    { name: '03-register', path: '/register', expect: /register|create/i },
    { name: '04-scan', path: '/scan', expect: /scan|trace/i },
    { name: '05-how-it-works', path: '/how-it-works', expect: /how/i },
    { name: '06-trace-unknown', path: `/trace/${UNKNOWN_TRACE}`, expect: /not found|no product|could not/i },
    { name: '07-protected-redirect', path: '/app/admin/users', expect: /sign in|log in|login/i, expectPath: /\/login/ },
    { name: '08-unknown-route', path: '/route-that-does-not-exist', expect: /not found|404/i },
  ];
  for (const vp of [{ label: 'desktop', viewport: { width: 1366, height: 860 } }, { label: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true }]) {
    const ctx = await browser.newContext({ viewport: vp.viewport, isMobile: !!vp.isMobile, deviceScaleFactor: 1, ignoreHTTPSErrors: false });
    await ctx.route('**/*', (route) => {
      const req = route.request();
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method())) { blocked.push(`${req.method()} ${req.url()}`); return route.abort(); }
      return route.continue();
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', (r) => { if (r.url().startsWith(API)) apiCalls.push(`${r.request().method()} ${r.url().replace(API, '')} -> ${r.status()}`); });
    for (const p of pages) {
      if (vp.label === 'mobile' && !['01-home', '04-scan', '06-trace-unknown'].includes(p.name)) continue;
      errors.length = 0;
      const resp = await page.goto(`${FRONT}${p.path}`, { waitUntil: 'networkidle', timeout: 90000 });
      await page.waitForTimeout(1500);
      const text = await page.locator('body').innerText();
      const url = page.url();
      const file = `${p.name}-${vp.label}.png`;
      await page.screenshot({ path: path.join(SHOTS, file), fullPage: false });
      // Errors from the expected 404 of the unknown trace lookup are not page failures.
      const realErrors = errors.filter((e) => !/404|Failed to load resource/i.test(e));
      const ok = resp && resp.status() === 200 && p.expect.test(text) && (!p.expectPath || p.expectPath.test(new URL(url).pathname)) && realErrors.length === 0;
      record(`Browser (${vp.label})`, `${p.path} renders`, ok,
        `HTTP ${resp && resp.status()}, final path ${new URL(url).pathname}, screenshot screenshots/${file}${realErrors.length ? ', errors: ' + realErrors.join(' | ').slice(0, 200) : ''}`);
    }
    await ctx.close();
  }
  await browser.close();
  record('Browser', 'No write requests attempted by the pages', blocked.length === 0, blocked.join('; ') || 'none');
  return { apiCalls: [...new Set(apiCalls)], blocked };
}

(async () => {
  const startedAt = new Date().toISOString();
  httpChecks();
  let browser = { apiCalls: [], blocked: [] };
  try { browser = await browserChecks(); } catch (e) { record('Browser', 'Browser run', false, e.message); }
  const passed = results.filter((r) => r.pass).length;
  const report = { startedAt, finishedAt: new Date().toISOString(), frontend: FRONT, api: API, readOnly: true,
    summary: { passed, total: results.length }, apiCallsSeenFromBrowser: browser.apiCalls, results };
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify(report, null, 2) + '\n');
  const md = [
    '# Production read-only checks', '',
    `- Frontend: ${FRONT}`, `- API: ${API}`, `- Run: ${startedAt} → ${report.finishedAt} (UTC)`,
    `- Result: **${passed}/${results.length} passed**`,
    '- Method: `node scripts/prod-readonly-check.js` (GET/HEAD/OPTIONS only, plus one login attempt for a non-existent `.invalid` account; the browser blocks all other methods and submits no forms). No data was created.', '',
    '| Group | Check | Result | Detail |', '|---|---|---|---|',
    ...results.map((r) => `| ${r.group} | ${r.name} | ${r.pass ? 'PASS' : 'FAIL'} | ${(r.detail || '').replace(/\|/g, '\\|')} |`), '',
    '## API calls made by the browser', '', ...(browser.apiCalls.length ? browser.apiCalls.map((c) => `- \`${c}\``) : ['- none']), '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'RESULTS.md'), md);
  console.log(`\n${passed}/${results.length} passed. Report: ${path.join(OUT, 'RESULTS.md')}`);
  process.exit(passed === results.length ? 0 : 1);
})();
