# L4-E08-F01 · Scénarios par portefeuille, duplication, élection

**Epic** : L4-E08 · Scénarios  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F02, L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Scénarios, compositions et clichés › Scénario ; Modèle de données  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux créer plusieurs scénarios de placement et en faire élire un.

## Critères d'acceptation

- [ ] Type `scenario` (dossier `scenarios/`) : portefeuille, titre, statut (brouillon, soumis, elu, archive), placements par lot (début et durée en trimestres), `elu_par`
- [ ] Création à partir de zéro, des dates souhaitées ou d'une copie
- [ ] Au plus un scénario élu par portefeuille, par une décision de planification acceptée ; l'ancien élu repasse en archive
- [ ] Étape de migration : scénario « référence » par portefeuille avec les périodes existantes, élu
- [ ] Scénario brouillon visible par tous les contributeurs du portefeuille

## Règles métier

Règles citées : RG-SCN-01. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Qui élit : défaut retenu, le comité du portefeuille (instance paramétrable).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E08-F01.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
