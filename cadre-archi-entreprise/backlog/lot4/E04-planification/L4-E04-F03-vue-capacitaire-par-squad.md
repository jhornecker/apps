# L4-E04-F03 · Vue capacitaire par squad

**Epic** : L4-E04 · Planification  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E04-F01, L5-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : planification › Vue Capacitaire  
**Maquette** : `docs/maquettes/roadmap/04_planification_capacitaire.png`

## Story

En tant que propriétaire de portefeuille, je veux voir ce que porte chaque squad et son occupation.

## Critères d'acceptation

- [ ] Une ligne par squad, occupation dans l'étiquette ; étiquettes de relais entre squads ; ligne « hors capacité » ; bascule compacte / détaillée
- [ ] Vue absente si l'extension Capacité est inactive
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-CAP-05. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
