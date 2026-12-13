# UX-E21-F01 · Revue d'engagement : modèle commun, portes A et B reprises dans le même objet

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, seeds et jeu (sans conversion, Q6), application  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.2, 2.3, 2.4, 2.6, 3)

## Story

En tant qu'architecte, je veux que les portes A et B et les revues en cours de projet soient un seul objet, pour suivre toute la gouvernance d'une initiative au même endroit.

## Règles

| RG-REV-01 | Une revue A et une revue B franchies au plus par initiative ; au plus une revue non tranchée par type à la fois ; revues intermédiaires en nombre libre, une non tranchée à la fois. |
| RG-REV-04 | Une revue tranchée est figée (instantané des attendus, du budget avant et après, du périmètre) ; une revue non tranchée sans décision soumise se retire. |
| RG-REV-06 | Les règles de cycle des portes A et B ne changent pas ; « on n'engage pas sans valeur » (RG-VPB-06) reste. |
| RG-REV-24 | Nouveau type d'instance « Comité d'investissement », instance par défaut des trois types de revue. |
| RG-REV-07 | Une initiative en réalisation sans porte A ou B franchie : porte « non passée », grisée, sans alerte (l'alerte `porte_non_tracee` est retirée). |

## Critères d'acceptation

- [ ] Les seeds et le jeu de la maquette n'ont plus de champ `portes` ; chaque porte renseignée y devient une revue `INI-xxx-En` avec sa décision, son issue, ses attendus et son avis.
- [ ] Un fichier qui porte encore `portes` est refusé par le schéma (aucune conversion, Q6).
