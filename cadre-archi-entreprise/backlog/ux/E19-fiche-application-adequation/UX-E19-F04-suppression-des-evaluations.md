# UX-E19-F04-suppression-des-evaluations · Suppression des évaluations datées

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : données (jeux de démo, fixtures)  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche ») ; Q3 tranchée : « les anciennes évaluations datées sont supprimées, l'appli n'est pas en prod »  
**PNG** : sans objet  
**LLD** : `docs/lld/UX-E19.md` § 5

## Story

En tant que porteur, je veux que les évaluations datées disparaissent purement et simplement, sans script de conversion, puisque l'application n'est pas encore en production.

## Règles

| RG-ADQ-030 | Aucun script de conversion : les dossiers `evaluations/` des jeux de démo et des fixtures sont supprimés. |
| RG-ADQ-031 | Les jeux de démo sont réécrits au nouveau format : graphe (contradictions et validation comprises), verdicts en 3 niveaux, familles, note globale, avis par onglet, deux dates de revue. |
| RG-ADQ-032 | Correspondances utilisées pour réécrire : conforme → Conforme ; écart → Non conforme ; à confirmer → non noté, la question gardée dans l'explication (Q2) ; non applicable → N/A avec sa raison ; écarts mineurs → Moyennement conforme ; écart majeur → Non conforme. |
| RG-ADQ-033 | Les NC de démo issues d'une évaluation passent en source `notation`, liées à l'application et à la règle. |

## Critères d'acceptation

- [ ] Plus aucun fichier `evaluations/` dans les jeux de démo ni les fixtures.
- [ ] Les jeux Lumenor et Hélianthe se chargent et montrent la cascade règles → familles → note globale.
