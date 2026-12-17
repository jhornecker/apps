# UX-E39-F01 · Demander un budget pour un exercice

**Epic** : UX-E39 · Demandes budgétaires au comité d'investissement
**LLD** : `docs/lld/demandes-budgetaires.md` (§ 2.1, 2.2, 2.8, étapes D1 et D3)

## Story

En tant que porteur d'une initiative, je veux demander un budget pour un exercice (part CAPEX, part OPEX, justification), pour que le comité d'investissement l'arbitre.

## Règles

| RG | Règle |
| --- | --- |
| RG-DBU-01 | Une demande est une décision `arbitrage` du comité d'investissement qui porte `demandeBudgetaire` (motif `exercice` ou `rallonge`), créée `soumise`. |
| RG-DBU-02 | La demande est un écart au budget de l'initiative, en hausse ou en baisse, par nature ; le serveur montre le budget actuel, il ne propose aucun montant (Q1). Une baisse ne peut pas passer le coût alloué sous zéro. |
| RG-DBU-03 | Une seule demande non rendue par initiative, exercice et motif (`demande_deja_en_cours`). |
| RG-DBU-04 | Refus : extension Budget inactive, initiative close ou abandonnée, exercice clos, montant nul, empreinte périmée. |
| RG-DBU-05 | Droits : porteur de son initiative, architecte, décideur ; jamais le lecteur (contrôle dans le use case). |
| RG-DBU-06 | Trois options posées par le code : Accorder, Accorder partiellement, Refuser. `demanderRallonge` crée une demande de motif `rallonge`. |
| RG-DBU-07 | Le demandeur peut retirer sa demande tant qu'elle n'est pas rendue (`retirerDemande`, décision dépréciée). |

## Critères d'acceptation

- [ ] Depuis la fiche (onglet Budget) et depuis l'exercice budgétaire, « Demander un budget » ouvre une fenêtre pré-remplie par le serveur.
- [ ] La demande apparaît dans « à inscrire » du comité d'investissement.

## Tests

Domaine : sens, cohérence capex + opex. Use case : création, doublon, droits, exercice clos, rallonge rejouée.
