# Technical Audit Report — FarmChain Trace

Audit date: 2026-12-01 · Scope: entire repository (`client/`, `server/`, migrations, tests, docs).
Claims in `DEVELOPMENT_PROGRESS.md` were **re-verified independently**, not assumed.

## 1. How the audit was performed

| Check | Method | Result |
|---|---|---|
| Clean install | `npm ci` in `server/` and `client/` from lockfiles | ✅ OK |
| Dependency security | `npm audit --omit=dev` (server & client) | ✅ 0 vulnerabilities |
| Schema & migrations | dropped and recreated the test DB, migrations applied from zero by the test global setup; production-mode start on an empty DB | ✅ OK |
| Automated tests | `npm test` (Jest + Supertest, real PostgreSQL) | ✅ 59 / 59 passed |
| Production build | `npm run build` (Vite) | ✅ OK |
| Permission matrix | script calling 24 protected/public endpoints as Anonymous, Farmer, Distributor, Retailer, Admin (120 requests) | ✅ every role decision correct (2 cells denied by **ownership** rules, which is the intended behaviour) |
| Security spot checks | SQL-injection strings in search, oversized body, public payload scan for emails/UUIDs | ✅ parameterised (0 rows), 413, no leaks |
| UI route sweep | Playwright visiting all 39 routes for every role on desktop (1366 px) and mobile (iPhone 13) — runtime errors, 5xx API calls, stuck loaders, page overflow | ✅ no errors; ⚠ see UX findings |
| End-to-end workflow | `scripts/e2e.js` full Farmer → Distributor → Retailer → Consumer → Admin journey | ✅ passed |
| Code review | manual reading of every backend and frontend source file | findings below |

## 2. Fully working features (verified)

- Registration, login, JWT authentication, bcrypt hashing, logout, session expiry handling.
- Role-based authorization on every endpoint and every frontend route (5 roles; consumer is public).
- Farmer: product catalogue CRUD/activate, batch registration, pre-transfer corrections (hash-chained), batch list/detail, transfer requests, cancel, transfer history.
- Distributor: incoming requests, accept/reject, inventory, movement/location records, forwarding to retailers, history.
- Retailer: incoming batches, accept/reject, inventory, availability management, QR generation (PNG/SVG/print), history.
- Consumer: public trace page, chronological timeline, availability, integrity result; scanner page with manual entry.
- Admin: dashboard, user approve/suspend/reactivate, role changes with safeguards, products, batch & transfer monitoring, audit logs, integrity monitoring / verify-all.
- Custody transfers: current-custodian rule, role-chain rule, one pending transfer per batch (DB-enforced), recipient-only accept/reject, atomic transactions (rollback proven by test), concurrency-safe.
- SHA-256 hash chain: canonical serialisation, genesis hash, linking, append-only trigger, 6-step verification + record-consistency check; tampering (edit, delete, forged custodian) detected.
- Migrations, create-admin, seed-demo, tamper-demo scripts.

## 3. Partially working features

| # | Feature | Problem | Severity |
|---|---|---|---|
| P1 | Admin *User management* and *Products* on phones | Tables scroll sideways inside the card; Suspend/Approve/role controls are off-screen on a 390 px screen | Medium (UX) |
| P2 | Login after "awaiting approval" notice | A subsequent login **error** is displayed with the blue *info* style because the notice flag is never cleared | Low |
| P3 | Public trace "Verify again" button | Network/API failure is swallowed (unhandled promise rejection, no message shown) | Low |
| P4 | Unknown API routes | `GET /api/<unknown>` returns **401** for anonymous callers instead of 404 | Low |

## 4. Broken features

No feature was found broken in the development environment. Every endpoint and page behaved as specified.

## 5. Security / robustness issues

| # | Issue | Risk | Severity |
|---|---|---|---|
| S1 | Login/register rate limiter counts **successful** requests and allows 20 per 15 min per IP | A class demo where many users share one campus/Wi-Fi IP (NAT) can lock everyone out of login | High (demo-blocking) |
| S2 | `trust proxy` hard-coded to `1` | On hosts with more than one proxy hop, all users may share one client IP for rate limiting; must be configurable | Medium |
| S3 | Public integrity failures are stored **every time** a tampered product page is viewed | An anonymous visitor can grow `integrity_checks` without bound (60 req/min/IP) | Medium |
| S4 | In production, a missing `CLIENT_URL`/`PUBLIC_APP_URL` silently falls back to `http://localhost:5173` | Browser CORS failures and **QR codes pointing to localhost** after deployment | High (deployment) |
| S5 | Frontend production build silently falls back to `http://localhost:5000/api` when `VITE_API_URL` is not set | Deployed site cannot reach the API | High (deployment) |

## 6. Missing features

None of the proposal's functional requirements (FR-001 … FR-018) is missing. Items deliberately out of scope
(proposal §14) remain out of scope. Not implemented and **not required** by the proposal: password reset by email,
batch splitting, notifications.

Minor gaps:
- Approval workflow (`REQUIRE_ADMIN_APPROVAL=true`) had no automated test.
- Inventory-style pages (Movements, Availability, QR codes) load at most 100 batches (API page limit).

## 7. Deployment blockers

| # | Blocker | Who can resolve |
|---|---|---|
| D1 | Repository has no GitHub remote — Vercel/Render deploy from GitHub | Team (create repo) |
| D2 | Hosting accounts (Vercel, Render or Railway) and their dashboards | Team (requires their accounts/login) |
| D3 | S4 and S5 above would produce a deployed site that cannot talk to its API / prints localhost QR codes | Fixed in code (see §9) |
| D4 | Free-tier constraints (API sleeps; free PostgreSQL time limits) | Team to check plan terms before the demo |

## 8. Prioritised completion plan

| Priority | Task | Type |
|---|---|---|
| 1 | S1 login rate limiter: count only failed logins, separate register limiter | Security / demo blocker |
| 2 | S4 production config guard (refuse to start without explicit `CLIENT_URL`, warn on localhost `PUBLIC_APP_URL`) | Deployment |
| 3 | S5 fail the frontend production build when `VITE_API_URL` is not set | Deployment |
| 4 | S2 `TRUST_PROXY` environment variable | Deployment / security |
| 5 | S3 de-duplicate public FAIL records (one per batch per 10 minutes) | Security |
| 6 | P1 mobile card layouts for admin users and products | UX |
| 7 | P2, P3, P4 small bug fixes | Bugs |
| 8 | Tests for approval workflow, unknown-route 404, public FAIL de-duplication | Testing |
| 9 | Re-run tests, build, sweep and E2E; update docs and progress | Verification |
| 10 | Push to GitHub and deploy (needs the team's accounts) | Deployment |

## 9. Fix status

All code-level findings were fixed and re-verified on 2026-12-01.

| # | Fix | Files | Verification |
|---|---|---|---|
| S1 | Login limiter keyed by IP + email, counts only failed attempts (10 / 15 min); separate register limiter (30 / h / IP) | `server/src/middleware/rateLimit.js`, `routes/index.js` | Live: 12 successful logins all 200; 11th wrong password → 429; another account on the same IP → 200 |
| S2 | `TRUST_PROXY` environment variable (default 1) | `config/env.js`, `app.js`, `.env*.example`, `render.yaml` | Server starts with default and explicit values |
| S3 | Public FAIL results stored at most once per batch per 10 minutes | `integrity.repository.js`, `integrity.service.js` | New test: 5 public views → 1 record |
| S4 | API refuses to start in production without `CLIENT_URL`; warns on localhost `CLIENT_URL`/`PUBLIC_APP_URL` | `config/env.js` | New test + manual production boot |
| S5 | `vite build` fails when `VITE_API_URL` is missing | `client/vite.config.js` | Build fails without it, succeeds with it |
| P1 | Mobile card layouts for admin users (with role/status controls) and products | `client/src/pages/admin/AdminPages.jsx` | Mobile route sweep + screenshot |
| P2 | Login notice and login errors are separate alerts | `client/src/pages/public/AuthPages.jsx` | Build + E2E |
| P3 | Trace page shows an error if re-verification fails | `client/src/pages/public/TracePage.jsx` | Build + sweep |
| P4 | Unknown `/api/*` routes return 404 | `server/src/routes/index.js` | New test |
| — | Approval workflow test added | `server/tests/approval.test.js` | 63 / 63 tests pass |

**Final verification:** `npm test` 63/63 · `npm run build` OK · `scripts/e2e.js` full workflow passed with no
browser errors · route sweep (all roles, desktop + mobile) no problems · production-mode boot OK.

**Still open (cannot be done from the codebase):** D1 GitHub remote, D2 hosting accounts and the actual deployment,
D4 free-tier limits. Accepted limitation: Movements/Availability/QR pages list at most 100 batches per retailer or
distributor.
