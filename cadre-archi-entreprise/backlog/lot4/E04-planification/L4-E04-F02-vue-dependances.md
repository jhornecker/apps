# L4-E04-F02 · Vue dépendances (chaînes de lots, tenons, réorganiser)

**Epic** : L4-E04 · Planification  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E04-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : planification › Vue Dépendances  
**Maquette** : `docs/maquettes/roadmap/03_planification_dependances.png`

## Story

En tant que propriétaire de portefeuille, je veux voir les chaînes de lots reliés par des tenons, afin de repérer ce qui attend quoi.

## Critères d'acceptation

- [ ] Une ligne = une chaîne de lots ; disposition figée pendant le travail, bouton « Réorganiser »
- [ ] Tenon rouge si la dépendance n'est pas tenue ; dépendance vers un autre portefeuille = étiquette en bout de chaîne
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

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
