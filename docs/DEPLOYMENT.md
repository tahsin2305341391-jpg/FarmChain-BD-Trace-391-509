# Installation & Deployment Guide — FarmChain Trace

## Part A — Local installation

### Prerequisites
- Node.js **20 or 22 LTS** (`node -v`)
- PostgreSQL **13+** (developed on 16) and `psql`
- Git

### 1. Clone
```bash
git clone https://github.com/<your-account>/farmchain-trace.git
cd farmchain-trace
```

### 2. Create the databases
```bash
psql -U postgres
```
```sql
CREATE USER farmchain WITH PASSWORD 'choose-a-local-password' CREATEDB;
CREATE DATABASE farmchain_dev  OWNER farmchain;
CREATE DATABASE farmchain_test OWNER farmchain;   -- only needed for automated tests
\q
```

### 3. Backend
```bash
cd server
npm install
cp .env.example .env
```
Edit `server/.env`:
- `DATABASE_URL=postgresql://farmchain:<password>@localhost:5432/farmchain_dev`
- `JWT_SECRET=` output of `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

```bash
npm run migrate          # create tables
npm run create-admin     # prompts for name, email, password (min 12 chars)
npm run dev              # http://localhost:5000/api/health
```
Optional demo data (6 demo accounts and 4 batches in various stages):
```bash
DEMO_PASSWORD='YourDemoPass123' npm run seed:demo
```
On Windows PowerShell set variables first: `$env:DEMO_PASSWORD='YourDemoPass123'; npm run seed:demo`.

### 4. Frontend
```bash
cd ../client
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:5000/api
npm run dev              # http://localhost:5173
```

### 5. Tests
```bash
cd ../server
cp .env.test.example .env.test   # set the farmchain_test password
npm test
```

### Troubleshooting
| Symptom | Fix |
|---|---|
| `Missing required environment variable` | `server/.env` missing or incomplete |
| `JWT_SECRET must be a random string of at least 32 characters` | generate one with the command above |
| `password authentication failed` | check user/password in `DATABASE_URL` |
| Frontend shows "Unable to reach the FarmChain Trace server" | API not running, or `VITE_API_URL` wrong |
| CORS error in browser console | `CLIENT_URL` in `server/.env` must equal the frontend origin exactly |
| `bcrypt` fails to install (Windows) | use Node LTS; install "Desktop development with C++" build tools, or ask before switching to `bcryptjs` |
| Build error `VITE_API_URL is not set` | create `client/.env` from `.env.example`, or set the variable in Vercel |
| `429 Too many failed login attempts` | 10 wrong passwords for the same account from one IP in 15 min; wait, or restart the API in development |
| Camera does not start on `/scan` | camera needs HTTPS or `localhost`; use image upload or manual code entry |

---

## Part B — Production deployment

Target: **Vercel** (frontend) · **Render** (API + PostgreSQL). Railway is described as an alternative.

### Production environment variables

**Backend**

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | hosted PostgreSQL connection string |
| `DATABASE_SSL` | `true` for external/public connection strings (Neon, Supabase, Railway public); `false` for Render internal URL |
| `JWT_SECRET` | long random secret (Render can generate it) |
| `JWT_EXPIRES_IN` | `8h` |
| `BCRYPT_SALT_ROUNDS` | `12` |
| `CLIENT_URL` | `https://<your-app>.vercel.app` (comma-separate several origins) |
| `PUBLIC_APP_URL` | `https://<your-app>.vercel.app` — encoded into QR codes |
| `REQUIRE_ADMIN_APPROVAL` | `false` (or `true` to require admins to approve new accounts) |
| `TRUST_PROXY` | `1` on Render/Railway (number of proxy hops; used for client IPs in rate limiting) |

**Frontend**

| Variable | Value |
|---|---|
| `VITE_API_URL` | `https://<your-api>.onrender.com/api` — **required**: `npm run build` deliberately fails without it |

### Step 1 — Push to GitHub
```bash
git remote add origin https://github.com/<your-account>/farmchain-trace.git
git push -u origin main
```

### Step 2 — API and database on Render (Blueprint)
1. Render dashboard → **New → Blueprint** → choose the repository. Render reads `render.yaml` and creates
   the `farmchain-db` PostgreSQL database and the `farmchain-trace-api` web service.
2. When prompted, enter `CLIENT_URL` and `PUBLIC_APP_URL` (you can use a placeholder and update them after Step 3).
3. The service runs `npm run start:prod`, which applies migrations and starts the API.
4. Check `https://<your-api>.onrender.com/api/health`.
5. Create the administrator from the service's **Shell** tab:
   ```bash
   npm run create-admin
   ```
   (Never commit or share admin credentials. There are no default production credentials.)

> Free-tier notes: Render free web services sleep after inactivity (first request may take ~1 minute) and free
> PostgreSQL databases have time/size limits. Check Render's current plan terms before your demonstration and open
> the site a minute early to wake the API.

**Manual alternative (without Blueprint):** create a PostgreSQL instance, then a Web Service with
Root Directory `server`, Build `npm ci --omit=dev`, Start `npm run start:prod`, Health check `/api/health`, and the
variables above.

### Step 3 — Frontend on Vercel
1. Vercel → **Add New Project** → import the repository.
2. **Root Directory:** `client` · Framework preset: **Vite** · Build: `npm run build` · Output: `dist`.
3. Environment variable `VITE_API_URL=https://<your-api>.onrender.com/api`.
4. Deploy. `client/vercel.json` rewrites all paths to `index.html`, so QR links such as `/trace/<code>` work on
   direct load and refresh.

### Step 4 — Connect the services
1. Render → API service → Environment: set `CLIENT_URL` and `PUBLIC_APP_URL` to the Vercel URL (no trailing
   slash) → save (the service redeploys).
2. QR codes encode `PUBLIC_APP_URL`, so set it **before** retailers generate QR codes.

> The API **refuses to start in production without `CLIENT_URL`**, and logs a warning if `CLIENT_URL` or
> `PUBLIC_APP_URL` points to localhost. This prevents a deployment whose browser calls are blocked by CORS or whose
> QR codes point to a developer machine.

### Step 5 — Verify the deployment
- [ ] `GET /api/health` returns `ok`
- [ ] Landing page loads statistics (proves frontend → API → database)
- [ ] Register a farmer, log in, create a product and batch
- [ ] Complete a transfer to a distributor and a retailer (use separate browsers/incognito windows)
- [ ] Generate a QR code, scan it with a phone camera → public trace page shows **PASS**
- [ ] Log in as admin: dashboard, users, audit logs, *Verify all batches*

### Alternative: Railway
1. New project → **Deploy PostgreSQL**.
2. **New service → GitHub repo**, Root Directory `server`, Start Command `npm run start:prod`.
3. Variables: `DATABASE_URL=${{Postgres.DATABASE_URL}}` (internal; `DATABASE_SSL=false`), plus the table above.
4. Generate a public domain for the service and use it in `VITE_API_URL`.

### Optional demo data in production
Only if you want a pre-filled demonstration system (creates accounts that share one password):
```bash
DEMO_PASSWORD='<strong-password>' npm run seed:demo -- --allow-production
```
