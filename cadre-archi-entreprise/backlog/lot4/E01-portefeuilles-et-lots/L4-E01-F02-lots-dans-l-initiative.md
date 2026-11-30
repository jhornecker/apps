# L4-E01-F02 · Lots dans l'initiative, index des lots, cycle de vie

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Lots d'initiative ; Modèle de données › Initiative : champs ajoutés et lots  
**Maquette** : —

## Story

En tant que porteur ou architecte, je veux découper une initiative en lots adressables (`INI-009-L1`), afin de rendre les dépendances précises sans multiplier les initiatives.

## Critères d'acceptation

- [x] Liste `lots` dans le fichier de l'initiative : `id`, `titre`, `statut`, `livrables`, `liens` (`touche`, `depend_de`)
- [x] ID `<ID initiative>-L<n>` attribué par l'outil, jamais réutilisé après suppression (compteur conservé dans l'initiative)
- [x] Index : chaque lot est un objet de type `lot` (parent = initiative), avec ses liens dans la table `liens`
- [x] Cycle de vie : `a_planifier` → `planifie` → `en_cours` → `livre` ; `abandonne` depuis tout statut sauf `livre` ; transitions refusées sinon
- [x] Initiative sans lot = lot implicite unique ; créer le premier lot transforme ce lot implicite en L1
- [x] Alerte (non bloquante) quand un lot passe `en_cours` alors que l'initiative n'a pas franchi la porte B (RG-LOT-03 ; active dès que L4-E10 est livré)
- [x] Les lots ne portent aucune période : le placement vit dans le scénario (L4-E08)

## Règles métier

1. **RG-LOT-01** : l'ID d'un lot est `<ID initiative>-L<n>`, attribué par l'outil depuis le compteur de l'initiative (`compteurLots`), jamais réutilisé après suppression [Lots d'initiative › Structure]. Le motif est `INI-\d{3,}-L\d+` ; le préfixe doit être l'ID de l'initiative qui le porte.
2. **RG-LOT-02** : une initiative sans lot est traitée comme un lot implicite unique ; créer le premier lot transforme ce lot implicite en L1 [Lots d'initiative › Initiative sans lot]. Le lot implicite n'est pas stocké ; son statut est dérivé de l'initiative (voir spec d'epic, hypothèse 5).
3. **RG-LOT-03** : une alerte non bloquante signale un lot qui passe `en_cours` alors que son initiative n'a pas franchi la porte B [Lots d'initiative]. La fonction existe ; elle reste inactive (contexte `porteBFranchie: null`) tant que L4-E10 n'est pas livré.
4. **Contenu d'un lot** : `titre` (obligatoire), `statut`, `livrables` (texte libre, nullable), `liens` : `touche` (cible application, nature `cree|modifie|decommissionne`) et `depend_de` (cible initiative ou lot ; nature `fin_debut` (défaut) | `debut_debut` | `livrable` ; criticité `bloquante` (défaut) | `souhaitable` ; justification et `livrable_attendu` facultatifs) [Lots ; Dépendances déclarées].
5. **Pas de période** : un lot ne porte aucune période ; le placement vit dans le scénario (L4-E08) [Lots d'initiative].
6. **Cycle de vie** : `a_planifier → planifie → en_cours → livre` ; `abandonne` depuis tout statut sauf `livre` ; toute autre transition est refusée [Cycle de vie du lot]. `livre` et `abandonne` sont finals.
7. **Cohérence** : ID de lot uniques dans l'initiative, préfixés par son ID, `compteurLots` ≥ plus grand numéro présent ; un lot ne dépend pas de lui-même ; un lien `depend_de` vers un lot ou une initiative inexistant est refusé à l'écriture (un `touche` vers une application inconnue aussi), l'orphelinage ultérieur étant l'affaire de L4-E02.
8. **Index** : chaque lot est indexé comme objet de type `lot` (parent = initiative) avec ses liens dans la table `liens` (source = ID du lot) ; supprimer ou réécrire l'initiative met l'index à jour.
9. **Droits** : l'architecte gère les lots de toute initiative ; un porteur ceux de ses initiatives (porteur ou créateur) en état modifiable ; décideur et lecteur : refus.
10. **Initiative finale** (`cloturee`, `abandonnee`) : aucune modification de lot (`etat_incompatible`).

## Critères d'acceptation

- [x] Étant donné INI-009 sans lot, quand l'architecte ajoute un lot « Souscription épargne », alors il reçoit l'ID `INI-009-L1`, statut `a_planifier`, et `compteurLots` vaut 1.
- [x] Étant donné INI-009-L1 et INI-009-L2 dont L2 supprimé, quand on ajoute un lot, alors il reçoit `INI-009-L3` (L2 n'est jamais réutilisé).
- [x] Étant donné un lot `a_planifier`, quand on le passe `planifie` puis `en_cours` puis `livre`, alors chaque transition réussit ; `a_planifier → en_cours` est refusé (`transition_interdite`).
- [x] Étant donné un lot `livre`, quand on l'abandonne, alors refus ; un lot `en_cours` s'abandonne.
- [x] Étant donné un lot `abandonne` ou `livre`, quand on tente tout changement de statut, alors refus.
- [x] Étant donné un lot `en_cours` sur une initiative dont la porte B est franchie ou inconnue, alors aucune alerte RG-LOT-03 ; si la porte B est connue et non franchie, alors l'alerte `lot_en_cours_avant_porte_b` est levée, sans blocage de l'écriture (fonction pure du domaine, testée ; son exposition à l'écran vient avec la lecture consolidée des lots, F03).
- [x] Étant donné une initiative `en_realisation` sans lot, quand on ajoute le premier lot, alors L1 est `en_cours` (lot implicite transformé).
- [x] Étant donné un lot avec `depend_de` vers `INI-041-L1` inexistant, alors l'écriture est refusée (`objet_introuvable`) ; vers un lot existant d'une autre initiative, acceptée.
- [x] Étant donné un lot qui dépend de lui-même, alors refus (`lien_vers_soi_meme`).
- [x] Étant donné l'index après ajout de lots, alors `lots({ initiative })` rend les lots avec parent, titre, statut ; `liensSortantsLot` rend leurs liens ; `rechercher` et `liensEntrants` ne rendent jamais de lot.
- [x] Étant donné un lot dont l'initiative est supprimée du dépôt puis réindexée, alors ses lignes d'index disparaissent.
- [x] Étant donné un porteur sur l'initiative d'un autre, alors `non_autorise` est journalisé ; un lecteur aussi.
- [x] Étant donné une suppression de lot `en_cours`, alors refus (`etat_incompatible`) ; `a_planifier` ou `abandonne` : accepté, compteur inchangé.

## Cas limites

- Suppression du dernier lot : l'initiative redevient « sans lot » (lot implicite) mais conserve son compteur : le prochain lot sera `Ln+1` (jamais L1 réutilisé).
- Deux ajouts simultanés : sérialisés par le verrou d'écriture, deux ID distincts.
- Fichier édité à la main avec ID de lot dupliqué, hors préfixe, ou compteur en retard : fichier invalide, signalé par l'observateur (pas d'écriture silencieuse).
- Titre vide ou blanc : refus (`validation`). Plus de 100 lots par initiative : refus (garde-fou de taille, `validation lots trop_nombreux`).
- Mode dégradé sans IA : sans objet.
- Un lien `depend_de` vers un élément abandonné : accepté ici (signalé orphelin par L4-E02, RG-DEP-05).

## Dépendances

L4-E01-F01 (initiative étendue, index). Consommé par F03 (consolidation, onglet), F04 (import), L4-E02 (promotion des liens), L4-E08 (placements).

## Questions ouvertes

1. Statut `planifie` avant L4-E08 : positionnable à la main (retenu).
2. Retour arrière `planifie → a_planifier` : non prévu par la spec, refusé (à reconsidérer avec le retrait d'un placement, L4-E08).
3. Suppression d'un lot dont d'autres éléments dépendent : permise ici, orphelinage signalé par L4-E02.
4. Les liens de lot sont un schéma local (`LienLot`) ; leur promotion dans l'union `Lien` globale est laissée à L4-E02.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E01-F02.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
