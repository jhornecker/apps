# UX-E19-F04-conversion-des-evaluations · Conversion des évaluations datées

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : script, fichiers  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche »)  
**PNG** : sans objet  
**LLD** : `docs/lld/UX-E19.md`

## Story

En tant que porteur, je veux que les évaluations déjà saisies soient reprises sur les applications, pour ne rien perdre en passant à la mise à jour en place.

## Règles

| RG-ADQ-030 | Pour chaque application : l'évaluation validée la plus récente, sinon la plus récente en brouillon, fournit le graphe et les verdicts. |
| RG-ADQ-031 | Correspondances : conforme → Conforme ; écart → Non conforme ; à confirmer → non noté, la question gardée dans l'explication (Q2) ; non applicable → N/A avec sa raison. Avis de famille : écarts mineurs → Moyennement, écart majeur → Non conforme. Note de l'architecte → note globale forcée, son commentaire devient le motif. |
| RG-ADQ-032 | Simulation d'abord (rapport par application), application ensuite ; script rejouable sans effet en double. |
| RG-ADQ-033 | Les fichiers `evaluations/` sont archivés, pas supprimés (Q3) ; une table `EVA-NNN → APP-NNN` sert à rediriger les anciens liens. |

## Critères d'acceptation

- [ ] Le rapport de simulation liste, par application, ce qui est repris et ce qui ne l'est pas.
- [ ] Une NC créée depuis une évaluation garde son lien lisible après conversion.
