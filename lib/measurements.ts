export const durations = [15, 30, 60] as const;
export type DurationSeconds = (typeof durations)[number];

export const measurementTypes = [
  "Resting",
  "Exercise",
  "Recovery",
  "Sleep",
  "Other"
] as const;

export type MeasurementType = (typeof measurementTypes)[number];

export function calculateBpm(rawCount: number, durationSeconds: number): number {
  if (durationSeconds === 15) {
    return rawCount * 4;
  }

  if (durationSeconds === 30) {
    return rawCount * 2;
  }

  return rawCount;
}

export function normalizeMeasurementType(value: string): MeasurementType {
  const match = measurementTypes.find((type) => type === value);
  return match ?? "Other";
}
