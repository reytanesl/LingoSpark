# Deploy LingoSpark for Students

Students only need a **browser** and your public URL.

You host one server with:
- `CURSOR_API_KEY` (AI generation)
- Google OAuth (Writing Suite login)
- Postgres (users / sessions)
- Buy Me a Coffee (paid access)

**Free always-on (recommended):** Docker Compose on Oracle Cloud Always Free — see [`deploy/FREE-MIGRATION.md`](deploy/FREE-MIGRATION.md) (leaves Render).

**Paid / existing:** Render Web + Postgres below.

---

## Before you deploy

1. **Cursor API key** — [cursor.com/dashboard/api](https://cursor.com/dashboard/api)
2. **Postgres** — Docker Compose (free VM), [Neon](https://neon.tech), or Render Postgres
3. **Google Cloud OAuth** — [console.cloud.google.com](https://console.cloud.google.com/)
4. **Buy Me a Coffee** — shop Extras: **$3 = 7 days**, **$10 = 30 days**, **$70 = 365 days** (BMC is USD-only; site shows PLN)
5. **GitHub** + Git (optional but recommended)

---

## Step 1: Put the project on GitHub

```powershell
cd C:\Users\karol\Desktop\LingoSpark
git init
git add .
git commit -m "LingoSpark: auth and Buy Me a Coffee paywall"
```

Create a repo on GitHub, then:

```powershell
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/lingospark.git
git push -u origin main
```

Never commit `.env`.

---

## Step 2: Deploy on Render

1. [render.com](https://render.com) → **New → Web Service** (or Blueprint)
2. Connect the `lingospark` repo
3. **Build:** `npm install` · **Start:** `npm start` · **Node 22.13+**
4. Add a **Postgres** database and copy `DATABASE_URL` into the web service
5. Set environment variables (see below)
6. Deploy

URL example: `https://lingospark.onrender.com`

### Environment variables

| Variable | Example / notes |
|----------|-----------------|
| `CURSOR_API_KEY` | from Cursor dashboard |
| `DATABASE_URL` | from Render Postgres |
| `SESSION_SECRET` | long random string |
| `APP_BASE_URL` | `https://your-app.onrender.com` |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth client |
| `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth secret |
| `GOOGLE_CALLBACK_URL` | `https://your-app.onrender.com/auth/google/callback` |
| `STUDY_BRIDGE_SECRET` | same long random string (16+ chars) as the mobile app; enables `/auth/app-bridge` Google handoff |
| `ADMIN_EMAIL` | your Gmail (admin panel) |
| `BMC_PAYMENT_URL` | `https://buymeacoffee.com/lingospark/extras` |
| `BMC_WEEK_URL` | optional direct Extra for the week plan |
| `BMC_MONTH_URL` | optional direct Extra for the month plan |
| `BMC_YEAR_URL` | optional direct Extra for the year plan |
| `BMC_WORKSHEET_MAKER_URL` | required for Worksheet Maker: Extra link for **$2 / 5 zł** (1 use) |
| `BMC_WEBHOOK_SECRET` | from BMC Integrations → Webhooks |
| `NODE_ENV` | `production` |
| `MAIL_FROM` | sender for password-reset emails, e.g. `LingoSpark <no-reply@yourdomain.com>` |
| `RESEND_API_KEY` | option A: Resend API key (sender domain must be verified in Resend) |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `SMTP_SECURE` | option B: any SMTP server (port 587 default, `SMTP_SECURE=true` or port 465 for TLS) |

### Password reset emails

"Forgot password?" sends a single-use link (valid 1 hour) to `APP_BASE_URL/#/reset-password?token=…`.
Set **either** `RESEND_API_KEY` **or** `SMTP_HOST` (+ `SMTP_USER`/`SMTP_PASS`), plus `MAIL_FROM`.
If `RESEND_API_KEY` is set it wins. With neither set, development prints the link to the server log;
production sends nothing and logs a warning (the user still sees the neutral "If an account exists…" message).
The `password_reset_tokens` table is created automatically on start (`CREATE TABLE IF NOT EXISTS`).

### Google OAuth setup

1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client (Web)
2. Authorized redirect URIs: your `GOOGLE_CALLBACK_URL` (and localhost for local testing)
3. OAuth consent screen: add your app; for testing, add test users
4. For the mobile app “Continue with Google” flow, set `STUDY_BRIDGE_SECRET` to the same value as in the app secrets. The site then signs a short-lived handoff at `/auth/app-bridge` back to `https://lingospark.apps.grok.bot/api/study/google/done` (or localhost during development). If the secret is missing, that route returns 503 and the rest of the site is unchanged.

### Buy Me a Coffee setup

1. Create paid Extras that match the site copy (name them clearly):
   - **Week — $3** → webhook grants **7 days** (shown as **12 zł**)
   - **Month — $10** → webhook grants **30 days** (shown as **40 zł**)
   - **Year — $70** → webhook grants **365 days** (shown as **280 zł**, best value)
   - **Worksheet Maker — $2** → webhook grants **1 Worksheet Maker use** (shown as **5 zł**). Name it e.g. “Worksheet Maker — 1 use”. Set `BMC_WORKSHEET_MAKER_URL` to this Extra’s direct link (required; no shop fallback).
   PLN is display-only (~4 zł / $1). Checkout stays USD until Stripe / Przelewy24.
2. Copy the shop URL → `BMC_PAYMENT_URL` (use `https://buymeacoffee.com/lingospark/extras`). Optional: set `BMC_WEEK_URL` / `BMC_MONTH_URL` / `BMC_YEAR_URL` to each Extra’s direct link so plan cards skip the listing.
3. Studio → Integrations → Webhooks → endpoint:
   `https://lingospark.study/api/billing/bmc-webhook`
4. Enable at least: `donation.created`, `extra_purchase.created`, `membership.started`, `membership.updated`, and the matching `*.refunded` events
5. Copy signing secret → `BMC_WEBHOOK_SECRET`

Students must pay with the **same email** as their Google account (or you Approve them in Admin).

Access is automatic after a successful webhook: Writing Suite **and** Primary English use the same premium flag.

---

## How access works

| Path | Result |
|------|--------|
| BMC payment period ends | Premium auto-revoked (`access_source` cleared; status **Expired** in Admin) |
| Admin Approves user at `/admin.html` | Writing Suite + Primary English until you Revoke (BMC does not change this) |
| BMC payment ≈ **$3** | Premium for **7 days** (stacks if they renew while still active) |
| BMC payment ≈ **$10** | Premium for **30 days** (stacks the same way) |
| BMC payment ≈ **$70** (or Extra titled Year / Annual) | Premium for **365 days** (stacks the same way) |
| BMC refund | BMC premium removed (admin Approve untouched) |
| Membership cancel/pause | Remaining paid days kept until `access_until` |
| No access | Play Now shows the access plans (sign in, then buy) |

---

## Local testing

1. Copy `.env.example` → `.env` and fill values
2. `npm install` && `npm start`
3. Open `http://localhost:3000`
4. Admin: sign in with `ADMIN_EMAIL` → open `/admin.html`

---

## Updating after code changes

```powershell
git add .
git commit -m "Describe your change"
git push
```

Render redeploys automatically. Hard-refresh the site (`Ctrl+F5`).
