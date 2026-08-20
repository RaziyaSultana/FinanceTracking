# Ledger — Finance Tracker (MERN)

A full-stack personal finance tracker: MongoDB + Express + React + Node.
Multi-user with real login (JWT), quick expense/income entry, budgets with
80%/100% alerts, category & trend analytics, computed smart insights,
savings goals, recurring bills, and net worth.

```
finance-tracker-mern/
├── server/     Express API + MongoDB (Mongoose)
└── client/     React app (Vite)
```

**Status:** the server was verified with `npm install` + `node --check` on
every file, and the client was verified with a full `npm run build`
(2,299 modules, zero errors). What I could **not** test in this sandbox is
the two talking to a live MongoDB together — there's no database or network
access to one here. That first real run is on you; the steps below should
get you there in a few minutes, and the "Troubleshooting" section at the
bottom covers the most likely snags.

---

## 1. Get a MongoDB database

Pick one:

**Option A — MongoDB Atlas (free, no install, recommended)**
1. Create a free account at https://www.mongodb.com/cloud/atlas/register
2. Create a free (M0) cluster.
3. Under **Database Access**, create a user with a password.
4. Under **Network Access**, add `0.0.0.0/0` (allow from anywhere) for local dev.
5. Click **Connect → Drivers**, copy the connection string — it looks like
   `mongodb+srv://<user>:<password>@cluster0.xxxxx.mongodb.net/`

**Option B — Local MongoDB**
Install MongoDB Community Server: https://www.mongodb.com/docs/manual/administration/install-community/
Once installed and running, your connection string is simply
`mongodb://127.0.0.1:27017/finance-tracker`

---

## 2. Run the backend

```bash
cd server
cp .env.example .env
```

Open `.env` and fill in:
- `MONGO_URI` — the connection string from step 1 (if using Atlas, add
  `/finance-tracker` before the `?` in the URL so it targets that database name)
- `JWT_SECRET` — any long random string, e.g. run `openssl rand -hex 32` and paste the output

Then:
```bash
npm install
npm run dev
```

You should see:
```
[db] connected -> finance-tracker
[server] listening on http://localhost:5000
```

Quick sanity check — open http://localhost:5000/api/health in a browser,
you should see `{"ok":true}`.

---

## 3. Run the frontend

In a second terminal:
```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173 — you'll land on a login/register screen (this
is a real backend now, so there's no seeded "guest" account). Click
**Create an account**, register with any name/email/password (6+ chars),
and you'll be dropped into the app with two months of sample transactions,
budgets, goals and bills already seeded for you — same as the earlier demo,
just backed by your own database this time.

The client's Vite dev server proxies `/api/*` to `http://localhost:5000`
(configured in `client/vite.config.js`), so there's no CORS setup needed
for local dev.

---

## What's real vs. what's still a demo

| Feature | Status |
|---|---|
| Register / login (JWT, bcrypt-hashed passwords) | Real |
| Transactions, budgets, categories, goals, bills | Real — stored per-user in MongoDB, full CRUD |
| Smart insights, trend chart, savings rate | Computed live from your real transaction data |
| Net worth | Real accounts/investments/liabilities from your DB |
| PIN lock | UI demo — hardcoded 4-digit PIN (`1234`), not real device security |
| Bank/UPI auto-sync, SMS parsing | Not included — needs native mobile permissions plus a licensed Account Aggregator or bank API integration, well beyond a personal project |

---

## Deploying it for real (optional)

If you want this reachable outside your own machine:
- **Backend**: Render, Railway, or Fly.io all have free/cheap tiers that run
  a Node + Express app directly from this `server/` folder. Set the same
  three env vars (`MONGO_URI`, `JWT_SECRET`, `PORT`) in their dashboard.
- **Frontend**: `npm run build` in `client/` produces a static `dist/`
  folder deployable to Vercel, Netlify, or Cloudflare Pages. Set
  `CLIENT_ORIGIN` on the backend to your deployed frontend's URL (comma
  separated if more than one), and point the frontend at the deployed API
  by replacing the Vite proxy with a real `VITE_API_URL` env var and using
  it as the fetch base in `client/src/api.js`.

---

## Troubleshooting

- **"Missing MONGO_URI in .env"** — you copied `.env.example` to `.env` but
  didn't fill in the connection string, or you're running `npm run dev`
  from the wrong folder (it must be `server/`).
- **`MongoServerError: bad auth`** — the username/password in your Atlas
  connection string is wrong, or you didn't URL-encode special characters
  in the password (e.g. `@` becomes `%40`).
- **`ETIMEDOUT` / can't reach MongoDB** — for Atlas, double check Network
  Access allows your current IP (or `0.0.0.0/0` for local dev).
- **Client shows a network error on login** — the backend isn't running, or
  it's running on a different port than `5000`. Check the `target` in
  `client/vite.config.js` matches your server's actual port.
- **"An account with that email already exists"** — you already registered
  once; use the login form instead, or use a different email.
