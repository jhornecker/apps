# L5-E02-F01 · Journaux, métriques, page de santé

**Epic** : L5-E02 · Observabilité  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Fonctions transverses › Observabilité  
**Maquette** : —

## Story

En tant qu'administrateur, je veux des journaux structurés, des métriques et une page de santé.

## Critères d'acceptation

- [ ] Journaux structurés, erreurs, temps de réponse
- [ ] Appels LLM (jetons, durée, modèle), durée des générations pptx, durée de reconstruction de l'index
- [ ] Page de santé réservée à l'administrateur

## Règles métier

À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md`.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L5-E02-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
