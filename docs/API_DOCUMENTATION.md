# API Documentation — FarmChain Trace

Base URL: `http://localhost:5000/api` (development) · `https://<your-api>.onrender.com/api` (production)

## Conventions

- JSON request/response bodies. Authenticated requests send `Authorization: Bearer <JWT>`.
- Success: `{ "success": true, "message"?: string, "data": ... }`
- Error: `{ "success": false, "message": string, "errors"?: { "<field>": "<message>" } }`
- Paginated lists return `data: { items: [...], pagination: { page, limit, total, totalPages } }` and accept
  `?page=1&limit=20&q=search`.

| Status | Meaning |
|---|---|
| 200 / 201 | OK / created |
| 400 | malformed request or invalid identifier |
| 401 | missing, invalid or expired token; inactive account |
| 403 | authenticated but not permitted (wrong role, not the custodian/recipient) |
| 404 | not found (also used when a resource exists but is not visible to the caller, and for unknown routes) |
| 409 | conflict (duplicate email, pending transfer exists, already responded, …) |
| 422 | validation failed (`errors` contains field messages) |
| 429 | rate limit exceeded (login: 10 **failed** attempts per account+IP per 15 min; register: 30 per IP per hour; public: 60 per IP per minute) |

Roles: **F** = Farmer, **D** = Distributor, **R** = Retailer, **A** = Admin, **Public** = no login.

---

## Public (no authentication)

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness check |
| GET | `/public/stats` | Counts for the landing page (`batches, events, farmers, partners, transfers`) |
| GET | `/public/trace/:traceId` | Full consumer traceability record |
| GET | `/public/trace/:traceId/verify` | Re-run the hash-chain integrity verification |

`GET /public/trace/:traceId` → `data`:

```json
{
  "product": { "batchCode": "FCT-2026-000001", "productName": "Boro Rice", "category": "Grain", "variety": "BRRI dhan28",
               "quantity": "1200.00", "unit": "KG", "harvestDate": "2026-11-19", "originFarm": "...", "originLocation": "...",
               "status": "WITH_RETAILER", "availabilityStatus": "LOW_STOCK", "availableQuantity": "150.00", "registeredAt": "..." },
  "farmer": { "name": "Karim Agro Farm", "location": "Bogura Sadar, Bogura" },
  "currentHolder": { "name": "Fresh Basket Superstore", "role": "RETAILER", "location": "Dhanmondi, Dhaka" },
  "timeline": [ { "sequenceNo": 1, "eventType": "BATCH_REGISTERED", "title": "...", "description": "...", "timestamp": "...",
                  "actor": { "name": "...", "role": "FARMER", "location": "..." }, "details": { ... },
                  "previousHash": "000…", "eventHash": "a41f…" } ],
  "verification": { "result": "PASS", "message": "...", "eventsChecked": 9, "checks": [ { "step": "1", "name": "...", "passed": true } ],
                    "issues": [], "headHash": "...", "verifiedAt": "...", "disclaimer": "..." }
}
```

No emails, phone numbers, internal user IDs or batch UUIDs are included.

---

## Authentication

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `fullName, email, password, role (FARMER\|DISTRIBUTOR\|RETAILER), organizationName?, phone?, location?` | 201 → `{ user, token }`. `token` is `null` when `REQUIRE_ADMIN_APPROVAL=true` (account PENDING). ADMIN cannot self-register. |
| POST | `/auth/login` | `email, password` | → `{ user, token }`. 401 for bad credentials (generic message), 403 for pending/suspended accounts. |
| GET | `/auth/me` | — | Current user |

Password rule: 8–72 characters, at least one letter and one number.

## Profile & dashboard (any authenticated role)

| Method | Path | Body / query | Notes |
|---|---|---|---|
| GET | `/profile` | — | Own profile |
| PUT | `/profile` | `fullName, organizationName?, phone?, location?` | |
| PUT | `/profile/password` | `currentPassword, newPassword` | |
| GET | `/dashboard` | — | Role-specific statistics and recent items |
| GET | `/users/recipients?q=` | — | **F, D** — active users of the next role in the chain (no emails returned) |

## Products (farmer catalogue)

| Method | Path | Roles | Body / query |
|---|---|---|---|
| GET | `/products` | F (own), A (all) | `q, active=true\|false, farmerId (admin), page, limit` |
| POST | `/products` | F | `name, category, variety?, description?` |
| GET | `/products/:id` | F (own), A | |
| PUT | `/products/:id` | F (own) | same as POST |
| PATCH | `/products/:id/status` | F (own), A | `isActive: boolean` |

## Batches

| Method | Path | Roles | Description |
|---|---|---|---|
| GET | `/batches` | all | Visible batches. Query: `scope=all\|current\|history, status, availability, q, page, limit`. F: own batches · D/R: batches they hold or handled · A: all |
| POST | `/batches` | F | Register: `productId, quantity, unit, harvestDate (YYYY-MM-DD, not future), originFarm, originLocation, notes?` → creates genesis event |
| GET | `/batches/:id` | participants, A | Batch detail incl. farmer, current custodian, pending transfer |
| PUT | `/batches/:id` | F (owner) | Correct `quantity, unit, harvestDate, originFarm, originLocation, notes` — only at farm before any transfer request; adds `BATCH_UPDATED` event |
| GET | `/batches/:id/events` | participants, A | Full custody timeline incl. hashes and event data |
| GET | `/batches/:id/verify` | participants, A | Integrity verification (stored in `integrity_checks`) |
| GET | `/batches/:id/movements` | participants, A | Movement records |
| POST | `/batches/:id/movements` | D (custodian) | `movementType (PICKED_UP\|IN_TRANSIT\|AT_WAREHOUSE\|OUT_FOR_DELIVERY\|DELIVERED), location, note?` |
| PATCH | `/batches/:id/availability` | R (custodian) | `availabilityStatus (IN_STOCK\|LOW_STOCK\|OUT_OF_STOCK), availableQuantity?, note?` |
| POST | `/batches/:id/qr` | R (custodian) | Generate (idempotent) → `{ traceUrl, publicTraceId, dataUrl (PNG), svg, generatedAt }` |
| GET | `/batches/:id/qr` | participants, A | Retrieve an already generated QR code |

## Custody transfers

| Method | Path | Roles | Description |
|---|---|---|---|
| GET | `/transfers` | all | `direction=incoming\|outgoing\|all, status, batchId, q, page, limit` (A sees all) |
| GET | `/transfers/:id` | sender, recipient, A | |
| POST | `/transfers` | F, D | `batchId, toUserId, note?` — caller must be current custodian; F→Distributor, D→Retailer; one pending per batch |
| POST | `/transfers/:id/accept` | D, R (intended recipient) | `note?` — custody changes atomically |
| POST | `/transfers/:id/reject` | D, R (intended recipient) | `reason?` — custody unchanged |
| POST | `/transfers/:id/cancel` | F, D (sender) | `reason?` |

## Administration (A only)

| Method | Path | Description |
|---|---|---|
| GET | `/admin/users` | `role, status, q, page, limit` |
| PATCH | `/admin/users/:id/status` | `status: PENDING\|ACTIVE\|SUSPENDED` (not own account) |
| PATCH | `/admin/users/:id/role` | `role` — only for users without custody records; last admin cannot be demoted |
| GET | `/admin/audit-logs` | `action, entityType, q, from, to, page, limit` (+ list of distinct actions) |
| GET | `/admin/integrity-checks` | `result=PASS\|FAIL, batchId, page, limit` |
| POST | `/admin/integrity/verify-all` | Verify every batch → `{ totalBatches, passed, failed, failedBatches[] }` |

Admins also use `GET /batches`, `/batches/:id`, `/batches/:id/events`, `/transfers` and `/products` for monitoring.

## Example session (curl)

```bash
API=http://localhost:5000/api
TOKEN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"farmer1@demo.farmchain.local","password":"<DEMO_PASSWORD>"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.token')
curl -s $API/batches -H "Authorization: Bearer $TOKEN"
```
