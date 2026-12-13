# UX-E21-F01 · Revue d'engagement : modèle commun, portes A et B converties

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, fichiers (conversion), application  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.2, 2.4, 2.6, 3)

## Story

En tant qu'architecte, je veux que les portes A et B et les revues en cours de projet soient un seul objet, pour suivre toute la gouvernance d'une initiative au même endroit.

## Règles

| RG-REV-01 | Au plus une revue non tranchée par couple (type, lot) ; au plus une revue A et une revue B franchies. |
| RG-REV-04 | Une revue tranchée ne se modifie plus ; une revue non tranchée sans décision soumise se retire. |
| RG-REV-06 | Les règles de cycle des portes A et B ne changent pas ; « on n'engage pas sans valeur » (RG-VPB-06) reste. |
| RG-REV-07 | Une initiative en réalisation sans porte A ou B franchie : porte « non passée », grisée, sans alerte (l'alerte `porte_non_tracee` est retirée). |

## Critères d'acceptation

- [ ] Un référentiel migré n'a plus de champ `portes` ; chaque porte renseignée devient une revue `INI-xxx-En` avec sa décision, son issue, ses attendus et son avis.
- [ ] La migration est idempotente et journalisée en codes et ID seulement.
- [ ] Une ancienne date de porte sans séance correspondante est gardée et signalée « séance à choisir ».
