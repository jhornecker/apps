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

- [x] Ordonnancement de liste sous contraintes : tri rang, priorité, date souhaitée, ID ; premier trimestre respectant dépendances et capacité
- [x] Jamais avant la date souhaitée ; jamais de déplacement d'un lot en_cours ou livre ; « hors tolérance » signalé
- [x] Résultat : nouveau scénario « Lissé » ; bouton « Proposer un placement »
- [x] Dimensionnement stable pour une tolérance donnée ; l'IA rédige la décision de planification
- [x] Déterministe, en code

## Règles métier

- RG-CAP-07 : lissage et dimensionnement déterministes, faits par du code (ordonnancement de liste sous contraintes, jamais le LLM).
- Tri : rang P1, priorité, date souhaitée, ID. Premier trimestre respectant dépendances et capacité (nominal puis extension) ; jamais avant la date souhaitée ; jamais de déplacement d'un lot en cours ou livré ; au-delà de la tolérance, placé quand même et signalé « hors tolérance ».
- Le résultat est un **nouveau scénario « Lissé »** (brouillon) du portefeuille, comparable aux autres et élu comme eux par une décision de planification ; le bouton « Proposer un placement » le déclenche.
- Dimensionnement stable : le plus petit nombre de squads fixes qui tient le portefeuille pour une tolérance donnée.
- L'IA rédige la décision de planification et explique les décalages **à partir des faits calculés** ; elle ne calcule rien.

## Cas limites

- Portefeuille sans lot ; lots non chiffrés (placés sans capacité) ; dépendances vers un autre portefeuille, vers une décision, cycle ; lot en cours sans placement dans le scénario (traité comme les autres) ; aucun nombre de squads ne tient (dit) ; tolérance 0.

## Questions ouvertes

- **Capacité de référence du lissage** : l'extension des squads fixes (hypothèse). Une variante « nominal seulement » est un paramètre à ajouter si le métier la veut.
- **Durée d'un lot lissé** : celle de son placement source, sinon déduite de la charge (hypothèse).
- **Où placer les squads supplémentaires** : engagées dès le premier trimestre placé pour 12 mois (hypothèse).

## Définition de terminé

- [x] LLD validé (`docs/lld/L5-E01-F04.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
