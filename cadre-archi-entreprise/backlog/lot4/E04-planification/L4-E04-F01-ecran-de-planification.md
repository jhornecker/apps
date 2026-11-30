# L4-E04-F01 · Écran de planification : blocs, bac, glisser-déposer, vue simplifiée et insights

**Epic** : L4-E04 · Planification  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E08-F01  
**Référence spec** : `docs/spec-roadmap.md` › Écran : planification d'un portefeuille  
**Maquette** : `docs/maquettes/roadmap/01_planification_bac.png`, `docs/maquettes/roadmap/02_planification_simplifiee.png`

## Story

En tant que propriétaire de portefeuille, je veux placer les initiatives sur une timeline de 24 mois par glisser-déposer, afin de construire un scénario.

## Critères d'acceptation

- [ ] Timeline mensuelle 24 mois ; blocs Lego dimensionnés en trimestres, colorés par origine, avec la priorité
- [ ] Bac des initiatives à placer, trié par priorité et rang ; glisser, déplacer, étirer d'un trimestre ; dépendances recalculées en direct
- [ ] En-tête : portefeuille, scénario et statut, actions Dupliquer, Comparer, Soumettre à l'instance
- [ ] Vue simplifiée : une ligne par initiative (rangement automatique)
- [ ] Bandeau d'insights calculé par le code : lots en parallèle, livraisons par trimestre, chaînes critiques, points de passage obligés, adhérences
- [ ] Sans extension Capacité, aucune notion de capacité affichée
- [ ] Seul écran où le glisser-déposer existe
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-SCN-02. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
