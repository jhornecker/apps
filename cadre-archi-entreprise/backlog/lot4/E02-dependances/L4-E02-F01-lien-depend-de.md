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

- [x] Lien `depend_de` déclaré dans le fichier de la source (initiative ou entrée de lot) ; l'index fournit « requis par »
- [x] Natures `fin_debut` (défaut), `debut_debut`, `livrable` (avec `livrable_attendu`) ; criticité `bloquante` ou `souhaitable` ; `justification` libre
- [x] Dépendre d'une initiative = dépendre de son dernier lot
- [x] Auto-dépendance refusée ; un cycle est enregistré mais signalé avec son chemin et exclu des calculs de dates
- [x] Dépendance vers une initiative d'un autre portefeuille autorisée

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné une initiative sans lot, quand le porteur déclare `depend_de INI-041` (défauts), alors le lien est écrit dans l'initiative avec `fin_debut` et `bloquante`, et `INI-041` le voit dans « requis par ».
- Étant donné un lot `INI-009-L2`, quand il déclare une dépendance vers `INI-009-L1` en `livrable`, sans `livrable_attendu`, alors la commande est refusée (champ requis) et rien n'est écrit.
- Étant donné `INI-009` qui déclare `depend_de INI-009`, ou un lot qui dépend de sa propre initiative dont il est le dernier lot, alors la commande est refusée (auto-dépendance).
- Étant donné A → B existant, quand B déclare `depend_de A`, alors le lien est écrit, la réponse porte le chemin `B → A → B` et la dépendance est marquée « cycle » et exclue des calculs de dates.
- Étant donné une cible initiative avec trois lots, alors la dépendance est résolue sur le dernier lot ; avec la nature `livrable`, sur le lot dont les livrables contiennent le livrable attendu.
- Étant donné une dépendance vers une initiative d'un autre portefeuille, alors elle est acceptée.
- Étant donné un lot cible, quand on interroge `dependancesEntrantes(lot)`, alors on obtient ses sources (lots et initiatives) ; `liensEntrants` n'expose toujours aucun lot.
- Étant donné un référentiel d'avant, alors `pnpm migrer` écrit les attributs explicites, signale les cibles introuvables en `a_saisir`, et un second passage ne change rien.
## Règles métier

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

- **RG-DEP-01** (`spec-roadmap › Dépendances déclarées`, « Pas de cycle ») : une dépendance qui ferme un cycle est enregistrée mais signalée, avec le chemin du cycle, et exclue des calculs de dates jusqu'à correction.
- **RG-DEP-02** : dépendre d'une initiative équivaut à dépendre de son dernier lot ; une initiative sans lot est un lot implicite désigné par son ID.
- **RG-DEP-03** (la part « déclaration ») : la cible peut être une décision ; la source ne devrait pas démarrer tant qu'elle n'est pas acceptée (alerte en F02).
- Sources : initiative ou lot ; cibles : initiative, lot ou décision. Lien déclaré dans le fichier de la source uniquement ; « requis par » vient de l'index.
- Natures : `fin_debut` (défaut), `debut_debut`, `livrable` (avec `livrable_attendu`) ; criticité `bloquante` (défaut) ou `souhaitable` ; `justification` libre.
- Pas d'auto-dépendance (refus) ; une dépendance vers une initiative d'un autre portefeuille est autorisée (le cas principal).
- Le schéma local `LienLot` (L4-E01) est promu : mêmes attributs pour l'initiative et le lot, définis une fois ; `Index` gagne la lecture des liens entrants de lots.
## Cas limites

- Cible inconnue à la déclaration : refus ; cible qui disparaît après coup : le lien reste (orphelin en F02), jamais refusé.
- Lot supprimé : ses liens partent avec lui ; un lien d'un autre objet vers ce lot devient orphelin.
- Doublon (même source, même cible) : une seule dépendance par couple ; redéclarer **remplace** nature, criticité et textes (la nature se modifie ainsi) ; deux liens du même couple dans un fichier sont refusés (`lien_en_double`).
- Initiative finale (clôturée, abandonnée) : déclarer ou retirer refusé, comme pour les lots.
- Droits : lecture ouverte ; écriture architecte, ou porteur de l'initiative tant qu'elle est en instruction ; autre rôle : refus tracé.
- Premier lot créé : le lot implicite devient L1, les dépendances d'initiative restent sur l'initiative (agrégée).
- Mode dégradé sans IA : sans objet (aucune IA dans la feature).
## Questions ouvertes

- Le dernier lot est-il le dernier de la liste ou le dernier non abandonné ? **Hypothèse retenue** : le dernier de la liste, même abandonné (la cible est alors orpheline).
- Une dépendance déclarée sur une initiative qui a des lots vaut-elle pour tous ses lots ? **Hypothèse retenue** : oui pour les cycles, début le plus tôt pour les dates (voir la spec d'epic).
- Peut-on déclarer deux dépendances de natures différentes sur la même cible ? **Hypothèse retenue** : non, une par couple (la nature se modifie).
## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E02-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
