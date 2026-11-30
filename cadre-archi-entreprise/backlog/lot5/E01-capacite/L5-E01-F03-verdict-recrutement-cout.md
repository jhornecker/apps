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

- [ ] Verdict par portefeuille et trimestre : nominal, étendu, ne rentre pas (propositions dans l'ordre : allonger, ajouter une squad, décaler les moins prioritaires, nommées)
- [ ] Recalcul en direct, confiance moyenne affichée
- [ ] Bac à sable dans un scénario de travail ; comparaison de 2 ou 3 scénarios
- [ ] Besoin de recrutement et projection de coût par scénario (prospectif)
- [ ] Export pptx du scénario retenu

## Règles métier

À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md`.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
