# UX-E21-F04 · Revue intermédiaire et engagement

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application, API, front  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.3, 2.4, 2.7) · **Q1 et Q2 tranchées**

## Story

En tant que membre de la gouvernance, je veux revalider l'engagement d'une initiative en cours de projet (redemander du budget, revalider un trimestre ou un lot), pour que la gouvernance suive le rythme du budget.

## Règles

| RG-REV-03 | Une revue intermédiaire suppose l'initiative en réalisation. Elle se répète. Motif requis (budget, périmètre, calendrier, risque, autre). |
| RG-REV-14 | Issues (Q1) : confirmer, réduire, suspendre, arrêter. Arrêter = initiative abandonnée (réactivable) ; suspendre = initiative suspendue ; réduire = ajustement du coût alloué proposé, jamais écrit tout seul. |
| RG-REV-15 | Montant « validé en revue » requis, prérempli par la synthèse budgétaire (modifié pour une demande de budget) ; période facultative ; comparaison calculée par la synthèse unique, jamais additionnée ; aucun chiffre du budget ne change. |
| RG-REV-20 | « Réduit » et « suspendu » proposent le geste budgétaire lié (ajustement, retrait des campagnes à venir) dans la même confirmation ; refusé, l'écart est signalé partout (`budget_non_aligne_revue`). |

## Critères d'acceptation

- [ ] Une revue intermédiaire apparaît sur la frise comme un jalon du segment « Construction ».
- [ ] Une revue intermédiaire tranchée ne change pas le cycle de l'initiative, sauf suspendre ou arrêter.
