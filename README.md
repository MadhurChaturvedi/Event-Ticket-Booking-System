# Stagepass — Event Ticket Booking System

A full-stack, concurrency-safe Event Ticket Booking System built as a strict **Test-Driven Development (Red-Green-Refactor)** kata using **Node.js 20, Express, core JavaScript, MongoDB (ACID transactions), Redis, and React 18 + Tailwind CSS**.

---

## Architecture Overview

The backend follows a dependency-injected layered architecture (`routes -> controllers -> services -> repositories -> models`) so business rules depend strictly on repository interfaces and can be unit-tested in isolation with fakes, while integration and concurrency suites run against live MongoDB and Redis.

```mermaid
flowchart LR
  Client["React 18 + Vite UI<br/>(In-memory JWT + Axios Interceptor)"]
  API["Express App<br/>(Helmet, CORS, RequestId, RateLimit)"]
  Auth["Auth / Event / Booking<br/>Controllers & Zod Validation"]
  Services["Services Layer<br/>(AuthService, EventService, BookingService)"]
  Repos["Repository Interfaces &<br/>Mongoose Repositories"]
  Mongo[("MongoDB Replica Set / Atlas<br/>ACID Transactions")]
  Redis[("Redis<br/>Cache, Rate Limit, Refresh Tokens, Idempotency")]

  Client -->|"HTTPS + Bearer JWT + HttpOnly Cookie"| API
  API --> Auth
  Auth --> Services
  Services --> Repos
  Repos --> Mongo
  Services --> Redis
  API --> Redis
```

### Monorepo Layout

```text
├── backend/                 # Express + core JavaScript API, Jest unit/integration/concurrency tests
├── frontend/                # React 18 + Vite + Tailwind UI, Vitest + RTL tests
├── prompts/                 # Kata notes and development log
├── DESIGN.md                # OpenDesignMD visual system tokens (Airbnb marketplace aesthetic)
├── docker-compose.yml       # Local MongoDB single-node replica set (rs0) + Redis
└── README.md
```

---

## MongoDB Schema & Invariants

All timestamps are stored as UTC `Date` objects (exposed as ISO-8601 strings). All monetary amounts are stored as **integer minor units (paise)** in the database and converted to decimal values at the API boundary via `moneyMapper`.

### 1. `users`

- Fields: `_id`, `name`, `email` (trimmed, lowercased), `passwordHash` (bcrypt), `role` (`"user" | "admin"`, default `"user"`), `createdAt`, `updatedAt`.
- Indexes: `{ email: 1 }` (`unique`).
- Rule: Public registration strips `role` and always creates `"user"`. Admins are provisioned via `npm run seed:admin`.

### 2. `events`

- Fields: `_id`, `eventCode` (trimmed, `UPPERCASE`), `name`, `venue`, `category` (`"concert" | "conference" | "sports" | "theatre"`), `dateTime`, `ticketPriceMinor` (`int >= 0`), `totalSeats` (`int >= 0`), `seatsAvailable` (`int >= 0`), `createdBy` (ref `User`), `createdAt`, `updatedAt`.
- Indexes: `{ eventCode: 1 }` (`unique`), `{ dateTime: 1 }`, `{ category: 1, dateTime: 1 }`, `{ ticketPriceMinor: 1 }`.
- Invariants:
  - `seatsAvailable + sum(tickets of confirmed bookings) === totalSeats`.
  - `PUT /api/events/:id` cannot modify `totalSeats` or `seatsAvailable`. Seats change only through `book`, `cancel`, and `add-seats`.
  - Duplicate `eventCode` relies on the unique index (`E11000` mapped to `409 EVENT_CODE_EXISTS`) rather than a racy check-then-insert.

### 3. `bookings`

- Fields: `_id`, `user` (ref `User`), `event` (ref `Event`), `tickets` (`int >= 1`), `unitPriceMinor` (snapshot at booking time), `totalPriceMinor` (`unitPriceMinor * tickets`), `bookedAt`, `status` (`"confirmed" | "cancelled"`), `cancelledAt` (nullable), `idempotencyKey` (nullable), `createdAt`, `updatedAt`.
- Indexes:
  - `{ user: 1, bookedAt: -1 }`
  - `{ event: 1, status: 1 }`
  - `{ user: 1, idempotencyKey: 1 }` (`unique`, `partialFilterExpression: { idempotencyKey: { $type: 'string' } }`)

---

## Redis Usage & Failure Policy

| Use Case                      | Key Pattern & TTL                                                                                       | Justification                                                                                                                                                                                                                                                                | Redis Failure Policy                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **Event List / Search Cache** | `events:v{version}:{sha1(query)}` (TTL `60s`), version key `events:version`                             | Cache-aside avoids repeated regex/range scans on MongoDB for hot event listings. `INCR events:version` invalidates all stale search keys in $O(1)$ on any event mutation, booking, cancellation, or `add-seats`. **Booking logic never reads the cache.**                    | **Fail-open** (log warning, fall back to MongoDB)             |
| **Rate Limiting**             | `rl:auth:{ip}:{email}` (`10 req / 60s`), `rl:global:user:{id}` or `rl:global:ip:{ip}` (`100 req / 60s`) | Atomic Lua `INCR + EXPIRE` script protects `/auth/login` and `/auth/register` from brute-force/credential stuffing and protects API capacity, returning `429` + `Retry-After`.                                                                                               | **Fail-open** (log warning, allow request)                    |
| **Rotating Refresh Tokens**   | `rt:{userId}:{jti}` + `rt_idx:{userId}` (TTL `7d`)                                                      | Access JWTs stay short-lived (`15m`, memory-only on client) while opaque rotating refresh tokens live in `httpOnly`, `SameSite=Lax` cookies. Replaying a rotated token revokes every session for that user (`401 REFRESH_TOKEN_REUSED`); logout deletes the key immediately. | **Fail-closed** (`503 SESSION_STORE_UNAVAILABLE`)             |
| **Booking Idempotency**       | `idem:book:{userId}:{eventId}:{key}` (TTL `24h`, `SET NX`)                                              | Prevents accidental double-booking when clients retry `POST /api/events/:id/book` over unreliable networks with an `Idempotency-Key` header. Backed by MongoDB's partial unique index if Redis is down.                                                                      | **Fail-open** (falls through to MongoDB unique partial index) |

---

## API Reference (`/api`, Swagger UI at `/api/docs`)

| Method & Path                     | Auth / Role           | Purpose                                                                                                         | Key Status Codes                         |
| --------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `GET /api/health` (and `/health`) | Public                | Probes MongoDB and Redis connectivity                                                                           | `200`, `503`                             |
| `POST /api/auth/register`         | Public (Rate-limited) | Register user account (`role` always `"user"`)                                                                  | `201`, `400`, `409`, `429`               |
| `POST /api/auth/login`            | Public (Rate-limited) | Issue access JWT + `httpOnly` refresh cookie                                                                    | `200`, `400`, `401`, `429`               |
| `POST /api/auth/refresh`          | Refresh Cookie        | Rotate refresh token and issue new access JWT                                                                   | `200`, `401`, `503`                      |
| `POST /api/auth/logout`           | Refresh Cookie        | Delete refresh token in Redis and clear cookie                                                                  | `200`, `503`                             |
| `GET /api/events`                 | JWT                   | List upcoming events sorted by `dateTime` asc                                                                   | `200`, `401`                             |
| `GET /api/events/search`          | JWT                   | Combinable filters (`name`, `venue`, `category`, `dateFrom`, `dateTo`, `priceMin`, `priceMax`, `page`, `limit`) | `200`, `400`, `401`                      |
| `POST /api/events`                | JWT + `admin`         | Create event (`eventCode` uppercase-normalised)                                                                 | `201`, `400`, `401`, `403`, `409`        |
| `PUT /api/events/:id`             | JWT + `admin`         | Update event metadata (cannot alter seats)                                                                      | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE /api/events/:id`          | JWT + `admin`         | Delete event (rejected if confirmed bookings exist)                                                             | `200`, `401`, `403`, `404`, `409`        |
| `POST /api/events/:id/book`       | JWT                   | Transactional ticket booking (supports `Idempotency-Key`)                                                       | `201`, `400`, `401`, `404`, `409`, `422` |
| `POST /api/events/:id/add-seats`  | JWT + `admin`         | Increment `totalSeats` and `seatsAvailable`                                                                     | `200`, `400`, `401`, `403`, `404`        |
| `GET /api/bookings/me`            | JWT                   | List current user's bookings (newest first, `canCancel`)                                                        | `200`, `401`                             |
| `POST /api/bookings/:id/cancel`   | JWT (Owner)           | Transactional cancel before event start, restores seats                                                         | `200`, `401`, `404`, `409`, `422`        |

All errors return `{ "error": { "code": "...", "message": "...", "details": [...] } }`.

---

## Local Setup & Running

### 1. Start Infrastructure (or use MongoDB Atlas + Redis Cloud)

```bash
docker compose up -d
```

This starts MongoDB 7.0 (`--replSet rs0` with automated init healthcheck) and Redis 7.2.

### 2. Configure Environment Variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Update `backend/.env` with your MongoDB URI (local replica set or Atlas) and Redis URL.

### 3. Install Dependencies & Seed Admin

```bash
npm install
cd backend && npm install && npm run seed:admin
cd ../frontend && npm install
```

### 4. Run Backend & Frontend Locally

Run both together with a single command from the repository root:

```bash
npm run dev
```

Or run them in separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:4000, Swagger UI at http://localhost:4000/api/docs)
cd backend && npm run dev

# Terminal 2 — Frontend App (http://localhost:5173)
cd frontend && npm run dev
```

### 5. Run Tests & Coverage

```bash
# Backend unit + integration + concurrency tests with coverage & HTML report
cd backend && npm run test:coverage

# Frontend Vitest + React Testing Library tests
cd frontend && npm test
```

---

## Test & Coverage Report

- **Backend (`npm run test:coverage`):** **23/23 suites, 85/85 tests passed** (including live MongoDB Atlas + Redis Cloud integration tests, 50-parallel booking concurrency test, parallel double-cancel test, seat invariant check, and mocked Redis failure tests).
  - Overall: **92.06% statements | 95.18% functions | 92.55% lines**
  - `src/services`: **93.85% statements | 100% functions**
  - `src/controllers`: **93.47% statements | 100% functions**
  - Generated artifacts (after running `npm run test:coverage`):
    - HTML Test Report: [backend/coverage/test-report.html](backend/coverage/test-report.html)
    - LCOV Report: [backend/coverage/lcov.info](backend/coverage/lcov.info)
- **Frontend (`npm test`):** **4/4 test files, 7/7 tests passed** covering protected/admin routing, booking modal stepper & disabled states (`Sold out`, `Event started`), cancel confirmation flow, and debounced search/category filtering.

---

## Design Decisions & Trade-offs

1. **Reject `DELETE /events/:id` when confirmed bookings exist (`409 EVENT_HAS_BOOKINGS`):** Preserves auditability and prevents silently voiding paid customer tickets. Cancelled-only events can still be deleted.
2. **MongoDB `session.withTransaction` + conditional `findOneAndUpdate`:** Under high concurrency (e.g., 50 parallel booking requests for 10 seats), MongoDB transactions on the same document can emit transient `WriteConflict` errors; `withTransaction` retries transient conflicts safely while the conditional `seatsAvailable >= n` filter guarantees seats never go negative.
3. **Integer Minor Units (`ticketPriceMinor`) + `totalPriceMinor = unitPriceMinor * tickets`:** Eliminates binary floating-point rounding drift in persistence and totals, converting to decimals only at the API/UI boundary.
4. **In-memory JWT + Redis Rotating Refresh Cookie:** Keeps access tokens invisible to `localStorage` XSS vectors while supporting multi-tab silent refresh queueing in Axios and server-side session revocation / reuse detection.
5. **OpenDesignMD Visual System (`DESIGN.md`):** Uses a clean white canvas, hairline borders, and restrained `#ff385c` primary CTA accents rather than generic dark/purple templates.

---

## Screenshots

To capture screenshots of the running application for portfolio or submission review:

1. Start the backend (`cd backend && npm run dev`) and frontend (`cd frontend && npm run dev`).
2. Seed an admin account (`cd backend && npm run seed:admin`) and create 3–4 sample events in **Admin Studio**.
3. Capture and place screenshots in `docs/screenshots/` for:
   - `events-dashboard.png` — Upcoming events grid with pill search bar & category chips
   - `booking-modal.png` — Ticket stepper modal with live total calculation
   - `my-bookings.png` — Confirmed/cancelled bookings list with cancel confirmation dialog
   - `admin-studio.png` — Admin event table, create/edit modal, and add-seats dialog

---

## Deployment Notes

### Backend on Render (`render.yaml` Blueprint or Web Service)

- Blueprint config is provided in [render.yaml](render.yaml):
  - **Root Directory:** `backend`
  - **Build Command:** `npm install --include=dev && npm run build`
  - **Start Command:** `npm start`
  - **Health Check Path:** `/api/health` (and `/` also returns live MongoDB + Redis health)
- Set `NODE_ENV=production`, `COOKIE_SECURE=true`, strong 32+ char `JWT_ACCESS_SECRET`, MongoDB Atlas/Replica Set `MONGODB_URI`, `REDIS_URL`, and exact origins in `CORS_ORIGIN`.
- In MongoDB Atlas **Network Access**, allow Render's outbound IPs (`0.0.0.0/0` or Atlas peering).
- Run `cd backend && npm run seed:admin` once against your production `MONGODB_URI` to provision the admin account.

### Frontend on Vercel (`frontend/vercel.json`)

- Set **Root Directory** to `frontend` and **Framework Preset** to `Vite`.
- [frontend/vercel.json](frontend/vercel.json) proxies `/api/:path*` to the Render backend and rewrites all SPA routes to `/index.html`, ensuring first-party `httpOnly` refresh cookies and zero CORS preflight issues.
- Optional env var in Vercel: `VITE_API_BASE_URL=/api` (also auto-resolved for `*.vercel.app` hosts in [client.js](frontend/src/api/client.js)).

---

## My AI Usage

> **TODO:** Complete this section honestly in your own words before final submission:
>
> - **Tools used:** (e.g. model / IDE assistant used)
> - **How AI was used:** (e.g. architecture planning, TDD scaffolding, test generation, UI styling, debugging)
> - **Reflection:** (what worked well, what you reviewed/corrected manually, concurrency & edge cases verified)
