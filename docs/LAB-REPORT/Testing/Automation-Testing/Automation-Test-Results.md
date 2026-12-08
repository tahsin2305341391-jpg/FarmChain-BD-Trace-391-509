# Automation Test Results (Jest + Supertest)

- **Executed:** 08 Dec 2026 19:25 UTC (actual run date)
- **Environment:** Linux container, Node.js 22, PostgreSQL 16 (`farmchain_test` database), Jest 30, Supertest 7
- **Command:** `cd server && npm test -- --coverage`
- **Result:** 10/10 suites, 99/99 tests passed
- **Coverage (all files):** Statements 87.53 % · Branches 69.53 % · Functions 91.76 % · Lines 91.52 %
- **Evidence:** `jest-run-2026-12-08.png`, `jest-results.json`, `coverage-summary.txt`

| # | Suite | Test | Result | Duration (ms) |
|---|---|---|---|---|
| 1 | `tests/admin.test.js` | lists and filters users | Pass | 28 |
| 2 | `tests/admin.test.js` | activates / suspends accounts but not their own | Pass | 27 |
| 3 | `tests/admin.test.js` | changes roles only for users without custody history | Pass | 46 |
| 4 | `tests/admin.test.js` | suspended recipients cannot receive transfers | Pass | 46 |
| 5 | `tests/admin.test.js` | can view all batches, transfers, products and custody history | Pass | 68 |
| 6 | `tests/admin.test.js` | records system activity in audit logs | Pass | 11 |
| 7 | `tests/admin.test.js` | dashboard returns role-specific statistics | Pass | 25 |
| 8 | `tests/admin.test.js` | landing-page stats are public and contain only counts | Pass | 4 |
| 9 | `tests/approval.test.js` | new account is PENDING, gets no token and cannot log in until approved | Pass | 46 |
| 10 | `tests/approval.test.js` | unknown API routes return 404 for anonymous and authenticated callers | Pass | 14 |
| 11 | `tests/approval.test.js` | repeated public views of a tampered batch store only one FAIL record per window | Pass | 150 |
| 12 | `tests/approval.test.js` | the API refuses to start in production without CLIENT_URL | Pass | 33 |
| 13 | `tests/auth.test.js` | registers a farmer and returns a JWT without exposing the password hash | Pass | 18 |
| 14 | `tests/auth.test.js` | stores the password as a bcrypt hash, never in plain text | Pass | 1 |
| 15 | `tests/auth.test.js` | rejects a duplicate email (case-insensitive) | Pass | 5 |
| 16 | `tests/auth.test.js` | rejects weak passwords and invalid input with field errors | Pass | 4 |
| 17 | `tests/auth.test.js` | does not allow self-registration as ADMIN | Pass | 4 |
| 18 | `tests/auth.test.js` | ignores unexpected fields such as "status" (mass-assignment protection) | Pass | 10 |
| 19 | `tests/auth.test.js` | logs in with correct credentials | Pass | 10 |
| 20 | `tests/auth.test.js` | rejects a wrong password with a generic message | Pass | 7 |
| 21 | `tests/auth.test.js` | rejects an unknown email with the same generic message | Pass | 6 |
| 22 | `tests/auth.test.js` | GET /auth/me works with a valid token | Pass | 19 |
| 23 | `tests/auth.test.js` | protected endpoints reject missing, malformed and forged tokens | Pass | 8 |
| 24 | `tests/auth.test.js` | suspended accounts can no longer log in or use existing tokens | Pass | 31 |
| 25 | `tests/auth.test.js` | updates own profile and changes password | Pass | 33 |
| 26 | `tests/format.unit.test.js` | toDecimalString › formats numbers to two decimal places | Pass | 1 |
| 27 | `tests/format.unit.test.js` | toDecimalString › handles null and undefined | Pass | 0 |
| 28 | `tests/format.unit.test.js` | toDecimalString › handles empty strings | Pass | 0 |
| 29 | `tests/format.unit.test.js` | toDecimalString › throws error for invalid numbers | Pass | 2 |
| 30 | `tests/format.unit.test.js` | cleanString › trims whitespace | Pass | 1 |
| 31 | `tests/format.unit.test.js` | cleanString › returns null for empty values | Pass | 0 |
| 32 | `tests/format.unit.test.js` | clientIp › returns request IP | Pass | 0 |
| 33 | `tests/format.unit.test.js` | clientIp › returns socket IP when request IP is unavailable | Pass | 1 |
| 34 | `tests/format.unit.test.js` | clientIp › returns null when IP is unavailable | Pass | 0 |
| 35 | `tests/hashChain.unit.test.js` | is independent of key insertion order (deterministic) | Pass | 0 |
| 36 | `tests/hashChain.unit.test.js` | serialises dates as ISO strings and omits undefined keys | Pass | 1 |
| 37 | `tests/hashChain.unit.test.js` | rejects non-finite numbers | Pass | 5 |
| 38 | `tests/hashChain.unit.test.js` | produces a 64-char hex SHA-256 digest | Pass | 0 |
| 39 | `tests/hashChain.unit.test.js` | the same event always yields the same hash; any field change alters it | Pass | 2 |
| 40 | `tests/hashChain.unit.test.js` | genesis event links to the all-zero hash and each event links to its predecessor | Pass | 0 |
| 41 | `tests/hashChain.unit.test.js` | an untouched chain passes all checks | Pass | 1 |
| 42 | `tests/hashChain.unit.test.js` | detects modified event data (HASH_MISMATCH) | Pass | 1 |
| 43 | `tests/hashChain.unit.test.js` | detects a deleted event (sequence gap, broken link, count mismatch) | Pass | 1 |
| 44 | `tests/hashChain.unit.test.js` | detects a re-hashed forged event because the next link breaks | Pass | 1 |
| 45 | `tests/hashChain.unit.test.js` | detects a modified chain head and a forged custodian on the batch record | Pass | 1 |
| 46 | `tests/hashChain.unit.test.js` | an empty chain fails | Pass | 0 |
| 47 | `tests/middleware.test.js` | 404 Not Found › returns 404 for an unknown API route | Pass | 12 |
| 48 | `tests/middleware.test.js` | JSON body parsing › rejects malformed JSON with 400 | Pass | 6 |
| 49 | `tests/middleware.test.js` | JSON body parsing › rejects a request body larger than 100kb with 413 | Pass | 5 |
| 50 | `tests/middleware.test.js` | Authentication › rejects requests without authentication | Pass | 2 |
| 51 | `tests/middleware.test.js` | Authentication › rejects malformed authentication tokens | Pass | 3 |
| 52 | `tests/middleware.test.js` | Validation › returns 422 with field errors for invalid registration | Pass | 4 |
| 53 | `tests/middleware.test.js` | Validation › rejects an invalid product identifier | Pass | 19 |
| 54 | `tests/middleware.test.js` | Security headers › does not expose the Express powered-by header | Pass | 2 |
| 55 | `tests/middleware.test.js` | Security headers › includes Helmet security headers | Pass | 2 |
| 56 | `tests/middleware.test.js` | API response format › returns JSON for the API root | Pass | 2 |
| 57 | `tests/pagination.unit.test.js` | parsePagination › uses default values when no query is provided | Pass | 1 |
| 58 | `tests/pagination.unit.test.js` | parsePagination › parses valid page and limit | Pass | 0 |
| 59 | `tests/pagination.unit.test.js` | parsePagination › handles invalid page values safely | Pass | 0 |
| 60 | `tests/pagination.unit.test.js` | parsePagination › handles invalid limit values safely | Pass | 0 |
| 61 | `tests/pagination.unit.test.js` | parsePagination › caps limit at maximum | Pass | 0 |
| 62 | `tests/pagination.unit.test.js` | parsePagination › supports custom limits | Pass | 0 |
| 63 | `tests/pagination.unit.test.js` | parsePagination › prevents unsafe offsets | Pass | 1 |
| 64 | `tests/pagination.unit.test.js` | paginated › returns items and pagination metadata | Pass | 0 |
| 65 | `tests/pagination.unit.test.js` | paginated › returns at least one page for empty results | Pass | 0 |
| 66 | `tests/rateLimit.test.js` | Login limiter › allows requests below the login limit | Pass | 14 |
| 67 | `tests/rateLimit.test.js` | Registration limiter › allows requests below the registration limit | Pass | 9 |
| 68 | `tests/rateLimit.test.js` | Public API limiter › allows public requests below the rate limit | Pass | 6 |
| 69 | `tests/security.test.js` | UUID validation › rejects malformed product UUID | Pass | 20 |
| 70 | `tests/security.test.js` | UUID validation › rejects SQL injection in UUID parameter | Pass | 10 |
| 71 | `tests/security.test.js` | SQL injection protection › does not authenticate using SQL injection in email | Pass | 4 |
| 72 | `tests/security.test.js` | SQL injection protection › rejects SQL injection in registration email | Pass | 3 |
| 73 | `tests/security.test.js` | Cross-user access protection › prevents one farmer from modifying another farmer product | Pass | 32 |
| 74 | `tests/workflow.test.js` | only farmers can create products and batches | Pass | 11 |
| 75 | `tests/workflow.test.js` | non-admins cannot reach admin endpoints | Pass | 12 |
| 76 | `tests/workflow.test.js` | retailers cannot initiate transfers; farmers cannot accept them | Pass | 7 |
| 77 | `tests/workflow.test.js` | farmer creates a product and a batch; genesis custody event is created | Pass | 48 |
| 78 | `tests/workflow.test.js` | validates batch input (future harvest date, bad quantity, foreign product) | Pass | 34 |
| 79 | `tests/workflow.test.js` | batch retrieval is restricted to participants | Pass | 36 |
| 80 | `tests/workflow.test.js` | farmer can correct details before any transfer; the change is hash-chained | Pass | 49 |
| 81 | `tests/workflow.test.js` | full workflow: request -> reject (custody unchanged) -> request -> accept (custody changes) | Pass | 93 |
| 82 | `tests/workflow.test.js` | prevents duplicate active transfer requests | Pass | 31 |
| 83 | `tests/workflow.test.js` | blocks unauthorized transfers (non-custodian, wrong recipient role, self, wrong recipient accepting) | Pass | 50 |
| 84 | `tests/workflow.test.js` | sender can cancel a pending request; custody is unchanged | Pass | 46 |
| 85 | `tests/workflow.test.js` | a failure mid-acceptance rolls back the whole transaction (no partial update) | Pass | 46 |
| 86 | `tests/workflow.test.js` | concurrent acceptances: exactly one succeeds | Pass | 50 |
| 87 | `tests/workflow.test.js` | concurrent transfer requests: only one pending transfer is created | Pass | 28 |
| 88 | `tests/workflow.test.js` | transfer listings are scoped to the participant | Pass | 11 |
| 89 | `tests/workflow.test.js` | current distributor records movement; others cannot | Pass | 63 |
| 90 | `tests/workflow.test.js` | batch arrives at retailer IN_STOCK with full quantity | Pass | 5 |
| 91 | `tests/workflow.test.js` | retailer manages availability with validation | Pass | 17 |
| 92 | `tests/workflow.test.js` | only the holding retailer can generate the QR code; generation is idempotent | Pass | 3626 |
| 93 | `tests/workflow.test.js` | QR cannot be generated before the batch reaches a retailer | Pass | 20 |
| 94 | `tests/workflow.test.js` | public trace page works without login and exposes no sensitive data | Pass | 7 |
| 95 | `tests/workflow.test.js` | unknown or malformed trace codes return 404 / 422 | Pass | 6 |
| 96 | `tests/workflow.test.js` | editing a historical event directly in the DB is detected | Pass | 92 |
| 97 | `tests/workflow.test.js` | deleting an event or forging the current custodian is detected | Pass | 182 |
| 98 | `tests/workflow.test.js` | the append-only trigger blocks UPDATE and DELETE of custody events | Pass | 22 |
| 99 | `tests/workflow.test.js` | admin can verify every batch and sees failures | Pass | 64 |
