-- Test ponctuel d’un message programmé, sans toucher à la file live.
CREATE TABLE IF NOT EXISTS "LiveRegiePreview" (
    "roomKey" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "toastType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "firedAt" TIMESTAMP(3) NOT NULL,
    "displayedAt" TIMESTAMP(3),

    CONSTRAINT "LiveRegiePreview_pkey" PRIMARY KEY ("roomKey")
);

ALTER TABLE "LiveRegiePreview" DROP CONSTRAINT IF EXISTS "LiveRegiePreview_roomKey_fkey";
ALTER TABLE "LiveRegiePreview" ADD CONSTRAINT "LiveRegiePreview_roomKey_fkey" FOREIGN KEY ("roomKey") REFERENCES "CoopStreamRoom"("key") ON DELETE CASCADE ON UPDATE CASCADE;
