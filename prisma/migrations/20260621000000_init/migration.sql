-- CreateTable
CREATE TABLE "PulseReading" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationSeconds" INTEGER NOT NULL,
    "rawCount" INTEGER NOT NULL,
    "bpm" INTEGER NOT NULL,
    "measurementType" TEXT,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "RecoveryTest" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "initialBpm" INTEGER NOT NULL,
    "recoveryBpm" INTEGER NOT NULL,
    "recoveryDrop" INTEGER NOT NULL
);

-- CreateIndex
CREATE INDEX "PulseReading_createdAt_idx" ON "PulseReading"("createdAt");

-- CreateIndex
CREATE INDEX "PulseReading_measurementType_idx" ON "PulseReading"("measurementType");

-- CreateIndex
CREATE INDEX "RecoveryTest_createdAt_idx" ON "RecoveryTest"("createdAt");
