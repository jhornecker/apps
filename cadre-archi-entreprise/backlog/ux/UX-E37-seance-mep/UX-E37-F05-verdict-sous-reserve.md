# UX-E37-F05-verdict-sous-reserve · Verdict « acceptée sous réserve » et réserves suivies

**Epic** : UX-E37 · Séance du comité de mise en production
**Sources** : règle du porteur du 16 décembre 2026, PNG `seance-mep-v3` et `parametrage-checklist-mep`
**LLD** : `docs/lld/seance-mep.md` (§ 2.4, étape S4)

## Story

En tant que responsable de la production, je veux accepter une version sous réserve en nommant chaque réserve (qui, avant quand), pour que les réserves soient suivies comme des actions du comité.

## Règles

| RG | Règle |
| --- | --- |
| RG-SMEP-16 | Verdicts : Acceptée (`validee`), Acceptée sous réserve (`validee_sous_reserve`), Reportée, Rejetée ; codes existants gardés. |
| RG-SMEP-17 | Sous réserve exige au moins une réserve (`reserve_obligatoire`) ; chaque réserve devient une action de la séance liée à la release. |
| RG-SMEP-18 | Écriture en deux fichiers (instance puis initiative), défaite si la seconde échoue. |

## Critères d'acceptation

- [ ] Bloc « Réserves → actions suivies » conforme au PNG.
- [ ] Les réserves apparaissent dans les actions de la séance et sous la release dans l'onglet Mises en production.

## Tests

Domaine : verdict et réserves. Use case : réserve obligatoire, écriture défaite, droits.
