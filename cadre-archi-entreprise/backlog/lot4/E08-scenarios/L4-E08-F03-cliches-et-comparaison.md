# L4-E08-F03 · Clichés et comparaison

**Epic** : L4-E08 · Scénarios  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E08-F02  
**Référence spec** : `docs/spec-roadmap.md` › Scénarios, compositions et clichés › Cliché  
**Maquette** : —

## Story

En tant que lecteur, je veux figer la roadmap à une date avec un motif, et comparer l'état courant à un cliché.

## Critères d'acceptation

- [ ] Cliché (dossier `cliches/`) : copie complète des placements, priorités, dépendances, verdicts et état ; jamais modifié ; jamais réindexé comme source de vérité
- [ ] Création manuelle uniquement, avec un motif
- [ ] « Comparer à un cliché » : ce qui a glissé, apparu, disparu

## Règles métier

Règles citées : RG-SCN-04. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
