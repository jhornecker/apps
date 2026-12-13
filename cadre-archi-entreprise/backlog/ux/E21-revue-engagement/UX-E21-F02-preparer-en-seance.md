# UX-E21-F02 · Préparer une revue en séance

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : application, API, front  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.2, 2.8)

## Story

En tant qu'architecte ou porteur, je veux préparer une revue en choisissant une séance du calendrier, pour que la date de la revue soit celle d'un vrai comité.

## Règles

| RG-REV-05 | La séance doit convenir (même type d'instance, portefeuille compatible) ; une séance passée ou close est acceptée et signalée « régularisation ». |
| RG-REV-24 | Les revues (porte A, porte B, intermédiaire) se passent par défaut au **Comité d'investissement**, nouveau type d'instance ; le paramétrage peut en choisir un autre par type. |
| RG-REV-08 | Droits : architecte et porteur (sur ses initiatives) préparent, modifient, retirent ; seul l'architecte propose la décision. Contrôlé par le serveur. |
| RG-REV-09 | « Demander une revue » est une entrée à part dans « Autres actions » ; « Proposer un arbitrage » y renvoie aussi. L'arbitrage entre initiatives ne change pas. |

## Critères d'acceptation

- [ ] La date d'une revue n'est jamais saisie à la main : elle vient de la séance.
- [ ] Un rôle non autorisé reçoit un refus serveur.
- [ ] La frise dit où on en est (étape, prochaine revue, séance, attendus) avec un seul bouton d'action.
