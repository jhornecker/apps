# UX-E19-F01-modele-et-calculs · Modèle et calculs de l'adéquation

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : domaine  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche »)  
**PNG** : 02, 03  
**LLD** : `docs/lld/UX-E19.md`

## Story

En tant qu'architecte, je veux noter la conformité d'une application règle par règle, par famille ou d'un coup, en trois niveaux, et que chaque niveau se calcule depuis le plus fin, pour obtenir une note technique juste sans tout saisir.

## Règles

| RG-ADQ-001 | Une règle se note Conforme (5), Moyennement conforme (3), Non conforme (1) ou N/A (ne compte pas). |
| RG-ADQ-002 | Niveau calculé d'une famille = moyenne arrondie des règles notées de la famille : 4 ou 5 → Conforme, 3 → Moyennement, 1 ou 2 → Non conforme. Aucune règle notée : pas de niveau calculé. |
| RG-ADQ-003 | Un niveau de famille saisi l'emporte sur le calcul : « forcé » si un calcul existe, « saisi » sinon. N/A forcé : la famille ne compte pas. |
| RG-ADQ-004 | Note globale calculée = moyenne arrondie (demi vers le haut) des niveaux effectifs des familles, hors N/A, sur 5. Une note globale forcée l'emporte. |
| RG-ADQ-005 | La note globale effective est le critère « conformité à l'architecture » de la santé technique ; la règle « la plus fine compte » disparaît. |
| RG-ADQ-006 | Un forçage (famille ou note globale) porte un motif, son auteur et sa date. |
| RG-ADQ-007 | Chaque onglet d'adéquation porte un avis général (texte, auteur, date), obligatoire pour enregistrer l'onglet. |
| RG-ADQ-008 | Chaque onglet a sa date de mise à jour (Q1) ; « à revoir » quand le délai de revue (12 mois par défaut) est dépassé. |

## Critères d'acceptation

- [ ] Les exemples des PNG se recalculent à l'identique (familles 3, 5, 1, 3 → 3 ; Sécurité 1 conforme, 2 moyennement, 1 non conforme → Moyennement conforme).
- [ ] Un forçage sans motif est refusé (si Q7 est confirmée).
- [ ] Les fonctions de calcul sont pures, testées sur les cas limites (aucune règle notée, tout N/A, une seule famille).
