# SpendWatch v0.3

SpendWatch is a single-user web app that reads corporate card CSV exports and flags three things: **SaaS sprawl**, **duplicate tools** and **runaway AI/cloud spend**.

- **Stack:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, SQLite (Drizzle ORM + better-sqlite3), Recharts.
- **Deterministic math:** every amount, aggregation and threshold alert is computed by plain code in integer cents.
- **Optional LLM:** an LLM is used only to name merchants that the rules dictionary doesn't recognise, and only if you turn it on.

**Live demo:** https://cmc000.github.io/The-Watchdog/ runs entirely in your browser (no sign-up, nothing uploaded). See [GitHub Pages demo](#github-pages-demo).

![Landing page](docs/landing.png)

![Dashboard](docs/dashboard.png)

## Pages

| Route | Who | What |
|---|---|---|
| `/` | everyone | Landing page. The hero product shot is computed live from the demo data with the same engine the app uses. |
| `/signup`, `/login` | signed out | Email + password. Signed-in visitors are sent to `/app`. |
| `/verify-card` | signed in | Step 2 of 3: card check through Stripe Checkout (no charge). |
| `/app` | verified | The dashboard: upload, KPIs, chart, alerts. `?month=YYYY-MM` picks a month. |
| `/account` | signed in | Profile, saved card, sign out, delete account. |

Design: one system of tokens in `app/globals.css` (canvas `#F3F6FB`, ink `#0F1B33`, cobalt `#2F5BEA`), set in Inter with its optical-size axis. The only automatic animation is the hero chart's one-time bar grow and callout, and it is off when the visitor prefers reduced motion.

## Access: accounts + card verification

SpendWatch is now a multi-user site. Visitors **sign up** with email and password, then **verify a payment card** before they can use the app.

- **No charge.** Verification runs Stripe Checkout in `setup` mode, which saves the card to a Stripe customer for $0.
- **Card numbers never touch SpendWatch.** They are typed into Stripe's hosted page. SpendWatch stores only the Stripe customer ID, payment-method ID, card brand and last 4 digits.
- **Verification is checked server-side.** On the redirect back, and again from a signature-checked webhook, the server re-fetches the Checkout Session from Stripe. It confirms the session is complete, its SetupIntent succeeded, and it belongs to this user's Stripe customer.
- **Every user's data is private.** Transactions, alerts and the merchant cache are all scoped by user, and an API call against another user's alert returns 404.
- **Users can delete themselves.** `/account` deletes the user, all their data and their Stripe customer.

Security details:

- **Passwords:** scrypt with a per-user salt, minimum 10 characters.
- **Sessions:** random 32-byte tokens in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production). Only a SHA-256 of the token is stored.
- **Request checks:**
  - Data-changing API calls reject cross-origin requests.
  - Login and signup are rate-limited to 5 tries per 15 minutes. Limits are kept in memory and keyed by client IP, taken from `X-Forwarded-For`, so run it behind your host's proxy.

Not included yet: password reset and email verification. Both need an email-sending service (e.g. Resend or Postmark).

## Run it locally

Requires **Node.js 22.14 or newer** and npm. Check with `node -v`.

On older versions the site does not run: the dev server fails with `ERR_REQUIRE_ESM` (from Tailwind's `magic-string`), and the SQLite driver crashes. `npm install` refuses to run on them. After upgrading Node, start clean:

```bash
rm -rf node_modules .next && npm install
```

```bash
git clone https://github.com/cmc000/the-watchdog.git
cd the-watchdog
npm install
cp .env.example .env.local
```

Then choose one of these:

- **Fastest (skip the card step):** set `SPENDWATCH_DEV_SKIP_CARD=1` in `.env.local`, then run `npm run dev`. This flag is ignored when `NODE_ENV=production`.
- **Full flow with Stripe test mode:**
  1. In the Stripe Dashboard (test mode), copy your **test** secret key (`sk_test_…`) into `STRIPE_SECRET_KEY`. Set `APP_URL=http://localhost:3000`.
  2. Install the Stripe CLI, then run `stripe listen --forward-to localhost:3000/api/stripe/webhook`. Copy the `whsec_…` value it prints into `STRIPE_WEBHOOK_SECRET`.
  3. Run `npm run dev`, open http://localhost:3000, click **Start free**, sign up, and click **Continue to Stripe**. Use the test card `4242 4242 4242 4242` with any future expiry date and any CVC. For a 3-D Secure challenge, use `4000 0025 0000 3155`.
  4. You land on the dashboard. Click **Load Demo Data**.

### What to try

1. Open http://localhost:3000. The landing page shows a sample report.
2. Click **Start free** and create an account (any email, a password of 10+ characters).
3. With `SPENDWATCH_DEV_SKIP_CARD=1` you go straight to the dashboard. With Stripe test keys, verify with card `4242 4242 4242 4242`.
4. Click **Load Demo Data**. The latest month shows 3 alerts: an OpenAI spike, and duplicate Figma and Notion seats.
5. Mark the Figma alert for cancellation and reload the page. The choice is kept.
6. Click **Choose files** and upload `samples/ramp-export.csv`. Then open **Account and card** from the menu under your initial, and delete the account.

Other commands:

```bash
npm test                      # unit tests: parsing, normalization, anomaly engine, auth, Stripe checks, data isolation
npm run typecheck
npm run build && npm start    # production build on http://localhost:3000
```

The SQLite file is created automatically at `./data/spendwatch.db` (override with `SPENDWATCH_DB`). A v0.1 database is upgraded automatically: its single-user demo tables are dropped and recreated per-user.

## GitHub Pages demo

The same codebase also builds a static, browser-only version for GitHub Pages:

- `/`: the landing page, with **Try the demo** instead of sign-up.
- `/demo/`: the real dashboard. Load the sample data or drop in a CSV. Parsing, merchant clean-up, alerts and decisions all run in the browser and are kept in `localStorage`. Nothing is sent anywhere.

Not available there: accounts, the Stripe card check and the optional LLM merchant naming. Those need the server app.

How it works:

- `STATIC_DEMO=1` switches `next.config.ts` to `output: "export"` and treats only `*.static.tsx` files as routes (`app/layout.static.tsx`, `app/page.static.tsx`, `app/demo/page.static.tsx`). Server pages, API routes and server actions are left out.
- Shared, browser-safe logic lives in `lib/engine.ts`. The server dashboard and the demo compute their numbers with the same `buildDashboard`.
- `.github/workflows/pages.yml` builds and deploys on every push to `main`, on demand, and monthly so the sample data stays current.

```bash
npm run build:pages   # writes the static site to out/, served under /The-Watchdog
```

To enable it on a fork, set **Settings → Pages → Source** to **GitHub Actions**. For a different repository name, set `PAGES_BASE_PATH` (for example `/my-repo`) in the workflow.

## Deploying

SpendWatch needs a host that **keeps files on disk** for SQLite, such as Railway, Render or Fly.io with a volume, or your own server. Serverless hosts like Vercel wipe local files.

1. Deploy with the included `Dockerfile`, or connect the repo on Railway or Render.
2. Mount a **persistent volume at `/data`**. The image already sets `SPENDWATCH_DB=/data/spendwatch.db`.
3. Set these environment variables:
   - `APP_URL=https://your-domain`
   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - optionally `ANTHROPIC_API_KEY`
4. In the Stripe Dashboard, go to **Developers → Webhooks** and add the endpoint `https://your-domain/api/stripe/webhook` for the event `checkout.session.completed`. Use its signing secret as `STRIPE_WEBHOOK_SECRET`.
5. Run **one instance**. SQLite and the in-memory rate limiter are single-process.
6. Test the whole flow with `sk_test_…` keys first, then switch to live keys.

## How it works

### 1. CSV ingestion (`lib/csv.ts`)

- Drag and drop one or more CSVs.
- Columns are mapped by header aliases, so Brex, Ramp, Stripe and generic bank exports all work. The detected mapping is shown after upload.

| Field | Recognised headers (examples) |
|---|---|
| Date | Date, Transaction Date, Posted Date, Created (UTC), Settled Date |
| Merchant | Merchant, Merchant Name, Description, Payee, Vendor, Statement Descriptor |
| Amount | Amount, Amount (USD), Billing Amount, Total; **or** separate Debit / Credit columns |
| Cardholder | Cardholder, Card Holder, User, Employee, Card Member, Name on Card (optional, defaults to "Unknown") |

- **Amounts:** `$1,234.56`, `(45.00)` and `-45` are all parsed. If most values in a file are negative, the file is treated as "charges are negative" and the signs are flipped.
- **Refunds and credits** are counted and skipped.
- **Dates:** ISO, `M/D/YYYY`, `M/D/YY`, `04 Mar 2026` and `Mar 4, 2026` are accepted. Slash dates are read as US order.
- **Re-uploads are de-duplicated** by a hash of date, merchant, amount and cardholder. Identical rows inside a single file are still kept.

### 2. Normalization (`lib/vendors.ts`)

- An ordered regex dictionary covers 30 vendors, for example `OPENAI *CHATGPT SUB` and `OPENAI API` both become **OpenAI**:
  - **Cloud:** AWS, GCP, Azure, DigitalOcean, Cloudflare, Heroku
  - **AI/LLM:** OpenAI, Anthropic, Midjourney, Perplexity, Cohere, Hugging Face, ElevenLabs
  - **DevTools:** GitHub, Vercel, Atlassian, Linear, Datadog, Sentry, Postman, Supabase
  - **Productivity:** Google Workspace, Microsoft 365, Figma, Slack, Notion, Zoom, Dropbox, Miro, Loom
- Lookup order: **rules → `merchant_cache` table → optional LLM → "Other"**.
- **LLM fallback:**
  - Called only for strings no rule matches, once per unique string, in batches. Results are cached in SQLite.
  - Uses the Anthropic SDK with a structured JSON schema. It may only assign a vendor name and one of the five categories.
  - Without `ANTHROPIC_API_KEY`, or if a call fails, unknown merchants fall back to a cleaned-up name in the **Other** category.
- **Other** (travel, meals, ads, …) is excluded from SaaS KPIs and alerts.

### 3. Anomaly engine (`lib/anomalies.ts`, pure and unit-tested)

| Alert | Rule | Est. waste |
|---|---|---|
| **Spike** | A vendor's month spend is **> 25% above the prior month** *or* **> $500 above its rolling average of the prior 3 months** (missing months count as $0). The % rule ignores increases under $50, so $10 → $15 isn't flagged. | spend − max(prior month, 3-mo avg) |
| **Shadow / Duplicate** | The same vendor is charged to **2+ distinct cardholders in the same month** ("Unknown" is ignored). | spend of everyone except the top payer |
| **New recurring** | A vendor's **first appearance** has spend **> $50**. The dataset's first month is skipped, because every vendor is "new" there. | $0 (informational, needs review) |

All thresholds are constants at the top of `lib/anomalies.ts`.

Alerts are recomputed after every upload. Each alert is keyed by `type|vendor|month`, so your **Dismiss** and **Mark for cancellation** choices survive re-uploads. Open alerts that no longer reproduce are removed.

### 4. Dashboard

- **KPI cards** for the selected month:
  - SaaS/AI spend, with the change vs the prior month.
  - Flagged waste: open + marked-for-cancellation alerts. Dismissed alerts are excluded.
  - Active (open) alerts.
- **Alerts table:**
  - A per-row status control (Open / Dismiss / Mark for cancellation), saved to SQLite.
  - A month / all-months filter and a "show dismissed" toggle.
- **Stacked monthly bar chart** by category (Cloud, AI/LLM, Productivity, DevTools), with a hover tooltip and a table view.

### Demo data (`lib/demo.ts`)

**Load Demo Data** replaces your own data with 6 full months (ending last month) of a startup's card spend: about 300 rows, 8 cardholders and realistic merchant strings. It is generated with a seeded PRNG and always runs rules-only, so the output is deterministic.

The planted findings:

- **Hidden OpenAI API spike:** about $650/mo, then about $4.2k in the final month, split across 11 small usage charges.
- **3 duplicate subscriptions:** Figma bought separately by 2 people on top of the team plan, and a personal Notion plan on top of the workspace plan (last 3 months).
- **ElevenLabs** appears for the first time at $99/mo (new recurring).
- Non-software noise (Uber, DoorDash, flights, WeWork, ads) that is correctly ignored.

`samples/` has small Ramp-, Brex- and bank-style CSVs with different headers for trying the uploader.

## API

All endpoints except the webhook require a signed-in, card-verified user and act only on that user's data.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/upload` | multipart `file` field(s); returns mapping, inserted, duplicates, skipped credits and rejected rows |
| POST | `/api/demo` | reset your data and seed demo data |
| POST | `/api/reset` | delete your transactions and alerts |
| PATCH | `/api/alerts/:id` | `{ "status": "open" \| "dismissed" \| "cancel" }` |
| POST | `/api/stripe/webhook` | Stripe events (signature-verified); handles `checkout.session.completed` for card setup |

## Not in scope (v0.3)

There are no paid plans, password reset, or live bank/Plaid integration. Refunds are ignored rather than netted, and amounts are assumed to be in a single currency (USD).
