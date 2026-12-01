# L4-E05-F02 · Écran d'arbitrage, brouillon de priorisation, WSJF

**Epic** : L4-E05 · Priorisation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E05-F01, L4-E03-F01  
**Référence spec** : `docs/spec-roadmap.md` › Priorisation des P1 › Écran d'arbitrage ; Score WSJF  
**Maquette** : —

## Story

En tant que propriétaire de portefeuille, je veux classer les P1 dans un brouillon par glisser-déplacer, avec les informations utiles et un score WSJF.

## Critères d'acceptation

- [x] Liste des P1 par rang en vigueur puis non classées ; colonnes portefeuille (sélecteur), origine, valeur, coût, période, dépendances, score d'adhérence cumulé, décisions bloquantes
- [x] Brouillon de classement sans effet sur les rangs en vigueur ; glisser-déplacer, boutons et clavier
- [x] Alertes : initiative classée avant un prérequis, P1 en conflit côte à côte sur la même période
- [x] WSJF calculé par l'outil (coût du retard / taille), affiché, jamais décisif
- [x] IA : classement argumenté proposé, point de départ seulement ; mode dégradé sans IA

## Règles métier

Règles citées : RG-PRI-03 (un brouillon de priorisation n'affecte pas les rangs en vigueur).

- Le brouillon est une décision `priorisation` en `brouillon` (une par portefeuille) ; l'évaluation d'un classement de travail (changements, alertes) est une lecture qui n'écrit rien.
- WSJF : (valeur métier + urgence + réduction de risque) / taille, notes 1, 2, 3, 5, 8, score à deux décimales, nul tant qu'une note manque ; l'ordre WSJF n'est qu'une suggestion.
- IA : sortie rejetée en entier si elle cite une initiative inconnue ou en double ou en oublie une.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

- Portefeuille sans P1 : état vide ; plafond dépassé : alerte sans blocage.
- Un conflit « côte à côte » est une adhérence qualifiée « conflit » dont les périodes se chevauchent ; une adhérence seulement proposée n'alerte pas.
- Prérequis hors du classement : aucune alerte.
- Classement citant une initiative d'un autre portefeuille ou inconnue : refus (`classement`).
- Rôle autre qu'architecte : lecture seule.

## Questions ouvertes

1. Échelle courte du WSJF : hypothèse retenue 1, 2, 3, 5, 8 ; poids des composantes et source de la taille (extension Capacité) à décider.
2. L'effet du classement sur la charge (« quelles P1 peuvent démarrer ») est du lot 5 (extension Capacité).

## Définition de terminé

- [x] LLD (`docs/lld/L4-E05-F02.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
