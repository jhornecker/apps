# UX-E16-F04 · Non-conformités du rejet : bloquante, non bloquante, requalification

**Epic** : UX-E16 · Mises en production et comité de mise en production  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**Dépend de** : UX-E16-F02, UX-E16-F03  
**LLD** : oui, à écrire (Opus, courte) avant le serveur

## Story

En tant que membre du comité, je veux qu'un rejet enregistre une non-conformité associée à l'initiative, bloquante ou non, que je puisse requalifier et lever, pour suivre ce qui reste à corriger avant la prochaine mise en production.

## Règles

| RG | Règle |
| --- | --- |
| RG-MEP-041 | Un rejet crée obligatoirement une non-conformité (intitulé, description facultative de 2 000 caractères au plus, qualification bloquante ou non bloquante) liée à l'initiative et à la release. |
| RG-MEP-042 | Bloquante : la prochaine inscription d'une release de l'initiative est refusée tant qu'elle n'est pas levée. Non bloquante : alerte, inscription possible. |
| RG-MEP-043 | Une non-conformité se requalifie (bloquante ↔ non bloquante) et se lève ; l'historique garde le changement. |
| RG-MEP-044 | D'autres problèmes du comité peuvent aussi être enregistrés comme non-conformités, sans rejet. |

## Critères d'acceptation

- [ ] Un rejet sans intitulé de non-conformité est refusé.
- [ ] Requalifier en non bloquante débloque l'inscription ; requalifier en bloquante la bloque de nouveau.
- [ ] L'onglet Mises en production affiche les non-conformités ouvertes, leur qualification, et « Inscription bloquée : NC-… à lever ».

## Fichiers touchés (indicatif)

`domaine` (qualification d'une non-conformité liée à une release, à relier à l'objet `nc` existant en LLD), commandes `qualifierNc`, `leverNc`, `front/components/mep/OngletMisesEnProduction.vue`.

## Tests

Domaine : blocage selon la qualification. Use case : rejet, requalification, levée, droits. Front : bandeau et boutons.
