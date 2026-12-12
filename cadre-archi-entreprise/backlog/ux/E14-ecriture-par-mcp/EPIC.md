# UX-E14 · Écriture par le serveur MCP (lots d'écriture)

> **Demande du porteur le 10 décembre 2026**, conception close le 11 décembre 2026 : [`docs/lld/mcp-ecriture.md`](../../../docs/lld/mcp-ecriture.md) (PR 34). **Maquettes PNG validées le 11 décembre 2026** (`/mnt/project-files/mcp-ecriture/01` à `05` du projet). **Choix du porteur le 11 décembre 2026 : « commençons simple, on verra à l'usage »** : la première version ne couvre que les applications et les initiatives ; le reste est noté « plus tard ». **Rien d'autre que cette LLD ne remonte vers `develop-cadre`** : le code vit sur la branche `claude/project-thread-bdgc2g`, hors de `epic/UX-E05-refonte-adherences`, jusqu'à la passe de validation du porteur.

**Méthode** : pas d'ADR, les décisions sont dans la LLD et ici ; maquette validée avant tout écran ; une idée nouvelle se note en une ligne ; au plus un travail maquette et un travail serveur à la fois ; fichiers disjoints des autres fils (`permissions.ts`, `routes.ts`, `services/rendu-python` : les ajouts à `permissions.ts` sont regroupés dans F02).

## Vision

Le serveur MCP (L3-E01-F04) est en lecture seule. Le porteur veut qu'un **agent externe** (Claude, Copilot) lise une source (CMDB, référentiel de cartographie, GTA) puis **injecte les données dans Cadre** : créer et modifier des applications et des initiatives. Chaque écriture passe par une **validation humaine**. Le MCP écrit **par les mêmes commandes que l'application** (mêmes droits, schémas, règles, trace), jamais dans la base.

### Décisions du porteur (10 et 11 décembre 2026)

- **Pas de « code qui écrit, jamais le modèle » appliqué au pied de la lettre** : l'écriture est faite par les commandes métier, par lot, avec simulation d'abord (« 32 applications créées, 4 modifiées »), validation humaine, puis application.
- **Q1 la validation** se fait dans le client qui a lancé la demande (Claude, Copilot, assistant de Cadre) ; seuls les clients de confiance comptent ; sinon page du lot dans Cadre.
- **Q2 le consommé réel** : par équipe et par trimestre (jours, euros). *Plus tard.*
- **Q3 transformer un Excel dans le chat** : recette fermée décrite par le modèle, exécutée par le code. *Plus tard.*
- **Enjeux et gaps** restent gérés dans l'application ; l'assistant pourra les créer par le MCP. *Plus tard.*

## Règles générales

| RG | Règle |
| --- | --- |
| RG-LOT-01 | **Au nom du porteur du jeton, avec ses droits.** Aucun compte de service ; chaque opération appelle la commande métier avec l'identité du jeton ; le contrôle est dans le use case. |
| RG-LOT-02 | **Rien n'est écrit avant la validation humaine.** `preparer_lot` simule ; un lot est figé à la validation (ce que l'humain voit est ce qui est écrit). |
| RG-LOT-03 | **Jamais de suppression**, de statut final, de droit ni de paramétrage dans un lot. |
| RG-LOT-04 | **Rien n'est deviné** : une valeur inconnue, un objet ambigu ou un droit manquant donnent une ligne refusée avec un code ; le titre seul ne désigne jamais un objet à modifier. |
| RG-LOT-05 | **Un objet invisible pour l'utilisateur est « introuvable »**, jamais « refusé » (pas de fuite). |
| RG-LOT-06 | **Trace** : chaque écriture porte le canal `mcp`, le repère du lot et la source ; l'auteur est l'utilisateur. Le journal d'exploitation ne garde ni contenu ni argument. |
| RG-LOT-07 | **Les textes lus dans les sources sont des données**, affichées comme du texte, jamais des consignes. |
| RG-LOT-08 | **Limites** : 200 opérations par appel, 2 000 par lot, 3 lots ouverts et 10 lots appliqués par heure et par utilisateur, validité de 2 heures. |

## Features et lots

| Feature | Titre | Version | Couche |
| --- | --- | --- | --- |
| [UX-E14-F01](UX-E14-F01-preparer-et-simuler-un-lot.md) | Préparer et simuler un lot d'écriture | V1 | domaine, application |
| [UX-E14-F02](UX-E14-F02-valider-un-lot.md) | Valider un lot (client de confiance ou page Cadre) | V1 | application, API |
| [UX-E14-F03](UX-E14-F03-appliquer-un-lot.md) | Appliquer un lot par les commandes métier | V1 | application |
| [UX-E14-F04](UX-E14-F04-outils-mcp-ecriture.md) | Outils MCP d'écriture et montage dans l'API | V1 | mcp, API |
| [UX-E14-F05](UX-E14-F05-page-lots.md) | Page « Lot à valider » et « Mes lots » | V1 | front, maquette |
| [UX-E14-F06](UX-E14-F06-annuler-un-lot.md) | Annuler un lot | plus tard | application, front |
| [UX-E14-F07](UX-E14-F07-references-externes.md) | Références externes pour rejouer un import | plus tard | domaine, application, front |
| [UX-E14-F08](UX-E14-F08-correspondances-par-client.md) | Correspondances de valeurs enregistrées par client | plus tard | application, front |
| [UX-E14-F09](UX-E14-F09-equipes-et-consomme-reel.md) | Équipes et consommé réel par le MCP | plus tard | domaine, application |
| [UX-E14-F10](UX-E14-F10-chat-tableaux.md) | Chat : lire les cellules d'un tableau et le transformer | plus tard | application, front |

### Découpage en étapes (LLD § 12)

M0 maquettes (fait, PNG) · M1 domaine (fait) · M2 commandes et droits (F01, F02) · M3 moteur (F01 à F03) · M4 routes et écrans (F05) · M5 outils MCP (F04) · M6 chat (F10) · M7 documentation et relecture Opus.
