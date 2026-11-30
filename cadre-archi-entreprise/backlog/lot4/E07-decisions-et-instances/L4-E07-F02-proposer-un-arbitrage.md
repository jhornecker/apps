# L4-E07-F02 · « Proposer un arbitrage » depuis une alerte, rédaction par l'IA

**Epic** : L4-E07 · Décisions et instances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (type adr et revue d'architecture : extension Architecture)  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E07-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Registre des décisions et instances › Depuis les écrans  
**Maquette** : —

## Story

En tant que lecteur d'une alerte, je veux créer en un clic un brouillon de décision d'arbitrage déjà renseigné.

## Critères d'acceptation

- [ ] Depuis une correspondance non tenue ou une adhérence en conflit : brouillon avec les deux initiatives, l'écart et les options calculées
- [ ] L'IA rédige le corps ; un humain soumet ; sans IA, corps vide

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
