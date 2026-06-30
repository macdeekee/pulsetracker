"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createPulseReading,
  createRecoveryTest
} from "@/lib/repositories";
import {
  calculateBpm,
  measurementTypes,
  normalizeMeasurementType
} from "@/lib/measurements";

function readInteger(formData: FormData, key: string): number {
  const value = Number(formData.get(key));
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${key} must be a non-negative integer.`);
  }
  return value;
}

export async function savePulseReading(formData: FormData) {
  const durationSeconds = readInteger(formData, "durationSeconds");
  const rawCount = readInteger(formData, "rawCount");
  const measurementType = normalizeMeasurementType(
    String(formData.get("measurementType") ?? "Resting")
  );
  const notesValue = String(formData.get("notes") ?? "").trim();

  if (![15, 30, 60].includes(durationSeconds)) {
    throw new Error("Duration must be 15, 30, or 60 seconds.");
  }

  await createPulseReading({
    durationSeconds,
    rawCount,
    bpm: calculateBpm(rawCount, durationSeconds),
    measurementType: measurementTypes.includes(measurementType)
      ? measurementType
      : "Other",
    notes: notesValue.length > 0 ? notesValue : null
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function saveRecoveryTest(formData: FormData) {
  const initialRawCount = readInteger(formData, "initialRawCount");
  const recoveryRawCount = readInteger(formData, "recoveryRawCount");
  const initialBpm = calculateBpm(initialRawCount, 15);
  const recoveryBpm = calculateBpm(recoveryRawCount, 15);

  await createRecoveryTest({
    initialBpm,
    recoveryBpm,
    recoveryDrop: initialBpm - recoveryBpm
  });

  revalidatePath("/");
  revalidatePath("/dashboard");
  redirect("/dashboard");
}
