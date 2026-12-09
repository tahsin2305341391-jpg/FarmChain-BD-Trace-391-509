# FarmChain Trace

**Farm-to-table agricultural supply chain traceability platform** with SHA-256 hash-linked custody records.

| | |
|---|---|
| Institution | Daffodil International University, Department of Software Engineering |
| Course | SE 331, Software Engineering Design Capstone Project, Fall 2026, Section C1 |
| Teacher | Md. Shohel Arman, Assistant Professor |
| Team | Taskin Tanisha Tahsin (232-35-391) · Tasmim Jewel Joya (232-35-509) |
| Submission | 9 December 2026 |

FarmChain Trace tracks agricultural product batches through **Farmer → Distributor → Retailer → Consumer**.
Custody changes only when the intended recipient accepts a transfer. Every event is linked to the previous one by a
SHA-256 hash, so changes to stored history can be detected. Consumers scan a QR code to see the product's origin,
journey and integrity status without creating an account.

> Hash-linked records detect tampering with stored records. They do not prove physical product authenticity or the
> accuracy of information originally entered. The system uses a centralised PostgreSQL database, not a blockchain.

## Features

| Role | Capabilities |
|---|---|
| **Farmer** | register/login, dashboard, product catalogue, batch registration (product, quantity, unit, harvest date, origin), batch management & corrections, transfer requests to distributors, transfer history, custody history, profile |
| **Distributor** | dashboard, incoming requests (accept/reject), current inventory, movement & location records, transfers to retailers, history, profile |
| **Retailer** | dashboard, incoming batches (accept/reject), inventory, product availability, QR code generation (PNG/SVG/print), history, profile |
| **Consumer** (no login) | QR scanning (camera / image / manual code), public traceability page, chronological history, availability, integrity verification |
| **Administrator** | dashboard, user management (approve/suspend, roles), products, batch & transfer monitoring, audit logs, integrity monitoring (verify all) |

## Technology stack

React 18 · Tailwind CSS · React Router · Node.js · Express · PostgreSQL · JWT · bcrypt · Node.js `crypto` (SHA-256) ·
`qrcode` · `html5-qrcode` · REST · Jest/Supertest · Vercel / Render.

## Quick start (local)

```bash
# 1. database (once)
psql -U postgres -c "CREATE USER farmchain WITH PASSWORD 'localpass' CREATEDB;"
psql -U postgres -c "CREATE DATABASE farmchain_dev OWNER farmchain;"

# 2. API
cd server
npm install
cp .env.example .env            # set DATABASE_URL and JWT_SECRET
npm run migrate
npm run create-admin            # interactive
DEMO_PASSWORD='Demo-pass-2026' npm run seed:demo   # optional
npm run dev                     # http://localhost:5000/api/health

# 3. Web app (new terminal)
cd client
npm install
cp .env.example .env
npm run dev                     # http://localhost:5173
```

Full instructions: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Scripts

| Location | Command | Purpose |
|---|---|---|
| server | `npm run dev` / `npm start` | run API (watch / normal) |
| server | `npm run migrate` | apply SQL migrations |
| server | `npm run create-admin` | create an administrator securely |
| server | `npm run seed:demo` | optional demo data (`DEMO_PASSWORD` required) |
| server | `npm run tamper-demo -- <BATCH_CODE> [--restore]` | demonstrate tampering detection (dev only) |
| server | `npm test` | 99 automated API/unit tests in 10 suites (needs `.env.test`) |
| client | `npm run dev` / `npm run build` | dev server / production build |
| root | `node scripts/e2e.js <dir>` | Playwright end-to-end walkthrough (**local/staging only**: it creates users and batches) |
| root | `node scripts/prod-readonly-check.js <frontend-url> <api-url> <out-dir>` | Read-only production checks and screenshots (creates no data) |

## Project structure

```
client/   React frontend (pages, components, context, api, hooks, routes, layouts)
server/   Express API (routes, controllers, services, repositories, middleware, validators, db)
docs/     proposal, architecture, database, API, testing, deployment
scripts/  end-to-end test script
render.yaml  Render blueprint (API + PostgreSQL)
```

## Documentation

- [Project proposal](docs/PROJECT_PROPOSAL.md)
- [Software Requirements Specification (use-case diagram, DFD)](docs/SRS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database & ER diagram](docs/DATABASE.md)
- [API documentation](docs/API_DOCUMENTATION.md)
- [Testing](docs/TESTING.md)
- [Installation & deployment](docs/DEPLOYMENT.md)
- [Development progress](DEVELOPMENT_PROGRESS.md)
- [Technical audit report](docs/AUDIT_REPORT.md)
- [Development journal](JOURNAL.md) · [Contribution record](CONTRIBUTING.md)

### Assessment documents (DOCX + PDF)

| Assessment | Files |
|---|---|
| CA1: Project Proposal | `docs/CA1/Project-Proposal.{docx,pdf}` |
| CA2: SRS and Use Case Descriptions | `docs/CA2/SRS.{docx,pdf}`, `docs/CA2/Use-Case-Descriptions.{docx,pdf}` |
| CA3: System Design (UML, ERD, activity and sequence diagrams) | `docs/CA3/CA3-System-Design.{docx,pdf}` and diagram sources in `docs/CA3/` |
| Lab Report / Lab Final | Submitted as originally prepared. Supporting diagrams and test evidence: `docs/LAB-REPORT/`, `docs/LAB-FINAL/`. Audit notes: `docs/audit/` |

## Verified test results (8 Dec 2026)

- **Automated:** Jest + Supertest, **99/99 passed in 10 suites**.
  - Coverage: 87.53 % statements, 69.53 % branches, 91.76 % functions, 91.52 % lines.
  - Evidence: `docs/LAB-REPORT/Testing/Automation-Testing/`.
- **Manual UI:** **31/31 cases passed**. Evidence: `docs/LAB-REPORT/Testing/Manual-Testing/`.
- **End-to-end:** `scripts/e2e.js` (Playwright), covering the Farmer → Distributor → Retailer → Consumer → Admin workflow.

## Team contributions

Taken from verified Git history. See [CONTRIBUTING.md](CONTRIBUTING.md) for the commit-by-commit record and
[JOURNAL.md](JOURNAL.md) for the dated log. No percentages are claimed.

| Member | Area | Verified work (examples) | Commits (first repo / this repo) |
|---|---|---|---|
| **Taskin Tanisha Tahsin**<br>232-35-391 · `tahsin2305341391-jpg` | Backend, security, database integration, hash-chain, testing, deployment | Express API and services; JWT/bcrypt authentication, rate limiting, auth-timing and pagination hardening; migrations, repositories, seeding; SHA-256 hash-chain and tamper demo; Jest/Supertest and Playwright E2E tests; Render/Vercel deployment config; architecture, API, security and deployment docs; SRS functional, interface and business-rule sections | 20 / 23 |
| **Tasmim Jewel Joya**<br>232-35-509 · `joya2305341509-lab` | Frontend, initial database schema, documentation | React components, layouts and all role pages (farmer, distributor, retailer, administrator, public trace); API integration and protected routing; styling and build configuration; duplicate-submission fix; initial database schema and design doc; project proposal; SRS user-class, NFR, data/security and assumptions sections; testing and frontend design docs | 10 / 17 |

Commits authored as `Claude` (listed in CONTRIBUTING.md §2.3) were AI-assisted work done at the team's request. They are not counted
for either member.

## Project management

- Notion workspace: [FarmChain Trace](https://app.notion.com/p/426538abb49f81c48774d4c883f7cded).
- Final dashboard and daily journal tracker: [Final Project Dashboard & Daily Journal](https://app.notion.com/p/431538abb49f815baf99fe6048ef850b).
  It mirrors `JOURNAL.md`, `CONTRIBUTING.md` and the [final checklist](docs/FINAL-CHECKLIST.md).

## Deployment status (verified 9 Dec 2026)

**Live site:** https://farm-chain-bd-trace-391-509.vercel.app

| Component | Status | Evidence |
|---|---|---|
| API + PostgreSQL (Render) | **Live** | [`/api/health`](https://farmchain-trace-api.onrender.com/api/health) returns 200; database-backed routes respond. The free plan has a cold start of about 18 s. |
| Web app (Vercel) | **Live**: [https://farm-chain-bd-trace-391-509.vercel.app](https://farm-chain-bd-trace-391-509.vercel.app) | Read-only automated checks on 9 Dec: **45/45 passed**. They cover deep links, connection to the API, CORS, security headers, unknown-trace and invalid-login responses, and screenshots ([results](docs/deployment/production-checks-2026-12-09/RESULTS.md)). |
| Production admin login, role dashboards, real-phone QR scan | **Pending team verification** | To be tested by the team with their own accounts. No test data is created in production. |

## Scope notes

- The AI traceability pipeline (`docs/LAB-REPORT/AI-Pipeline/`) is **proposed future work**. It is not implemented.
- FarmChain Trace is **not blockchain-based**. It uses SHA-256 hash-linked records in a centralised PostgreSQL database.
