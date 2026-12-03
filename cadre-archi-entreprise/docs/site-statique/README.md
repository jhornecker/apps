# Site statique de Cadre

Captures **fidèles** (DOM rendu par l'appli réelle, CSS comprise) de chaque écran, sur le jeu de démonstration `seeds/`. Ouvrir `index.html` dans un navigateur : aucun serveur nécessaire. Les liens entre écrans fonctionnent ; les actions (boutons, formulaires) sont inertes.

## Régénérer

1. API de démonstration : `cd packages/api && node --import ./dev/md-texte.mjs --import tsx scripts/site-statique-api.ts` (port 3999, identité fixe).
2. Front : `cd packages/front && CADRE_URL_PUBLIQUE=http://localhost:3000 CADRE_OIDC_ISSUER=https://idp.exemple.test/realms/cadre CADRE_OIDC_CLIENT_ID=cadre CADRE_OIDC_CLIENT_SECRET=x CADRE_OIDC_AUDIENCE=cadre-api CADRE_SESSION_CLE=<32 caractères au moins> pnpm dev`.
3. `NODE_PATH=$(npm root -g) node docs/site-statique/capturer.cjs` (Playwright), qui écrit `pages/`.
