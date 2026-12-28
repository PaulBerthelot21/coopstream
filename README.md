# CoopStream

Local real-time stream challenge overlay tool built with Next.js.

## Features
- Real-time overlay (OBS)
- Challenge system
- Reward animations

## Stack
- Next.js
- Zustand
- Framer Motion
- TailwindCSS

## Variables d’environnement critiques

- `BETTER_AUTH_URL` : URL publique de l’app (obligatoire en runtime production).
- `BETTER_AUTH_SECRET` : secret Better Auth (obligatoire en runtime production, minimum recommandé 32+ caractères aléatoires).
- `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` : OAuth Twitch.
- `TWITCH_ALLOW_GLOBAL_TOKEN_FALLBACK` :
  - `1` => autorise le fallback vers `TWITCH_ACCESS_TOKEN` quand le token utilisateur n’est pas disponible.
  - toute autre valeur => fallback global désactivé (recommandé).

Note : pendant la phase `next build`, l’application applique des fallbacks contrôlés pour l’auth afin d’éviter un crash de compilation quand les variables auth ne sont pas injectées à ce stade.

## Migrations Prisma (production)

`npm run build` ne fait que `prisma generate` — **pas** `prisma migrate deploy`. Après un merge qui ajoute des colonnes (ex. overlay promo), il faut appliquer les migrations sur la base **production** avant d’utiliser la feature.

### Symptôme typique

- `/admin/promo` → Sauvegarder échoue (toast d’erreur).
- L’API `POST /api/coopstream/rooms/<key>/events` avec `UPSERT_PROMO` renvoie **503** `{ "error": "DB indisponible (migrations manquantes ?)" }` si les colonnes `promo*` n’existent pas encore.

### Étapes (sans coller de secrets)

1. Récupérer `DATABASE_URL` depuis le dashboard d’hébergement (Vercel → Project → Settings → Environment Variables, ou le provider Postgres / Neon). Ne pas coller l’URL dans un chat / ticket.
2. En local, depuis la racine du repo à jour (`main`) :

```bash
export DATABASE_URL="…"   # URL prod, dans ton shell seulement
npm run prisma:migrate:deploy
```

Équivalent : `npx prisma migrate deploy --schema prisma/schema.prisma`

3. Vérifier que Prisma applique (ou confirme déjà appliquée) la migration `20261215080000_add_promo_overlay_fields` (colonnes `promoEnabled`, `promoMessage`, `promoLink`, `promoCta`, `promoIntervalMs`, `promoDurationMs` sur `CoopStreamRoom`).
4. Recharger `/admin/promo` et sauvegarder à nouveau — pas besoin de redéployer l’app si le code promo est déjà en prod.

### Pourquoi ce n’est pas dans `build`

Au build Vercel, `DATABASE_URL` n’est pas toujours injectée (un fallback local est utilisé uniquement pour `prisma generate`). Brancher `migrate deploy` sur `build` risque donc d’échouer ou de viser la mauvaise base. La migration reste une étape **explicite** post-merge / pré-usage feature.

## Features live pack

- Télécommande potes : `/remote?coopstreamKey=...`
- Mode hype : bouton **Hype** dans la nav (tous les overlays qui montent `HypeFx`)
- CS2 HUD : `/overlay-scoreboard?coopstreamKey=...` + `GSI_COOPSTREAM_KEY=... npm run dev:gsi` (port 3001 → `/api/gsi/ingest`, clé aussi acceptée via `auth.token` du cfg CS2)
- Roue channel points : reward Twitch dont le titre contient `roue` / `wheel` / `défi`
- Boucle gage : un tirage de la roue passe le gage en « à faire » (un seul en attente par room, pas de nouveau tirage tant qu'il n'est pas traité). « Fait » / « Annuler » depuis `/remote` ou `/admin/challenges`. Sources OBS : Carrousel de défis `/overlay-defi-carrousel`, Résultat de la roue `/overlay-wheel-result` (le gage s’affiche tant qu’il est en cours). API : `/api/coopstream/rooms/<key>/wheel-items/gage` (migration `add_wheel_gage_status` à appliquer). Les anciennes routes `/overlay-new-gage`, `/overlay-scoreboard`, `/overlay-clips-wall` et `/overlay-sound-cue` restent disponibles pour les scènes OBS déjà installées.
- Wall de clips : `/overlay-clips-wall` (envoi depuis `/remote`)
- Messages live : `/admin/regie`. Sources OBS : Notification `/overlay-regie-toast`, Promotion `/overlay-regie-promo`, Carrousel Promotion `/overlay-promo` (URL historique).
- Export OBS : bouton **Export OBS** dans `/overlay`

### Régie live et simulation

La détection Twitch passe par EventSub `stream.online` / `stream.offline` / `channel.update` (overlay OBS ou admin). Une seule session `live` par room, même si plusieurs clients voient le démarrage en même temps. Les messages Twitch sont dédupliqués durablement ; un événement périmé ou hors ordre est ignoré. Après une reconnexion EventSub (y compris `reconnect_url` Twitch), le serveur vérifie les subscriptions, l’expiration de session, et réconcilie avec Helix (`started_at`, catégorie) — y compris admin fermé, via heartbeat overlay ou poll toast.

Les toasts OBS passent par une file FIFO persistante : un toast n’interrompt jamais le précédent, la durée est respectée, reload / ack / erreur réseau / doublon sont gérés. Un toast n’est marqué affiché que lorsque l’overlay confirme l’affichage réel ; le timer seul ne suffit pas. Un ACK sur un toast encore en file est refusé. Simulation et live réel ont des files séparées.

La régie tient un journal (début/fin, changement de jeu, événements, marqueurs) avec timecode relatif. Export JSON `coopstream.live-journal` v1, copie manuelle vers le poste de montage. Aucune intégration directe avec Guigui Studio.

**Simulation (sans live Twitch)** — utile pour Bryan comme pour un test local :

1. Appliquer les migrations `20261223140000_add_regie_live_tables`, `20261223180000_add_regie_live_v2` puis `20261223200000_regie_live_harden` sur la base **locale** (`npm run prisma:migrate:deploy`). Ne pas migrer la prod depuis cette PR.
2. Ouvrir `/admin/regie`, cliquer **Démarrer simulation**.
3. Programmer un toast (ex. `00:00:05`), ouvrir `/overlay-regie-toast?coopstreamKey=...`.
4. Le toast part tout seul à l’offset, avec accusé overlay. **Arrêter simulation** clôt la session.

Chaque compte Twitch pilote **sa** room : Bryan peut streamer sans que Paul soit connecté.
### Sécurité des routes live

Les POST `/api/overlay/{hype,clips,wheel-spin,test}` et `/api/gsi/ingest` exigent une `coopstreamKey` valide (room Prisma existante), sinon 401. Les events sont stockés uniquement par key (plus de scope `global`) ; les GET de poll prennent `?coopstreamKey=` et renvoient vide sans key.

### Statut overlay et heartbeat

- Les sources OBS `/overlay-*` ouvertes avec `?coopstreamKey=...` envoient un ping toutes les 10 s à `POST /api/overlay/heartbeat` (room Prisma valide requise).
- `/remote` interroge `GET /api/overlay/heartbeat?coopstreamKey=...` toutes les 5 s et affiche « Overlay connecté · dernier ping … » (hors ligne au-delà de 30 s sans ping).
- Le ping transporte aussi l’état EventSub de la roue channel points (`connecting`, `subscribed`, `reconnecting`, `error`) : `/remote` affiche un toast d’avertissement en cas de reconnexion ou d’erreur, et l’overlay logge `[wheel] EventSub …` en console.

### Persistance de l’état live (Prisma)

Hype, clips, events de test, spins de roue, GSI CS2 et heartbeats sont persistés en PostgreSQL (tables `Live*`, migration `20261223120000_add_live_state_tables`), indexés par `coopstreamKey`. L’état survit aux redémarrages et est partagé entre instances serverless.

Règles conservées :

- isolation par room (`coopstreamKey`) ; pas de scope `global` ;
- clips : 12 items max, TTL 10 min ;
- spin de roue : TTL 60 s ; event de test : TTL 30 s ;
- heartbeat : hors ligne après 30 s, oubli d’un overlay après 10 min, 40 overlays max par room ;
- déduplication : un même `id` d’event (clip, spin, test) n’est enregistré qu’une fois ; un état plus ancien (`at`) n’écrase pas un plus récent ;
- écritures atomiques : `UPDATE … WHERE at < incoming` puis `INSERT`, avec retry de l’`UPDATE` si l’insert perd la course (`P2002`) ;
- suppressions d’expiry : `DELETE` conditionné par `roomKey` + `eventId` + `at` lus, puis relecture — un GET ne peut plus effacer un event plus récent.

Les contrats HTTP des overlays OBS, de `/remote` et des routes admin restent inchangés. Les POST acceptent en plus un `id` / `at` optionnels pour la déduplication. Les champs `degraded` / `reason` ajoutés en cas de migration absente sont ignorés par les polls OBS existants.

Tant que la migration live n’est pas appliquée **et** que le client Prisma expose les modèles `Live*` :
- `GET` live répond **200** avec le payload vide habituel **plus** `degraded: true` et `reason: "live-migration-missing"` (les overlays OBS qui ignorent les champs extra conservent le dernier UI, sans prétendre que le live est fiable) ;
- `POST` live répond **503** `{ error: "live-degraded", degraded: true, reason: "live-migration-missing" }` — pas de repli mémoire process en serverless.

Le repli mémoire reste réservé aux tests unitaires dont le mock Prisma n’expose pas les modèles live. Après `prisma migrate deploy`, Prisma est la source de vérité.

Le singleton Prisma (`lib/prisma.ts`) reste sur `globalThis` uniquement pour réutiliser le client, pas pour l’état live.

### Coût poll / écriture

- `GET` clips et heartbeat : lecture seule (filtre TTL / stale en mémoire de requête, sans `DELETE`).
- `GET` hype et GSI : lecture seule.
- `GET` wheel / test : lecture, plus un `DELETE` conditionnel seulement si l’event lu est expiré.
- Prune clips (TTL + max 12) et prune heartbeat : uniquement sur `POST`.

### Recette PostgreSQL jetable

Les tests Prisma factices ne suffisent pas. Sur une base **locale** uniquement :

```bash
export DATABASE_URL="postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
npm run test:live-pg-recipe
```

La recette refuse tout hôte non local. Les migrations du dépôt référencent les tables Better Auth sans les créer, et `migrate deploy` refuse une base déjà peuplée sans historique Prisma : la recette amorce `user` / `session` / `account` / `verification`, puis exécute les fichiers SQL de migration. Parcours « fresh » : toutes les migrations, dont live. Parcours « existing » : schéma d’avant, contrôle que `LiveHypeState` est absent, puis migration live. Deux process Node indépendants (plus un troisième client de contrôle) exécutent des écritures vraiment concurrentes : events hors ordre, doublons, expiry + nouvel event simultané.

### Préparer une base avant `migrate deploy`

Les migrations historiques du dépôt ne créent pas les tables Better Auth (`user`, `session`, `account`, `verification`). La migration `20260320150000_add_coopstreamroom_userid` référence `user`. **Ne pas réécrire** ces fichiers historiques.

Sur une base de production déjà en service, `_prisma_migrations` existe déjà et le schéma d’avant le lot live est en place : passer directement à `prisma migrate deploy`.

Sur une base **jetable** qui doit représenter ce schéma d’avant :

1. Créer les tables Better Auth (prérequis hors historique Prisma).
2. Exécuter, sans les modifier, les SQL des migrations antérieures à `20261223120000_add_live_state_tables`.
3. Enregistrer chacune dans `_prisma_migrations` avec Prisma lui-même :

```bash
npx prisma migrate resolve --applied <nom_migration> --schema prisma/schema.prisma
```

4. Vérifier que `LiveHypeState` est absent et que les données métier (rooms, challenges, gages, users) sont présentes.

Un `migrate deploy` depuis une base vide échoue : `init` passe, puis `userId` est ajouté, puis la FK vers `user` échoue. Relancer ensuite n’est pas possible sans réécrire l’historique (`userId` existe déjà). D’où le baseline ci-dessus, uniquement pour reconstruire l’état pré-live.

### Recette `prisma migrate deploy`

```bash
export DATABASE_URL="postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
npm run test:live-migrate-deploy
```

La recette refuse tout hôte non local. Elle prépare une base jetable au schéma pré-live avec un `_prisma_migrations` légitime, insère des données existantes, lance `prisma migrate deploy` deux fois, vérifie que ces données sont conservées et que le second passage répond `No pending migrations to apply`. Elle ne DROP aucune table `Live*`.

### Migration live (production) — ne pas lancer depuis la CI

`npm run build` ne fait que `prisma generate`. Après merge, appliquer **explicitement** sur la base cible (jamais coller `DATABASE_URL`) :

```bash
export DATABASE_URL="…"   # dashboard d’hébergement, shell local seulement
npm run prisma:migrate:deploy
```

Vérifier que `20261223120000_add_live_state_tables` est appliquée (tables `LiveHypeState`, `LiveClip`, `LiveWheelSpin`, `LiveGsiSnapshot`, `LiveOverlayHeartbeat`, `LiveWheelHeartbeat`, `LiveTestEvent`). Un second `migrate deploy` doit être idempotent.

La régie live ajoute `20261223140000_add_regie_live_tables` (`LiveStreamSession`, `LiveRegieTemplate`, `LiveRegieEvent`, `LiveRegieRuntime`). La V2 ajoute `20261223180000_add_regie_live_v2` (une session live par room, `LiveTwitchMessage`, `LiveJournalEvent`, file FIFO). Le lot de fiabilisation ajoute `20261223200000_regie_live_harden` (conversion des anciens `fired`, `displayedAt`, une seule lecture toast par room). À appliquer explicitement après merge, jamais depuis cette PR, et jamais coller `DATABASE_URL`.

### Recette Régie Live V2

```bash
export DATABASE_URL="postgresql://coopstream:coopstream@127.0.0.1:5432/coopstream_recipe"
npm run test:regie-v2-recipe
```

La recette refuse tout hôte non local. Elle migre une base jetable, lance plusieurs process, deux rooms indépendantes, une reconnexion simulée, plusieurs toasts simultanés, puis vérifie les polls des overlays existants (hype, clips, roue, heartbeat, GSI, test, toast régie).

### Rollback live

Aucun script, recette ou démarrage d’app ne DROP les tables `Live*`. Un rollback est une action **manuelle**, uniquement sur la base concernée, hors prod tant que non validé.

1. Redéployer le commit précédent si le code live ne doit plus tourner.
2. Si le schéma doit vraiment revenir en arrière, un opérateur exécute lui-même, dans son shell :

```sql
ALTER TABLE "LiveTestEvent" DROP CONSTRAINT IF EXISTS "LiveTestEvent_roomKey_fkey";
ALTER TABLE "LiveWheelHeartbeat" DROP CONSTRAINT IF EXISTS "LiveWheelHeartbeat_roomKey_fkey";
ALTER TABLE "LiveOverlayHeartbeat" DROP CONSTRAINT IF EXISTS "LiveOverlayHeartbeat_roomKey_fkey";
ALTER TABLE "LiveGsiSnapshot" DROP CONSTRAINT IF EXISTS "LiveGsiSnapshot_roomKey_fkey";
ALTER TABLE "LiveWheelSpin" DROP CONSTRAINT IF EXISTS "LiveWheelSpin_roomKey_fkey";
ALTER TABLE "LiveClip" DROP CONSTRAINT IF EXISTS "LiveClip_roomKey_fkey";
ALTER TABLE "LiveHypeState" DROP CONSTRAINT IF EXISTS "LiveHypeState_roomKey_fkey";
DROP TABLE IF EXISTS "LiveTestEvent";
DROP TABLE IF EXISTS "LiveWheelHeartbeat";
DROP TABLE IF EXISTS "LiveOverlayHeartbeat";
DROP TABLE IF EXISTS "LiveGsiSnapshot";
DROP TABLE IF EXISTS "LiveWheelSpin";
DROP TABLE IF EXISTS "LiveClip";
DROP TABLE IF EXISTS "LiveHypeState";
DELETE FROM "_prisma_migrations" WHERE migration_name = '20261223120000_add_live_state_tables';
```

L’état live de ces tables est alors perdu ; rooms, challenges, gages et auth ne sont pas touchés. Tant que ce SQL n’est pas lancé à la main, les tables restent en place.
