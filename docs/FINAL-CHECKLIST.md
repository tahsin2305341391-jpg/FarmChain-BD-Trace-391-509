# Final Repository Checklist — FarmChain Trace

Checked on **9 December 2026**. The same list is in the Notion dashboard
([Final Project Dashboard & Daily Journal](https://app.notion.com/p/431538abb49f815baf99fe6048ef850b), database
“Final Repository Checklist”).

## Repository

| ✓ | Item | Evidence |
|---|---|---|
| ✅ | All work committed and pushed to `main`; working tree clean | `git status` clean; `origin/main` = `HEAD` |
| ✅ | Git history preserved: no force-push, rebase or authorship changes | All 40 team commits keep their original authors (Taskin 23, Joya 17) |
| ✅ | No secrets committed | Only `client/.env.example`, `server/.env.example`, `server/.env.test.example` are tracked. No `.env` was ever added in history. |
| ✅ | `.gitignore` covers `.env`, `node_modules`, build output | `.gitignore` |
| ✅ | README: project info, course, team, contributions, test results, scope notes | `README.md` |
| ✅ | Contribution record from verified commits, no percentages | `CONTRIBUTING.md` |
| ✅ | Journal covering every date 20 Sep – 9 Dec with evidence status | `JOURNAL.md` (81 dated rows) |

## Documentation

| ✓ | Item | Evidence |
|---|---|---|
| ✅ | CA1 Project Proposal (DOCX + PDF) | `docs/CA1/` |
| ✅ | CA2 SRS and Use Case Descriptions (DOCX + PDF) | `docs/CA2/` |
| ✅ | CA3 System Design (DOCX + PDF), AD-13 labelled as reconstructed | `docs/CA3/` |
| ✅ | Lab Report and Lab Final submitted exactly as originally prepared | Team decision, 9 Dec. Not modified or regenerated. Observations are kept separately in `docs/audit/`. |
| ✅ | Architecture, database, API, testing and deployment docs | `docs/*.md` |
| ✅ | AI pipeline labelled as proposed future work | `docs/LAB-REPORT/AI-Pipeline/AI-Pipeline-Proposed.*`, README |
| ✅ | System not described as blockchain-based | README, JOURNAL, CONTRIBUTING, Notion |

## Testing

| ✓ | Item | Evidence |
|---|---|---|
| ✅ | Automated tests: 99/99 passed, 10 suites | `docs/LAB-REPORT/Testing/Automation-Testing/` (8 Dec 2026) |
| ✅ | Manual UI tests: 31/31 passed | `docs/LAB-REPORT/Testing/Manual-Testing/` (8 Dec 2026) |
| ✅ | Frontend production build | `VITE_API_URL=https://farmchain-trace-api.onrender.com/api npx vite build` succeeded on 9 Dec |
| ✅ | Production read-only checks: 45/45 passed | `node scripts/prod-readonly-check.js` on 9 Dec 15:37 UTC. Uses GET/HEAD/OPTIONS only, plus one login attempt for a non-existent `.invalid` account; creates no data. [Results and screenshots](deployment/production-checks-2026-12-09/RESULTS.md). `scripts/e2e.js` was **not** run on production. |
| ✅ | Team manual check: login page, API health, public product trace, SHA-256 hash display | Reported by the team on 9 Dec |
| ⬜ | Production admin login and role-based dashboards | Pending: the team will test with their own accounts |
| ⬜ | Camera QR scan on a real phone against the HTTPS site | Pending: the team will test on a phone |

## Deployment (verified 9 Dec 2026, 01:16 UTC)

| ✓ | Item | Evidence |
|---|---|---|
| ✅ | Backend API live on Render | `GET https://farmchain-trace-api.onrender.com/api/health` → `200 {"success":true,"data":{"status":"ok"}}` (first request about 17.6 s: free-plan cold start) |
| ✅ | Render PostgreSQL connected | `GET /api/public/trace/AAAAAAAAAAAAAAAA` → `404 No product was found` and `POST /api/auth/login` with an unknown user → `401`. Both query the database; no 5xx. |
| ✅ | Security headers in production | HSTS, CSP, `X-Content-Type-Options: nosniff`, `X-Frame-Options` present |
| ✅ | Latest code deployed | GitHub deployment record: `farmchain-trace-api` at commit 1fe4566, status *success* (8 Dec 18:57 UTC). Earlier deploys on 5 Dec (89be327) and the `farmchain-db` database on 5 Dec. Commits after 1fe4566 change only documentation. |
| ✅ | Frontend hosted (Vercel) | https://farm-chain-bd-trace-391-509.vercel.app. Root and 11 deep links return the app (HTTP 200, SPA rewrite works). The bundle calls `https://farmchain-trace-api.onrender.com/api` and contains no localhost URL. The browser loaded live statistics from `GET /api/public/stats`. |
| ✅ | Render `CLIENT_URL` set to the frontend URL | CORS preflight from `https://farm-chain-bd-trace-391-509.vercel.app` → 204 with a matching `Access-Control-Allow-Origin`. A foreign origin gets no allow-origin header. |
| ⬜ | Render `PUBLIC_APP_URL` set to the frontend URL | Reported set by the team. It can only be seen in a generated QR label, which needs a retailer login; to be confirmed during the team's QR test. |
| ✅ | Frontend security headers | HSTS (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self)…` |
| ✅ | Unknown trace and invalid login responses | Unknown code → 404 “No product was found…”; malformed code → 422; invalid login → 401 “Invalid email or password.” with no token; login rate limit `10;w=900` |
| ⬜ | Production administrator account created | Pending: the team will confirm by logging in |

### How the frontend was hosted (completed 9 Dec 2026)

Hosting must be done from the team's own Vercel account. No Vercel credentials are available to this project,
and none should be committed.

1. Sign in to Vercel with the GitHub account that owns the repository (`tahsin2305341391-jpg`).
2. Choose **Add New → Project** and import `FarmChain-BD-Trace-391-509`.
3. Set **Root Directory** to `client`. The framework preset is *Vite*, and `client/vercel.json` already provides
   the SPA rewrite and security headers.
4. Add the environment variable `VITE_API_URL` = `https://farmchain-trace-api.onrender.com/api`, then deploy.
5. In the Render dashboard (service `farmchain-trace-api` → Environment), set `CLIENT_URL` and `PUBLIC_APP_URL` to
   the new `https://<project>.vercel.app` URL. Render redeploys automatically.
6. If no administrator exists yet, open the Render service **Shell** and run `npm run create-admin`.
7. Open the Vercel URL on a phone, scan a retailer QR label, and confirm the public trace page loads.

This adds one new frontend deployment. The existing Render backend is reused, not duplicated.

## Records

| ✓ | Item | Evidence |
|---|---|---|
| ✅ | Notion dashboard with 6 databases: journal, commits, responsibilities, deliverables, tests, checklist | [Final Project Dashboard](https://app.notion.com/p/431538abb49f815baf99fe6048ef850b) |
| ✅ | Original Notion workspace kept; new dashboard linked from its top | [FarmChain Trace workspace](https://app.notion.com/p/426538abb49f81c48774d4c883f7cded) |
| ✅ | GitHub ↔ Notion links both ways | README / JOURNAL link to Notion; the Notion dashboard links to the repository, JOURNAL, CONTRIBUTING and this checklist |
