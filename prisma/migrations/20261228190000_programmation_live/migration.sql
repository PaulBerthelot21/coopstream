-- Programmation Live : récurrence, activation, toasts et promos.
-- Non destructif : colonnes ajoutées avec défauts, données existantes conservées.
-- À appliquer hors production tant que le déploiement n’est pas demandé.

ALTER TABLE "LiveRegieTemplate" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'toast';
ALTER TABLE "LiveRegieTemplate" ADD COLUMN IF NOT EXISTS "enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "LiveRegieTemplate" ADD COLUMN IF NOT EXISTS "intervalMs" INTEGER;

ALTER TABLE "LiveRegieEvent" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'toast';
