# UX-E37-F04-marquer-en-seance · Marquer un point et ajouter une entrée

**Epic** : UX-E37 · Séance du comité de mise en production
**Sources** : règle du porteur du 16 décembre 2026, PNG `seance-mep-v3` et `parametrage-checklist-mep`
**LLD** : `docs/lld/seance-mep.md` (§ 2.6, § 3, étape S3)

## Story

En tant que porteur, puis en séance en tant que comité, je veux passer un point à fait, manque ou N/A (avec une note courte) et ajouter une entrée propre à ce passage, pour que la fiche dise la réalité du jour.

## Règles

| RG | Règle |
| --- | --- |
| RG-SMEP-13 | `marquerPointPassage` pose ou retire une réponse sur le passage courant ; vaut aussi pour un point Cadre (forçage tracé). |
| RG-SMEP-14 | « + Ajouter une entrée » ajoute un point à ce passage seulement, sans toucher au modèle. |
| RG-SMEP-15 | Avant la séance : le porteur pour ses points (Q4), architecte et responsable de la production pour tous ; en séance : architecte, responsable de la production, animateur (Q2). Séance close : refus. |

## Critères d'acceptation

- [ ] Un clic sur un point change son état et relit la fiche.
- [ ] Auteur et date visibles pour un point marqué.
- [ ] Rien n'empêche le verdict, quel que soit l'état des points.

## Tests

Use cases : droits avant/en séance, séance close, retour à l'état calculé (`null`), entrée ajoutée puis retirée.
