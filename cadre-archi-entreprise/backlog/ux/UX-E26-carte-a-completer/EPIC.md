# UX-E26 · Carte « À compléter » et états de champ

> **Demandé par le porteur le 14 décembre 2026** (évaluation d'usabilité). PNG validé : `usabilite/a-completer/proposition.png`. Étape : maquette front.

**Méthode** : pas d'ADR. Données fictives. Une information est calculée une seule fois, à un seul endroit.

## Features

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E26-F01](UX-E26-F01-carte-a-completer.md) | Carte « À compléter » sur la Synthèse de l'initiative | front |
| [UX-E26-F02](UX-E26-F02-proposer-avec-assistant.md) | « Proposer avec l'assistant » : valider, corriger, écarter | front (IA simulée) |
| [UX-E26-F03](UX-E26-F03-etats-de-champ-et-libelles.md) | Trois états de champ et deux libellés d'assistant | front |

## Simulé dans la maquette, à écrire côté serveur

- Les propositions de l'assistant (texte et page citée) : jeu fixe local, aucune IA appelée. Valider écrit la réponse par la commande de qualification existante.
- Hors périmètre : la même carte sur la fiche application, la ligne « champs demandés » (sponsor), la mention « proposé par l'assistant » gardée après correction (question ouverte du PNG).
- Simulé manquant : « Saisi » sans nom ni date, le serveur ne stocke pas l’auteur ni la date d’une réponse de qualification (à écrire dans la LLD). États de champ faits sur l’onglet Qualification seulement ; notes de valeur et autres onglets : lot à part après la LLD.
