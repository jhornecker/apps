# L4-E05-F02 · Écran d'arbitrage, brouillon de priorisation, WSJF

**Epic** : L4-E05 · Priorisation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E05-F01, L4-E03-F01  
**Référence spec** : `docs/spec-roadmap.md` › Priorisation des P1 › Écran d'arbitrage ; Score WSJF  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux classer les P1 dans un brouillon par glisser-déplacer, avec les informations utiles et un score WSJF.

## Critères d'acceptation

- [ ] Liste des P1 par rang en vigueur puis non classées ; colonnes portefeuille, origine, valeur, coût, période, dépendances, score d'adhérence cumulé, décisions bloquantes
- [ ] Brouillon de classement sans effet sur les rangs en vigueur
- [ ] Alertes : initiative classée avant un prérequis, P1 en conflit côte à côte sur la même période
- [ ] WSJF calculé par l'outil (coût du retard / taille), affiché, jamais décisif
- [ ] IA : classement argumenté proposé, point de départ seulement

## Règles métier

Règles citées : RG-PRI-03. À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md` (section « Règles de gestion consolidées »).

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. Échelle courte du WSJF : hypothèse 1, 2, 3, 5, 8.

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
