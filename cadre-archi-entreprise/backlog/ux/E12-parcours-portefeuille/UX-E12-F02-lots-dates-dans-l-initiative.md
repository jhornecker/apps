# UX-E12-F02 · Lots datés dans l'initiative

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : domaine, application, API (écran : F04)  
**Sources** : décisions D3, D4 ; réponses R2, R3, R7 ; questions Q3, Q4, Q5  
**Dépend de** : F01  
**LLD** : oui, [`UX-E12-L1-LLD.md`](UX-E12-L1-LLD.md) (avec F01)

## Contexte

Les lots (`LotInitiative`, `domaine/src/lots.ts:28`) ont une durée mais pas de date : leur trimestre vit dans les placements du scénario élu (`domaine/src/objets/scenario.ts:17-29`). Les dépendances, les adhérences, les portes et l'onglet Lots lisent ces placements (`application/src/requetes/validation.ts:133`, `requetes/lire-lots.ts:81`, `requetes/roadmap-vues.ts:55`). Le porteur : « répartir se fait dans les initiatives, on a une capacité de découper en lots ».

## Story

En tant qu'architecte ou porteur, je veux dater chaque lot de mon initiative dans sa fiche, avec une équipe si je veux, et que tout Cadre lise ces dates.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-LOT-01 | Un lot gagne `demarrage` (trimestre, nul par défaut) et `equipe` (texte court, 1 à 60 caractères après `trim`, nul par défaut). Clés omises du fichier tant qu'elles sont nulles : **aucune migration**. | D4, R7 |
| RG-LOT-02 | **Trimestre effectif** d'un lot (calculé, jamais stocké) : son `demarrage` s'il est posé ; sinon **juste après le lot précédent** (fin du précédent dans l'ordre de la liste) ; le premier lot sans date démarre avec l'initiative. Initiative sans démarrage : lots « à dater ». Un lot abandonné ne compte pas. | R3, Q4 |
| RG-LOT-03 | Un lot dont le trimestre effectif est **avant le démarrage de l'initiative** porte l'alerte `lot_avant_demarrage` (ton alerte), **non bloquante**. | D4 |
| RG-LOT-04 | Décaler le démarrage de l'initiative de n trimestres décale du même n chaque lot **daté** ; les lots « à la suite » suivent d'eux-mêmes. Un lot livré n'est pas décalé. | R2, Q3 |
| RG-LOT-05 | **Suggestions d'équipe** : les équipes déjà saisies sur les lots des initiatives du même portefeuille, sans doublon (casse et accents ignorés), triées ; rendues par le serveur. Saisie libre acceptée. | R7, Q5 |
| RG-LOT-06 | Dater un lot passe par la commande de modification des lots existante (`modifierLots`, `lots.ts:20-51` côté application), qui revalide la taille et les cibles ; droits inchangés (architecte, porteur sur ses initiatives). | règles du domaine existantes |
| RG-LOT-07 | **Lecteurs basculés** : dépendances (tenue d'une dépendance `fin_debut` sur lot ou initiative), adhérences, attendus des portes, onglet Lots et vues de la Roadmap lisent le trimestre effectif des lots et le démarrage de l'initiative, **plus le scénario élu**. Les scénarios restent compilés jusqu'à F05 mais ne sont plus lus par ces écrans. | constat de l'EPIC |

## Critères d'acceptation

- [ ] Un lot daté au T1 d'une initiative qui démarre au T2 porte l'alerte `lot_avant_demarrage` ; l'enregistrement passe.
- [ ] Trois lots dont seul le premier est daté : les deux suivants s'enchaînent selon leur durée.
- [ ] Décaler l'initiative de +2 décale les lots datés de +2 ; un lot livré ne bouge pas.
- [ ] Une dépendance bloquante sur un lot est jugée tenue ou non d'après les dates de l'initiative et de ses lots, sans scénario élu (test de `validation.ts`, `lire-lots.ts`, dépendances).
- [ ] Les suggestions d'équipe ne citent que le portefeuille de l'initiative.

## Tests

Domaine : trimestre effectif (daté, à la suite, sans démarrage, abandonné), alerte, décalage, suggestions. Use case : dater un lot, refus de rôle, équipe trop longue refusée. Requêtes basculées : un test chacune sans aucun scénario dans le référentiel.
