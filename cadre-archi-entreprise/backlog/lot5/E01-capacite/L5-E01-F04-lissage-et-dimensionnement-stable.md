# L5-E01-F04 · Lissage automatique et dimensionnement stable

**Epic** : L5-E01 · Capacité (extension)  
**Lot** : Lot 5 · Capacité et observabilité  
**Périmètre** : Extension Capacité  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L5-E01-F02, L4-E02-F01  
**Référence spec** : `docs/spec-roadmap.md` › Lissage automatique et dimensionnement stable  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux un placement lissé sur des squads fixes et le plus petit nombre de squads stables qui tient le portefeuille.

## Critères d'acceptation

- [ ] Ordonnancement de liste sous contraintes : tri rang, priorité, date souhaitée, ID ; premier trimestre respectant dépendances et capacité
- [ ] Jamais avant la date souhaitée ; jamais de déplacement d'un lot en_cours ou livre ; « hors tolérance » signalé
- [ ] Résultat : nouveau scénario « Lissé » ; bouton « Proposer un placement »
- [ ] Dimensionnement stable pour une tolérance donnée ; l'IA rédige la décision de planification
- [ ] Déterministe, en code

## Règles métier

Règles citées : RG-CAP-07. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L5-E01-F04.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
