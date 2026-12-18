# UX-E37-F06-verdict-modifiable-cloture · Verdict modifiable, fiche figée, clôture

**Epic** : UX-E37 · Séance du comité de mise en production
**Sources** : règle du porteur du 16 décembre 2026, PNG `seance-mep-v3` et `parametrage-checklist-mep`
**LLD** : `docs/lld/seance-mep.md` (§ 2.4, § 2.5, étapes S4-S5)

## Story

En tant que comité, je veux pouvoir revenir sur un verdict tant que la séance est ouverte, et que la clôture reporte les versions non jugées, pour que rien ne reste en suspens sans trace.

## Règles

| RG | Règle |
| --- | --- |
| RG-SMEP-19 | Verdict modifiable tant que la séance n'est pas close ; la fiche est refigée ; réserves retirées passées à « abandonné » ; NC d'un rejet gardée (elle se lève). |
| RG-SMEP-20 | Au verdict, la fiche est figée (lignes et version du modèle) ; un passage jugé s'affiche depuis elle. |
| RG-SMEP-21 | « + Ouvrir une non-conformité » vise la version dépliée, à tout moment. |
| RG-SMEP-22 | Clôture : versions sans verdict reportées, tracées, inscriptibles à la séance suivante. |

## Critères d'acceptation

- [ ] Un passage d'avant ce lot s'affiche « checklist non figée ».
- [ ] Captures 1440 et 390 px comparées aux deux PNG ; mentions « Simulé » retirées ; relecture Opus.

## Tests

Domaine : figeage. Use cases : changement de verdict, clôture qui reporte, NC avec release. Maquette : test de concordance.
