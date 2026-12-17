# UX-E38-F02 · Vues Structure et Ensemble servies par le serveur

**Epic** : UX-E38 · Structure des données maîtres
**Sources** : PNG « Structure » v5, vue d'ensemble confirmée le 17 décembre 2026, maquette 1e247f17
**LLD** : `docs/lld/donnees-maitres-structure.md` (§ 3.3, § 4, § 5, étapes T3-T4)

## Story

En tant qu'utilisateur de Cadre, je veux voir la structure d'une donnée maître (vue Structure) et son ensemble (le cœur, ses Value objects en pétales, les applications qui l'alimentent ou la lisent, les données liées), tels qu'ils sont enregistrés, pour comprendre la donnée sans demander à l'architecte.

## Règles

| RG | Règle |
| --- | --- |
| RG-DMS-07 | La fiche (`GET /master-data/:id`) rend `structure` : attributs, Value objects, références résolues (ID, titre, statut ; titre nul si illisible ou absente). |
| RG-DMS-08 | Le geste `enregistrerStructure` est servi (refus `role`, `retiree`) ; le front n'affiche « Modifier la structure » que s'il est permis. |
| RG-DMS-09 | Le front ne calcule rien : pétales, références et applications viennent de la fiche. |
| RG-DMS-10 | Structure vide : le front propose un brouillon de départ en édition, rien n'est écrit avant « Enregistrer ». |
| RG-DMS-11 | Q1 tranchée oui (17 décembre) : « référencée par » calculé par le serveur, en lecture seule, dans la vue Ensemble. |

## Critères d'acceptation

- [ ] Plus de mention « structure simulée » ; l'enregistrement survit au rechargement.
- [ ] Conflit de version : message « modifié entre-temps, rechargez ».
- [ ] Une référence retirée s'affiche grisée avec « retirée ».
- [ ] Conforme aux PNG v5 (captures comparées).

## Tests

Front : client d'API (`transportMemoire`), vues sur fixtures servies, `gardes-api`, `cles-i18n`.
