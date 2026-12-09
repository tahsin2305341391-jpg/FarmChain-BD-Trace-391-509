# Development Progress — FarmChain Trace

Last updated: 2026-12-01

> **Update, 2026-12-09.** The sections below are the 2026-12-01 record and are kept unchanged. Since then:
> - The test suite grew to **99 tests in 10 suites, all passing** (run on 8 Dec 2026; evidence in
>   `docs/LAB-REPORT/Testing/`). 31/31 manual UI cases also passed.
> - Fixes undone by commit 89be327 were restored in 1fe4566.
> - CA1, CA2 and CA3 documents were added under `docs/CA1`, `docs/CA2` and `docs/CA3`. The final project report
>   (Lab Report / Lab Final) has been prepared and submitted as originally written.
> - For deployment status see the README and [JOURNAL.md](JOURNAL.md). For contribution records see [CONTRIBUTING.md](CONTRIBUTING.md).

Legend: ✅ implemented and verified · 🟡 implemented, needs action by the team · ⬜ not started

## Phase status

| Phase | Status | Notes |
|---|---|---|
| 1. Requirement analysis | ✅ | Roles, permissions and decisions recorded below |
| 2. Architecture & database design | ✅ | `docs/ARCHITECTURE.md`, `docs/DATABASE.md` (ER diagram) |
| 3. Project setup | ✅ | `client/` (Vite + React + Tailwind), `server/` (Express), PostgreSQL migrations |
| 4. Backend | ✅ | 39 REST endpoints + health check, verified by 63 automated tests |
| 5. Frontend | ✅ | All public, farmer, distributor, retailer and admin pages |
| 6. Integration | ✅ | Every page uses the real API; Playwright E2E workflow passes |
| 7. Testing | ✅ | Jest/Supertest 63/63 passing; E2E passing; route sweep passing; production build passing |
| 8. Deployment | 🟡 | Config ready (`render.yaml`, `vercel.json`, `.env.example`); deployment to your Vercel/Render accounts must be done by the team (needs your accounts) |
| 9. Documentation | 🟡 | SRS (with use-case diagram and DFD level 0/1), architecture, ER, API, testing and deployment docs complete; final project report still to write |

## Functional requirements

| ID | Requirement | Status | Where |
|---|---|---|---|
| FR-001 | User registration | ✅ | `POST /auth/register`, Register page |
| FR-002 | User authentication | ✅ | JWT + bcrypt, Login page |
| FR-003 | Role-based authorization | ✅ | `authorize()` + service ownership checks; `RequireRole` routes |
| FR-004 | Farmer batch registration | ✅ | `POST /batches`, Register Batch page |
| FR-005 | Batch information management | ✅ | list/filter/search, detail, pre-transfer corrections (hash-chained) |
| FR-006 | Transfer request creation | ✅ | `POST /transfers`, transfer modal |
| FR-007 | Transfer acceptance/rejection | ✅ | accept/reject/cancel endpoints and UI |
| FR-008 | Current custodian management | ✅ | updated only inside the accept transaction |
| FR-009 | Product movement information | ✅ | `product_movements` + `MOVEMENT_RECORDED` events, Movement page |
| FR-010 | Product availability | ✅ | retailer availability page/modal, shown publicly |
| FR-011 | QR code generation | ✅ | `qrcode` PNG + SVG, download & print label |
| FR-012 | QR code scanning | ✅ | `html5-qrcode` camera + image file + manual entry |
| FR-013 | Public product traceability | ✅ | `/trace/:traceId` (no login) |
| FR-014 | Chronological custody history | ✅ | Custody timeline (public & private) |
| FR-015 | SHA-256 hash generation | ✅ | canonical JSON + SHA-256 per event |
| FR-016 | Custody chain integrity verification | ✅ | 6 proposal steps + record-consistency check |
| FR-017 | Administrative user management | ✅ | approve/suspend/reactivate, role changes with safeguards |
| FR-018 | System activity monitoring | ✅ | audit logs, transfer/batch monitoring, integrity monitoring |

## Design decisions taken (from the Phase 1 analysis defaults)

1. Consumer is a public visitor, not an account role (DB roles: FARMER, DISTRIBUTOR, RETAILER, ADMIN).
2. Admins cannot self-register; created with `npm run create-admin`. New accounts are ACTIVE by default;
   set `REQUIRE_ADMIN_APPROVAL=true` to require admin approval.
3. Strict chain: Farmer → Distributor → Retailer only; whole-batch transfers (no splitting).
4. Batch details can be corrected only at the farm before any transfer request; corrections are hash-chained.
5. Products catalogue table per farmer; batches snapshot product name/category/variety at registration.
6. Transfer requests, rejections and cancellations are hash-chained events (complete history).
7. Public trace page is available for any batch by its trace code; only retailers generate the QR label.
8. Movement recording is distributor-only (per proposal 5.2).
9. Role changes allowed only for users without custody records; users are suspended, never deleted.
10. JWT stored in `localStorage`, sent as Bearer token (documented trade-off in ARCHITECTURE.md).
11. React Router v7 used instead of v6 because v6 has published security advisories (same declarative API).

## Verification evidence (2026-12-01)

- `cd server && npm test` → **5 suites, 63 tests passed**.
- `node scripts/e2e.js` → full Farmer → Distributor → Retailer → Consumer → Admin workflow passed (desktop + mobile), no browser errors.
- `cd client && npm run build` → success.
- Production-mode smoke test (`NODE_ENV=production npm run start:prod` on an empty database) → migrations applied, health OK.
- `npm run tamper-demo` → modified event detected (`HASH_MISMATCH`, `RECORD_MISMATCH`); `--restore` → PASS.
- `npm audit --omit=dev`: 0 vulnerabilities in server and client production dependencies.

## Technical audit (2026-12-01)

An independent audit ([docs/AUDIT_REPORT.md](docs/AUDIT_REPORT.md)) found no broken features and no missing
FR-001…FR-018 functionality. It found and fixed 5 security/deployment issues (login rate limiting behind shared
IPs, configurable proxy trust, public FAIL-log flooding, production URL guards for API and frontend build) and 4
UX/bug issues (admin tables on mobile, login notice styling, trace re-verify error handling, 404 for unknown routes).

## Remaining tasks (team)

- [ ] Push the repository to your GitHub account (see DEPLOYMENT.md, Step 1).
- [ ] Deploy API + database on Render (or Railway) and frontend on Vercel; set `CLIENT_URL`/`PUBLIC_APP_URL`/`VITE_API_URL`.
- [ ] Create the production administrator with `npm run create-admin`.
- [ ] Test camera QR scanning on a real phone against the deployed HTTPS site.
- [ ] Write the final project report (all technical content is available in `docs/`). Mermaid diagrams render on GitHub; export them as images for the report if needed.
- [ ] Optional: record a demo video.
