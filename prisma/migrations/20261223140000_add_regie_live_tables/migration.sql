-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveStreamSession" (
    "id" TEXT NOT NULL,
    "roomKey" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "twitchStreamId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "category" TEXT,
    "title" TEXT,
    "eventsubStatus" TEXT,
    "lastReconciledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveStreamSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveRegieTemplate" (
    "id" TEXT NOT NULL,
    "roomKey" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "offsetMs" INTEGER NOT NULL,
    "toastType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveRegieTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveRegieEvent" (
    "id" TEXT NOT NULL,
    "roomKey" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "offsetMs" INTEGER NOT NULL,
    "toastType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "firedAt" TIMESTAMP(3),
    "ackedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveRegieEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveRegieRuntime" (
    "roomKey" TEXT NOT NULL,
    "eventsubStatus" TEXT,
    "lastHelixAt" TIMESTAMP(3),
    "lastEventsubAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveRegieRuntime_pkey" PRIMARY KEY ("roomKey")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveStreamSession_roomKey_status_idx" ON "LiveStreamSession"("roomKey", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveStreamSession_roomKey_twitchStreamId_idx" ON "LiveStreamSession"("roomKey", "twitchStreamId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LiveRegieTemplate_roomKey_templateId_key" ON "LiveRegieTemplate"("roomKey", "templateId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveRegieTemplate_roomKey_idx" ON "LiveRegieTemplate"("roomKey");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LiveRegieEvent_sessionId_templateId_key" ON "LiveRegieEvent"("sessionId", "templateId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveRegieEvent_roomKey_status_idx" ON "LiveRegieEvent"("roomKey", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveRegieEvent_sessionId_status_idx" ON "LiveRegieEvent"("sessionId", "status");

-- AddForeignKey
ALTER TABLE "LiveStreamSession" ADD CONSTRAINT "LiveStreamSession_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRegieTemplate" ADD CONSTRAINT "LiveRegieTemplate_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRegieEvent" ADD CONSTRAINT "LiveRegieEvent_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRegieEvent" ADD CONSTRAINT "LiveRegieEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LiveStreamSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveRegieRuntime" ADD CONSTRAINT "LiveRegieRuntime_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;
