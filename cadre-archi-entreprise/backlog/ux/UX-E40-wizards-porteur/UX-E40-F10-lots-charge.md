# UX-E40-F10 · Lots, charge des équipes et cohérence avec le budget

**Epic** : UX-E40 · **LLD** : § 2.7, 4.4 à 4.6 (étape W3, après Q1)

## Story

En tant que porteur, je veux voir, avant d'enregistrer mes lots, le taux de charge de chaque équipe trimestre par trimestre, autres projets compris, et être prévenu quand mes lots ne collent pas à mon budget, pour découper sans surcharger personne.

## Règles

| RG | Règle |
| --- | --- |
| RG-WIZ-20 | `ajouterLots` : tous les lots en une écriture, tout ou rien, « à la suite » calculé par le serveur, mêmes règles par lot que `ajouterLot`. |
| RG-WIZ-21 | `previsualiserChargeLots` : n'écrit rien ; charge du projet, charge des autres projets agrégée, capacité, taux, niveau, surcharge. |
| RG-WIZ-22 | (après Q1) La charge d'une équipe vient de la charge interne budgétaire de l'initiative, versée par ses lots actifs ; sans budget, 1 ETP par lot. |
| RG-WIZ-23 | Signaux de cohérence (RG-WIZ-07) servis dans la préparation, l'aperçu, la lecture budget et l'infobulle de la Roadmap capacitaire. |

## Critères d'acceptation

- [ ] Un projet de 300 k€ et un de 30 k€ sur un même lot ne chargent plus leur équipe pareil.
- [ ] Un lot posé hors du calendrier du budget est signalé.

## Tests

Application : tout ou rien ; requête : agrégat des autres projets, signaux ; Roadmap : taux avec budget.
