# UX-E21-F04 · Revue intermédiaire et budget du projet

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application, API, front  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.2, 2.4, 2.7) · **Q1, Q2, D17, D19 tranchées** ; Q10 tranchée (D24)

## Story

En tant que porteur d'un projet lancé, je veux repasser en comité quand j'ai besoin de plus (budget, lots, durée) ou d'un arbitrage, et que la décision mette à jour le budget du projet, pour n'avoir qu'un seul budget à jour partout.

## Règles

| RG-REV-03 | Une revue intermédiaire suppose l'initiative en réalisation ou suspendue. Elle se prépare à la demande seulement (aucune revue imposée, D17). Motif requis : budget, périmètre, calendrier, arbitrage, autre. |
| RG-REV-14 | Issues (Q1, D23) : confirmer, réduire, refuser, suspendre, arrêter. Refuser = demande refusée, le projet continue (budget, durée, cycle et lots couverts inchangés). Confirmer ou réduire une initiative suspendue la remet en réalisation. Arrêter = initiative abandonnée (réactivable) ; suspendre = initiative suspendue et retirée des campagnes de période à venir. |
| RG-REV-15 | Budget proposé : budget vu à la saisie + écart demandé (montant requis, durée facultative) ; le budget visé est le budget validé à ce jour (périmètre couvert). À l'acceptation : budget courant + écart accordé (un ajustement intervenu entre-temps n'est pas écrasé). Montant inchangé = rien à écrire ; les refus de la règle d'ajustement sont dits dès la préparation. Motif « arbitrage » sans argent : « budget inchangé ». |
| RG-REV-20 | À l'acceptation, le code écrit le budget dans l'initiative (règle d'ajustement existante : coût total alloué, et durée) : budget proposé pour « confirmé », budget de l'issue pour « réduit » et « suspendu » (requis, porté par la décision). Aucune case à cocher, aucun écart « non aligné ». |
| RG-REV-30 | Volet budget de la validation (D21) : budget avant (repris, jamais saisi), demande (saisie en total ou en supplément, écart en positif), accordé (≤ demande), budget après = avant + accordé, décision (validé, validé en partie, reporté (ajourné), refusé (no-go, refusé), arrêté, suspendu ; ligne « accordé » seulement si elle diffère de la demande ; en attente avant l'acceptation). Calculé par le serveur, aperçu avant l'acceptation, figé ensuite. Montant et durée. |
| RG-REV-31 | Seule une personne qui voit le budget accepte une décision de revue portant un montant. La durée écrite garde le début et recalcule la fin. |
| RG-REV-26 | Porte B : un go sans durée, ou sans montant avec l'extension Budget, est refusé (on n'engage pas sans chiffre). La B engage une durée (D19). |

## Critères d'acceptation

- [ ] Après une revue acceptée, la fiche, l'arbitrage, le suivi et le Flash montrent le même budget, sans geste supplémentaire.
- [ ] L'historique de l'initiative montre l'écriture avec le libellé de la revue.
- [ ] Une revue intermédiaire tranchée ne change pas le cycle de l'initiative, sauf suspendre, arrêter, ou reprendre une initiative suspendue (confirmé ou réduit).
