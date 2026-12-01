# L4-E09-F03 · Vue capacitaire agrégée

> **Reportée au lot 5, après L5-E01-F02** (moteur de besoin) et l'extension Capacité : non implémentée par l'epic L4-E09. Garantie livrée par L4-E09 : une extension Capacité inactive ne laisse aucune trace à l'écran (le sélecteur de vue n'offre que « Simplifiée » et « Dépendances », l'export ne produit aucune diapositive de capacité, la lecture ne porte aucune clé de capacité : tests automatisés). Quand elle sera réalisée, elle s'ajoutera comme troisième vue du sélecteur de la page `/roadmap` (`VUES_ROADMAP`), derrière `useExtensions().active('capacite')`, et à l'export pptx.

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E09-F01, L5-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Vue capacitaire  
**Maquette** : `docs/maquettes/roadmap/09_roadmap_capacitaire.png`

## Story

En tant que DSI, je veux voir par portefeuille la courbe de besoin en dev face à la capacité.

## Critères d'acceptation

- [ ] Bande par portefeuille : besoin, nominal utilisé, extension, engagé inoccupé, hors capacité, plafond (squads × 5)
- [ ] Barre par squad : engagement minimum puis période libérable ; squads « proposées » pour un portefeuille non arbitré
- [ ] Bandeau des paramètres de dimensionnement ; vue absente sans extension Capacité
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-CAP-01 à RG-CAP-04. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

- Hypothèse de passe L4-E09 : ne pas inventer de modèle de capacité avant L5-E01-F02 ; rien n'est affiché sans l'extension.
1. Maquette 09 marquée « à revoir » ; défaut retenu : courbe par portefeuille, la vue par projet est reportée.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
