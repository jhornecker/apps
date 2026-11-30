# L5-E01-F06 · Équipes transverses, règles par complexité, bande « Ressources transverses »

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L5-E01-F02, L4-E10-F01  
**Référence spec** : `docs/spec-roadmap.md` › Capacitaire macro › Complexité et ressources transverses  
**Maquette** : `docs/maquettes/roadmap/04_planification_capacitaire.png`, `docs/maquettes/roadmap/09_roadmap_capacitaire.png`

## Story

En tant que DSI, je veux voir la tension sur l'architecture, la sécurité ou la data par trimestre.

## Critères d'acceptation

- [ ] Équipes transverses paramétrées (capacité en jours par trimestre, mode % ou forfait par complexité)
- [ ] Forfait réparti uniformément sur sa période (avant-projet = entre A et B) ; surcharge par initiative avec justification
- [ ] Occupation : vert, orange > 85 %, rouge > 100 % ; pas d'engagement minimum
- [ ] Bande « Ressources transverses » dans les vues capacitaires ; insights nommant trimestre et initiatives
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-TRV-03, RG-TRV-04. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Les ID RG-TRV-03 et 04 partagent leur préfixe avec RG-TRV-01 (licence) et 02 (export) : à renommer RG-TRA dans la spec si on veut l'éviter.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
