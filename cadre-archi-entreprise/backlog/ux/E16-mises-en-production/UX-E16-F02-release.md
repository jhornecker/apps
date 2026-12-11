# UX-E16-F02 · Releases rattachées à un lot ou à une initiative

**Epic** : UX-E16 · Mises en production et comité de mise en production  
**Périmètre** : domaine, application, API, front  
**Sources** : demande du porteur du 11 décembre 2026  
**Dépend de** : UX-E16-F01  
**LLD** : oui, à écrire (Opus, courte) avant le serveur

## Story

En tant que porteur, je veux déclarer les releases d'une initiative (version, lot ou initiative entière, dates de mise en production prévue et réelle), pour planifier et suivre les mises en production.

## Règles

| RG | Règle |
| --- | --- |
| RG-MEP-021 | Une release a une `version` unique par initiative, un rattachement (un lot de l'initiative ou l'initiative entière), une date prévue, une date réelle (renseignée après déploiement) et un commentaire facultatif. |
| RG-MEP-022 | Plusieurs releases par lot ou par initiative. |
| RG-MEP-023 | L'état d'une release devant le comité se **calcule** (pas encore inscrite, à valider, validée, rejetée, reportée), jamais saisi. |
| RG-MEP-024 | Une release n'existe qu'avec son initiative ; elle se range dans le fichier de l'initiative (pas de nouveau type racine, à confirmer en LLD). |

## Critères d'acceptation

- [ ] L'onglet Mises en production liste les releases avec leur état et leurs dates.
- [ ] Une version en double est refusée.
- [ ] Ajouter, modifier une release depuis l'onglet ; l'état affiché suit le comité.

## Fichiers touchés (indicatif)

`domaine` (release dans l'initiative), commandes `ajouterRelease`, `modifierRelease`, `front/components/mep/` (onglet, fenêtre).

## Tests

Domaine : unicité, rattachement valide. Use case : droits. Front : onglet et fenêtre.
