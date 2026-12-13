# UX-E19-F06-retrait-des-evaluations-datees · Retrait des évaluations datées

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : tous  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche »)  
**PNG** : sans objet  
**LLD** : `docs/lld/UX-E19.md`

## Story

En tant qu'équipe, nous voulons retirer le code des évaluations datées une fois les jeux de démo réécrits, pour ne garder qu'un seul chemin.

## Règles

| RG-ADQ-050 | Retirés : type `evaluation`, `EvaId` et la source de NC `evaluation`, routes `/evaluations/*` et commandes associées, écran `/evaluations/:id`, onglet Évaluations. |
| RG-ADQ-051 | Gardés et déplacés sur l'application : verdicts, propositions de verdicts de l'assistant, graphe avec ses contradictions et sa validation, NC depuis un verdict. |
| RG-ADQ-052 | Abandonné (Q4) : ADR rédigé depuis un verdict ou une évaluation. |
| RG-ADQ-053 | Conventions à jour : `typage.md`, `stockage.md`, `front-nuxt.md`, `ia.md` ; catalogue d'API et métamodèle régénérés. |

## Critères d'acceptation

- [ ] Plus aucune route ni écran n'écrit d'évaluation datée.
- [ ] Le calcul OKR « conformes à une règle » lit les verdicts de l'application.
