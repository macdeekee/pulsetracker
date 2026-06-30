# Pulse Tracker

Minimal local-first web app for manually measuring and recording heart rate without watching a clock.

## Features

- 15, 30, and 60 second pulse counts
- No stopwatch, elapsed time, progress bar, or percentage during counting
- Live BPM calculation from raw pulse count
- SQLite storage with Prisma ORM
- Repository layer designed for later PostgreSQL migration
- Dashboard cards and Recharts trend views
- Recovery test workflow with 60 second rest interval
- CSV and JSON export
- Dark mode, mobile-first layout, PWA manifest, and service worker
- Keyboard shortcuts: `1`, `2`, `3` for count durations, `r` for recovery test, `Esc` to discard

## Setup

```bash
npm install
cp .env.example .env
npx prisma migrate dev
npm run dev
```

Open `http://localhost:3000`.

## Database

The SQLite database is created at `prisma/dev.db` by default.

To move to PostgreSQL later:

1. Change `datasource db.provider` in `prisma/schema.prisma` from `sqlite` to `postgresql`.
2. Set `DATABASE_URL` to a PostgreSQL connection string.
3. Create a fresh migration for the target database.

Application code reads and writes through `lib/repositories.ts`, so the runtime data access does not depend on SQLite-specific APIs.

## Recovery Test

The recovery workflow records:

- Initial 15 second pulse count immediately after exercise
- 60 second rest period
- Second 15 second pulse count
- Recovery drop as `initialBpm - recoveryBpm`

Recovery tests are stored separately from regular pulse readings in the `RecoveryTest` table.
