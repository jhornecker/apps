# UX-E04-F04 · Snapshots : prendre, comparer, restaurer, acter

**Epic** : UX-E04 · Campagne budgétaire  
**Périmètre** : extension Budget ; domaine, application, API, fichiers, front  
**Spec** : § 6 « Snapshots »  
**Prototype** : `snapshots.html` ; capture `img/snapshots.png`  
**Reprend** : les clichés de L4-E08 (`cliches/`, `ClichesRoadmap.vue`) : **un seul concept**

![Snapshots](img/snapshots.png)

## Story

En tant qu'architecte, je veux figer l'état de la campagne en un clic, comparer, revenir en arrière et acter un état comme décision, pour travailler sans crainte en écriture directe.

## Critères d'acceptation

- [ ] **Prendre** un snapshot nommé (« Avant council du 12/01 ») : enveloppes de l'exercice, montants de chaque initiative (build de l'exercice, coût total, sous-enveloppes, run) et priorités
- [ ] **Comparer** un snapshot à l'état courant : différentiel par enveloppe et par initiative
- [ ] **Restaurer** remet enveloppes, montants et priorités ; **ne touche pas à la planification** (démarrage, durée de référence, lots) ; report et durée étalée se recalculent ; une initiative créée depuis est signalée « créée après la photo » et laissée en l'état
- [ ] Avant toute restauration : **snapshot automatique** « Auto — avant restauration du … »
- [ ] **Alerte** (jamais de blocage) si la photo a plus de 7 jours ou si des montants ont été modifiés depuis par d'autres
- [ ] **Acter** un snapshot en **décision d'arbitrage budgétaire** au registre (L4-E07), rattachée à une instance, avec le différentiel depuis le snapshot précédent acté
- [ ] **Snapshot = cliché** : le cliché « officiel » (roadmap votée) est un snapshot au statut officiel ; les clichés existants restent lisibles
- [ ] Pas de restriction de droits pour l'instant

## Critères Étant donné / Quand / Alors

- Étant donné un snapshot « avant », quand je baisse trois builds puis restaure, alors les trois builds reviennent, les démarrages restent, et un snapshot automatique de l'état d'avant la restauration existe.
- Étant donné un snapshot de 10 jours, quand je le restaure, alors une alerte le dit et la restauration reste possible.

## Questions ouvertes

- Purge automatique après 30 jours des snapshots ni officiels ni actés (spec § 10).
