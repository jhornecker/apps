# L4-E10-F02 · Onglet Validation, attendus, score, alertes

**Epic** : L4-E10 · Validation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E10-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Validation des initiatives › Écran ; Rien n'est bloquant  
**Maquette** : `docs/maquettes/roadmap/10_validation.png`

## Story

En tant que porteur, je veux un onglet Validation qui montre le parcours, les portes, leurs attendus et les alertes.

## Critères d'acceptation

- [ ] Parcours (idée, portes, phases), une carte par porte avec attendus, score de complétude indicatif et décision
- [ ] Alertes : porte B sans avis accepté (rouge), chiffrage non fermé sur 2 trimestres après B (orange), lot en construction avant B (orange), attendus incomplets à moins d'un mois (orange)
- [ ] Charge transverse de l'avant-projet si extension Capacité
- [ ] « Demander un avis DA » inscrit la demande à la prochaine séance de l'instance d'architecture
- [ ] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit

## Règles métier

Règles citées : RG-GAT-02, RG-GAT-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
