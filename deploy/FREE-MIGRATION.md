# Free migration off Render

Move **the live Express site** (`reytanesl/LingoSpark` → `lingospark.study`) to a **$0 always-on** host.

| What | Current (paid) | Free target |
|------|----------------|-------------|
| App | Render Web `0.5c-512mb` | Docker on **Oracle Cloud Always Free** Ampere VM |
| DB | Render Postgres `basic_256mb` (~20 MB data) | Postgres 16 in the same Compose stack |
| TLS / DNS | Cloudflare → Render | Cloudflare → Oracle VM (Caddy issues certs) |

This Origin monorepo redesign (`apps/web`, etc.) is separate. Students today hit the Express app above.

---

## Why Oracle (not Fly / Neon alone)

- **Truly $0** Always Free: 2 OCPU / 12 GB Ampere + block storage in your home region.
- Fly Free needs a card and a **$5/month usage credit** (fine as Plan B).
- Neon Free is great for DB-only, but compute still scales to zero; pairing it with a sleeping web host hurts Live Spark / Socket.IO.

Capacity for Ampere is sometimes missing — retry another AD or wait.

---

## Preflight (already measured)

Production snapshot (Render):

- DB size ≈ **20 MB**, **21** public tables
- ≈ **52** users, **65** word sets, **3717** items

Env vars that must move (names only — copy values from Render Dashboard → Environment):

`ADMIN_EMAIL`, `APP_BASE_URL`, `BMC_PAYMENT_URL`, `BMC_WEBHOOK_SECRET`, `CURSOR_AGENT_RUNTIME`, `CURSOR_API_KEY`, `GOOGLE_CALLBACK_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NODE_ENV`, `SESSION_SECRET`, `STUDY_BRIDGE_SECRET`, `STUDY_CORS_ORIGINS`

Plus any optional BMC / mail keys from `DEPLOY.md`.

---

## Step 1 — Oracle VM

1. Create an Always Free account: https://www.oracle.com/cloud/free/
2. Create **VM.Standard.A1.Flex** (2 OCPU, 12 GB) Ubuntu 22.04+ in your home region.
3. Networking: allow **ingress TCP 22, 80, 443** on the VCN security list / NSG.
4. SSH in and install Docker:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
# log out and back in
```

---

## Step 2 — App on the VM

```bash
git clone https://github.com/reytanesl/LingoSpark.git
cd LingoSpark
git checkout cursor/free-host-migration-797e   # or main after merge
cp .env.example .env
```

Edit `.env`:

1. Paste secrets from Render (never commit).
2. Set a strong `POSTGRES_PASSWORD=…`
3. Set:

```env
APP_BASE_URL=https://www.lingospark.study
GOOGLE_CALLBACK_URL=https://www.lingospark.study/auth/google/callback
NODE_ENV=production
DATABASE_SSL=false
```

`DATABASE_URL` is injected by Compose for the app container — you can leave it blank in `.env` when using `docker compose`.

```bash
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:3000/api/health   # may fail until Caddy; use:
docker compose exec app curl -fsS http://127.0.0.1:3000/api/health
```

---

## Step 3 — Copy the database

On a machine with `pg_dump` (laptop or the VM):

1. Render Dashboard → `lingospark-db` → **External Connection** → copy URL → `RENDER_DATABASE_URL`
2. Run:

```bash
export RENDER_DATABASE_URL='postgres://…'
# If restoring from your laptop into the VM, SSH tunnel or run the script ON the VM
./scripts/migrate-from-render.sh
```

Expect counts close to the preflight numbers above.

---

## Step 4 — Cutover DNS (Cloudflare)

Only after `/api/health` is healthy on the VM **and** row counts look right:

1. Point `lingospark.study` and `www` **A** records to the Oracle public IP (orange-cloud / proxied is fine).
2. Wait for TLS (Caddy) — first request can take ~30s.
3. Update Google OAuth authorized redirect URI if it is not already `https://www.lingospark.study/auth/google/callback`.
4. Confirm BMC webhook still targets `https://lingospark.study/api/billing/bmc-webhook`.

Smoke checklist:

- [ ] `https://www.lingospark.study/api/health` → `dbReady: true`
- [ ] Google sign-in
- [ ] Live Spark room (Socket.IO)
- [ ] Admin `/admin.html`
- [ ] BMC webhook still delivers (or a test Extra)

---

## Step 5 — Stop paying Render

After 24–48h of clean production:

1. Suspend or delete the Render **web** service `lingospark`
2. Take a final Render Postgres backup, then delete `lingospark-db`
3. Leave `lesson-creator` alone if you still use it (already Free)

---

## Plan B — Fly Free + Neon Free

If Oracle capacity never appears:

1. Neon Free project → restore dump → `DATABASE_URL` (+ SSL on)
2. Fly Free personal org (card for $5/mo credit) → `fly launch` / `fly deploy --ha=false` using the root `Dockerfile`
3. Set the same env vars; keep Cloudflare DNS on the Fly app hostname / custom domain

Stay under Fly’s Free limits (≤3 Machines; prefer one Machine).

---

## Rollback

Point Cloudflare A records back to Render (or restore Render from backup) before deleting Render resources.
