# L4-E03-F03 · Écran matrice des adhérences

**Epic** : L4-E03 · Adhérences  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E03-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : matrice des adhérences  
**Maquette** : `docs/maquettes/04_matrice.png` (MVP, pendant de la matrice des gaps)

## Story

En tant qu'architecte, je veux une matrice carrée des initiatives qui montre ce qui se touche, ce qui dépend de quoi et ce que personne n'a regardé.

## Critères d'acceptation

- [ ] Lignes et colonnes groupées par portefeuille, triées par priorité et rang ; diagonale vide ; interrupteur initiatives / lots
- [ ] Symboles : flèche pleine / pointillée, point gris avec score, point rouge, point violet, cercle vide, fond rouge pâle
- [ ] Filtres : portefeuilles, origines, priorités, période, statut, non qualifiées seulement, seuil de score
- [ ] Panneau latéral : signaux détaillés, score, proposition de l'IA, actions
- [ ] Bandeau de lecture calculé ; note d'arbitrage pptx
- [ ] Au-delà de 150 initiatives, filtre obligatoire et réduction aux P1 proposée
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md`.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Pas de maquette dédiée dans la spec 2 : reprendre la grammaire visuelle de la matrice des gaps (04_matrice.png).

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
