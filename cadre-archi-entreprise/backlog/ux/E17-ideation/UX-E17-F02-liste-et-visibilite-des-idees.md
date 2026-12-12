# UX-E17-F02-liste-et-visibilite-des-idees · Liste des idées en pot commun

**Epic** : UX-E17 · Idéation  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**PNG** : 01, 08  
**LLD** : `docs/lld/ideation.md`

## Story

En tant qu'utilisateur, je veux voir toutes les idées, triées par votes et filtrables, pour suivre ce qui se propose.

## Règles

| RG-IDE-011 | Tout utilisateur voit toutes les idées : exception à la règle de visibilité, limitée aux idées. |
| RG-IDE-012 | Une idée n'expose ni budget ni donnée d'une autre initiative. |
| RG-IDE-013 | Tri par défaut : nombre de votes décroissant ; filtres par enjeu, portefeuille, demandeur. |
| RG-IDE-014 | Statuts À l'étude, Incorporées, Écartées ; la visibilité est appliquée par le serveur. |

## Critères d'acceptation

- [ ] Une personne connectée sans rôle Cadre voit les idées (exception à `aucun_role`, limitée à l'idéation).
- [ ] Il ne voit aucune initiative normale en plus.
- [ ] Les écartées montrent motif et réponse.
