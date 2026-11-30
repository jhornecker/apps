# L4-E05-F03 · Décision de priorisation et lien priorise

**Epic** : L4-E05 · Priorisation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E05-F02, L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Priorisation des P1 › Décision de priorisation  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux soumettre le classement au comité, afin que les rangs changent à l'acceptation.

## Critères d'acceptation

- [ ] Valider le brouillon crée une décision de type `priorisation` avec un lien `priorise` (rang, priorite) par initiative, le classement précédent et les changements expliqués
- [ ] Inscrite à la prochaine séance de l'instance du portefeuille ; rangs mis à jour seulement à l'acceptation
- [ ] Un déclassement P1 → P2 passe par la même décision ; l'IA rédige le corps

## Règles métier

Règles citées : RG-PRI-01. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E05-F03.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
