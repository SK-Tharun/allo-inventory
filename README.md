# Allo Inventory — Stock Reservation System

A Next.js application for multi-warehouse inventory management with race-condition-safe reservations.

## Live Demo

Deploy to Vercel + Neon + Upstash (all free tier). See deployment section below.

---

## How to Run Locally

### Prerequisites
- Node.js 18+
- Hosted Postgres: [Neon](https://neon.tech) or [Supabase](https://supabase.com) (free tiers)
- Hosted Redis: [Upstash](https://upstash.com) (free tier)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env.local
# Edit .env.local with your actual values
```

Required variables:
```
DATABASE_URL=postgresql://...    # Neon or Supabase connection string
REDIS_URL=rediss://...           # Upstash ioredis connection string
NEXT_PUBLIC_BASE_URL=http://localhost:3000
RESERVATION_EXPIRY_MINUTES=10
CRON_SECRET=any-random-string
```

### 3. Generate Prisma client
```bash
npx prisma generate
```
This downloads the query engine and generates the typed client. Required after every `npm install`.

### 4. Run migrations
```bash
npx prisma migrate deploy
```

### 5. Seed the database
```bash
npx prisma db seed
```
Creates 3 warehouses (Mumbai, Delhi, Bangalore), 6 products, and stock levels — some intentionally low to demo the "low stock" and "out of stock" states.

### 6. Start the dev server
```bash
npm run dev
```
Open http://localhost:3000

---

## API Reference

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/products | Products with available stock per warehouse |
| GET | /api/warehouses | All warehouses |
| POST | /api/reservations | Create reservation (409 if insufficient stock) |
| GET | /api/reservations/:id | Get reservation by ID |
| POST | /api/reservations/:id/confirm | Confirm reservation (410 if expired) |
| POST | /api/reservations/:id/release | Release reservation early |
| GET | /api/cron/expire | Cron endpoint to release expired reservations |

### POST /api/reservations
```json
{ "productId": "uuid", "warehouseId": "uuid", "quantity": 1 }
```
Supports `Idempotency-Key` header (bonus — see below).

---

## Concurrency Strategy

**The core problem:** two requests arrive simultaneously for the last unit. Both must not succeed.

### Two-layer approach

**Layer 1 — Redis distributed lock:**
Before touching Postgres, we call `SET lock:productId:warehouseId 1 NX EX 10` (set-if-not-exists, 10s TTL). Only the first request proceeds; the second gets a 503 immediately. This avoids thundering herds of retries all hitting the database simultaneously.

**Layer 2 — PostgreSQL `SELECT FOR UPDATE`:**
Inside a transaction, we lock the `StockLevel` row before reading it:
```sql
SELECT id, total, reserved FROM "StockLevel"
WHERE "productId" = $1 AND "warehouseId" = $2
FOR UPDATE
```
Only after acquiring the row lock do we check `total - reserved >= quantity` and increment `reserved`. This guarantees correctness even if the Redis layer fails.

**Why both?** Redis is fast and prevents most concurrent requests from ever reaching Postgres. The `SELECT FOR UPDATE` is a safety net — it's what actually guarantees correctness at the database level regardless of what happens outside.

**Why not optimistic locking?** Optimistic locking retries on version conflicts. Under high contention for scarce stock (e.g. last unit), all losing requests would retry simultaneously — a thundering herd. The lock-and-fail approach is a cleaner failure mode: one wins, the rest retry on their own.

---

## Reservation Expiry

### Production approach: Vercel Cron
`vercel.json` configures a cron job that calls `GET /api/cron/expire` every minute:
```json
{ "crons": [{ "path": "/api/cron/expire", "schedule": "* * * * *" }] }
```
The endpoint finds all PENDING reservations past `expiresAt`, marks them RELEASED, and decrements their `reserved` count in an atomic transaction.

Protected by `Authorization: Bearer <CRON_SECRET>`. Set `CRON_SECRET` in both your `.env.local` and Vercel's Environment Variables — Vercel's cron runner sends it automatically.

### Fallback: lazy cleanup on reads
`GET /api/products` also calls `releaseExpiredReservations()` before returning stock data. So even if the cron hasn't run yet, customers always see accurate availability on the product listing page.

---

## Idempotency (Bonus)

Send `Idempotency-Key: <uuid>` on `POST /api/reservations` or `POST /api/reservations/:id/confirm`.

The server checks the `IdempotencyRecord` table for this key + endpoint combination before processing. If found, it returns the stored response immediately — no side effects. If not found, it processes normally and stores the result.

**Why this matters:** Mobile clients with poor connectivity may retry a checkout request when they don't receive a response. Without idempotency, this creates duplicate reservations. With it, the retry simply returns the original reservation.

---

## Deployment (Vercel + Neon + Upstash)

### Neon (Postgres)
1. Sign up at neon.tech → create a project
2. Dashboard → Connection Details → copy the Prisma connection string
3. Run migrations: `DATABASE_URL=<url> npx prisma migrate deploy`
4. Seed: `DATABASE_URL=<url> npx prisma db seed`

### Upstash (Redis)
1. Sign up at upstash.com → create a Redis database
2. Dashboard → Connect → ioredis → copy the URL (`rediss://default:...`)

### Vercel
1. Push to GitHub → Import at vercel.com
2. Add Environment Variables:
   - `DATABASE_URL` — your Neon connection string
   - `REDIS_URL` — your Upstash connection string
   - `NEXT_PUBLIC_BASE_URL` — your Vercel URL (e.g. `https://allo-inventory.vercel.app`)
   - `RESERVATION_EXPIRY_MINUTES=10`
   - `CRON_SECRET` — any random secret
3. Deploy — the cron job starts automatically from vercel.json

---

## Trade-offs & What I'd Do Differently

**Trade-offs made:**
- **503 on lock contention** rather than internal queuing. Simpler, but clients must handle it. In practice at Allo's scale, a retry with 200-500ms jitter is fine.
- **Lazy expiry fallback** is sufficient for demo but in a high-volume system I'd use a proper queue (BullMQ or Upstash QStash) for guaranteed expiry at scale.
- **No user auth** — reservations aren't tied to sessions. Production needs `userId` on reservations so only the owning user can confirm/release.
- **Idempotency keys never expire** — need a TTL-based purge in production to prevent unbounded table growth.

**With more time:**
- Add NextAuth.js or Clerk for user sessions
- Playwright E2E test that fires 20 concurrent requests for the last unit and asserts exactly 1 succeeds
- Reservation renewal (extend expiry if user is still active on checkout page)
- OpenTelemetry tracing to observe lock contention rates in production
