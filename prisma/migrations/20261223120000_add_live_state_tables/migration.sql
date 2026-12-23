-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveHypeState" (
    "roomKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveHypeState_pkey" PRIMARY KEY ("roomKey")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveClip" (
    "id" TEXT NOT NULL,
    "roomKey" TEXT NOT NULL,
    "clipId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "caption" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveClip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveWheelSpin" (
    "roomKey" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "reason" TEXT,
    "displayName" TEXT,

    CONSTRAINT "LiveWheelSpin_pkey" PRIMARY KEY ("roomKey")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveGsiSnapshot" (
    "roomKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveGsiSnapshot_pkey" PRIMARY KEY ("roomKey")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveOverlayHeartbeat" (
    "id" TEXT NOT NULL,
    "roomKey" TEXT NOT NULL,
    "overlay" TEXT NOT NULL,
    "lastPingAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveOverlayHeartbeat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveWheelHeartbeat" (
    "roomKey" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveWheelHeartbeat_pkey" PRIMARY KEY ("roomKey")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "LiveTestEvent" (
    "roomKey" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveTestEvent_pkey" PRIMARY KEY ("roomKey")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LiveClip_roomKey_clipId_key" ON "LiveClip"("roomKey", "clipId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveClip_roomKey_at_idx" ON "LiveClip"("roomKey", "at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "LiveOverlayHeartbeat_roomKey_overlay_key" ON "LiveOverlayHeartbeat"("roomKey", "overlay");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LiveOverlayHeartbeat_roomKey_idx" ON "LiveOverlayHeartbeat"("roomKey");

-- AddForeignKey
ALTER TABLE "LiveHypeState" ADD CONSTRAINT "LiveHypeState_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveClip" ADD CONSTRAINT "LiveClip_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveWheelSpin" ADD CONSTRAINT "LiveWheelSpin_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveGsiSnapshot" ADD CONSTRAINT "LiveGsiSnapshot_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveOverlayHeartbeat" ADD CONSTRAINT "LiveOverlayHeartbeat_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveWheelHeartbeat" ADD CONSTRAINT "LiveWheelHeartbeat_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveTestEvent" ADD CONSTRAINT "LiveTestEvent_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;
