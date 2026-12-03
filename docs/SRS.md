# Software Requirements Specification — FarmChain Trace

Version 1.0 · 2026-12-01 · Team: Tahsin, Joya · Daffodil International University

## 1. Introduction

### 1.1 Purpose
This SRS specifies the functional and non-functional requirements of FarmChain Trace, a web-based farm-to-table
agricultural supply chain traceability platform, as defined by the approved project proposal
([PROJECT_PROPOSAL.md](PROJECT_PROPOSAL.md)).

### 1.2 Scope
The system registers agricultural product batches, transfers custody between farmers, distributors and retailers
through accept/reject requests, records movement and availability, issues QR codes, and lets consumers view a
product's history and an integrity verification result without logging in. Integrity relies on SHA-256
hash-linked custody records in a centralised PostgreSQL database.

**Out of scope** (proposal §14): decentralised blockchain, GPS/IoT tracking, ML anomaly detection, payments,
native mobile apps, multilingual UI.

### 1.3 Definitions
| Term | Meaning |
|---|---|
| Batch | A quantity of one agricultural product from one harvest |
| Custodian | The participant currently responsible for a batch |
| Custody event | An append-only record of an action on a batch |
| Hash chain | Custody events where each stores the SHA-256 hash of the previous event |
| Trace code | Random public identifier of a batch, encoded in its QR code |

## 2. Overall description

### 2.1 User classes
| Actor | Account | Description |
|---|---|---|
| Farmer | yes | Registers products and batches; starts transfers |
| Distributor | yes | Receives batches from farmers; records movement; forwards to retailers |
| Retailer | yes | Receives batches; manages availability; generates QR codes |
| Consumer | **no** | Scans QR / enters trace code; views public history |
| Administrator | yes (created by script) | Manages users; monitors batches, transfers, activity and integrity |

### 2.2 Operating environment
Modern browsers (Chrome, Edge, Firefox, Safari) on desktop, tablet and mobile; Node.js 20+; PostgreSQL 13+.
Camera scanning requires HTTPS (or localhost).

### 2.3 Constraints & assumptions
Technology stack fixed by the proposal (React, Tailwind, Express, PostgreSQL, JWT, bcrypt, SHA-256, qrcode,
html5-qrcode). Data accuracy depends on authorised users.

## 3. Use-case model

```mermaid
flowchart LR
  F([Farmer]):::actor
  D([Distributor]):::actor
  R([Retailer]):::actor
  C([Consumer]):::actor
  A([Administrator]):::actor

  subgraph System[FarmChain Trace]
    UC1(Register / log in)
    UC2(Manage profile)
    UC3(Manage product catalogue)
    UC4(Register batch)
    UC5(Correct batch details)
    UC6(Request custody transfer)
    UC7(Accept / reject transfer)
    UC8(Cancel pending transfer)
    UC9(Record movement & location)
    UC10(Manage availability)
    UC11(Generate QR code)
    UC12(View custody history)
    UC13(Verify integrity)
    UC14(Scan QR / enter trace code)
    UC15(View public trace page)
    UC16(Manage users & roles)
    UC17(Monitor batches & transfers)
    UC18(Review audit logs)
    UC19(Verify all batches)
  end

  F --- UC1 & UC2 & UC3 & UC4 & UC5 & UC6 & UC8 & UC12 & UC13
  D --- UC1 & UC2 & UC7 & UC6 & UC8 & UC9 & UC12 & UC13
  R --- UC1 & UC2 & UC7 & UC10 & UC11 & UC12 & UC13
  C --- UC14 & UC15
  A --- UC1 & UC2 & UC16 & UC17 & UC18 & UC19 & UC12 & UC13
  UC14 -. includes .-> UC15
  UC15 -. includes .-> UC13
  classDef actor fill:#d8f3e1,stroke:#1f7a4f,color:#14412e
```

### Key use-case descriptions

**UC4 Register batch** — *Actor:* Farmer. *Pre:* logged in, has an active product. *Main flow:* select product →
enter quantity, unit, harvest date, farm, origin → submit → system validates, generates batch code and trace code,
writes genesis custody event (hash), audit log. *Alt:* invalid input → field errors; future harvest date → rejected.

**UC6 Request custody transfer** — *Actor:* Farmer/Distributor. *Pre:* actor is the current custodian, no pending
transfer. *Flow:* choose recipient of the next role → optional note → system creates PENDING transfer and
`TRANSFER_REQUESTED` event. *Alt:* wrong recipient role / inactive recipient / pending exists → error.

**UC7 Accept / reject transfer** — *Actor:* intended recipient. *Flow (accept):* confirm → in one transaction:
transfer ACCEPTED, custodian and stage updated, `TRANSFER_ACCEPTED` event. *Flow (reject):* optional reason →
transfer REJECTED, `TRANSFER_REJECTED` event, custody unchanged. *Alt:* not the recipient → 403; already
responded → 409; any failure → full rollback.

**UC11 Generate QR code** — *Actor:* Retailer holding the batch. *Flow:* generate → QR encoding
`PUBLIC_APP_URL/trace/<traceCode>`; first generation adds `QR_GENERATED` event; download PNG/SVG or print.

**UC15 View public trace page** — *Actor:* Consumer. *Flow:* open trace URL → product, origin, harvest, farmer,
current holder, availability, chronological timeline and PASS/FAIL integrity result with limitation statement.

**UC19 Verify all batches** — *Actor:* Administrator. *Flow:* run → every chain verified, results stored,
failures listed with issues.

## 4. Data flow diagrams

### Level 0 (context)

```mermaid
flowchart LR
  F[Farmer] -- batch data, transfer requests --> S((FarmChain Trace))
  D[Distributor] -- accept/reject, movements, transfers --> S
  R[Retailer] -- accept/reject, availability, QR requests --> S
  A[Administrator] -- user/status/role changes, verification requests --> S
  C[Consumer] -- trace code --> S
  S -- dashboards, batch & transfer status --> F & D & R
  S -- QR codes --> R
  S -- reports, audit logs, integrity results --> A
  S -- product history + integrity result --> C
```

### Level 1

```mermaid
flowchart TB
  F[Farmer]; D[Distributor]; R[Retailer]; C[Consumer]; A[Administrator]
  P1((1.0 Authenticate &<br/>authorise))
  P2((2.0 Manage products<br/>& batches))
  P3((3.0 Manage custody<br/>transfers))
  P4((4.0 Record movement<br/>& availability))
  P5((5.0 Hash chain<br/>append & verify))
  P6((6.0 QR & public<br/>traceability))
  P7((7.0 Administration<br/>& monitoring))
  DS1[(D1 users)]; DS2[(D2 products / batches)]; DS3[(D3 custody_transfers)]
  DS4[(D4 custody_events)]; DS5[(D5 product_movements)]; DS6[(D6 audit_logs / integrity_checks)]

  F & D & R & A -- credentials --> P1 <--> DS1
  F -- product, batch details --> P2 <--> DS2
  F & D -- transfer request --> P3
  D & R -- accept / reject --> P3 <--> DS3
  P3 -- custodian update --> DS2
  D -- movement --> P4 --> DS5
  R -- availability --> P4 --> DS2
  P2 & P3 & P4 & P6 -- event --> P5 <--> DS4
  R -- generate QR --> P6
  C -- trace code --> P6
  P6 -- read --> DS2
  P6 -- verify --> P5
  P6 -- history + result --> C
  A -- manage / monitor --> P7 <--> DS1
  P7 -- read --> DS2 & DS3 & DS6
  P1 & P2 & P3 & P4 & P7 -- activity --> DS6
```

## 5. Functional requirements

| ID | Requirement | Acceptance criterion |
|---|---|---|
| FR-001 | User registration | Farmer/Distributor/Retailer can register with validated data; duplicate email rejected; admin role not self-assignable |
| FR-002 | User authentication | Valid credentials return a signed JWT; invalid credentials return a generic error; suspended/pending accounts cannot log in |
| FR-003 | Role-based authorization | Every protected endpoint and page restricts by role and ownership |
| FR-004 | Batch registration | Farmer registers batch with product, quantity, unit, harvest date, origin; unique batch code + genesis event created |
| FR-005 | Batch information management | List/filter/search/detail; corrections only before first transfer request, recorded in chain |
| FR-006 | Transfer request | Only current custodian; Farmer→Distributor, Distributor→Retailer; one pending per batch |
| FR-007 | Accept / reject | Only intended recipient; reject never changes custody |
| FR-008 | Current custodian | Changes only on acceptance, atomically |
| FR-009 | Movement information | Distributor in custody records movement type, location, note |
| FR-010 | Availability | Retailer in custody sets status and quantity (≤ batch quantity) |
| FR-011 | QR generation | Retailer in custody generates QR for the trace URL; downloadable/printable |
| FR-012 | QR scanning | Camera or image scan and manual code entry open the trace page |
| FR-013 | Public traceability | Trace page without login; no private data exposed |
| FR-014 | Chronological history | All events shown in sequence order with actor, time, details, hashes |
| FR-015 | SHA-256 generation | Each event hashed over canonical JSON including previous hash |
| FR-016 | Integrity verification | Sequence, links, hashes, head hash/count and record consistency checked; PASS/FAIL with issues |
| FR-017 | User management | Admin approves/suspends/reactivates and changes roles with safeguards |
| FR-018 | Activity monitoring | Audit log of significant actions; admin views batches, transfers, integrity results |

## 6. Non-functional requirements

| Category | Requirement | How it is met |
|---|---|---|
| Security | Secure password storage | bcrypt cost 12 |
| Security | Signed tokens | JWT HS256 with issuer and expiry |
| Security | RBAC | middleware + service checks, tested |
| Security | Parameterised queries | all SQL in repositories uses placeholders |
| Security | Protected configuration | environment variables; `.env` git-ignored |
| Performance | Efficient APIs | indexed queries, pagination; trace page = 2 queries + in-memory verification |
| Reliability | No partial updates | transactions with row locks; rollback tested |
| Reliability | Consistent history | append-only trigger, FK `RESTRICT`, unique sequence numbers |
| Usability | Simple, consistent UI | shared design system, role sidebars, confirmations, toasts, empty/error states |
| Compatibility | Responsive, modern browsers | Tailwind responsive layouts, tested at 390 px and 1366 px |
| Scalability | Future expansion | layered architecture, migration-based schema |
