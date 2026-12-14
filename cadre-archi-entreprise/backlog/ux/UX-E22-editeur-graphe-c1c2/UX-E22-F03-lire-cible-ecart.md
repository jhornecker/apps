# UX-E22-F03 · Lire la cible, l'écart nommé et la dernière version

**Epic** : UX-E22 · **Périmètre** : application, API · **LLD** : § 2.4, 2.6 · **PNG** : 01, 04

## Story

En tant que lecteur de la fiche, je vois ce qui change entre l'actuel et la cible, et qui a modifié le schéma en dernier.

## Règles

| RG-GRA-20 | `GET /initiatives/{initiative}/schemas/{niveau}` rend source, disposition, révision, dernière version, cible et écart (nuls sans cible). |
| RG-GRA-21 | Dernière version : genèse (origine, date), date et origine de la dernière écriture, auteur (identifiant ; nom par l'annuaire au front). |
| RG-GRA-22 | L'ancien chemin `/schemas/{initiative}/{niveau}` reste en alias déprécié. |

## Critères d'acceptation

- [ ] L'écart de l'image 04 (2 boîtes ajoutées, 1 retirée, 1 flux modifié) est rendu par le serveur sur le scénario de la maquette.
- [ ] « Générée par l'assistant le …, modifiée à la main le … (A. Durand) » se compose des seules données servies.
