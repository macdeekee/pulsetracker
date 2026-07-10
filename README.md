# Pulse Tracker

Minimal local-first web app for manually measuring and recording heart rate without watching a clock.

## Features

- 15, 30, and 60 second pulse counts
- No stopwatch, elapsed time, progress bar, or percentage during counting
- Live BPM calculation from raw pulse count
- Browser `localStorage` persistence scoped to the current origin
- Dashboard cards and Recharts trend views
- Recovery test workflow with 60 second rest interval
- CSV and JSON export
- Dark mode, mobile-first layout, PWA manifest, and service worker
- Keyboard shortcuts: `1`, `2`, `3` for count durations, `r` for recovery test, `Esc` to discard

## Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Storage

Pulse readings and recovery tests are stored in the browser with
`localStorage`. Data is scoped to the current origin, so different domains,
subdomains, and browsers keep separate records. Export buttons generate CSV and
JSON downloads from that same browser-local data.

## Recovery Test

The recovery workflow records:

- Initial 15 second pulse count immediately after exercise
- 60 second rest period
- Second 15 second pulse count
- Recovery drop as `initialBpm - recoveryBpm`

Recovery tests are stored separately from regular pulse readings in local
storage.
