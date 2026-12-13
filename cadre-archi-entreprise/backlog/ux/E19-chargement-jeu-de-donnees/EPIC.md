# UX-E19 · Chargement d'un jeu de données

> **Demande du porteur le 13 décembre 2026.** Maquette (PR 144) et PNG validés le 13 décembre. Conception : [`docs/lld/chargement-jeu-donnees.md`](../../../docs/lld/chargement-jeu-donnees.md), questions Q1 à Q3 tranchées le 13 décembre. Code sur `epic/UX-E05-refonte-adherences` ; **rien vers `develop-cadre`** avant l'accord du porteur.

**Méthode** : pas d'ADR ; maquette validée avant le serveur ; tests ciblés, suite complète seulement à la remontée ; fichiers disjoints entre lots menés en parallèle.

## Vision

Dans Paramétrage > Général, l'architecte charge un zip (export complet de Cadre ou jeu de démonstration) qui **remplace tout le référentiel**, sans fusion. Un aperçu précède le chargement, l'existant est sauvegardé juste avant (zip rendu), l'opération est atomique et journalisée. C'est le pendant du bouton « Exporter le référentiel » (L4-E06-F01), sans lien avec l'infrastructure.

### Décisions du porteur (13 décembre 2026)

- **Remplacement complet, jamais de fusion.**
- **Q1** : le paramétrage **métier** du zip est chargé ; celui du déploiement et des personnes reste géré à la main.
- **Q2** : variable `CADRE_CHARGEMENT=inactif` : fonction retirée ; **à `inactif` en production**.
- **Q3** : 48 Mio de zip en V1.

## Features

| Feature | Titre | Lot LLD | Couche |
| --- | --- | --- | --- |
| [UX-E19-F01](UX-E19-F01-contrat-chargement.md) | Contrat : domaine, ports, manifeste versionné | 1 | domaine, application |
| [UX-E19-F02](UX-E19-F02-lecture-archive-zip.md) | Lecture sûre d'un zip | 2a | adaptateur archives |
| [UX-E19-F03](UX-E19-F03-remplacement-fichiers.md) | Remplacement atomique du référentiel fichiers | 2b | adaptateur fichiers |
| [UX-E19-F04](UX-E19-F04-use-cases-chargement.md) | Analyser et charger (use cases) | 2c | application |
| [UX-E19-F05](UX-E19-F05-api-et-maquette.md) | Routes, verrou, maquette réelle | 3 | API, maquette |
| [UX-E19-F06](UX-E19-F06-erreurs-front.md) | Erreurs traduites par raison | 4 | front |
| [UX-E19-F07](UX-E19-F07-jeux-de-demo-avec-manifeste.md) | Jeux de démonstration rechargeables | — | seeds |
