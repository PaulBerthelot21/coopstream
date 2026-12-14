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
