import { prisma } from "@/lib/prisma";
import { toDateInputKey } from "@/lib/format";

export type PulseReadingView = {
  id: number;
  createdAt: string;
  durationSeconds: number;
  rawCount: number;
  bpm: number;
  measurementType: string | null;
  notes: string | null;
};

export type RecoveryTestView = {
  id: number;
  createdAt: string;
  initialBpm: number;
  recoveryBpm: number;
  recoveryDrop: number;
};

export async function createPulseReading(input: {
  durationSeconds: number;
  rawCount: number;
  bpm: number;
  measurementType: string | null;
  notes: string | null;
}) {
  return prisma.pulseReading.create({ data: input });
}

export async function createRecoveryTest(input: {
  initialBpm: number;
  recoveryBpm: number;
  recoveryDrop: number;
}) {
  return prisma.recoveryTest.create({ data: input });
}

export async function getPulseReadings(): Promise<PulseReadingView[]> {
  const rows = await prisma.pulseReading.findMany({
    orderBy: { createdAt: "asc" }
  });

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString()
  }));
}

export async function getRecoveryTests(): Promise<RecoveryTestView[]> {
  const rows = await prisma.recoveryTest.findMany({
    orderBy: { createdAt: "asc" }
  });

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString()
  }));
}

export async function getDashboardStats() {
  const now = Date.now();
  const [latest, all, sevenDay, thirtyDay] = await Promise.all([
    prisma.pulseReading.findFirst({ orderBy: { createdAt: "desc" } }),
    prisma.pulseReading.findMany({ select: { bpm: true } }),
    prisma.pulseReading.findMany({
      where: { createdAt: { gte: new Date(now - 7 * 24 * 60 * 60 * 1000) } },
      select: { bpm: true }
    }),
    prisma.pulseReading.findMany({
      where: { createdAt: { gte: new Date(now - 30 * 24 * 60 * 60 * 1000) } },
      select: { bpm: true }
    })
  ]);

  const bpms = all.map((row) => row.bpm);

  return {
    latestBpm: latest?.bpm ?? null,
    average7Day: average(sevenDay.map((row) => row.bpm)),
    average30Day: average(thirtyDay.map((row) => row.bpm)),
    lowest: bpms.length ? Math.min(...bpms) : null,
    highest: bpms.length ? Math.max(...bpms) : null,
    totalMeasurements: bpms.length
  };
}

export function groupAverageByDay(readings: PulseReadingView[]) {
  const buckets = new Map<string, { total: number; count: number }>();

  for (const reading of readings) {
    const key = toDateInputKey(new Date(reading.createdAt));
    const bucket = buckets.get(key) ?? { total: 0, count: 0 };
    bucket.total += reading.bpm;
    bucket.count += 1;
    buckets.set(key, bucket);
  }

  return Array.from(buckets, ([date, bucket]) => ({
    date,
    bpm: Math.round(bucket.total / bucket.count)
  }));
}

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}
