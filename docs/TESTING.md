# Testing Documentation — FarmChain Trace

## 1. Strategy

| Level | Tool | Scope |
|---|---|---|
| Unit | Jest | canonical JSON, SHA-256 hashing, chain verification logic (pure functions) |
| Integration / API | Jest + Supertest + real PostgreSQL test database | every endpoint group, permissions, transactions, concurrency, tampering |
| End-to-end (UI) | Playwright (Chromium) against the running frontend + API + PostgreSQL | full Farmer → Distributor → Retailer → Consumer → Admin workflow, desktop and mobile viewports |
| Build | Vite production build | the frontend compiles without errors |

The API tests run against a **separate database** (`.env.test`, name must contain `test`); `globalSetup` applies
the migrations and each suite truncates all tables first. Nothing is mocked except one deliberate failure
injection used to prove transaction rollback.

## 2. Running the tests

```bash
cd server
cp .env.test.example .env.test   # point DATABASE_URL at an empty *test* database
npm test
```

## 3. Latest results

Run on 2026-12-01 (Node 22, PostgreSQL 16) after the audit fixes: **5 suites, 63 tests, 63 passed, 0 failed.**

### hashChain.unit.test.js (12)
| # | Test | Result |
|---|---|---|
| 1 | Canonical JSON is independent of key insertion order | PASS |
| 2 | Dates serialised as ISO strings, undefined keys omitted | PASS |
| 3 | Non-finite numbers rejected | PASS |
| 4 | SHA-256 of "abc" equals the standard test vector | PASS |
| 5 | Same event → same hash; any field change → different hash | PASS |
| 6 | Genesis links to the zero hash, each event to its predecessor | PASS |
| 7 | Untouched chain passes all checks | PASS |
| 8 | Modified event data detected (HASH_MISMATCH) | PASS |
| 9 | Deleted event detected (sequence gap, broken link, count mismatch) | PASS |
| 10 | Forged event with recomputed hash detected via the next link | PASS |
| 11 | Forged chain head and forged custodian detected | PASS |
| 12 | Empty chain fails | PASS |

### auth.test.js (13)
| # | Test | Result |
|---|---|---|
| 1 | Register farmer, JWT returned, no password data in response | PASS |
| 2 | Password stored as bcrypt hash, never plain text | PASS |
| 3 | Duplicate email rejected (case-insensitive) → 409 | PASS |
| 4 | Weak password / invalid fields → 422 with field errors | PASS |
| 5 | Self-registration as ADMIN rejected | PASS |
| 6 | Unexpected fields (`status`) ignored — mass-assignment protection | PASS |
| 7 | Login with correct credentials | PASS |
| 8 | Wrong password → 401 generic message | PASS |
| 9 | Unknown email → same 401 generic message | PASS |
| 10 | `/auth/me` with valid token | PASS |
| 11 | Missing, malformed and forged (wrong secret) tokens → 401 | PASS |
| 12 | Suspended account: existing token rejected, login → 403 | PASS |
| 13 | Profile update and password change (wrong current password rejected) | PASS |

### workflow.test.js (26)
| # | Test | Result |
|---|---|---|
| 1 | Only farmers can create products and batches | PASS |
| 2 | Non-admins cannot reach admin endpoints | PASS |
| 3 | Retailers cannot initiate transfers; farmers cannot accept | PASS |
| 4 | Product + batch registration creates genesis event (sequence 1, zero previous hash) | PASS |
| 5 | Validation: future harvest date, negative quantity, bad unit, another farmer's product | PASS |
| 6 | Batch retrieval restricted to participants | PASS |
| 7 | Farmer correction before transfer is hash-chained; locked after a transfer request | PASS |
| 8 | Request → reject (custody unchanged) → request → accept (custody changes); no double response | PASS |
| 9 | Duplicate active transfer requests prevented | PASS |
| 10 | Unauthorized transfers blocked (non-custodian, wrong role, self, wrong recipient, non-holding distributor) | PASS |
| 11 | Sender cancels pending request; custody unchanged | PASS |
| 12 | **Failure injected mid-acceptance → full rollback** (transfer still PENDING, custodian/chain unchanged) | PASS |
| 13 | Three concurrent acceptances → exactly one 200, two 409; chain still PASS | PASS |
| 14 | Two concurrent transfer requests → one 201, one 409 | PASS |
| 15 | Transfer listings scoped to participant; recipient list exposes no emails | PASS |
| 16 | Distributor movement records; other distributors blocked; validation | PASS |
| 17 | Batch arrives at retailer IN_STOCK with full quantity | PASS |
| 18 | Availability validation and permissions | PASS |
| 19 | Only holding retailer generates QR; PNG + SVG; idempotent (one QR event) | PASS |
| 20 | QR cannot be generated before batch reaches a retailer | PASS |
| 21 | Public trace works without login, full timeline, PASS, no emails/phones/internal IDs | PASS |
| 22 | Unknown / malformed trace codes → 404 / 422 | PASS |
| 23 | **Direct DB edit of an event detected** (HASH_MISMATCH) and logged for admins | PASS |
| 24 | Deleted event and forged custodian detected | PASS |
| 25 | Append-only trigger blocks UPDATE and DELETE | PASS |
| 26 | Admin verify-all reports exactly the tampered batches | PASS |

### admin.test.js (8)
| # | Test | Result |
|---|---|---|
| 1 | List and filter users; no password hashes exposed | PASS |
| 2 | Suspend/reactivate; cannot change own status; invalid status → 422 | PASS |
| 3 | Role change allowed without custody history, blocked with it | PASS |
| 4 | Suspended recipients cannot receive transfers | PASS |
| 5 | Admin views all batches, events, transfers, products; deactivates product | PASS |
| 6 | Audit logs record activities; filter by action | PASS |
| 7 | Role-specific dashboard statistics | PASS |
| 8 | Public landing stats contain only counts | PASS |

### approval.test.js (4) — added by the technical audit
| # | Test | Result |
|---|---|---|
| 1 | With `REQUIRE_ADMIN_APPROVAL=true`: account PENDING, no token, login blocked until an admin activates it | PASS |
| 2 | Unknown API routes → 404 (anonymous and authenticated); protected routes still 401 | PASS |
| 3 | Five public views of a tampered batch store exactly one FAIL record (de-duplication) | PASS |
| 4 | API refuses to start in production without `CLIENT_URL` | PASS |

Additional audit checks (scripts not part of `npm test`): a 120-request role × endpoint permission matrix, a
Playwright sweep of every route for every role on desktop and mobile (no runtime errors, no page overflow), and a
live check of the login rate limiter (successful logins never limited; 11th wrong password → 429; other accounts
unaffected). See [AUDIT_REPORT.md](AUDIT_REPORT.md).

## 4. End-to-end UI test (Playwright)

Script: `scripts/e2e.js`. Executed against `vite` (5173) + API (5000) + PostgreSQL with demo data. All steps passed with **no browser
console or page errors**:

1. Landing page renders with live statistics from the API.
2. New farmer registers through the form and lands on the farmer dashboard.
3. Farmer creates a product, triggers client-side validation, registers a batch.
4. Farmer verifies integrity (PASS) and sends a transfer request to a distributor.
5. Distributor logs in, accepts from *Incoming requests*, records an "In transit" movement, forwards to a retailer.
6. Retailer accepts, sets availability to *Low stock (120 kg)*, generates the QR code, verifies integrity (PASS).
7. Anonymous consumer opens `/trace/<code>`: "Custody record verified"; page source contains no emails.
8. Mobile (iPhone 13 viewport): trace page renders without horizontal overflow; manual code entry on `/scan` navigates to the trace page.
9. Admin: dashboard, *Verify all batches*, user list, audit logs, transfer monitoring.
10. Frontend role guard shows *Access denied* when an admin opens a farmer-only page.

Run it yourself (with both servers running, demo data seeded and an admin created):

```bash
E2E_DEMO_PASSWORD=<DEMO_PASSWORD> E2E_ADMIN_EMAIL=<admin email> E2E_ADMIN_PASSWORD=<admin password> node scripts/e2e.js ./e2e-shots
```

Requires Playwright (`npm i -D playwright && npx playwright install chromium` in a scratch folder, or a global install).

## 5. Manual test checklist (for demonstration)

| Area | Steps | Expected |
|---|---|---|
| QR scanning (camera) | Open `/scan` on a phone over HTTPS, scan a printed label | Opens the trace page |
| QR scanning (image) | `/scan` → "Scan an Image File" → choose a downloaded PNG label | Opens the trace page |
| Tamper demo | `npm run tamper-demo -- FCT-2026-000001`, reload the trace page | Red "Integrity check failed", event #1 highlighted |
| Restore | `npm run tamper-demo -- FCT-2026-000001 --restore` | PASS again |
| Session expiry | Suspend a logged-in user from the admin panel, then click anything as that user | User is logged out |
| Responsive | Resize from 360 px to desktop | Tables become cards; sidebar becomes a drawer |

## 6. Known limitations of the test suite

- Camera-based scanning cannot be automated in headless Chromium. The trace-code parsing and manual entry path
  on `/scan` are covered by the E2E test; decoding a QR from the camera or an image file is a manual test.
- Load/performance testing beyond the concurrency tests was not performed (outside the project workload).
