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
- Boucle gage : un tirage de la roue passe le gage en « à faire » (un seul en attente par room, pas de nouveau tirage tant qu'il n'est pas traité). « Fait » / « Annuler » depuis `/remote` ou `/admin/challenges` ; l'état s'affiche dans `/overlay-defi-carrousel`. API : `/api/coopstream/rooms/<key>/wheel-items/gage` (migration `add_wheel_gage_status` à appliquer).
- Wall de clips : `/overlay-clips-wall` (envoi depuis `/remote`)
- Export OBS : bouton **Export OBS** dans `/overlay`
### Sécurité des routes live

Les POST `/api/overlay/{hype,clips,wheel-spin,test}` et `/api/gsi/ingest` exigent une `coopstreamKey` valide (room Prisma existante), sinon 401. Les events sont stockés uniquement par key (plus de scope `global`) ; les GET de poll prennent `?coopstreamKey=` et renvoient vide sans key.

### Statut overlay et heartbeat

- Les sources OBS `/overlay-*` ouvertes avec `?coopstreamKey=...` envoient un ping toutes les 10 s à `POST /api/overlay/heartbeat` (room Prisma valide requise).
- `/remote` interroge `GET /api/overlay/heartbeat?coopstreamKey=...` toutes les 5 s et affiche « Overlay connecté · dernier ping … » (hors ligne au-delà de 30 s sans ping).
- Le ping transporte aussi l’état EventSub de la roue channel points (`connecting`, `subscribed`, `reconnecting`, `error`) : `/remote` affiche un toast d’avertissement en cas de reconnexion ou d’erreur, et l’overlay logge `[wheel] EventSub …` en console.

### Limites de l’état live (en mémoire)

Hype, clips, events de test, spins de roue, GSI CS2 et heartbeats sont stockés en mémoire du process Node (`globalThis`), indexés par `coopstreamKey` :

- perdus à chaque redémarrage/déploiement (le hype repasse à off, le wall de clips est vide, l’état heartbeat repart de « aucun ping ») ;
- non partagés entre instances : en serverless ou multi-instance (ex. Vercel), un POST et le GET suivant peuvent tomber sur des instances différentes. Prévoir un seul process (`next start`) ou une persistance externe (Prisma/Redis) pour ce mode de déploiement ;
- clips : 12 items max, TTL 10 min.

Persistance Prisma de l’état live (hype on/off, clips récents) : non faite à ce stade.
