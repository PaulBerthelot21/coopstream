-- Régie Live V2 : une session live par room, dédup Twitch, file FIFO, journal.
-- Non destructif : colonnes/tables/index ajoutés, aucune table métier DROP.

-- AlterTable
ALTER TABLE "LiveStreamSession" ADD COLUMN IF NOT EXISTS "lastTwitchEventAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "LiveRegieTemplate" ADD COLUMN IF NOT EXISTS "source" TEXT NOT NULL DEFAULT 'twitch';

-- AlterTable
ALTER TABLE "LiveRegieEvent" ADD COLUMN IF NOT EXISTS "queuedAt" TIMESTAMP(3);
ALTER TABLE "LiveRegieEvent" ADD COLUMN IF NOT EXISTS "playingAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "LiveRegieRuntime" ADD COLUMN IF NOT EXISTS "lastKeepaliveAt" TIMESTAMP(3);
ALTER TABLE "LiveRegieRuntime" ADD COLUMN IF NOT EXISTS "eventsubSessionId" TEXT;
ALTER TABLE "LiveRegieRuntime" ADD COLUMN IF NOT EXISTS "keepaliveTimeoutSec" INTEGER;
ALTER TABLE "LiveRegieRuntime" ADD COLUMN IF NOT EXISTS "subscriptionsOk" BOOLEAN;
ALTER TABLE "LiveRegieRuntime" ADD COLUMN IF NOT EXISTS "lastSubscriptionCheckAt" TIMESTAMP(3);
ALTER TABLE "LiveRegieRuntime" ADD COLUMN IF NOT EXISTS "lastTwitchEventAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveTwitchMessage" (
    "id" TEXT NOT NULL,
    "roomKey" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "eventAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveTwitchMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveJournalEvent" (
    "roomKey" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "sessionId" TEXT,
    "source" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "offsetMs" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "test" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LiveJournalEvent_pkey" PRIMARY KEY ("roomKey","id")
);

-- Si deux sessions live coexistent déjà, ne garder que la plus récente.
UPDATE "LiveStreamSession" AS older
SET "status" = 'offline',
    "endedAt" = COALESCE(older."endedAt", CURRENT_TIMESTAMP)
WHERE older."status" = 'live'
  AND older."id" <> (
    SELECT newer."id"
    FROM "LiveStreamSession" AS newer
    WHERE newer."roomKey" = older."roomKey"
      AND newer."status" = 'live'
    ORDER BY newer."startedAt" DESC, newer."id" DESC
    LIMIT 1
  );

-- Une seule session `live` par room.
CREATE UNIQUE INDEX IF NOT EXISTS "LiveStreamSession_one_live_per_room"
ON "LiveStreamSession" ("roomKey")
WHERE "status" = 'live';

-- Templates séparés simulation / live Twitch.
DROP INDEX IF EXISTS "LiveRegieTemplate_roomKey_templateId_key";
CREATE UNIQUE INDEX IF NOT EXISTS "LiveRegieTemplate_roomKey_source_templateId_key"
ON "LiveRegieTemplate"("roomKey", "source", "templateId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveTwitchMessage_roomKey_eventAt_idx" ON "LiveTwitchMessage"("roomKey", "eventAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveJournalEvent_roomKey_at_idx" ON "LiveJournalEvent"("roomKey", "at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveJournalEvent_sessionId_at_idx" ON "LiveJournalEvent"("sessionId", "at");

-- AddForeignKey
ALTER TABLE "LiveTwitchMessage" DROP CONSTRAINT IF EXISTS "LiveTwitchMessage_roomKey_fkey";
ALTER TABLE "LiveTwitchMessage" ADD CONSTRAINT "LiveTwitchMessage_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LiveJournalEvent" DROP CONSTRAINT IF EXISTS "LiveJournalEvent_roomKey_fkey";
ALTER TABLE "LiveJournalEvent" ADD CONSTRAINT "LiveJournalEvent_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;
