# UX-E28 · Charte des visualisations : une couleur, un sens

> **Demandé par le porteur le 14 décembre 2026** (suite de l'audit d'usabilité). Étape : maquette front, une PR vers la branche API. Planche validée : `usabilite/visualisations/charte-couleurs.png`.

**Méthode** : pas d'ADR. Données fictives. Toutes les couleurs passent par des jetons du design system (`assets/themes/*.css`), aucun style local.

## Features

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E28-F01](UX-E28-F01-jetons-de-couleur.md) | Cinq jeux de couleurs à sens unique, en jetons | front (thèmes) |
| [UX-E28-F02](UX-E28-F02-legende-commune.md) | Légende commune : une ligne, cinq éléments au plus | front |
| [UX-E28-F03](UX-E28-F03-matrices.md) | Matrices carte TIME et coût × valeur | front |

## Simulé dans la maquette, à écrire côté serveur

Rien : changement d'affichage seulement. Les couleurs de portefeuille (bleu, orange, vert d'eau, ocre, violet, ardoise) sont à affiner à la revue du porteur.

## Reste à faire (hors lot)

Roadmap : barres à la couleur du portefeuille ; carte des capacités : états (couverte, partielle, sans application) ; écarts aux enjeux et Dépendances : en-tête au style des autres tableaux. Jeton `--geste-decision` (ambre) : posé par le lot « textes, noms et saisie » (PR 221) et réutilisé tel quel.

## Lot frise commune (14 décembre)

[UX-E28-F04](UX-E28-F04-frise-commune.md) : un composant `socle/FriseEtapes.vue` pour la frise de la fiche initiative et le fil de l'exercice budgétaire.
