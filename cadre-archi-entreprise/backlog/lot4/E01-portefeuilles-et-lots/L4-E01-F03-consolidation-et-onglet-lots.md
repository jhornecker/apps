# L4-E01-F03 · Consolidation aux deux niveaux, onglet Lots

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Lots d'initiative › Consolidation aux deux niveaux ; Écran  
**Maquette** : —

## Story

En tant que lecteur, je veux voir sur l'initiative sa période, son avancement, son état d'exécution et sa pire alerte, calculés à partir de ses lots, et gérer les lots dans un onglet dédié.

## Critères d'acceptation

- [ ] Période, avancement (lots livrés / lots non abandonnés), état d'exécution (`non_demarree`, `en_cours`, `livree`) et pire alerte calculés, jamais saisis, sur les lots non abandonnés du scénario affiché
- [ ] Calcul en code pur dans le domaine, testé avec des jeux de lots
- [ ] Onglet « Lots » de la fiche initiative : tableau éditable (titre, périodes, statut, dépendances, charge si extension Capacité) et mini-frise
- [ ] Cycle de validation et état d'exécution affichés séparément
- [ ] Interrupteur « initiatives / lots » disponible comme composant partagé pour les vues de pilotage

## Règles métier

Règles citées : RG-LOT-04. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Avant L4-E08, « scénario affiché » = périodes existantes de l'initiative (scénario de référence créé par la migration).

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
