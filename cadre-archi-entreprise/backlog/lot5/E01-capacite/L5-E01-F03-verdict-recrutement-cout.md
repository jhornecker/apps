# L5-E01-F03 · Verdict « ça rentre ? », besoin de recrutement, projection de coût

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L5-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Le verdict ; Bac à sable ; Sorties  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux savoir par trimestre si ça rentre, et obtenir le besoin de recrutement et le coût d'un scénario.

## Critères d'acceptation

- [x] Verdict par portefeuille et trimestre : nominal, étendu, ne rentre pas (propositions dans l'ordre : allonger, ajouter une squad, décaler les moins prioritaires, nommées)
- [x] Recalcul en direct, confiance moyenne affichée
- [x] Bac à sable dans un scénario de travail ; comparaison de 2 ou 3 scénarios
- [x] Besoin de recrutement et projection de coût par scénario (prospectif)
- [ ] Export pptx du scénario retenu (reporté : voir les questions ouvertes)

## Règles métier

- Le verdict se calcule par portefeuille et par trimestre, **sur le besoin brut** (le % d'accompagnement n'y entre jamais) : nominal (besoin ≤ capacité nominale des squads), étendu (≤ capacité étendue : renforts temporaires, dans la limite de l'élasticité du gabarit), ne rentre pas.
- Quand ça ne rentre pas, les propositions sont **dans l'ordre de la spec** et nomment les initiatives : (1) allonger les lots en cours dans la tolérance de retard, (2) ajouter une squad pour un an si la charge est soutenue (seuil de 70 %), (3) sinon décaler les moins prioritaires (P3, puis P2, puis P1 de rang le plus bas), jamais un lot en cours ou livré.
- Le verdict se recalcule en direct et affiche la **confiance moyenne** des tailles utilisées (pondérée par la charge ; lots sans confiance comptés à part).
- **Bac à sable** : des hypothèses transitoires (début, durée, exclusion, squads en plus) recalculent le verdict ; **rien n'est écrit**. Un scénario brouillon se modifie aussi par les commandes existantes (placements) et les squads (F02) ; deux ou trois scénarios se comparent côte à côte.
- **Besoin de recrutement** : squads pérennes à créer (avec l'année de démarrage), renforts par profil et par trimestre. **Projection de coût** : squads existantes, extensions, nouvelles squads sur leur engagement minimum ; prospectif seulement. Le % d'accompagnement retire la part « faire faire » du recrutement et du coût.

## Cas limites

- Scénario sans lot placé : tout est nominal, aucune proposition ; portefeuille sans enveloppe ni gabarit : alertes ; pic d'un seul trimestre : pas de squad (sous le seuil), on propose de décaler ; tous les lots en cours : on propose d'allonger, sans décaler ; comparaison avec un scénario d'un autre portefeuille : permise ; moins de 2 ou plus de 3 scénarios : refusé.
- Export pptx : voir les questions ouvertes.

## Questions ouvertes

- **Export pptx du scénario retenu : reporté.** Il demande une extension du port `RenduDocuments` et du service Python (gabarit pptx « verdict par portefeuille, courbe charge et CAF, besoin de recrutement ») ; l'export xlsx de F05 porte les mêmes chiffres. À planifier dans l'epic des vues capacitaires.
- **Écran de comparaison** : trois scénarios au plus, pas de superposition de courbes (la courbe charge et CAF est celle de la vue roadmap reportée) ; le tableau suffit à la décision en séance.
- **Bac à sable persistant** : les hypothèses ne sont pas sauvegardées (elles se refont ou se reportent dans un scénario brouillon).

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
