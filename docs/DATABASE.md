# Database Design — FarmChain Trace

PostgreSQL 13+ (developed and tested on PostgreSQL 16). The schema is created by
`server/src/db/migrations/001_initial_schema.sql`, applied with `npm run migrate`.

## 1. ER diagram

```mermaid
erDiagram
  USERS ||--o{ PRODUCTS : "farmer owns"
  USERS ||--o{ BATCHES : "farmer registers"
  USERS ||--o{ BATCHES : "is current custodian of"
  PRODUCTS ||--o{ BATCHES : "is harvested as"
  BATCHES ||--o{ CUSTODY_TRANSFERS : "is transferred by"
  USERS ||--o{ CUSTODY_TRANSFERS : "sends (from_user)"
  USERS ||--o{ CUSTODY_TRANSFERS : "receives (to_user)"
  BATCHES ||--o{ CUSTODY_EVENTS : "has hash chain"
  USERS ||--o{ CUSTODY_EVENTS : "acts in"
  CUSTODY_TRANSFERS ||--o{ CUSTODY_EVENTS : "is recorded by"
  BATCHES ||--o{ PRODUCT_MOVEMENTS : "moves via"
  CUSTODY_EVENTS ||--|| PRODUCT_MOVEMENTS : "anchors"
  USERS ||--o{ PRODUCT_MOVEMENTS : "records"
  BATCHES ||--o{ INTEGRITY_CHECKS : "is verified by"
  USERS ||--o{ INTEGRITY_CHECKS : "runs"
  USERS ||--o{ AUDIT_LOGS : "performs"

  USERS {
    uuid id PK
    varchar full_name
    varchar email UK
    varchar password_hash
    user_role role
    varchar organization_name
    varchar phone
    varchar location
    account_status status
    timestamptz last_login_at
    timestamptz created_at
  }
  PRODUCTS {
    uuid id PK
    uuid farmer_id FK
    varchar name
    varchar category
    varchar variety
    text description
    boolean is_active
  }
  BATCHES {
    uuid id PK
    varchar batch_code UK
    varchar public_trace_id UK
    uuid product_id FK
    uuid farmer_id FK
    uuid current_custodian_id FK
    varchar product_name
    numeric quantity
    batch_unit unit
    date harvest_date
    varchar origin_farm
    varchar origin_location
    batch_status status
    availability_status availability_status
    numeric available_quantity
    timestamptz qr_generated_at
    int event_count
    char64 chain_head_hash
  }
  CUSTODY_TRANSFERS {
    uuid id PK
    uuid batch_id FK
    uuid from_user_id FK
    uuid to_user_id FK
    transfer_status status
    varchar note
    varchar response_note
    timestamptz created_at
    timestamptz responded_at
  }
  CUSTODY_EVENTS {
    bigint id PK
    uuid batch_id FK
    int sequence_no
    custody_event_type event_type
    uuid actor_id FK
    uuid previous_custodian_id FK
    uuid new_custodian_id FK
    uuid transfer_id FK
    jsonb event_data
    timestamptz event_timestamp
    char64 previous_hash
    char64 event_hash UK
  }
  PRODUCT_MOVEMENTS {
    uuid id PK
    uuid batch_id FK
    bigint custody_event_id FK
    uuid recorded_by FK
    movement_type movement_type
    varchar location
    varchar note
  }
  INTEGRITY_CHECKS {
    bigint id PK
    uuid batch_id FK
    varchar result
    int events_checked
    jsonb issues
    varchar source
    uuid checked_by FK
  }
  AUDIT_LOGS {
    bigint id PK
    uuid actor_id FK
    varchar action
    varchar entity_type
    varchar entity_id
    jsonb details
    varchar ip_address
    timestamptz created_at
  }
```

## 2. Enumerated types

| Type | Values |
|---|---|
| `user_role` | FARMER, DISTRIBUTOR, RETAILER, ADMIN *(consumers never have accounts)* |
| `account_status` | PENDING, ACTIVE, SUSPENDED |
| `batch_unit` | KG, TON, PIECE, DOZEN, CRATE, SACK, LITRE |
| `batch_status` | AT_FARM, WITH_DISTRIBUTOR, WITH_RETAILER |
| `availability_status` | IN_STOCK, LOW_STOCK, OUT_OF_STOCK |
| `transfer_status` | PENDING, ACCEPTED, REJECTED, CANCELLED |
| `custody_event_type` | BATCH_REGISTERED, BATCH_UPDATED, TRANSFER_REQUESTED, TRANSFER_ACCEPTED, TRANSFER_REJECTED, TRANSFER_CANCELLED, MOVEMENT_RECORDED, AVAILABILITY_UPDATED, QR_GENERATED |
| `movement_type` | PICKED_UP, IN_TRANSIT, AT_WAREHOUSE, OUT_FOR_DELIVERY, DELIVERED |

## 3. Tables, keys and constraints

### users
- PK `id` (UUID). Unique index on `email` (stored lower-case, `CHECK (email = lower(email))`).
- `full_name` ≥ 2 characters. Index `(role, status)`.

### products — a farmer's product catalogue
- FK `farmer_id → users` (`ON DELETE RESTRICT`).
- Unique per farmer: `(farmer_id, lower(name), lower(coalesce(variety,'')))`.
- `is_active` — deactivated products cannot be used for new batches.

### batches
- `batch_code` UNIQUE (`FCT-YYYY-NNNNNN`, from sequence `batch_code_seq`).
- `public_trace_id` UNIQUE, random URL-safe text (what QR codes encode).
- FKs `product_id`, `farmer_id`, `current_custodian_id`.
- `product_name/category/variety` are an **intentional snapshot** at registration so later catalogue edits never
  rewrite history (the snapshot is also stored inside the genesis hash).
- `CHECK quantity > 0`, `CHECK available_quantity <= quantity`,
  `CHECK status = 'WITH_RETAILER' OR availability is NULL` (only retailers manage availability).
- `event_count`, `chain_head_hash` — cached head of the hash chain, verified against the events.

### custody_transfers
- FKs `batch_id`, `from_user_id`, `to_user_id`.
- `CHECK (from_user_id <> to_user_id)`; `CHECK ((status = 'PENDING') = (responded_at IS NULL))`.
- **Partial unique index** `transfers_one_pending_per_batch ON (batch_id) WHERE status = 'PENDING'` — the database
  itself prevents duplicate active transfer requests, even under concurrency.

### custody_events — append-only SHA-256 hash chain
- `UNIQUE (batch_id, sequence_no)`, `CHECK sequence_no >= 1`, `event_hash` UNIQUE.
- Hashes are checked to be 64 lower-case hex characters.
- `event_timestamp TIMESTAMPTZ(3)` — millisecond precision to match the hashed ISO timestamp.
- Trigger `custody_events_append_only` raises an exception on any UPDATE or DELETE.

### product_movements
- One row per distributor movement record; `custody_event_id` UNIQUE FK links it to the hash-chained
  `MOVEMENT_RECORDED` event, so movement data is tamper-evident.

### integrity_checks
- History of verification results (`PASS`/`FAIL`, issues JSON, source `ADMIN`/`USER`/`PUBLIC`, who ran it).
- Public checks are stored only when they fail, so administrators see every detected problem.

### audit_logs
- System activity (registrations, logins incl. failures, batch/transfer operations, admin changes,
  integrity runs) with actor, entity, JSON details and IP address. Indexed by time, actor and action.

## 4. Relationship summary

| Relationship | Cardinality | Delete rule |
|---|---|---|
| users → products (farmer) | 1 : N | RESTRICT |
| users → batches (farmer / current custodian) | 1 : N | RESTRICT |
| products → batches | 1 : N | RESTRICT |
| batches → custody_transfers | 1 : N | RESTRICT |
| batches → custody_events | 1 : N | RESTRICT |
| custody_transfers → custody_events | 1 : N (requested + accepted/rejected/cancelled) | RESTRICT |
| custody_events → product_movements | 1 : 0..1 | RESTRICT |
| batches → integrity_checks | 1 : N | RESTRICT |
| users → audit_logs / integrity_checks | 1 : N | SET NULL |

`RESTRICT` everywhere in the custody path means **historical records can never be removed by deleting a user or
batch** — users are suspended instead of deleted.

## 5. Transactions

| Operation | Statements executed atomically |
|---|---|
| Register batch | next batch code → insert batch → lock → genesis event → update chain head → audit log |
| Request transfer | lock batch → check pending → insert transfer → event → chain head → audit |
| Accept transfer | lock batch → lock transfer → set ACCEPTED → update custodian/stage/availability → event → chain head → audit |
| Reject / cancel | lock batch → lock transfer → set status → event → chain head → audit |
| Movement | lock batch → event → insert product_movement → chain head → audit |
| Availability / QR | lock batch → update batch → event → chain head → audit |
| Admin status / role change | lock user → checks → update → audit |

## 6. Migrations & seed scripts

| Command | Purpose |
|---|---|
| `npm run migrate` | apply new `migrations/*.sql` files (tracked in `schema_migrations`) |
| `npm run create-admin` | create an administrator from `ADMIN_NAME/ADMIN_EMAIL/ADMIN_PASSWORD` or interactive prompts |
| `npm run seed:demo` | optional demo data (requires `DEMO_PASSWORD`; refuses in production unless `--allow-production`) |
| `npm run tamper-demo -- <BATCH_CODE> [--restore]` | development-only demonstration of tampering detection |

Application functionality never depends on seed data.
