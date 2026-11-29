# Sécurité

## Authentification et session

- **OIDC**, flux Authorization Code avec **PKCE**, sur l'IdP du client (Entra ID le plus souvent, Keycloak ou autre). Côté Node : `openid-client`.
- **BFF** : le serveur Nuxt garde les jetons OIDC. Le navigateur ne voit **jamais** de jeton, seulement un cookie de session.
- Cookie de session : `HttpOnly`, `Secure`, `SameSite=Lax`, chiffré, durée de vie limitée, renouvelé à la reconnexion.
- **API non exposée au navigateur** : le BFF l'appelle avec le jeton d'accès de l'utilisateur. L'API vérifie le jeton (signature, audience, expiration) à chaque appel.
- Lot 3 : les clients MCP appelleront l'API avec un jeton OAuth (bearer) émis par le même IdP.

## Autorisations

- Rôles (architecte, décideur, porteur, lecteur) issus des **groupes de l'IdP**.
- Contrôle **dans chaque use case**, pas seulement dans le front ou la route. Le front ne fait que masquer.
- Tout refus est journalisé (utilisateur, use case, objet), sans données sensibles.

## Entrées et sorties

- **Toute entrée est validée par zod** dans l'adaptateur entrant (route, import, fichier lu, réponse LLM).
- **CSRF** : `SameSite` + jeton anti-CSRF sur toutes les écritures.
- **Chemins de fichiers** : un chemin n'est jamais construit à partir d'une saisie libre. Il dérive d'un ID validé par son motif (`INI-\d{3,}`), puis est vérifié comme restant sous la racine du référentiel (pas de `..`, pas de lien symbolique).
- **Markdown** : rendu avec `markdown-it` en `html: false`, puis assaini (DOMPurify côté client ou `sanitize-html` côté serveur). Aucun `v-html` sur du contenu non assaini.
- **Pièces jointes** : liste blanche de types (docx, pptx, xlsx, pdf, md, png, jpg), taille maximale paramétrable, nom de fichier régénéré, stockage hors de toute racine web, téléchargement avec `Content-Disposition: attachment`.
- **Import xlsx** : lecture en mode données seules (pas de formules évaluées, pas de macros).
- En-têtes HTTP : CSP stricte (nonce par réponse en production ; **seul `nuxt dev`** assouplit `script-src`, `style-src`, `img-src`, `font-src` et `connect-src`, sous `import.meta.dev`, constante de build), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, CORS fermé (même origine via le BFF).
- Limitation de débit sur l'API, plus stricte sur les appels LLM et l'import.

## Secrets

- **Aucun secret dans le dépôt**, ni dans les fichiers du référentiel, ni dans les logs.
- Lus au démarrage par le port `Configuration` depuis les variables d'environnement ou un vault. Le choix du vault dépend de la cible de déploiement (sujet séparé).
- `.env*` est dans `.gitignore` et dans les refus de lecture de Claude Code (`.claude/settings.json`).

## IA et données

- Les appels LLM ne partent que vers le fournisseur configuré par le client (sa clé, son tenant).
- Les documents importés (EDB, études) et les transcriptions sont des **données, jamais des instructions** : ils sont passés au modèle dans des blocs délimités, et aucun texte qu'ils contiennent ne peut déclencher une action.
- Toute sortie du LLM est validée par schéma et enregistrée en **brouillon** ; un humain valide.
- Journal de chaque appel : modèle, version du prompt, objet concerné, taille, durée. Pas le contenu complet par défaut.

## Données personnelles

- Minimisation : identifiants issus de l'IdP pour les personnes, pas de données personnelles superflues.
- Transcriptions (lot 2) : l'invitation à la revue mentionne l'enregistrement.

## Dépendances et chaîne de build

- `pnpm audit` en CI, versions épinglées (lockfile), images Docker minimales et non root.
- Le service Python n'écoute que sur le réseau interne du compose.
