# L4-E09-F01 · Vue simplifiée agrégée par portefeuille

**Epic** : L4-E09 · Roadmap  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E08-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : roadmap › Barre de composition ; Vue simplifiée  
**Maquette** : `docs/maquettes/roadmap/07_roadmap_simplifiee.png`

## Story

En tant que DSI, je veux lire la roadmap agrégée par portefeuille, en lecture seule, avec son état.

## Critères d'acceptation

- [ ] Barre de composition : un sélecteur par portefeuille et l'état, toujours visible ; horizon, regroupement, filtres origine et priorité ; actions Comparer, Figer un cliché, Exporter pptx
- [ ] Une bande par portefeuille, barres rangées sur le moins de lignes possible ; scénario et statut à gauche
- [ ] Dates souhaitées non arbitrées en pointillé ; badge ⛓ (dépendance inter-portefeuilles non tenue), ⚠ (adhérence) ; losanges de porte (L4-E10-F03)
- [ ] Aucun glisser-déposer ; lien vers la planification du portefeuille
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-SCN-02, RG-SCN-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Horizon : la spec dit à la fois « lecture par année de N à N+10 » et, en défaut retenu, « 24 mois glissants, pas de vue pluriannuelle au premier jet ». Défaut appliqué : 24 mois ; à trancher.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
