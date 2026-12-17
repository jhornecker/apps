# UX-E39-F03 · Rendre la demande : accordée, accordée partiellement, refusée

**Epic** : UX-E39
**LLD** : `docs/lld/demandes-budgetaires.md` (§ 2.3, 2.4)

## Story

En tant que décideur, je veux accorder une demande en tout ou en partie, ou la refuser, pour que le budget de l'initiative suive la décision du comité.

## Règles

| RG | Règle |
| --- | --- |
| RG-DBU-20 | « Accorder partiellement » exige un montant accordé par nature, > 0, inférieur au demandé, chaque nature ≤ demandée. |
| RG-DBU-21 | L'accordé est posé par le code dans la demande. |
| RG-DBU-22 | Effet (selon Q1) : exercice → retenue dans la campagne et « engagée », build plafonné si partiel ; rallonge → enveloppe relevée de l'accordé. Refusée : rien sur l'initiative. |
| RG-DBU-23 | La ligne « relève le budget » reste décochable (elle devient une tâche). Exercice clos : refus. |

## Critères d'acceptation

- [ ] Le panneau « Rendre » montre le montant accordé à saisir pour l'option partielle, et l'effet calculé par le serveur.

## Tests

Use case : chaque issue, montants hors bornes, effet écrit et défait en cas d'échec, droits (animateur au nom du décideur).
