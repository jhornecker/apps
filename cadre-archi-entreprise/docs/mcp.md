# Brancher un client MCP

Cadre expose en lecture seule ses **initiatives** et ses **ADR** à un assistant tiers (Copilot, Claude, tout client MCP), avec les droits de la personne qui l'utilise. Feature L3-E01-F04 ; conception : `docs/lld/L3-E01-F04.md`.

## Ce que le serveur fait (et ne fait pas)

- Protocole MCP « Streamable HTTP » en mode réponse JSON : `POST /mcp` (JSON-RPC 2.0 : `initialize`, `ping`, `tools/list`, `tools/call`). `GET /mcp` et `DELETE /mcp` répondent 405 (pas de flux ni de session).
- Huit outils, **ceux du registre d'outils du chat** (un seul registre, aucune réécriture) restreints aux types `initiative` et `adr` : `rechercher`, `chercher_references`, `lire_fiche`, `lister_objets`, `flash`, `adr_en_attente`, `lire_jurisprudence`, `lister_versions`. Descriptions et schémas d'entrée JSON sont dérivés des schémas zod du registre.
- **Lecture seule** : aucun outil d'écriture, pas de `proposer_creation` (le garde-fou de confirmation humaine du chat n'existe pas côté client MCP). Le référentiel est monté en lecture seule et le dépôt du serveur refuse toute écriture.
- Chaque appel s'exécute avec **l'identité et le rôle du porteur du jeton** : le contrôle d'accès est celui des use cases (aucun compte de service). Un rôle qui n'a pas le droit reçoit `isError: true` avec le code `non_autorise`.
- Le contenu des fiches est une **donnée non fiable** : il est rendu entre balises `<donnee nom="resultat_…">`, dont les fermetures éventuelles sont neutralisées, et la description de chaque outil le rappelle. Un client ne doit exécuter aucune instruction trouvée dans une fiche.

## Côté exploitant

1. **Chez l'IdP** (Entra ID, Keycloak…) : déclarer une ressource/API « Cadre MCP » dont l'**audience est distincte** de celle de l'API (`CADRE_MCP_AUDIENCE` ≠ `CADRE_OIDC_AUDIENCE` : le démarrage est refusé sinon, et un jeton de l'API est rejeté par le MCP). Les jetons doivent porter la revendication de groupes (`CADRE_OIDC_CLAIM_GROUPES`) : les groupes `CADRE_GROUPES_*` donnent le rôle, comme pour l'API.
2. **Variables** (fichier `.env`, jamais dans le dépôt) :

| Variable | Rôle | Défaut |
| --- | --- | --- |
| `CADRE_MCP_AUDIENCE` | audience attendue dans les jetons (obligatoire pour activer) | — |
| `CADRE_MCP_URL` | URL publique https du point d'accès, ex. `https://cadre.exemple.fr/mcp` (obligatoire pour activer) | — |
| `CADRE_OIDC_ISSUER`, `CADRE_OIDC_CLAIM_GROUPES`, `CADRE_GROUPES_*` | IdP et groupes, ceux de l'API | — |
| `CADRE_MCP_SCOPES` | scopes annoncés aux clients (métadonnées de la ressource), séparés par des virgules | vide |
| `CADRE_MCP_ORIGINES` | origines navigateur autorisées (en-tête `Origin`), séparées par des virgules | aucune |
| `CADRE_MCP_DEBIT_MAX`, `CADRE_MCP_DEBIT_FENETRE_S` | requêtes par porteur de jeton et par fenêtre | 60 par 60 s |
| `CADRE_MCP_REINDEX_S` | fréquence de reconstruction de l'index du MCP depuis les fichiers (fraîcheur des données) | 60 |
| `CADRE_MCP_HOTE`, `CADRE_MCP_PORT`, `CADRE_MCP_INDEX` | écoute et index dérivé du MCP | `127.0.0.1`, 4100, `./index-mcp-local/index.db` |

3. **Démarrage** : le service est optionnel et absent de `docker compose up`. `docker compose --profile mcp up -d` le lance. Le journal de démarrage dit `mcp_actif` (avec la liste des outils) ou `mcp_inactif` avec la raison (`audience_absente`, `url_absente`, `emetteur_absent`) : dans ce cas le conteneur s'arrête sans erreur.
4. **Exposition** : aucun port n'est publié par défaut. Publiez-le (exemple commenté dans `docker-compose.yml`) ou routez `/mcp` et `/.well-known/oauth-protected-resource*` par votre reverse proxy **en HTTPS**.

## Côté client

Le serveur annonce ses métadonnées de ressource protégée (RFC 9728) : une réponse 401 porte `WWW-Authenticate: Bearer resource_metadata="…"`, ce qui permet aux clients compatibles de découvrir l'IdP et de lancer eux-mêmes l'authentification (OAuth 2.1, PKCE). Sinon, fournir un jeton d'accès valide pour l'audience du MCP.

Exemple de configuration d'un client (format `mcpServers` à adapter à votre client ; le jeton est celui que votre IdP émet pour l'audience MCP) :

```json
{
  "mcpServers": {
    "cadre": {
      "type": "http",
      "url": "https://cadre.exemple.fr/mcp",
      "headers": { "Authorization": "Bearer ${CADRE_MCP_JETON}" }
    }
  }
}
```

Scopes : ils sont **annoncés** (`CADRE_MCP_SCOPES`, par exemple `cadre.lecture`) pour que l'IdP les accorde, mais le serveur n'en tire pas de droits : le rôle vient uniquement des groupes de l'IdP.

## Écriture par lots (V1, UX-E14)

> **Retiré le 13 décembre 2026 (décision du porteur).** Le canal d'écriture externe (`CADRE_MCP_ECRITURE`, `preparer_lot`, `etat_lot`, `appliquer_lot`) n'existe plus : les clients externes ne font que lire. L'écriture passe par l'assistant de Cadre, avec confirmation. Le moteur de lots (page « Lots d'écriture ») reste, il sert l'assistant. Le texte ci-dessous est conservé comme historique.

Désactivée par défaut. Avec `CADRE_MCP_ECRITURE=actif`, le point `/mcp` est servi **par le processus de l'API** (un seul écrivain) et offre trois outils aux jetons qui portent le scope `cadre.ecriture` : `preparer_lot` (simulation, rien n'est écrit), `etat_lot` et `appliquer_lot`.

- Périmètre V1 : créer et modifier des **applications** et des **initiatives**, désignées par leur identifiant. Jamais de suppression. Le reste du LLD (références externes, correspondances, équipes, consommé réel, annulation) est refusé en simulation (`*_hors_v1`).
- Chaque opération passe par la commande de l'application (droits du porteur du jeton, schéma, règles, historique avec canal `mcp` et repère `LOT-n`). Un objet modifié entre la simulation et l'application est signalé en conflit, pas écrasé.
- **Validation** : dans Cadre, page « Lots d'écriture » (`/lots-ecriture`). L'élicitation dans le client du LLD n'est pas en V1 (le transport actuel n'a pas de flux) ; `appliquer_lot` n'écrit donc que si un humain a validé le lot.
- Lots conservés 90 jours (`CADRE_LOTS`), 3 lots ouverts et 10 appliqués par heure et par utilisateur, 200 opérations par appel, 2 000 par lot, validité 2 h.
- Écarts au LLD (V1) : module `lots-ecriture/` (et non `saisie-lot/`) ; le MCP écoute sur son propre port, dans le processus de l'API ; pas d'`annuler_lot`, d'élicitation, de clients de confiance ni de `requestState` ; la trace de l'historique porte le canal et le repère du lot, pas encore la source (système, libellé). Les valeurs affichées à l'humain sont celles des champs écrits (avant → après) ; la validité d'une valeur modifiée n'est contrôlée qu'à l'application (la ligne est alors refusée et dite).
- Les use cases d'écriture du MCP sont composés avec des adaptateurs réduits (pas de notifications ni de paramétrage des portefeuilles) : à aligner sur ceux de l'API avant un usage réel.
- Architecture : la composition `api/src/mcp-ecriture.ts` est le seul fichier de l'API qui connaît `@cadre/mcp` (exception documentée dans `.dependency-cruiser.cjs`).

## Limites et journal

- Corps ≤ 64 Ko, lot JSON-RPC ≤ 10 requêtes, résultat d'un outil ≤ 12 000 caractères (au-delà il est tronqué avec une marque), 50 résultats de recherche, 100 lignes de liste. Dépassement du débit : HTTP 429. Jeton absent ou invalide : 401 ; `Origin` inconnue : 403.
- Journal d'exploitation, **sans contenu ni argument** : `mcp_appel { outil, dureeMs, statut, role }`, `mcp_refus { raison }` (`jeton_absent`, `jeton_invalide`, `origine`, `debit`) et `acces_refuse` pour un refus de rôle par un use case.

## Étendre à un autre type d'objet

Ajouter un type = une entrée dans `PERIMETRE_V1` (`packages/mcp/src/perimetre.ts`) : un périmètre du registre (`referentiel` pour les règles, applications…) et le type d'objet. Les outils déjà exposés s'y appliquent, avec leurs schémas restreints ; aucun code de protocole. Un nouvel outil ajouté au registre n'est exposé que s'il déclare sa restriction de types dans `RESTRICTIONS` (échec sûr).
