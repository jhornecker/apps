# UX-E16-F03 · Instance « comité de mise en production »

**Epic** : UX-E16 · Mises en production et comité de mise en production  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**Dépend de** : UX-E16-F01  
**LLD** : oui, à écrire (Opus, courte) avant le serveur

## Story

En tant qu'architecte ou décideur, je veux une instance « comité de mise en production » à laquelle j'inscris les releases à valider, pour décider en séance de leur mise en production.

## Règles

| RG | Règle |
| --- | --- |
| RG-MEP-031 | Nouveau type d'instance, avec ses séances (date, ordre du jour) comme la revue d'architecture. |
| RG-MEP-032 | Inscrire une release à une séance, ou la retirer, tant qu'elle n'est pas décidée. |
| RG-MEP-033 | Décision par release : validée, rejetée ou reportée, tracée (qui, quand). |
| RG-MEP-034 | L'inscription est refusée si une non-conformité bloquante de l'initiative est ouverte (F04). |

## Critères d'acceptation

- [ ] Une séance liste les mises en production à valider, avec les documents fournis ou manquants.
- [ ] « + Ajouter une MEP à valider » propose les releases non encore inscrites.
- [ ] La décision remonte dans l'onglet Mises en production de l'initiative.
- [ ] Une inscription refusée dit pourquoi.

## Fichiers touchés (indicatif)

`domaine` (type d'instance, décision), commandes `inscrireRelease`, `decider`, `front/pages/comite-mep.vue` (maquette ; à rapprocher de l'écran Instances en LLD).

## Tests

Domaine : transitions de décision. Use case : droits, inscription refusée. Front : séance et fenêtre de décision.
