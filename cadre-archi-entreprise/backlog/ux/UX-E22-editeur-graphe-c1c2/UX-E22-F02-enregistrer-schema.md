# UX-E22-F02 · Enregistrer le schéma actuel ou cible

**Epic** : UX-E22 · **Périmètre** : application, API · **LLD** : § 2.2, 2.5 · **PNG** : 01, 04

## Story

En tant qu'architecte, j'enregistre le schéma actuel et, à part, le schéma cible, sans écraser sans le savoir la modification d'un collègue.

## Règles

| RG-GRA-10 | `PATCH /initiatives/{initiative}/schemas/{niveau}` (`enregistrerSchema`), face `actuel` ou `cible`, architecte seulement. |
| RG-GRA-11 | Contenu revalidé par le domaine ; une application liée doit exister (`application_inconnue`). |
| RG-GRA-12 | La cible exige un actuel (`schema_absent`) ; elle n'a pas de pptx. |
| RG-GRA-13 | Révision périmée : refus `conflit_version` (409) avec la révision et l'auteur courants. |
| RG-GRA-14 | `DELETE …/target` retire la cible. `regenererSchema` avec contenu reste accepté (déprécié). |

## Critères d'acceptation

- [ ] Positions, technologies et modes survivent à l'enregistrement et à la relecture.
- [ ] Un porteur ou un lecteur est refusé (contrôle d'accès testé).
- [ ] Deux enregistrements sur la même révision : le second est refusé.
