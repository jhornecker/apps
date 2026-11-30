# L4-E09-F04 · Export pptx des vues

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E09-F01  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Export  
**Maquette** : `docs/maquettes/roadmap/07_roadmap_simplifiee.png`, `docs/maquettes/roadmap/08_roadmap_dependances.png`, `docs/maquettes/roadmap/09_roadmap_capacitaire.png`

## Story

En tant que DSI, je veux exporter chaque vue en pptx pour le comité.

## Critères d'acceptation

- [ ] Une slide paysage par vue, légende et état de la roadmap compris, aux couleurs du client
- [ ] Rendu par le service Python via le port `RenduDocuments`

## Règles métier

Règles citées : RG-SCN-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E09-F04.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
