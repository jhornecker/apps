# Architecture

Hexagonale et clean : un domaine en TypeScript pur, des use cases écrits comme commandes et requêtes, des ports, des adaptateurs à la périphérie. **Toutes les dépendances pointent vers le domaine.**

## Arborescence

```
cadre/
  packages/
    domaine/          entités, objets valeur, règles de gestion, événements
    application/      commandes, requêtes, ports (interfaces)
    adaptateurs/
      fichiers/       DepotObjets : répertoire .md + historique
      sqlite/         Index
      assistant/      un sous-dossier par fournisseur LLM
      rendu/          client HTTP du service Python
      documents/      lot 2 : lecture du texte de pptx, docx, pdf, md
      applications/   SourceApplications : fichiers (lot 3 : leanix-mcp)
      transcriptions/ lot 2 : teams, plaud-mcp, manuel
      notification/   graph, smtp
      publication/    lot 3 : confluence, onedrive
    api/              Fastify ou Hono : une route par use case
    mcp/              lot 3 : serveur MCP
    front/            Nuxt, client de l'API via le BFF
  services/
    rendu-python/     python-pptx, python-docx
  docs/
  backlog/
  docker-compose.yml
```

## Couches et dépendances autorisées

| Couche | Peut importer | Ne doit jamais importer |
| --- | --- | --- |
| `domaine` | rien (hors zod) | tout le reste |
| `application` | `domaine` | adaptateurs, api, front, Node (`fs`, `http`) |
| `adaptateurs/*` | `application` (ports), `domaine` | `api`, `front`, un autre adaptateur |
| `api` | `application`, composition des adaptateurs | `front` |
| `front` | contrats d'API (types partagés) | `domaine` directement, adaptateurs |

Règle dependency-cruiser à maintenir (`.dependency-cruiser.cjs`) :

```js
forbidden: [
  { name: 'domaine-pur', from: { path: '^packages/domaine' },
    to: { pathNot: ['^packages/domaine', 'node_modules/zod'] } },
  { name: 'application-sans-infra', from: { path: '^packages/application' },
    to: { path: ['^packages/adaptateurs', '^packages/api', '^packages/front', '^(fs|path|http|node:)'] } },
  { name: 'adaptateurs-isoles', from: { path: '^packages/adaptateurs/([^/]+)' },
    to: { path: '^packages/adaptateurs/(?!$1)' } },
]
```

## Ports sortants

| Port | Rôle | Adaptateur MVP |
| --- | --- | --- |
| `DepotObjets` | Lire, écrire, historiser un objet | Répertoire `.md` |
| `Index` | Liens entrants/sortants, listes, vues nommées, recherche | SQLite |
| `Assistant` | Extraire, qualifier, rédiger | Compatible OpenAI (Azure OpenAI, Ollama…), Anthropic, aucun |
| `RenduDocuments` | Générer pptx / docx | Service Python |
| `LecteurDocuments` | Lire le texte de pptx, docx, pdf, md déposés (lot 2, import par IA) | Fichiers (`adaptateurs/documents`) |
| `SourceApplications` | Lister et lire les applications | Fichiers |
| `Notification` | Alertes mail, résumé hebdo | Microsoft Graph, SMTP |
| `Identite` | Utilisateur courant et rôles | OIDC (via BFF) |
| `Configuration` | Paramètres et secrets | Variables d'env / vault |
| `Horloge` | Date du jour | Système, fixe en test |
| `SourceCycleDeVie` | Cycles de vie des technologies (UX-E10-F05), désactivable ; liste officielle des produits (`listerProduits`, UX-E10-F15, cache 24 h) | endoflife.date (HTTP), aucun, mémoire (tests) |
| `JournalSynchronisationPort` | Journal des synchronisations | Fichier `parametrage/` |

Lot 2 : `SourceTranscriptions`. Lot 3 : `Publication`, adaptateurs MCP.

## Use cases

- **Un use case = un fichier**, une commande (écriture) ou une requête (lecture), entrée et sortie typées.
- **CQRS léger** : les commandes écrivent via `DepotObjets` puis mettent à jour `Index` ; les requêtes ne lisent que `Index`.
- Les erreurs métier sont retournées (`Result<T, ErreurMetier>`), jamais levées. Les exceptions sont réservées aux pannes techniques.
- Le contrôle des rôles se fait **dans le use case**, pas seulement dans le front ni dans la route.
- Les use cases sont exactement ce que l'API (et plus tard le serveur MCP) expose : aucune logique métier dans les routes.

```ts
// packages/application/commandes/deciderAdr.ts
export type DeciderAdr = {
  adrId: AdrId
  issue: 'accepte' | 'refuse' | 'reporte' | 'complement_demande'
  revueId: RevId
}
export const deciderAdr = (deps: { depot: DepotObjets; index: Index; identite: Identite; horloge: Horloge }) =>
  async (cmd: DeciderAdr): Promise<Result<Adr, ErreurMetier>> => { /* ... */ }
```

## Règles de gestion portées par le domaine (MVP)

- Cycles de vie de chaque type (transitions autorisées uniquement).
- Une initiative ne passe pas `decidee` tant qu'un ADR bloquant lié est `propose`.
- Une NC `acceptee` doit être ciblée par un lien `accepte` d'un ADR `accepte`.
- Une NC `en_remediation` doit porter un lien `remediee_par` vers un gap.
- Un lien n'est valide que si le couple (type source, type de lien, type cible) est autorisé.
- Un lien est déclaré dans le fichier de sa source uniquement ; le sens inverse vient de l'index.
- Une initiative `transitoire` a une `classement_echeance`.
- Le score de complétude est **indicatif** : il ne bloque aucun passage d'étape (décision de l'architecte).
