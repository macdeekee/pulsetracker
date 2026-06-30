import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { BpmChart } from "@/components/bpm-chart";
import { RecoveryChart } from "@/components/recovery-chart";
import {
  getDashboardStats,
  getPulseReadings,
  getRecoveryTests
} from "@/lib/repositories";
import { formatBpm, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, readings, recoveryTests] = await Promise.all([
    getDashboardStats(),
    getPulseReadings(),
    getRecoveryTests()
  ]);

  const cards = [
    ["Latest BPM", formatBpm(stats.latestBpm)],
    ["7 Day Average", formatBpm(stats.average7Day)],
    ["30 Day Average", formatBpm(stats.average30Day)],
    ["Lowest Recorded", formatBpm(stats.lowest)],
    ["Highest Recorded", formatBpm(stats.highest)],
    ["Total Measurements", String(stats.totalMeasurements)]
  ];

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-5 py-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="focus-ring mb-3 inline-flex rounded-md text-sm font-semibold text-[var(--muted)]"
          >
            Back to count
          </Link>
          <h1 className="text-3xl font-bold tracking-normal sm:text-4xl">
            Dashboard
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/api/export.csv"
            className="focus-ring rounded-md border border-[var(--panel-border)] bg-[var(--panel)] px-4 py-3 text-sm font-semibold"
          >
            CSV
          </a>
          <a
            href="/api/export.json"
            className="focus-ring rounded-md border border-[var(--panel-border)] bg-[var(--panel)] px-4 py-3 text-sm font-semibold"
          >
            JSON
          </a>
          <ThemeToggle />
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <article
            key={label}
            className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5"
          >
            <p className="text-sm font-semibold text-[var(--muted)]">{label}</p>
            <p className="mt-3 text-4xl font-bold tracking-normal">{value}</p>
          </article>
        ))}
      </section>

      <section className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <BpmChart readings={readings} />
          <div className="mt-8">
            <RecoveryChart tests={recoveryTests} />
          </div>
        </div>

        <aside className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5">
          <h2 className="text-xl font-bold">Recent measurements</h2>
          <div className="mt-4 divide-y divide-[var(--panel-border)]">
            {readings.slice(-8).reverse().map((reading) => (
              <div key={reading.id} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-2xl font-bold">{reading.bpm} BPM</p>
                  <p className="text-sm text-[var(--muted)]">
                    {reading.durationSeconds}s
                  </p>
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {reading.measurementType ?? "Resting"} ·{" "}
                  {formatDateTime(reading.createdAt)}
                </p>
                {reading.notes ? (
                  <p className="mt-1 text-sm">{reading.notes}</p>
                ) : null}
              </div>
            ))}
            {readings.length === 0 ? (
              <p className="py-8 text-sm text-[var(--muted)]">
                No measurements yet.
              </p>
            ) : null}
          </div>
        </aside>
      </section>
    </main>
  );
}
