"use client";

import { useMemo, useState } from "react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { PulseReadingView } from "@/lib/pulse-storage";

const ranges = [
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
  { label: "All time", days: null }
];

export function BpmChart({ readings }: { readings: PulseReadingView[] }) {
  const [days, setDays] = useState<number | null>(30);
  const data = useMemo(() => {
    const latestTime = readings.reduce(
      (latest, reading) => Math.max(latest, new Date(reading.createdAt).getTime()),
      0
    );
    const cutoff = days == null ? null : latestTime - days * 24 * 60 * 60 * 1000;
    return readings
      .filter((reading) => cutoff == null || new Date(reading.createdAt).getTime() >= cutoff)
      .map((reading) => ({
        date: new Intl.DateTimeFormat("en", {
          month: "short",
          day: "numeric"
        }).format(new Date(reading.createdAt)),
        bpm: reading.bpm,
        type: reading.measurementType ?? "Resting"
      }));
  }, [days, readings]);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">BPM Over Time</h2>
        <div className="flex rounded-md border border-[var(--panel-border)] bg-[var(--panel)] p-1">
          {ranges.map((range) => (
            <button
              key={range.label}
              type="button"
              onClick={() => setDays(range.days)}
              className={`focus-ring rounded px-3 py-2 text-sm font-semibold ${
                days === range.days
                  ? "bg-[var(--foreground)] text-[var(--background)]"
                  : "text-[var(--muted)]"
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>
      <div className="h-80 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-3">
        {data.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 16, right: 16, bottom: 8, left: 0 }}>
              <XAxis dataKey="date" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} width={42} />
              <Tooltip
                contentStyle={{
                  background: "var(--panel)",
                  border: "1px solid var(--panel-border)",
                  borderRadius: 8,
                  color: "var(--foreground)"
                }}
              />
              <Line
                type="monotone"
                dataKey="bpm"
                stroke="var(--accent)"
                strokeWidth={3}
                dot={{ r: 3 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-full place-items-center text-sm text-[var(--muted)]">
            No measurements in this range.
          </div>
        )}
      </div>
    </section>
  );
}
