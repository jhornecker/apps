# MVP-E01-F04 · Intégration continue

**Epic** : MVP-E01 · Socle technique  
**Lot** : MVP  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : MVP-E01-F01  
**Référence spec** : Conventions › tests

## Story

En tant que développeur, je veux que chaque branche passe lint, typecheck, tests, depcruise et pnpm audit, afin que rien ne soit fusionné sans vérification.

## Critères d'acceptation

- [x] Pipeline CI exécutant les 5 vérifications
- [x] Échec bloquant sur une vulnérabilité haute
- [x] Le lockfile est obligatoire

## Règles métier

- Spec d'epic `docs/epics/MVP-E01.md` (lot L2).
- Workflow `.github/workflows/cadre-ci.yml` : `verifications` (lockfile, lint, typecheck, test, depcruise, `pnpm audit --audit-level high`), `rendu-python` (pytest), `images` (`docker compose build`).

## Cas limites

- Lockfile absent : échec explicite avant toute installation ; `pnpm install --frozen-lockfile` échoue s'il diverge du `package.json`.
- Les vulnérabilités basses et modérées ne bloquent pas ; hautes et critiques bloquent (Vitest monté pour corriger `tinypool`).
- Le workflow n'a pas pu être exécuté sur GitHub dans cette session : validé localement commande par commande.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [x] LLD validé (`docs/lld/MVP-E01-F04.md`) si la chaîne le prévoit
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
