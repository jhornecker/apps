# UX-E17-F02-liste-et-visibilite-des-idees · Liste des idées en pot commun

**Epic** : UX-E17 · Idéation  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**PNG** : 01, 08  
**LLD** : oui, à écrire (Opus) avant le serveur

## Story

En tant qu'utilisateur, je veux voir toutes les idées, triées par votes et filtrables, pour suivre ce qui se propose.

## Règles

| RG-IDE-011 | Tout utilisateur voit toutes les idées : exception à la règle de visibilité, limitée aux idées. |
| RG-IDE-012 | Une idée n'expose ni budget ni donnée d'une autre initiative. |
| RG-IDE-013 | Tri par défaut : nombre de votes décroissant ; filtres par enjeu, portefeuille, demandeur. |
| RG-IDE-014 | Onglets À l'étude, Qualifiées, Écartées ; la visibilité est appliquée par le serveur. |

## Critères d'acceptation

- [ ] Un utilisateur sans droit sur les initiatives voit quand même les idées.
- [ ] Il ne voit aucune initiative normale en plus.
- [ ] Les écartées montrent motif et réponse.
