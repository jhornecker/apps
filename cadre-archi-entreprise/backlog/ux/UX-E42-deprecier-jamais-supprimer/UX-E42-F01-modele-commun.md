# UX-E42-F01 · Modèle commun de la dépréciation

**Epic** : UX-E42 · Déprécier, jamais supprimer
**LLD** : `docs/lld/depreciation.md` (§ 2.1 à 2.4, étapes D1 et D2)

## Story

En tant qu'utilisateur qui peut modifier un objet, je veux le déprécier avec un motif (et pouvoir le rétablir), pour qu'il ne serve plus sans perdre son histoire ni casser les objets qui le citent.

## Règles

| RG | Règle |
|---|---|
| RG-DEP-01 | Motif obligatoire pour déprécier (1 à 500 caractères), facultatif pour rétablir ; `etat_incompatible` sur un double geste. |
| RG-DEP-02 | Rétablir efface la dépréciation ; le statut de cycle de vie ne change jamais. |
| RG-DEP-03 | Cascade vers les sous-objets actifs (`cascade = parent`) ; rétablir le parent ne rétablit que ceux-là. |
| RG-DEP-04 | Un sous-objet se déprécie seul ; il ne se rétablit pas sous un parent déprécié (`parent_deprecie`). |
| RG-DEP-06 | Aucun nouveau lien vers un déprécié (`cible_depreciee`) ; les liens existants restent. |
| RG-DEP-08 | Un déprécié ne compte dans aucun calcul (plafonds, codes, progression, charges, Roadmap, à qualifier). |

## Critères d'acceptation

- [ ] Fiche : « Déprécier » / « Rétablir » dans « Autres actions », selon le geste servi (raison affichée quand il est refusé).
- [ ] La fenêtre affiche l'aperçu servi : sous-objets emportés, nombre d'objets qui recevront une alerte.
- [ ] Historique : « Déprécié par X le … : motif » et « Rétabli par X le … ».
- [ ] Listes : dépréciés masqués par défaut, case « Afficher les dépréciés (n) » comptée par le serveur ; grisés avec la pastille quand ils sont affichés.
- [ ] Recherche de cible : un déprécié n'est jamais proposé.

## Tests

Domaine : contrôle, cascade et retour, refus de lien, `estActif`. Use case : déprécier puis rétablir, droits (lecteur refusé), empreinte périmée, rejeu idempotent.
