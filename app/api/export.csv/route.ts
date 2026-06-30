import { getPulseReadings, getRecoveryTests } from "@/lib/repositories";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export async function GET() {
  const [readings, recoveryTests] = await Promise.all([
    getPulseReadings(),
    getRecoveryTests()
  ]);

  const lines = [
    "type,id,createdAt,durationSeconds,rawCount,bpm,measurementType,notes,initialBpm,recoveryBpm,recoveryDrop",
    ...readings.map((reading) =>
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
    ...recoveryTests.map((test) =>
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

  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="pulse-tracker-export.csv"'
    }
  });
}
