# L4-E02-F01 · Lien depend_de, natures, contrôle des cycles

**Epic** : L4-E02 · Dépendances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F02  
**Référence spec** : `docs/spec-roadmap.md` › Dépendances déclarées  
**Maquette** : —

## Story

En tant que porteur ou architecte, je veux déclarer qu'une initiative ou un lot dépend d'une initiative, d'un lot ou d'une décision, avec une nature et une criticité.

## Critères d'acceptation

- [ ] Lien `depend_de` déclaré dans le fichier de la source (initiative ou entrée de lot) ; l'index fournit « requis par »
- [ ] Natures `fin_debut` (défaut), `debut_debut`, `livrable` (avec `livrable_attendu`) ; criticité `bloquante` ou `souhaitable` ; `justification` libre
- [ ] Dépendre d'une initiative = dépendre de son dernier lot
- [ ] Auto-dépendance refusée ; un cycle est enregistré mais signalé avec son chemin et exclu des calculs de dates
- [ ] Dépendance vers une initiative d'un autre portefeuille autorisée

## Règles métier

Règles citées : RG-DEP-01, RG-DEP-02, RG-DEP-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E02-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
