# L4-E02-F02 · Alertes calculées (aucun blocage), contrôle entre portefeuilles

**Epic** : L4-E02 · Dépendances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E02-F01  
**Référence spec** : `docs/spec-roadmap.md` › Dépendances déclarées › Alertes calculées  
**Maquette** : —

## Story

En tant que lecteur, je veux voir les dépendances non tenues, en retard, orphelines ou en attente de décision, recalculées à chaque modification.

## Critères d'acceptation

- [ ] Alertes : prérequis non tenu, prérequis en retard, dépendance orpheline, décision prérequise non tranchée à moins d'une période du début
- [ ] Bloquante violée = alerte rouge ; souhaitable = orange ; une décision de dérogation acceptée classe l'alerte pour le lot cité
- [ ] Contrôle entre portefeuilles sur la composition affichée : écart et date tenable calculés
- [ ] Recalcul déterministe en code, déclenché par toute modification de période ou de statut

## Règles métier

Règles citées : RG-DEP-04, RG-DEP-05, RG-DEP-06. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E02-F02.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
