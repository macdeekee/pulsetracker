import { toDateInputKey } from "@/lib/format";
import { normalizeMeasurementType } from "@/lib/measurements";
import type { MeasurementType } from "@/lib/measurements";

const STORAGE_KEY = "pulse-tracker.records.v1";
const STORAGE_EVENT = "pulse-tracker.records.changed";

let cachedRawValue: string | null = null;
let cachedSnapshot: PulseStorageSnapshot | null = null;
let fallbackSnapshot: PulseStorageSnapshot | null = null;

export type PulseReadingView = {
  id: number;
  createdAt: string;
  durationSeconds: number;
  rawCount: number;
  bpm: number;
  measurementType: MeasurementType | null;
  notes: string | null;
};

export type RecoveryTestView = {
  id: number;
  createdAt: string;
  initialBpm: number;
  recoveryBpm: number;
  recoveryDrop: number;
};

export type DashboardStats = {
  latestBpm: number | null;
  average7Day: number | null;
  average30Day: number | null;
  lowest: number | null;
  highest: number | null;
  totalMeasurements: number;
};

export type PulseStorageSnapshot = {
  version: 1;
  readings: PulseReadingView[];
  recoveryTests: RecoveryTestView[];
  nextReadingId: number;
  nextRecoveryTestId: number;
};

export function createEmptyPulseStorageSnapshot(): PulseStorageSnapshot {
  return {
    version: 1,
    readings: [],
    recoveryTests: [],
    nextReadingId: 1,
    nextRecoveryTestId: 1
  };
}

export function loadPulseStorageSnapshot(): PulseStorageSnapshot {
  if (!hasBrowserStorage()) {
    return getFallbackSnapshot();
  }

  try {
    const rawValue = window.localStorage.getItem(STORAGE_KEY);

    if (cachedSnapshot && cachedRawValue === rawValue) {
      return cachedSnapshot;
    }

    const snapshot = parsePulseStorageSnapshot(rawValue);
    cachedRawValue = rawValue;
    cachedSnapshot = snapshot;

    return snapshot;
  } catch {
    return getFallbackSnapshot();
  }
}

function parsePulseStorageSnapshot(rawValue: string | null): PulseStorageSnapshot {
  if (!rawValue) {
    return createEmptyPulseStorageSnapshot();
  }

  try {
    const parsed = JSON.parse(rawValue);
    const source = asObject(parsed);

    if (!source) {
      return createEmptyPulseStorageSnapshot();
    }

    const readings = normalizeArray(source.readings, normalizePulseReading);
    const recoveryTests = normalizeArray(
      source.recoveryTests,
      normalizeRecoveryTest
    );
    const highestReadingId = maxId(readings);
    const highestRecoveryTestId = maxId(recoveryTests);

    return {
      version: 1,
      readings,
      recoveryTests,
      nextReadingId: Math.max(
        readPositiveInteger(source.nextReadingId, 1),
        highestReadingId + 1
      ),
      nextRecoveryTestId: Math.max(
        readPositiveInteger(source.nextRecoveryTestId, 1),
        highestRecoveryTestId + 1
      )
    };
  } catch {
    return createEmptyPulseStorageSnapshot();
  }
}

export function createPulseReading(input: {
  durationSeconds: number;
  rawCount: number;
  bpm: number;
  measurementType: PulseReadingView["measurementType"];
  notes: string | null;
}): PulseReadingView {
  const snapshot = loadPulseStorageSnapshot();
  const reading = {
    id: snapshot.nextReadingId,
    createdAt: new Date().toISOString(),
    durationSeconds: input.durationSeconds,
    rawCount: input.rawCount,
    bpm: input.bpm,
    measurementType: input.measurementType,
    notes: input.notes
  };

  savePulseStorageSnapshot({
    ...snapshot,
    readings: [...snapshot.readings, reading],
    nextReadingId: reading.id + 1
  });

  return reading;
}

export function createRecoveryTest(input: {
  initialBpm: number;
  recoveryBpm: number;
  recoveryDrop: number;
}): RecoveryTestView {
  const snapshot = loadPulseStorageSnapshot();
  const recoveryTest = {
    id: snapshot.nextRecoveryTestId,
    createdAt: new Date().toISOString(),
    initialBpm: input.initialBpm,
    recoveryBpm: input.recoveryBpm,
    recoveryDrop: input.recoveryDrop
  };

  savePulseStorageSnapshot({
    ...snapshot,
    recoveryTests: [...snapshot.recoveryTests, recoveryTest],
    nextRecoveryTestId: recoveryTest.id + 1
  });

  return recoveryTest;
}

export function getDashboardStats(
  snapshot: PulseStorageSnapshot
): DashboardStats {
  const now = Date.now();
  const readings = snapshot.readings;
  const latest = readings.reduce<PulseReadingView | null>((current, reading) => {
    if (!current) {
      return reading;
    }

    return new Date(reading.createdAt).getTime() >
      new Date(current.createdAt).getTime()
      ? reading
      : current;
  }, null);
  const sevenDay = readings.filter(
    (reading) =>
      new Date(reading.createdAt).getTime() >= now - 7 * 24 * 60 * 60 * 1000
  );
  const thirtyDay = readings.filter(
    (reading) =>
      new Date(reading.createdAt).getTime() >= now - 30 * 24 * 60 * 60 * 1000
  );
  const bpms = readings.map((reading) => reading.bpm);

  return {
    latestBpm: latest?.bpm ?? null,
    average7Day: average(sevenDay.map((reading) => reading.bpm)),
    average30Day: average(thirtyDay.map((reading) => reading.bpm)),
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

export function pulseStorageToCsv(snapshot: PulseStorageSnapshot): string {
  const lines = [
    "type,id,createdAt,durationSeconds,rawCount,bpm,measurementType,notes,initialBpm,recoveryBpm,recoveryDrop",
    ...snapshot.readings.map((reading) =>
      [
        "pulse",
        reading.id,
        reading.createdAt,
        reading.durationSeconds,
        reading.rawCount,
        reading.bpm,
        reading.measurementType,
        reading.notes,
        "",
        "",
        ""
      ]
        .map(csvCell)
        .join(",")
    ),
    ...snapshot.recoveryTests.map((test) =>
      [
        "recovery",
        test.id,
        test.createdAt,
        "",
        "",
        "",
        "",
        "",
        test.initialBpm,
        test.recoveryBpm,
        test.recoveryDrop
      ]
        .map(csvCell)
        .join(",")
    )
  ];

  return lines.join("\n");
}

export function pulseStorageToJson(snapshot: PulseStorageSnapshot): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      readings: snapshot.readings,
      recoveryTests: snapshot.recoveryTests
    },
    null,
    2
  );
}

export function subscribeToPulseStorage(
  onChange: () => void
) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  function refresh() {
    onChange();
  }

  function onStorage(event: StorageEvent) {
    if (event.key === STORAGE_KEY) {
      refresh();
    }
  }

  window.addEventListener("storage", onStorage);
  window.addEventListener(STORAGE_EVENT, refresh);

  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(STORAGE_EVENT, refresh);
  };
}

function savePulseStorageSnapshot(snapshot: PulseStorageSnapshot) {
  if (!hasBrowserStorage()) {
    throw new Error("Local storage is unavailable in this browser.");
  }

  const rawValue = JSON.stringify(snapshot);
  window.localStorage.setItem(STORAGE_KEY, rawValue);
  cachedRawValue = rawValue;
  cachedSnapshot = snapshot;
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

function hasBrowserStorage() {
  return typeof window !== "undefined" && "localStorage" in window;
}

function getFallbackSnapshot() {
  fallbackSnapshot ??= createEmptyPulseStorageSnapshot();
  return fallbackSnapshot;
}

function normalizeArray<T>(
  value: unknown,
  normalize: (item: unknown) => T | null
): T[] {
  return Array.isArray(value)
    ? value.map((item) => normalize(item)).filter((item): item is T => item != null)
    : [];
}

function normalizePulseReading(value: unknown): PulseReadingView | null {
  const source = asObject(value);

  if (!source) {
    return null;
  }

  const id = readPositiveInteger(source.id, 0);
  const createdAt = readIsoDate(source.createdAt);
  const durationSeconds = readPositiveInteger(source.durationSeconds, 0);
  const rawCount = readNonNegativeInteger(source.rawCount, -1);
  const bpm = readNonNegativeInteger(source.bpm, -1);

  if (!id || !createdAt || !durationSeconds || rawCount < 0 || bpm < 0) {
    return null;
  }

  return {
    id,
    createdAt,
    durationSeconds,
    rawCount,
    bpm,
    measurementType:
      typeof source.measurementType === "string"
        ? normalizeMeasurementType(source.measurementType)
        : null,
    notes: typeof source.notes === "string" ? source.notes : null
  };
}

function normalizeRecoveryTest(value: unknown): RecoveryTestView | null {
  const source = asObject(value);

  if (!source) {
    return null;
  }

  const id = readPositiveInteger(source.id, 0);
  const createdAt = readIsoDate(source.createdAt);
  const initialBpm = readNonNegativeInteger(source.initialBpm, -1);
  const recoveryBpm = readNonNegativeInteger(source.recoveryBpm, -1);
  const recoveryDrop = readInteger(source.recoveryDrop, Number.NaN);

  if (
    !id ||
    !createdAt ||
    initialBpm < 0 ||
    recoveryBpm < 0 ||
    !Number.isInteger(recoveryDrop)
  ) {
    return null;
  }

  return {
    id,
    createdAt,
    initialBpm,
    recoveryBpm,
    recoveryDrop
  };
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readIsoDate(value: unknown): string | null {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? value
    : null;
}

function readInteger(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) ? value : fallback;
}

function readNonNegativeInteger(value: unknown, fallback: number): number {
  const number = readInteger(value, fallback);
  return number >= 0 ? number : fallback;
}

function readPositiveInteger(value: unknown, fallback: number): number {
  const number = readInteger(value, fallback);
  return number > 0 ? number : fallback;
}

function maxId(items: Array<{ id: number }>): number {
  return items.reduce((highest, item) => Math.max(highest, item.id), 0);
}

function csvCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}
