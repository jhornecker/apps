# UX-E37-F02-documents-et-heure · Documents PV de recette et plan de retour arrière, heure de bascule

**Epic** : UX-E37 · Séance du comité de mise en production
**Sources** : règle du porteur du 16 décembre 2026, PNG `seance-mep-v3` et `parametrage-checklist-mep`
**LLD** : `docs/lld/seance-mep.md` (§ 2.2, § 2.3, étape S1)

## Story

En tant que porteur d'initiative, je veux lier le PV de recette et le plan de retour arrière dans les documents de gouvernance, et donner l'heure de bascule de ma version, pour que le comité les retrouve sans les demander.

## Règles

| RG | Règle |
| --- | --- |
| RG-SMEP-05 | `pv_recette` et `retour_arriere` rejoignent les documents de gouvernance (lien https, auteur, date), colonne « Pour : Mise en production ». |
| RG-SMEP-06 | Ils ne comptent pas dans l'alerte ni la NC « documents manquants » de UX-E16 : ils ne jouent que dans la checklist. |
| RG-SMEP-07 | `heureBascule` (HH:MM, facultative) sur la release. |

## Critères d'acceptation

- [ ] Les deux documents se lient et se retirent depuis l'onglet Gouvernance.
- [ ] La séance affiche « bascule prévue 26/01/2027 · 21h ».
- [ ] Un fichier d'avant se relit sans changement (clés omises).

## Tests

Domaine : nouvelles valeurs, omission des clés vides. Use case : `definirDocumentGouvernance` sur les deux types, `modifierRelease` avec l'heure.
