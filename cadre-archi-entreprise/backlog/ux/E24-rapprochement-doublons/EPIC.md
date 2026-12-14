# UX-E24 · Rapprocher les idées et les initiatives en double

> **Demandé par le porteur le 14 décembre 2026.** PNG validés (dossier projet `rapprochement/` 01 à 06), maquette versée (PR 202 et 204, simulée). Étape actuelle : **LLD écrite** (`docs/lld/rapprochement-doublons.md`), serveur en cours sur la branche API.

**Principe** : Cadre propose, l'humain confirme, le code écrit. Droits appliqués par le serveur : idées = architecte, gouvernance, porteur de portefeuille dans son périmètre ; initiatives = architecte et gouvernance.

## Features

| Feature | Objet | Étapes LLD |
| --- | --- | --- |
| F01 | Idées proches (dépôt et fiche), calculées par le serveur | R1, R3 |
| F02 | Décider d'une paire d'idées : Pas la même, Lier | R2, R3 |
| F03 | Fusionner deux idées, annuler sous 30 jours | R3 |
| F04 | Couples d'initiatives à examiner ; Pas la même, Liées (adhérence) | R4 |
| F05 | Fusionner deux initiatives (budget et dates choisis), annuler sous 30 jours | R4 |
| F06 | Front branché sur les vraies routes, simulé retiré | R5, R6 |

Lots : L1 = F01 à F03 (idées), L2 = F04 et F05 (initiatives), L3 = F06.

## Décisions (LLD § 10, choisies au plus simple)

- C1 : le porteur sépare ou lie si l'une des deux idées est dans son périmètre ; il fusionne si les deux y sont.
- C2 : enjeux réunis plafonnés à 5, le surplus est dit.
- C3 : lots, revues d'engagement et dépendances entrantes de l'initiative absorbée ne sont pas repris en V1.
- V1 sans IA : le calcul est fait par le code.
