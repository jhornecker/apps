# L4-E05-F01 · Priorité, rang et plafond par portefeuille

**Epic** : L4-E05 · Priorisation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Priorisation des P1  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux une priorité sur chaque initiative, un rang unique parmi les P1 et une alerte au-delà du plafond.

## Critères d'acceptation

- [ ] `priorite` (p1, p2, p3) et `rang` (entier unique parmi les P1 du portefeuille)
- [ ] Le rang ne se modifie que par une décision de priorisation acceptée (pas de saisie directe)
- [ ] Plafond de P1 par portefeuille ; au-delà, alerte permanente dans le Flash et l'écran d'arbitrage, sans blocage
- [ ] P2 et P3 classées librement par le propriétaire, sans décision

## Règles métier

Règles citées : RG-PRI-01, RG-PRI-02. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Défaut du plafond : la spec dit 10, le paramétrage d'exemple met 5 pour Digital ; hypothèse, 10 globalement, surchargeable par portefeuille.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E05-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
