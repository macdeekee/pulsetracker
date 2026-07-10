"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { BpmChart } from "@/components/bpm-chart";
import { RecoveryChart } from "@/components/recovery-chart";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatBpm, formatDateTime } from "@/lib/format";
import {
  createEmptyPulseStorageSnapshot,
  getDashboardStats,
  loadPulseStorageSnapshot,
  pulseStorageToCsv,
  pulseStorageToJson,
  subscribeToPulseStorage,
  type PulseStorageSnapshot
} from "@/lib/pulse-storage";

const emptySnapshot = createEmptyPulseStorageSnapshot();

export default function DashboardPage() {
  const snapshot = useSyncExternalStore(
    subscribeToPulseStorage,
    loadPulseStorageSnapshot,
    getServerSnapshot
  );

  const stats = useMemo(() => getDashboardStats(snapshot), [snapshot]);
  const cards = [
    ["Latest BPM", formatBpm(stats.latestBpm)],
    ["7 Day Average", formatBpm(stats.average7Day)],
    ["30 Day Average", formatBpm(stats.average30Day)],
    ["Lowest Recorded", formatBpm(stats.lowest)],
    ["Highest Recorded", formatBpm(stats.highest)],
    ["Total Measurements", String(stats.totalMeasurements)]
  ];

  function exportCsv() {
    downloadTextFile(
      "pulse-tracker-export.csv",
      pulseStorageToCsv(snapshot),
      "text/csv;charset=utf-8"
    );
  }

  function exportJson() {
    downloadTextFile(
      "pulse-tracker-export.json",
      pulseStorageToJson(snapshot),
      "application/json;charset=utf-8"
    );
  }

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
          <button
            type="button"
            onClick={exportCsv}
            className="focus-ring rounded-md border border-[var(--panel-border)] bg-[var(--panel)] px-4 py-3 text-sm font-semibold"
          >
            CSV
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="focus-ring rounded-md border border-[var(--panel-border)] bg-[var(--panel)] px-4 py-3 text-sm font-semibold"
          >
            JSON
          </button>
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
          <BpmChart readings={snapshot.readings} />
          <div className="mt-8">
            <RecoveryChart tests={snapshot.recoveryTests} />
          </div>
        </div>

        <aside className="rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-5">
          <h2 className="text-xl font-bold">Recent measurements</h2>
          <div className="mt-4 divide-y divide-[var(--panel-border)]">
            {snapshot.readings
              .slice(-8)
              .reverse()
              .map((reading) => (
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
            {snapshot.readings.length === 0 ? (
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

function downloadTextFile(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function getServerSnapshot(): PulseStorageSnapshot {
  return emptySnapshot;
}
