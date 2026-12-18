# UX-E40-F15 · Wizards branchés et relecture

**Epic** : UX-E40 · **LLD** : § 7, étape W8

## Story

En tant que porteur, je veux des wizards identiques aux maquettes, sans aucune mention « simulé », dont chaque chiffre vient du serveur.

## Règles

| RG | Règle |
| --- | --- |
| RG-WIZ-70 | Le front ne calcule plus : `voisine`, `applisProposees`, `quadrant`, `MILIEU_K`, `jhConverti`, `chargeLots`, `JOURS_TRIMESTRE`, `complexiteDeduite`, `sousLigneSeance`, `debutLot` sont retirés. |
| RG-WIZ-71 | Chaque étape écrit par une seule commande ; l'empreinte vient de la lecture de préparation. |

## Critères d'acceptation

- [ ] Captures comparées étape par étape aux maquettes HTML (création, porte A, porte B).
- [ ] Relecture Opus : sécurité, droits, règles serveur, accessibilité, tests.
- [ ] Tests de concordance maquette ↔ serveur pour les deux lectures et chaque commande.

## Tests

Front : fichiers touchés ; concordance maquette ↔ serveur.
