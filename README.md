# SpendWatch v0.1

SpendWatch is a single-user web app that reads corporate card CSV exports and flags three things: **SaaS sprawl**, **duplicate tools** and **runaway AI/cloud spend**.

- **Stack:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, SQLite (Drizzle ORM + better-sqlite3), Recharts.
- **Deterministic math:** every amount, aggregation and threshold alert is computed by plain code in integer cents.
- **Optional LLM:** an LLM is used only to name merchants that the rules dictionary doesn't recognise, and only if you turn it on.

![Dashboard](docs/dashboard.png)

## Run it locally

Requires **Node.js 20+** (tested on 22) and npm.

```bash
git clone https://github.com/cmc000/the-watchdog.git
cd the-watchdog
npm install
npm run dev
```

Open http://localhost:3000 and click **Load Demo Data**.

The SQLite file is created automatically at `./data/spendwatch.db`. There is no migration step.

Other commands:

```bash
npm test                      # unit tests for parsing, normalization and the anomaly engine
npm run typecheck
npm run build && npm start    # production build on http://localhost:3000
```

Optional settings:

```bash
cp .env.example .env.local
# ANTHROPIC_API_KEY=...       enables the LLM fallback for unrecognised merchants
# SPENDWATCH_LLM_MODEL=...    model override (default claude-opus-5-5)
# SPENDWATCH_DB=/path/to.db   custom SQLite location
```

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

**Load Demo Data** replaces all data with 6 full months (ending last month) of a startup's card spend: about 300 rows, 8 cardholders and realistic merchant strings. It is generated with a seeded PRNG and always runs rules-only, so the output is deterministic.

The planted findings:

- **Hidden OpenAI API spike:** about $650/mo, then about $4.2k in the final month, split across 11 small usage charges.
- **3 duplicate subscriptions:** Figma bought separately by 2 people on top of the team plan, and a personal Notion plan on top of the workspace plan (last 3 months).
- **ElevenLabs** appears for the first time at $99/mo (new recurring).
- Non-software noise (Uber, DoorDash, flights, WeWork, ads) that is correctly ignored.

`samples/` has small Ramp-, Brex- and bank-style CSVs with different headers for trying the uploader.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/upload` | multipart `file` field(s); returns mapping, inserted, duplicates, skipped credits and rejected rows |
| POST | `/api/demo` | reset and seed demo data |
| POST | `/api/reset` | delete all data |
| PATCH | `/api/alerts/:id` | `{ "status": "open" \| "dismissed" \| "cancel" }` |

## Not in scope (v0.1)

There is no authentication, multi-tenancy or live bank/Plaid integration. Refunds are ignored rather than netted, and amounts are assumed to be in a single currency (USD).
