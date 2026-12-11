# UX-E17-F05-matcher-les-idees · Matcher les idées

**Epic** : UX-E17 · Idéation  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**PNG** : 09, 09b, 10  
**LLD** : `docs/lld/ideation.md` (§ 5)

## Story

En tant qu'utilisateur, je veux faire défiler les idées comme des cartes et dire « j'aime » ou « pas pour moi », pour soutenir en un geste celles qui me parlent.

## Règles

| RG-IDE-051 | Une carte = le visuel de l'idée (ou une tuile aux initiales), le titre et une ligne. Rien d'autre. |
| RG-IDE-052 | « J'aime » = soutien +1 ; « Pas pour moi » est privé : il ne retire rien aux autres et n'est renvoyé qu'à son auteur. |
| RG-IDE-053 | Pile : idées à l'étude ni déposées, ni aimées, ni passées par la personne ; les plus soutenues d'abord. |
| RG-IDE-054 | « Mes matchs » : les idées que j'aime, avec un pourcentage d'affinité (part des enjeux et du portefeuille de l'idée qui sont aussi les miens), calculé par le serveur. |
| RG-IDE-055 | Sur la carte, ceux qui en ont le geste voient « Incorporer dans les initiatives » (PNG 09b). |
| RG-IDE-056 | Plus tard (hors V1) : contribuer, groupes, idées proches, fusion. |

## Critères d'acceptation

- [ ] Une idée passée n'apparaît plus dans la pile de son auteur, et reste dans celle des autres.
- [ ] Les votants ne sont jamais listés.
- [ ] Une idée sans visuel s'affiche avec sa tuile aux initiales.
