# UX-E21-F05 · Revues attendues et déclencheurs

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application, Flash, Budget  
**LLD** : `docs/lld/revue-engagement.md` (§ 2.3, 2.7, 2.9) · **Q3 et Q4 tranchées**

## Story

En tant que membre de la gouvernance, je veux voir quelles revues sont attendues selon le rythme de mon organisation (trimestre, lot, demande), pour ne pas en oublier.

## Règles

| RG-REV-16 | À la demande pour tous ; trimestriel dès que le portefeuille travaille en campagnes trimestrielles (campagne de période T1 à T4) ; « avant un lot » : réglage du client, éteint par défaut. Les trimestres déjà validés par la porte B ne sont pas attendus. |
| RG-REV-17 | Les revues attendues sont créées d'office par le code (« à planifier ») à l'ouverture d'une campagne trimestrielle, à la planification d'une initiative ou d'un lot ; retirées d'office si l'initiative sort de la campagne et que la revue n'a ni séance ni décision. Création idempotente, relançable (« Créer les revues manquantes »). |
| RG-REV-18 | Alerte orange `trimestre_non_revu` (portefeuille trimestriel seulement) : initiative planifiée sur le trimestre en cours sans revue confirmée pour ce trimestre. Jamais bloquante. |

## Critères d'acceptation

- [ ] Le Flash compte les revues à préparer et les séances à J+7 qui portent une revue.
- [ ] Le Budget montre une pastille « revue » sur une initiative planifiée dont le trimestre n'est pas revu, sans changer aucun chiffre.
