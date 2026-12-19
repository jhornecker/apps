# UX-E42-F06 · « Déprécié » est un statut, pas un champ à côté

**Epic** : UX-E42 · Déprécier un enjeu, jamais le supprimer
**LLD** : `docs/lld/depreciation.md` (§ 9, remplace « un champ, pas un statut de plus » du § 0)
**Décision du porteur** : 19 décembre 2026. Origine : rejeu Haiku H4 du 19/12 (synthèse n° 10) : la fiche d'ENJ-01, déprécié, affichait « Validé » après rechargement, la liste le disait déprécié.

## Story

En tant qu'utilisateur, je veux que la liste, l'arbre, la fiche et les filtres d'un enjeu disent tous la même chose de son état, pour ne plus jamais voir « Validé » sur un enjeu déprécié.

## Règle

Un objet a un seul état, et c'est son statut. Un état ne vit jamais dans un champ à côté du statut.

| RG | Règle |
|---|---|
| RG-DEP-14 | `deprecie` est une valeur de `StatutEnjeu` (libellé « Déprécié », pastille grise). Le résultat clé a `statut: actif \| deprecie` (défaut `actif`). |
| RG-DEP-15 | `depreciation` est la donnée de l'état : `{ le, par, motif, cascade, avant }` (enjeu ; `avant` = statut à rétablir), `{ le, par, motif, cascade }` (résultat clé). Non nulle si et seulement si le statut est `deprecie` : sinon refus à l'écriture, signalement à la lecture. |
| RG-DEP-16 | Transitions : `propose → valide \| deprecie`, `valide → deprecie`, `deprecie → avant` seulement (RG-DEP-02). Seules `deprecierEnjeu` et `retablirEnjeu` changent cet état ; `changerStatut` refuse (`transition_par_commande_dediee`, avec le nom de la commande) et la pastille de statut ne le propose pas. |
| RG-DEP-17 | Un seul prédicat : `estActif(enjeu)`, `estResultatActif(resultat)`. Aucun autre test de dépréciation (garde par test). |

Comportement métier inchangé : cascade, plafond, codes S1 / O1.2, Flash, `cible_depreciee`, alertes, suppression d'un enjeu isolé (F05).

## Critères d'acceptation

- [ ] Déprécier ENJ-01 puis recharger sa fiche : la pastille dit « Déprécié » ; liste, arbre et fiche concordent ; le bandeau donne motif, auteur et date, avec « Rétablir ».
- [ ] Le filtre « Statut » de la liste des enjeux propose « Déprécié ».
- [ ] Rétablir un enjeu déprécié depuis `propose` le rend `propose` ; depuis `valide`, `valide`.
- [ ] `changerStatut` vers ou depuis `deprecie` est refusé ; la pastille ne le propose pas.
- [ ] `statut: deprecie` sans `depreciation`, ou l'inverse, est refusé à l'écriture.
- [ ] Un référentiel d'avant se lit sans erreur ; la migration `deprecie_statut` le réécrit, idempotente, jouable à blanc.
- [ ] Garde par test : plus de `depreciation === null` / `!== null` hors schéma, adaptateur fichiers et migration.
- [ ] Tests existants (cascade, plafond, codes, Flash, `cible_depreciee`, alertes, suppression) verts sans changement d'attendu, sauf le statut affiché.
