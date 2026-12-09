# Production read-only checks

- Frontend: https://farm-chain-bd-trace-391-509.vercel.app
- API: https://farmchain-trace-api.onrender.com
- Run: 2026-12-09T15:37:43.660Z → 2026-12-09T15:38:21.910Z (UTC)
- Result: **45/45 passed**
- Method: `node scripts/prod-readonly-check.js` (GET/HEAD/OPTIONS only, plus one login attempt for a non-existent `.invalid` account; the browser blocks all other methods and submits no forms). No data was created.

| Group | Check | Result | Detail |
|---|---|---|---|
| Frontend | Root page loads | PASS | HTTP 200, text/html; charset=utf-8 |
| Deep-link refresh | GET /login | PASS | HTTP 200 |
| Deep-link refresh | GET /register | PASS | HTTP 200 |
| Deep-link refresh | GET /scan | PASS | HTTP 200 |
| Deep-link refresh | GET /how-it-works | PASS | HTTP 200 |
| Deep-link refresh | GET /about | PASS | HTTP 200 |
| Deep-link refresh | GET /credits | PASS | HTTP 200 |
| Deep-link refresh | GET /trace/ZZZZZZZZZZZZZZZZ | PASS | HTTP 200 |
| Deep-link refresh | GET /app | PASS | HTTP 200 |
| Deep-link refresh | GET /app/batches | PASS | HTTP 200 |
| Deep-link refresh | GET /app/admin/users | PASS | HTTP 200 |
| Deep-link refresh | GET /route-that-does-not-exist | PASS | HTTP 200 |
| Connectivity | Frontend bundle uses production API URL | PASS | /assets/index-BBEtnoAQ.js; contains https://farmchain-trace-api.onrender.com/api: true; contains localhost:5000: false |
| Connectivity | API health | PASS | HTTP 200 {"success":true,"data":{"status":"ok","time":"2026-12-09T15:37:45.973Z"}} |
| CORS | Preflight from frontend origin allowed | PASS | HTTP 204, allow-origin=https://farm-chain-bd-trace-391-509.vercel.app, allow-methods=GET,POST,PUT,PATCH,DELETE,OPTIONS |
| CORS | GET from frontend origin allowed | PASS | allow-origin=https://farm-chain-bd-trace-391-509.vercel.app |
| CORS | Preflight from foreign origin rejected | PASS | HTTP 404, allow-origin=(none) |
| CORS | GET from foreign origin gets no allow-origin header | PASS | allow-origin=(none) |
| Security headers (frontend) | X-Content-Type-Options: nosniff | PASS | nosniff |
| Security headers (frontend) | X-Frame-Options: DENY | PASS | DENY |
| Security headers (frontend) | Referrer-Policy | PASS | strict-origin-when-cross-origin |
| Security headers (frontend) | Permissions-Policy (camera self only) | PASS | camera=(self), microphone=(), geolocation=() |
| Security headers (frontend) | Strict-Transport-Security | PASS | max-age=63072000; includeSubDomains; preload |
| Security headers (API) | Strict-Transport-Security | PASS | max-age=31536000; includeSubDomains |
| Security headers (API) | Content-Security-Policy | PASS | default-src 'self';base-uri 'self';font-src 'self' https: da |
| Security headers (API) | X-Content-Type-Options: nosniff | PASS | nosniff |
| Security headers (API) | X-Frame-Options | PASS | SAMEORIGIN |
| Security headers (API) | No X-Powered-By | PASS | (absent) |
| Public trace | Unknown trace code returns 404 with message | PASS | HTTP 404 {"success":false,"message":"No product was found for this traceability code."} |
| Public trace | Malformed trace code rejected by validation | PASS | HTTP 422 |
| Authentication | Invalid login rejected with 401 and generic message | PASS | HTTP 401 {"success":false,"message":"Invalid email or password."} |
| Authentication | Invalid login response carries no token | PASS |  |
| Authentication | Login rate-limit headers present | PASS | 10;w=900 |
| Browser (desktop) | / renders | PASS | HTTP 200, final path /, screenshot screenshots/01-home-desktop.png |
| Browser (desktop) | /login renders | PASS | HTTP 200, final path /login, screenshot screenshots/02-login-desktop.png |
| Browser (desktop) | /register renders | PASS | HTTP 200, final path /register, screenshot screenshots/03-register-desktop.png |
| Browser (desktop) | /scan renders | PASS | HTTP 200, final path /scan, screenshot screenshots/04-scan-desktop.png |
| Browser (desktop) | /how-it-works renders | PASS | HTTP 200, final path /how-it-works, screenshot screenshots/05-how-it-works-desktop.png |
| Browser (desktop) | /trace/ZZZZZZZZZZZZZZZZ renders | PASS | HTTP 200, final path /trace/ZZZZZZZZZZZZZZZZ, screenshot screenshots/06-trace-unknown-desktop.png |
| Browser (desktop) | /app/admin/users renders | PASS | HTTP 200, final path /login, screenshot screenshots/07-protected-redirect-desktop.png |
| Browser (desktop) | /route-that-does-not-exist renders | PASS | HTTP 200, final path /route-that-does-not-exist, screenshot screenshots/08-unknown-route-desktop.png |
| Browser (mobile) | / renders | PASS | HTTP 200, final path /, screenshot screenshots/01-home-mobile.png |
| Browser (mobile) | /scan renders | PASS | HTTP 200, final path /scan, screenshot screenshots/04-scan-mobile.png |
| Browser (mobile) | /trace/ZZZZZZZZZZZZZZZZ renders | PASS | HTTP 200, final path /trace/ZZZZZZZZZZZZZZZZ, screenshot screenshots/06-trace-unknown-mobile.png |
| Browser | No write requests attempted by the pages | PASS | none |

## API calls made by the browser

- `GET /api/public/stats -> 200`
- `GET /api/public/trace/ZZZZZZZZZZZZZZZZ -> 404`
