# UX-E39 · Demandes budgétaires au comité d'investissement

> **Demandé par le porteur le 17 décembre 2026** : le comité d'investissement arbitre des **demandes budgétaires** (nature CAPEX/OPEX, montant, exercice), avec quatre issues : accordée, accordée partiellement, reportée, refusée. Les portes A et B passent aussi à ce comité ; un seul bouton « Inscrire un sujet ». Aujourd'hui la maquette simule les demandes (`utils/simule-demandes-budgetaires.ts`). PNG figés : `instances-formats/invest-01-seance.png`, `invest-02-inscrire.png`. Conception détaillée : `docs/lld/demandes-budgetaires.md`.

**Principe** : une demande est une **décision** du registre (comme la rallonge UX-E36), qui porte un bloc `demandeBudgetaire` ; ses montants sont ceux du budget (exercice, campagnes, CAPEX/OPEX) ; ce qu'elle écrit passe par les commandes du budget qui existent. Le serveur calcule montants proposés, totaux, enveloppe restante et gestes. Données fictives seulement.

## Features

| Feature | Objet | Étape LLD |
| --- | --- | --- |
| F01 | Demander un budget pour un exercice (fiche initiative, exercice budgétaire) ; la rallonge devient une demande | D1, D3 |
| F02 | Comité d'investissement : sujets admis, inscrire, retirer, liste servie avec total et enveloppe restante | D1, D3, D4 |
| F03 | Rendre la demande : accordée, accordée partiellement (montant accordé), refusée | D1, D3 |
| F04 | Reporter une demande en séance | D3 |
| F05 | Conversion des rallonges existantes, jeux fictifs | D2 |
| F06 | Écran du comité branché sur le serveur, simulé retiré, relecture | D4, D5 |

## Questions au porteur (une à la fois, LLD § 6)

Q1 TRANCHÉE (17 déc.) : l'accord augmente ou baisse le budget de l'initiative, rien d'autre ; Q2 TRANCHÉE : CAPEX et OPEX dans une même demande ; Q3 TRANCHÉE : identifiant DEC-NNN ; Q4 TRANCHÉE : reportée = retour dans « à inscrire » ; Q5 TRANCHÉE : porteur (la sienne), architecte, décideur. **LLD close.**

## Règles de travail

Développement sur feu vert du coordinateur, après les réponses du porteur ; un seul travail serveur à la fois ; tests ciblés seulement ; branche poussée sans PR.
