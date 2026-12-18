# UX-E42-F03 · Alertes de liens et « À revoir » du Flash

**Epic** : UX-E42 · Déprécier, jamais supprimer
**LLD** : `docs/lld/depreciation.md` (§ 2.2 RG-DEP-07, § 2.4, § 3)

## Story

En tant que responsable d'un objet qui cite un objet déprécié, je veux le voir sur sa fiche et dans mon Flash, pour remplacer ou retirer ce lien.

## Règles

| RG | Règle |
|---|---|
| RG-DEP-07 | Alerte non bloquante, calculée à la lecture, sur chaque objet actif qui porte un lien vers un déprécié : « Lien vers <type> <ID · titre>, déprécié le <date> : à remplacer ou retirer ». Rien sur les actes clos ni sur le parent pour ses sous-objets. Capacité dont le parent est déprécié : alerte « parent déprécié ». Objet lié non visible : « objet non visible », sans titre. |
| — | Flash : bloc « À revoir : liens vers des objets dépréciés », admin : tout ; porteur et manager portfolio : les leurs ; autres profils : rien (porteur, 18 déc.). |

## Critères d'acceptation

- [ ] Fiche : bloc d'alertes, ID en `IdLink`, date formatée.
- [ ] Flash : une ligne par objet du périmètre qui porte une alerte.

## Tests

Une alerte par type de lien vers un enjeu déprécié (gap `sert`, initiative `sert`, opérationnel `repond_a`) ; aucune sur une décision acceptée ; visibilité respectée.
