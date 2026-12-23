-- Fiabilisation Régie Live V2 : conversion des anciens `fired`,
-- confirmation d’affichage overlay, une seule lecture active par room.
-- Non destructif : colonnes/index ajoutés, données conservées.

ALTER TABLE "LiveRegieEvent" ADD COLUMN IF NOT EXISTS "displayedAt" TIMESTAMP(3);

-- Anciens événements `fired` (V1) : plus de statut fourre-tout.
-- Session déjà terminée → stale (la file n’est pas perdue, elle est close avec le live).
UPDATE "LiveRegieEvent" AS event
SET
  "status" = 'stale',
  "updatedAt" = CURRENT_TIMESTAMP
FROM "LiveStreamSession" AS session
WHERE event."sessionId" = session."id"
  AND event."status" = 'fired'
  AND session."status" <> 'live';

-- Session live : le plus ancien `fired` encore dans sa fenêtre devient `playing`.
UPDATE "LiveRegieEvent" AS event
SET
  "status" = 'playing',
  "queuedAt" = COALESCE(event."queuedAt", event."firedAt", event."dueAt"),
  "playingAt" = COALESCE(event."playingAt", event."firedAt", event."dueAt"),
  "updatedAt" = CURRENT_TIMESTAMP
WHERE event."status" = 'fired'
  AND event."id" = (
    SELECT candidate."id"
    FROM "LiveRegieEvent" AS candidate
    INNER JOIN "LiveStreamSession" AS session
      ON session."id" = candidate."sessionId"
    WHERE candidate."roomKey" = event."roomKey"
      AND candidate."status" = 'fired'
      AND session."status" = 'live'
      AND COALESCE(candidate."firedAt", candidate."dueAt")
        + ((candidate."durationMs" + 2000) * INTERVAL '1 millisecond')
        >= CURRENT_TIMESTAMP
    ORDER BY COALESCE(candidate."queuedAt", candidate."firedAt", candidate."dueAt") ASC,
             candidate."dueAt" ASC,
             candidate."id" ASC
    LIMIT 1
  );

-- Autres `fired` d’une session live encore dans la fenêtre → file `queued`.
UPDATE "LiveRegieEvent" AS event
SET
  "status" = 'queued',
  "queuedAt" = COALESCE(event."queuedAt", event."firedAt", event."dueAt"),
  "updatedAt" = CURRENT_TIMESTAMP
FROM "LiveStreamSession" AS session
WHERE event."sessionId" = session."id"
  AND event."status" = 'fired'
  AND session."status" = 'live'
  AND COALESCE(event."firedAt", event."dueAt")
    + ((event."durationMs" + 2000) * INTERVAL '1 millisecond')
    >= CURRENT_TIMESTAMP;

-- `fired` trop vieux sur une session live → stale (jamais marqué affiché).
UPDATE "LiveRegieEvent"
SET
  "status" = 'stale',
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "status" = 'fired';

-- Si plusieurs `playing` coexistent déjà pour une room, n’en garder qu’un.
UPDATE "LiveRegieEvent" AS extra
SET
  "status" = 'queued',
  "playingAt" = NULL,
  "updatedAt" = CURRENT_TIMESTAMP
WHERE extra."status" = 'playing'
  AND extra."id" <> (
    SELECT keep."id"
    FROM "LiveRegieEvent" AS keep
    WHERE keep."roomKey" = extra."roomKey"
      AND keep."status" = 'playing'
    ORDER BY COALESCE(keep."playingAt", keep."queuedAt", keep."dueAt") ASC,
             keep."id" ASC
    LIMIT 1
  );

-- Une seule lecture active par room, y compris avec deux workers.
CREATE UNIQUE INDEX IF NOT EXISTS "LiveRegieEvent_one_playing_per_room"
ON "LiveRegieEvent" ("roomKey")
WHERE "status" = 'playing';
