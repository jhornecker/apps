# L4-E09-F02 · Vue dépendances en plan de métro, correspondances, matrice des flux

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E09-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Vue dépendances, en plan de métro  
**Maquette** : `docs/maquettes/roadmap/08_roadmap_dependances.png`

## Story

En tant que DSI, je veux voir les dépendances entre portefeuilles comme des correspondances de métro.

## Critères d'acceptation

- [ ] Initiative = tronçon (démarrage → livraison), couleur du portefeuille
- [ ] Correspondance tenue : vert pointillé avec marge ; non tenue : rouge, ruban d'écart et cercle fantôme de la date tenable, aucune flèche qui remonte le temps
- [ ] Initiatives sans dépendance masquées (nombre et lien « afficher ») ; nœuds signalés
- [ ] Liste des correspondances avec « Proposer un arbitrage » (L4-E07-F02) ; matrice des flux entre portefeuilles
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-DEP-06. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
