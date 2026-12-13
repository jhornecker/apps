# UX-E21-F05 · Revues attendues et déclencheurs

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application, Flash, Budget  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.3, 2.7, 2.9) · **Questions Q3, Q4**

## Story

En tant que membre de la gouvernance, je veux voir quelles revues sont attendues selon le rythme de mon organisation (trimestre, lot, demande), pour ne pas en oublier.

## Règles (sous réserve de Q3 et Q4)

| RG-REV-16 | Le paramétrage du client choisit un ou plusieurs déclencheurs parmi trimestre, lot, demande ; « demande » seul par défaut. |
| RG-REV-17 | Les revues attendues sont calculées à la lecture et affichées « à préparer » ; elles ne sont créées qu'en choisissant une séance. |
| RG-REV-18 | Alerte orange `engagement_non_revu` (rythme trimestre seulement) : initiative planifiée sur le trimestre en cours sans revue confirmée pour ce trimestre. Jamais bloquante. |

## Critères d'acceptation

- [ ] Le Flash compte les revues à préparer et les séances à J+7 qui portent une revue.
- [ ] Le Budget montre une pastille « revue » sur une initiative planifiée dont le trimestre n'est pas revu, sans changer aucun chiffre.
