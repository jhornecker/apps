# UX-E37-F01-checklist-parametrage · Régler la checklist du client

**Epic** : UX-E37 · Séance du comité de mise en production
**Sources** : règle du porteur du 16 décembre 2026, PNG `seance-mep-v3` et `parametrage-checklist-mep`
**LLD** : `docs/lld/seance-mep.md` (§ 2.1, étapes S1-S2)

## Story

En tant que responsable de la production, je veux régler la checklist d'un passage en production (rubriques, points, qui les remplit, actifs), pour que chaque séance suive la pratique de mon organisation.

## Règles

| RG | Règle |
| --- | --- |
| RG-SMEP-01 | Fichier `parametrage/checklist-mep.yaml` ; absent ou invalide : modèle Cadre (onze points du PNG). Jamais d'exception à la lecture ; un fichier invalide n'est jamais écrasé. |
| RG-SMEP-02 | Un point « Cadre » se désactive mais ne se supprime pas (`point_cadre_non_supprimable`). |
| RG-SMEP-03 | « Repartir du modèle Cadre » remplace la liste par le modèle Cadre. |
| RG-SMEP-04 | Un point modifié vaut pour les prochains passages, jamais pour un passage déjà jugé (version du modèle figée au verdict). |

## Critères d'acceptation

- [ ] Onglet « Comité de mise en production » du Paramétrage conforme au PNG (glisser pour l'ordre, crayon, ✕ sauf points Cadre, case Actif).
- [ ] Une checklist vide est permise et n'empêche rien.
- [ ] Refus journalisés pour un rôle non autorisé (Q2).

## Tests

Domaine : schémas, unicité des ids, point Cadre non supprimable. Port : lecture tolérante, écriture atomique, fichier invalide gardé. Use cases : droits, réinitialisation.
