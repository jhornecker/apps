# UX-E42-F02 · Enjeux : déprécier un enjeu ou un résultat clé

**Epic** : UX-E42 · Déprécier, jamais supprimer
**LLD** : `docs/lld/depreciation.md` (§ 2.2 RG-DEP-05, 09, 10 ; § 2.5 ; étapes D1 à D3)

## Story

En tant qu'architecte, je veux ouvrir la fiche d'un enjeu depuis sa carte et le déprécier (ou déprécier un de ses résultats clés), pour faire de la place sous le plafond des stratégiques et garder des OKR justes.

## Règles

| RG | Règle |
|---|---|
| RG-DEP-05 | Un résultat clé déprécié sort de la progression de l'enjeu et du Flash « OKR sous leur trajectoire ». |
| RG-DEP-08 | `plafondStrategiques` ne compte que les actifs : déprécier un stratégique libère une place. Les codes `S1`, `O1.2` sont calculés sur les actifs. |
| RG-DEP-09 | Rétablir un stratégique au plafond : `maximum_strategiques_atteint`. Rétablir un opérationnel sous un stratégique déprécié : `strategique_deprecie`. |
| RG-DEP-10 | Déprécier un stratégique avec des opérationnels actifs : choix « les déprécier aussi » ou « les rattacher à un autre stratégique » (`choix_operationnels_requis` sans choix). Remplace `strategique_avec_operationnels`. |
| — | « Déprécié » remplace « abandonné » pour l'enjeu (statut retiré, converti par F04). |

## Critères d'acceptation

- [ ] Clic sur une carte (ou son titre) → fiche de l'enjeu ; le code est un `IdLink`.
- [ ] Bandeau « maximum atteint » : « Dépréciez un enjeu stratégique pour en créer un autre. »
- [ ] Résultat clé : « Déprécier » sur la carte et dans la fenêtre de l'enjeu ; replié sous « Résultats clés dépréciés (n) ».
- [ ] La fenêtre d'un stratégique propose les deux choix pour ses opérationnels actifs.

## Tests

Progression sans le résultat clé déprécié ; plafond libéré ; rétablissement refusé au plafond ; cascade enjeu → résultats clés ; rattachement des opérationnels ; clic sur une carte → fiche ; concordance maquette ↔ serveur.
