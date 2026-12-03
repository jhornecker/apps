# UX-E03-F06 · Budget et capacité calculés sur le brouillon

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, API, front)  
**Dépend de** : UX-E03-F04, UX-E03-F05, UX-E02-F02  
**Maquette** : `18_roadmap_brouillon` (UX-E02) avec les bandeaux de `21` et `24` ; aucune nouvelle maquette

## Story

En tant qu'architecte en séance de codir, je veux voir l'effet de mes déplacements sur le budget et la capacité, pour arbitrer en direct en modifiant la roadmap.

## Critères d'acceptation

- [ ] Les calculs de budget (F04) et de capacité (F05) acceptent les **écarts du brouillon** comme dates alternatives, sur le modèle de `appliquerEcartsAuxPlacements`
- [ ] Sur la roadmap en brouillon, le bandeau budget et la vue Capacité se **recalculent à chaque geste** (dépassements, trimestres au-dessus, verdicts)
- [ ] Les écarts avec la roadmap en vigueur sont indiqués (« capex Digital +132 k€ (−40) », « 3 trimestres au-dessus (−1) »)
- [ ] Une initiative **annulée** dans le brouillon sort du budget et de la capacité
- [ ] **Rien n'est écrit** : le brouillon reste un document à part ; la validation (UX-E02-F05) ne modifie pas les enveloppes
- [ ] Un verdict n'est jamais appliqué automatiquement : l'arbitrage est le geste de l'architecte sur la roadmap

## Critères Étant donné / Quand / Alors

- Étant donné Finance en « Allonger l'initiative » en vigueur, quand le brouillon décale `INI-007` pour supprimer le chevauchement, alors la vue brouillon affiche « Dans l'enveloppe » et l'écart de −1 trimestre.
- Étant donné un brouillon qui annule `INI-006`, alors le capex de Digital baisse et ses trimestres au-dessus de l'enveloppe diminuent.
- Étant donné aucun brouillon, alors la vue Brouillon n'est pas proposée.
