"use client";

import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { RecoveryTestView } from "@/lib/pulse-storage";

export function RecoveryChart({ tests }: { tests: RecoveryTestView[] }) {
  const data = tests.map((test) => ({
    date: new Intl.DateTimeFormat("en", {
      month: "short",
      day: "numeric"
    }).format(new Date(test.createdAt)),
    drop: test.recoveryDrop,
    initial: test.initialBpm,
    recovery: test.recoveryBpm
  }));

  return (
    <section>
      <h2 className="mb-4 text-2xl font-bold">Recovery Trend</h2>
      <div className="h-72 rounded-lg border border-[var(--panel-border)] bg-[var(--panel)] p-3">
        {data.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 16, right: 16, bottom: 8, left: 0 }}>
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
              <Bar dataKey="drop" fill="var(--green)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-full place-items-center text-sm text-[var(--muted)]">
            No recovery tests yet.
          </div>
        )}
      </div>
    </section>
  );
}
