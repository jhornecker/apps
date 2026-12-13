# UX-E19-F06-retrait-des-evaluations-datees · Retrait des évaluations datées

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : tous  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche »)  
**PNG** : sans objet  
**LLD** : `docs/lld/UX-E19.md`

## Story

En tant qu'équipe, nous voulons retirer le code des évaluations datées une fois la conversion faite, pour ne garder qu'un seul chemin.

## Règles

| RG-ADQ-050 | Retirés : type `evaluation` et `EvaId` (lecture des archives seulement), routes `/evaluations/*` et commandes associées, écran `/evaluations/:id`, onglet Évaluations. |
| RG-ADQ-051 | Gardés et déplacés sur l'application : verdicts, propositions de verdicts de l'assistant, graphe, NC depuis un verdict. |
| RG-ADQ-052 | Abandonnés (Q4, Q5) : ADR rédigé depuis une évaluation, contradictions entre sources, validation du graphe. |
| RG-ADQ-053 | Conventions à jour : `typage.md`, `stockage.md`, `front-nuxt.md`, `ia.md` ; catalogue d'API et métamodèle régénérés. |

## Critères d'acceptation

- [ ] Plus aucune route ni écran n'écrit d'évaluation datée.
- [ ] Le calcul OKR « conformes à une règle » lit les verdicts de l'application.
