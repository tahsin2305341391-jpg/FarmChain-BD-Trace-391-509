# FarmChain Trace

**Farm-to-table agricultural supply chain traceability platform** with SHA-256 hash-linked custody records.

Daffodil International University — Software Engineering Project
Team: **Tahsin** (2305341391) · **Joya** (2305341509)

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
| server | `npm test` | 63 automated API/unit tests (needs `.env.test`) |
| client | `npm run dev` / `npm run build` | dev server / production build |
| root | `node scripts/e2e.js <dir>` | Playwright end-to-end walkthrough |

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
