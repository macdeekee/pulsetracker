import { NextResponse } from "next/server";
import { getPulseReadings, getRecoveryTests } from "@/lib/repositories";

export const dynamic = "force-dynamic";

export async function GET() {
  const [readings, recoveryTests] = await Promise.all([
    getPulseReadings(),
    getRecoveryTests()
  ]);

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    readings,
    recoveryTests
  });
}
