# UX-E12-F01 · Une seule date de démarrage

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : domaine, application, API, front (campagne, fiche)  
**Sources** : décisions D3, D8 ; questions Q1, Q2, Q3, Q15  
**Dépend de** : rien (premier lot)  
**LLD** : oui, [`UX-E12-L1-LLD.md`](UX-E12-L1-LLD.md) (avec F02)

## Contexte

Aujourd'hui, une initiative a deux dates possibles : `demarrage`, écrit par l'Arbitrage (`definirDemarrage`, grille `front/composables/useGrilleGestes.ts:62`, vue simplifiée `components/budget/roadmap/CampagneSimplifiee.vue:64`) et lu par le budget (`domaine/src/budget-montants.ts:223`) ; et le placement des lots dans le scénario élu, écrit par la Planification (`placerLot`). Rien ne les relie. Le porteur : « fixer une initiative dans la campagne = fixer la date de l'initiative ».

## Story

En tant qu'architecte, porteur ou décideur, je veux qu'une initiative n'ait qu'une date de démarrage, la même dans la campagne, la fiche et la Roadmap, et pouvoir la décaler d'un seul endroit à l'autre.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-DEM-01 | Une initiative a **une seule date de démarrage**, `demarrage` (trimestre `2027-T2`, nulle : « à dater »). | D3 |
| RG-DEM-02 | `demarrage` passe des champs Budget (`domaine/src/budget.ts:138`, retiré de `CLES_BUDGET_INITIATIVE` l. 153) aux **champs de base** de l'initiative, avec le même nom et la même clé de fichier : **aucune migration**, clé omise tant qu'elle est nulle. Sans Budget, la date est visible et modifiable dans la fiche. | Q1 (par défaut, à confirmer) |
| RG-DEM-03 | Fixer ou décaler le démarrage dans la campagne (grille, vue simplifiée, lissage) et dans la fiche (en-tête, onglet Planning) appelle la **même commande** `definirDemarrage` et écrit la même donnée ; le budget et la Roadmap la suivent. | D3, Q15 |
| RG-DEM-04 | Décaler une initiative **décale ses lots datés du même nombre de trimestres** (F02 RG-LOT-04), dans la même écriture. | R2 |
| RG-DEM-05 | `dateSouhaitee` reste la demande, avant arbitrage ; elle ne fait jamais foi. Le budget continue de la prendre, marquée provisoire, tant que `demarrage` est nul. | Q2 (par défaut, à confirmer) |
| RG-DEM-06 | Droits inchangés : architecte et porteur (sur ses initiatives) ; dans une campagne, les règles de la campagne s'appliquent (exercice clos, édition). Contrôle dans le use case, erreurs en `Result`. | `permissions.ts:59, 126` |

## Critères d'acceptation

- [x] Une initiative décalée dans la grille de la campagne montre la même date dans sa fiche et sur la Roadmap, et inversement.
- [x] Avec Budget désactivé, la date se saisit dans la fiche ; le test `extensions-aucune-trace` reste vert (la clé n'est plus une clé Budget).
- [x] Un fichier d'initiative existant est relu sans changement ; aucune étape de migration n'est ajoutée.
- [x] Décaler de +1 trimestre une initiative à deux lots datés les décale tous deux de +1 (test du use case).

## Fichiers touchés (indicatif)

`packages/domaine/src/objets/initiative.ts`, `budget.ts`, `budget-arbitrage-gestes.ts` ; `packages/application/src/commandes/` (commande de démarrage) ; `packages/front/components/fiches/OngletPlanning.vue`, en-tête de la fiche ; `docs/conventions/typage.md`, `stockage.md`.

## Tests

Domaine : décalage (initiative et lots), date nulle. Use case : `definirDemarrage` depuis la fiche et depuis la campagne, refus d'un exercice clos, refus de rôle. Front : date affichée sans Budget.
