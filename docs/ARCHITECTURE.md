# System Architecture — FarmChain Trace

## 1. Overview

FarmChain Trace follows the **three-tier architecture** defined in Section 7 of the proposal:

```mermaid
flowchart LR
  subgraph Presentation["Presentation layer (Vercel)"]
    UI["React 18 SPA<br/>Tailwind CSS · React Router<br/>html5-qrcode scanner"]
  end
  subgraph Application["Application layer (Render / Railway)"]
    API["Node.js + Express 5<br/>REST API"]
    SVC["Services<br/>auth · batches · transfers · chain (SHA-256)<br/>integrity · QR (qrcode) · audit"]
  end
  subgraph Data["Data layer (hosted PostgreSQL)"]
    DB[("PostgreSQL<br/>users · products · batches · custody_transfers<br/>custody_events (append-only hash chain)<br/>product_movements · integrity_checks · audit_logs")]
  end
  Consumer(("Consumer<br/>(no login)")) -->|scan QR /trace/:id| UI
  Participant(("Farmer · Distributor<br/>Retailer · Admin")) -->|JWT session| UI
  UI -->|HTTPS JSON, Bearer JWT| API --> SVC -->|parameterised SQL, transactions| DB
```

There is **no decentralised blockchain**. Integrity comes from SHA-256 hash-linked custody events stored in a
centralised PostgreSQL database (see Section 4).

## 2. Repository layout

```
farmchain-trace/
├── client/                      React frontend (Vite build)
│   ├── src/api/                 http.js (fetch wrapper + JWT) and services.js (one function per endpoint)
│   ├── src/context/             AuthContext (session state), ToastContext (notifications)
│   ├── src/hooks/               useAsync (loading/error/reload), useDebounce
│   ├── src/routes/              ProtectedRoute (RequireAuth / RequireRole / GuestOnly), role navigation
│   ├── src/layouts/             PublicLayout, DashboardLayout (role-aware sidebar)
│   ├── src/components/ui/       design system: buttons, inputs, cards, modals, badges, tables, icons
│   ├── src/components/batch/    BatchTable, BatchForm, action modals (transfer, accept/reject, movement, availability)
│   ├── src/components/trace/    CustodyTimeline, IntegrityPanel
│   ├── src/components/qr/       QrCard (download/print), QrScanner (html5-qrcode)
│   ├── src/pages/public/        Landing, About, How It Works, Scan, Trace, Login, Register, 404
│   ├── src/pages/app/           Dashboard, Profile, batch list/detail, transfers
│   ├── src/pages/farmer/        Products, New batch
│   ├── src/pages/distributor/   Inventory, Movements, Availability, QR codes (shared with retailer)
│   └── src/pages/admin/         Users, Products, Audit logs, Integrity
├── server/                      Express API
│   ├── src/config/              env.js (validated config), db.js (pg pool + withTransaction)
│   ├── src/db/                  migrations/*.sql, migrate.js, createAdmin.js, seedDemo.js, tamperDemo.js
│   ├── src/middleware/          auth (JWT + roles), validate, rateLimit, errorHandler
│   ├── src/routes/              REST route table
│   ├── src/controllers/         HTTP <-> service translation
│   ├── src/services/            business logic (chain.service.js = hash chain + verification)
│   ├── src/repositories/        all SQL (parameterised)
│   ├── src/validators/          express-validator rules
│   ├── src/utils/               canonical JSON, ids, ApiError, constants, pagination
│   └── tests/                   Jest + Supertest
├── docs/                        project documentation
└── render.yaml                  Render blueprint (API + PostgreSQL)
```

## 3. Request lifecycle (backend)

```
HTTP request
  → helmet (security headers) → CORS allow-list → JSON body parser (100 kB limit)
  → rate limiter (auth & public endpoints)
  → authenticate (verify JWT, reload user from DB, reject non-ACTIVE accounts)
  → authorize(...roles)          role-based access control
  → validate(rules)              express-validator; body replaced by validated fields only
  → controller                   calls one service function
  → service                      business rules + ownership checks; multi-step writes in withTransaction()
  → repository                   parameterised SQL
  → errorHandler                 ApiError / PostgreSQL errors → safe JSON { success:false, message, errors? }
```

All responses use the envelope `{ success: boolean, message?: string, data?: any, errors?: {field: message} }`.

## 4. Hash-linked custody chain

Every state-changing action on a batch appends one row to `custody_events`:

| Event type | Written when | Custody change |
|---|---|---|
| `BATCH_REGISTERED` | farmer registers a batch (genesis) | → farmer |
| `BATCH_UPDATED` | farmer corrects details before any transfer | — |
| `TRANSFER_REQUESTED` | custodian requests a transfer | — |
| `TRANSFER_ACCEPTED` | intended recipient accepts | sender → recipient |
| `TRANSFER_REJECTED` | intended recipient rejects | — |
| `TRANSFER_CANCELLED` | sender withdraws a pending request | — |
| `MOVEMENT_RECORDED` | distributor records movement/location | — |
| `AVAILABILITY_UPDATED` | retailer changes availability | — |
| `QR_GENERATED` | retailer issues the consumer QR code | — |

**Hash computation** (`server/src/services/hash.service.js`):

```
payload = {
  batchId, sequenceNo, eventType, actorId, previousCustodianId, newCustodianId,
  transferId, eventData, eventTimestamp (ISO-8601, ms), previousHash
}
event_hash = SHA-256( canonicalJSON(payload) )        // keys sorted at every depth
previous_hash(event #1) = "000…000" (64 zeros, genesis)
previous_hash(event #n) = event_hash(event #n-1)
```

Canonical JSON makes hashing deterministic regardless of key order (PostgreSQL JSONB re-orders keys).
Timestamps are generated in Node with millisecond precision and stored as `TIMESTAMPTZ(3)`, so the
stored value hashes identically.

**Appending safely** (`chain.service.appendEvent`): always called inside a transaction after
`SELECT … FROM batches … FOR UPDATE`. It writes the event and advances `batches.event_count` and
`batches.chain_head_hash`, guarded by `WHERE event_count = <expected>`. `UNIQUE(batch_id, sequence_no)` is a
final safety net. A database trigger rejects every `UPDATE`/`DELETE` on `custody_events`.

**Verification** (`chain.service.verifyChainData`) implements Section 9 of the proposal:

1. retrieve events in chronological (sequence) order;
2. check sequence numbers are exactly 1…n;
3. validate each `previous_hash` against the previous event's stored hash (genesis for #1);
4–5. recalculate every hash and compare with the stored hash;
6. check `batches.event_count` and `batches.chain_head_hash` against the last event;
7. *(extension)* check the current `batches` row (origin, quantity, custodian, stage, availability) matches the
   state derived from the chain — so direct edits of the batch table are detected too.

The result is `PASS` or `FAIL` with a list of issues (`HASH_MISMATCH`, `BROKEN_LINK`, `SEQUENCE_MISMATCH`,
`EVENT_COUNT_MISMATCH`, `HEAD_HASH_MISMATCH`, `RECORD_MISMATCH`, `CUSTODIAN_MISMATCH`, …).

> **Limitation (shown in the UI):** hash-linked records detect modification of stored records. They do not prove
> physical product authenticity or the accuracy of data originally entered.

## 5. Transfer workflow and consistency

```mermaid
stateDiagram-v2
  [*] --> PENDING: current custodian requests (TRANSFER_REQUESTED)
  PENDING --> ACCEPTED: intended recipient accepts → custody changes (TRANSFER_ACCEPTED)
  PENDING --> REJECTED: intended recipient rejects → custody unchanged (TRANSFER_REJECTED)
  PENDING --> CANCELLED: sender cancels → custody unchanged (TRANSFER_CANCELLED)
```

Rules enforced in `transfer.service.js` (and backed by DB constraints):

- Only the **current custodian** may request; only Farmer → Distributor and Distributor → Retailer.
- The recipient must exist, have the correct role and be `ACTIVE`; no self-transfers.
- **One pending transfer per batch** — partial unique index `transfers_one_pending_per_batch`.
- Accept/reject only by the **intended recipient**; cancel only by the sender.
- Acceptance updates transfer status, batch custodian, stage, availability, hash chain and audit log in **one
  transaction**; any failure rolls everything back (verified by an automated test).
- Lock order is always batch → transfer to avoid deadlocks.

## 6. Security design

| Concern | Implementation |
|---|---|
| Passwords | bcrypt (cost 12 by default); never returned by the API |
| Authentication | signed JWT (HS256, issuer check, 8 h expiry), `Authorization: Bearer` header |
| Session revocation | user reloaded on every request; suspended users are rejected immediately |
| Authorization | `authorize()` role guard + ownership/custodian checks inside services |
| Admin accounts | cannot self-register; created with `npm run create-admin` (credentials from env/prompt) |
| Input validation | express-validator on every write; mass-assignment protection (only validated fields pass) |
| SQL injection | 100% parameterised queries |
| Brute force | rate limits on login/register and public endpoints |
| Headers / CORS | helmet; CORS restricted to `CLIENT_URL` |
| Public data | trace API returns organisation names, roles and locations only — no emails, phones, internal IDs |
| Enumeration | public trace IDs are 96-bit random values; batch UUIDs are never exposed publicly |
| Error leakage | generic 500 messages in production; details logged server-side |
| Secrets | `.env` files are git-ignored; only `*.example` files are committed |

## 7. Frontend architecture

- **Routing:** `/`, `/about`, `/how-it-works`, `/scan`, `/trace/:traceId` (public) · `/login`, `/register` ·
  `/app/**` (protected by `RequireAuth`, per-role pages by `RequireRole`).
- **State:** `AuthContext` stores the user; the JWT lives in `localStorage`. A global `auth:expired` event
  (dispatched on any 401) logs the user out.
- **Data fetching:** `useAsync(loader, deps)` gives `{data, loading, error, reload}`; every page has loading,
  empty and error states.
- **Feedback:** toasts for success/error, confirmation dialogs for logout, suspensions, role changes, product
  deactivation and every custody decision (accept/reject/cancel).
- **Responsive:** tables collapse into cards below `md`/`lg`; sidebar becomes a drawer below `lg`.
