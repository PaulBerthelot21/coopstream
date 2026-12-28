-- Reprise des promos room dans les messages programmés.
-- Non destructif : les champs promo existants restent en place pour /overlay-promo.

ALTER TABLE "CoopStreamRoom" ADD COLUMN IF NOT EXISTS "promoMigrated" BOOLEAN NOT NULL DEFAULT false;
