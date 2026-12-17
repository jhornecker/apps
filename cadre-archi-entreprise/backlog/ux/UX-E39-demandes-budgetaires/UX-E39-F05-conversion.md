# UX-E39-F05 · Conversion des rallonges et jeux fictifs

**Epic** : UX-E39
**LLD** : `docs/lld/demandes-budgetaires.md` (§ 4)

## Story

En tant qu'architecte, je veux que les rallonges déjà demandées deviennent des demandes budgétaires sans perte, pour qu'elles apparaissent au comité.

## Règles

| RG | Règle |
| --- | --- |
| RG-DBU-40 | Étape `demandes_budgetaires` : `rallonge` → `demande_budgetaire` (motif `rallonge`), effet `rallonge` → `accorder` ; idempotente, à blanc, journal par codes. |
| RG-DBU-41 | Lecture tolérante d'un fichier non migré. |
| RG-DBU-42 | Jeu de la maquette et seeds : six demandes fictives, trois inscrites au comité du 19/01/2027. |

## Tests

Migration (fichiers temporaires), lecture tolérante, relecture du jeu.
