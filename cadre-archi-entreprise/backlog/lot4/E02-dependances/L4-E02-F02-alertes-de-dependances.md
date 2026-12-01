# L4-E02-F02 · Alertes calculées (aucun blocage), contrôle entre portefeuilles

**Epic** : L4-E02 · Dépendances  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E02-F01  
**Référence spec** : `docs/spec-roadmap.md` › Dépendances déclarées › Alertes calculées  
**Maquette** : —

## Story

En tant que lecteur, je veux voir les dépendances non tenues, en retard, orphelines ou en attente de décision, recalculées à chaque modification.

## Critères d'acceptation

- [x] Alertes : prérequis non tenu, prérequis en retard, dépendance orpheline, décision prérequise non tranchée à moins d'une période du début
- [x] Bloquante violée = alerte rouge ; souhaitable = orange ; une décision de dérogation acceptée classe l'alerte pour le lot cité
- [x] Contrôle entre portefeuilles sur la composition affichée : écart et date tenable calculés
- [x] Recalcul déterministe en code, déclenché par toute modification de période ou de statut

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné `L2` (début 2027-T3) dépendant en `fin_debut` bloquante de `L1` (fin 2027-T3), quand on lit les dépendances, alors `prerequis_non_tenu` rouge, écart 1 trimestre, date tenable 2027-T4.
- Même cas en `souhaitable` : orange. Même cas avec `debut_debut` : tenue (début ≥ début).
- Étant donné une cible dont la fin est passée sans être livrée, quand la source est contrôlée, alors `prerequis_en_retard` remplace `prerequis_non_tenu`.
- Étant donné une cible abandonnée ou une décision refusée, alors `dependance_orpheline` (rouge si bloquante) jusqu'à ce que la source soit modifiée.
- Étant donné une décision cible `soumise` et une source qui commence au trimestre courant ou suivant, alors `decision_non_tranchee` ; source plus lointaine : aucune alerte ; décision `acceptee` : tenue.
- Étant donné une décision de dérogation acceptée citant la source (et la cible), alors l'alerte est classée par cette décision et sort du bloc du Flash ; une dérogation refusée ou en brouillon ne classe rien.
- Étant donné une dépendance entre deux portefeuilles, alors elle porte `entrePortefeuilles`, l'écart et la date tenable calculés sur la composition affichée (élu, sinon dates souhaitées).
- Étant donné un cycle, alors ses dépendances sont exclues du contrôle des dates et portent l'alerte `cycle` avec son chemin.
- Étant donné une alerte de dépendance sur `INI-009`, alors `lireValidation` la rend dans l'onglet (code, niveau, cible) ; `lireLotsInitiative` la rend par lot.
- Aucune saisie n'est jamais refusée à cause d'une alerte.
## Règles métier

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

- **RG-DEP-03** : dépendre d'une décision lève une alerte si la source démarre alors qu'elle n'est pas acceptée (à moins d'une période du début de la source, ou source démarrée).
- **RG-DEP-04** : une dépendance bloquante non tenue lève une alerte rouge quand le lot passe `en_cours` ; une décision de dérogation peut la classer pour le lot cité. Souhaitable : orange.
- **RG-DEP-05** : une dépendance vers un élément abandonné est orpheline jusqu'à correction de la source.
- **RG-DEP-06** : une dépendance entre portefeuilles est contrôlée sur la composition affichée ; son écart et sa date tenable sont calculés.
- Alertes : prérequis non tenu, prérequis en retard, dépendance orpheline, décision prérequise non tranchée, cycle (F01). Rafraîchies à chaque lecture, donc à toute modification de période ou de statut. Contrôles par nature : `fin_debut` début de la source > fin de la cible ; `debut_debut` début ≥ début de la cible ; `livrable` : `fin_debut` sur le lot qui porte le livrable.
- Les alertes alimentent l'onglet Validation (liste `{ code, niveau }` de L4-E10-F02), la consolidation des lots (pire alerte) et, en F03, le Flash.
## Cas limites

- Source ou cible sans période : pas de contrôle sur les dates (statuts seulement) ; aucune alerte inventée.
- Source `livre` ou `abandonne` : jamais d'alerte de prérequis (rien à tenir).
- Cible `livre` : tenue quelle que soit la date.
- Scénario élu absent : composition sur les dates souhaitées ; ni l'un ni l'autre : non évalué.
- Portefeuille de l'une des extrémités inconnu : le contrôle de nature s'applique, sans le drapeau « entre portefeuilles ».
- Dérogation dont la dépendance n'existe plus : alerte `derogation_sans_effet` sur la décision, la décision elle-même n'est pas bloquée.
- Droits : lecture ouverte à tous les rôles ; proposer une dérogation : architecte et porteur ; accepter : décideur.
- Extension Architecture inactive : aucune trace (les alertes de dépendances sont du cœur et restent) ; une décision `adr` n'est pas une cible possible hors extension (la cible reste lisible, elle s'affiche telle quelle).
## Questions ouvertes

- Sens exact de « prérequis en retard » sans historique des dates. **Hypothèse retenue** : la fin de la cible est passée et elle n'est pas livrée.
- Périmètre d'une dérogation : la source citée seulement. **Hypothèse retenue** : l'ID cité exact (une dérogation d'initiative ne couvre pas ses lots).
- Décision remplacée comme cible. **Hypothèse retenue** : tenue ; refusée ou dépréciée : orpheline.
- La source « planifiée » sans statut `planifie` mais placée dans la composition est contrôlée. **Hypothèse retenue** : oui.
## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E02-F02.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
