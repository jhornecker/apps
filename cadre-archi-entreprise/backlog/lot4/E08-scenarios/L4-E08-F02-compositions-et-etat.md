# L4-E08-F02 · Compositions et état de la roadmap

**Epic** : L4-E08 · Scénarios  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E08-F01  
**Référence spec** : `docs/spec-roadmap.md` › Scénarios, compositions et clichés › Composition  
**Maquette** : —

## Story

En tant que lecteur, je veux composer la roadmap en choisissant un scénario par portefeuille et voir toujours son état.

## Critères d'acceptation

- [ ] Composition par défaut : scénarios élus ; portefeuille sans élu = dates souhaitées
- [ ] Changer un sélecteur produit une composition simulée, enregistrable et partageable
- [ ] État calculé : officielle, simulée, non arbitrée ; toujours affiché et présent dans tout export

## Règles métier

Règles citées : RG-SCN-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E08-F02.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
