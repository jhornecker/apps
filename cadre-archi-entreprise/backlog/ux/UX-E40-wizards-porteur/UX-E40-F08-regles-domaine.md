# UX-E40-F08 · Règles du domaine des wizards

**Epic** : UX-E40 · **LLD** : `docs/lld/wizards-porteur-serveur.md` (§ 2, étape W1)

## Story

En tant que porteur, je veux que ce que les wizards me proposent (montant de départ, charge transverse, lots, complexité, applications, date limite) soit calculé par Cadre avec les règles de mon organisation, pour pouvoir m'y fier.

## Règles

| RG | Règle |
| --- | --- |
| RG-WIZ-01 | Barème des tailles par client (`budget.tailles` : min, max, montant proposé) ; défauts de la maquette ; bornes croissantes, proposé dans la fourchette. |
| RG-WIZ-02 | Total transverse proposé = somme des fonctions actives de l'exercice ; un total saisi est réparti au prorata ; des jours sont convertis au TJ transverse. |
| RG-WIZ-03 | Complexité = barème des trois réponses (points, seuils vers les codes paramétrés) ; avis d'architecture signalé si données sensibles et plus d'une application. |
| RG-WIZ-04 | Date limite d'inscription = surcharge de la séance, sinon date − délai du type d'instance (7 jours par défaut). |
| RG-WIZ-05 | Lots proposés : sans lot, « Pilote » (1 trimestre) puis « Déploiement » à la suite, première équipe active du portefeuille. |
| RG-WIZ-06 | Applications proposées : mots et synonymes communs, puis applications qui échangent avec les applications choisies (graphe C1), 3 au plus, visibles seulement. |
| RG-WIZ-07 | Cohérence budget ↔ charge : signaux `charge_sans_lot`, `lot_sans_budget`, `charge_sans_equipe`, `estimation_ecart` (20 %), jamais bloquants. |

## Critères d'acceptation

- [ ] Chaque règle est une fonction pure testée (bornes, arrondis, paramétrage refusé).
- [ ] Un fichier de paramétrage sans les nouvelles clés rend les défauts.

## Tests

Domaine : une suite par règle.
