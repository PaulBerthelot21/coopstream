-- AlterTable
ALTER TABLE "WheelTextChallenge" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'IDLE';
ALTER TABLE "WheelTextChallenge" ADD COLUMN IF NOT EXISTS "drawnAt" TIMESTAMP(3);
ALTER TABLE "WheelTextChallenge" ADD COLUMN IF NOT EXISTS "doneAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "WheelTextChallenge_roomId_status_idx" ON "WheelTextChallenge"("roomId", "status");
