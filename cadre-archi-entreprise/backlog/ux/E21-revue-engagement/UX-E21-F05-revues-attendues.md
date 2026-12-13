# UX-E21-F05 · Revues attendues et déclencheurs

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application, Flash, Budget  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.3, 2.7, 2.9) · **Q3 et Q4 tranchées**

## Story

En tant que membre de la gouvernance, je veux voir quelles revues sont attendues selon le rythme de mon organisation (trimestre, lot, demande), pour ne pas en oublier.

## Règles

| RG-REV-16 | À la demande pour tous ; par période dès que le portefeuille travaille en campagnes de période (trimestre T1 à T4, ou semestre S1, S2) ; « avant un lot » : réglage du client, éteint par défaut. Les trimestres déjà validés par la porte B ne sont pas attendus. |
| RG-REV-17 | Les revues attendues sont calculées à la lecture et affichées « à préparer » ; elles ne sont créées qu'en choisissant une séance. |
| RG-REV-18 | Alerte orange `periode_non_revue` (portefeuille en campagnes de période seulement) : initiative planifiée dans la campagne de période en cours sans revue confirmée pour cette période. Jamais bloquante. |

## Critères d'acceptation

- [ ] Le Flash compte les revues à préparer et les séances à J+7 qui portent une revue.
- [ ] Le Budget montre une pastille « revue » sur une initiative planifiée dont la période n'est pas revue, sans changer aucun chiffre.
